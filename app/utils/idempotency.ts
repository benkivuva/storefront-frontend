/**
 * Idempotency keys protect write requests that must not be applied twice.
 *
 * A key is reused for retries of the same intent and rotated whenever the
 * request payload changes. Records are scoped to a user and kept for the same
 * 48 hours as the backend so a reload can safely retry the original request.
 */
export const IDEMPOTENCY_TTL_MS = 48 * 60 * 60 * 1000

export interface IdempotencyRecord {
  key: string
  fingerprint: string
  createdAt: number
}

export interface StoredIdempotencyRecord extends IdempotencyRecord {
  storageKey: string
}

export interface IdempotencyStorage {
  get: (storageKey: string) => Promise<IdempotencyRecord | null>
  put: (storageKey: string, record: IdempotencyRecord) => Promise<void>
  delete: (storageKey: string) => Promise<void>
  entries: () => Promise<StoredIdempotencyRecord[]>
}

export function idempotencyStorageKey(userId: string, intent: string): string {
  return `${userId}:${intent}`
}

function fallbackUuid(): string {
  const bytes = new Uint8Array(16)
  for (let index = 0; index < bytes.length; index += 1) {
    bytes[index] = Math.floor(Math.random() * 256)
  }
  return formatUuid(bytes)
}

function formatUuid(bytes: Uint8Array): string {
  // RFC 4122 version 4 and variant bits.
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80

  const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0'))
  return [
    hex.slice(0, 4).join(''),
    hex.slice(4, 6).join(''),
    hex.slice(6, 8).join(''),
    hex.slice(8, 10).join(''),
    hex.slice(10, 16).join(''),
  ].join('-')
}

export function createIdempotencyKey(): string {
  const cryptoApi = globalThis.crypto

  if (typeof cryptoApi?.randomUUID === 'function') {
    return cryptoApi.randomUUID()
  }

  if (typeof cryptoApi?.getRandomValues === 'function') {
    return formatUuid(cryptoApi.getRandomValues(new Uint8Array(16)))
  }

  return fallbackUuid()
}

export function isIdempotencyExpired(
  record: IdempotencyRecord,
  now = Date.now(),
): boolean {
  return now - record.createdAt > IDEMPOTENCY_TTL_MS
}

export function resolveIdempotencyRecord(
  existing: IdempotencyRecord | null,
  fingerprint: string,
  now = Date.now(),
  createKey: () => string = createIdempotencyKey,
): IdempotencyRecord {
  if (
    existing
    && existing.fingerprint === fingerprint
    && !isIdempotencyExpired(existing, now)
  ) {
    return existing
  }

  return {
    key: createKey(),
    fingerprint,
    createdAt: now,
  }
}

export class MemoryIdempotencyStorage implements IdempotencyStorage {
  private readonly records = new Map<string, IdempotencyRecord>()

  async get(storageKey: string): Promise<IdempotencyRecord | null> {
    return this.records.get(storageKey) ?? null
  }

  async put(storageKey: string, record: IdempotencyRecord): Promise<void> {
    this.records.set(storageKey, record)
  }

  async delete(storageKey: string): Promise<void> {
    this.records.delete(storageKey)
  }

  async entries(): Promise<StoredIdempotencyRecord[]> {
    return Array.from(this.records.entries(), ([storageKey, record]) => ({
      storageKey,
      ...record,
    }))
  }
}

export class IdempotencyRegistry {
  constructor(
    private readonly storage: IdempotencyStorage,
    private readonly now: () => number = Date.now,
  ) {}

  async ensure(
    userId: string,
    intent: string,
    fingerprint: string,
  ): Promise<string> {
    const storageKey = idempotencyStorageKey(userId, intent)
    const existing = await this.storage.get(storageKey)
    const record = resolveIdempotencyRecord(
      existing,
      fingerprint,
      this.now(),
    )

    if (record !== existing) {
      await this.storage.put(storageKey, record)
    }

    return record.key
  }

  async retire(userId: string, intent: string): Promise<void> {
    await this.storage.delete(idempotencyStorageKey(userId, intent))
  }

  async clearUser(userId: string): Promise<void> {
    const prefix = `${userId}:`
    const records = await this.storage.entries()

    await Promise.all(
      records
        .filter(record => record.storageKey.startsWith(prefix))
        .map(record => this.storage.delete(record.storageKey)),
    )
  }

  async prune(): Promise<void> {
    const now = this.now()
    const records = await this.storage.entries()

    await Promise.all(
      records
        .filter(record => isIdempotencyExpired(record, now))
        .map(record => this.storage.delete(record.storageKey)),
    )
  }
}

export interface InProgressRetryOptions {
  /** Delays between attempts, in milliseconds. */
  delays?: number[]
  wait?: (ms: number) => Promise<void>
  random?: () => number
}

function defaultWait(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}

/**
 * Retry a request that the backend rejected with `409 REQUEST_IN_PROGRESS`.
 * The same idempotency key must be reused for every attempt.
 */
export async function retryRequestInProgress<T>(
  fn: () => Promise<T>,
  isInProgress: (error: unknown) => boolean,
  options: InProgressRetryOptions = {},
): Promise<T> {
  const delays = options.delays ?? [300, 750, 1500]
  const wait = options.wait ?? defaultWait
  const random = options.random ?? Math.random

  for (let attempt = 0; ; attempt += 1) {
    try {
      return await fn()
    }
    catch (error) {
      if (!isInProgress(error) || attempt >= delays.length) throw error
      await wait((delays[attempt] ?? 0) + Math.floor(random() * 100))
    }
  }
}
