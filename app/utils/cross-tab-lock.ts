import type { LockManagerLike } from '~/utils/api-client'

export interface LockStorage {
  getItem: (key: string) => string | null
  setItem: (key: string, value: string) => void
  removeItem: (key: string) => void
}

export interface CrossTabLockOptions {
  storage: LockStorage
  now?: () => number
  sleep?: (ms: number) => Promise<void>
  random?: () => number
  /** How long a holder keeps the lease without renewing it. */
  leaseMs?: number
  /** How long a waiter spins before running the callback anyway. */
  timeoutMs?: number
  pollMs?: number
}

interface LockRecord {
  owner: string
  expiresAt: number
}

function readLock(storage: LockStorage, name: string): LockRecord | null {
  const raw = storage.getItem(name)
  if (!raw) return null

  try {
    const parsed = JSON.parse(raw) as Partial<LockRecord>

    if (typeof parsed.owner === 'string' && typeof parsed.expiresAt === 'number') {
      return { owner: parsed.owner, expiresAt: parsed.expiresAt }
    }
  }
  catch {
    // A corrupt lease is treated as free.
  }

  return null
}

/**
 * A best-effort cross-tab mutex over `localStorage` for browsers without the
 * Web Locks API. Web Locks remains the primary mechanism because it is
 * atomic; this lease only reduces the chance of two tabs refreshing the same
 * rotating token at once.
 */
export function createStorageLockManager(
  options: CrossTabLockOptions,
): LockManagerLike {
  const { storage } = options
  const now = options.now ?? Date.now
  const sleep = options.sleep
    ?? ((ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms)))
  const random = options.random ?? Math.random
  const leaseMs = options.leaseMs ?? 10_000
  const timeoutMs = options.timeoutMs ?? 5_000
  const pollMs = options.pollMs ?? 50

  return {
    async request<T>(name: string, callback: () => Promise<T>): Promise<T> {
      const owner = `${now()}-${random().toString(36).slice(2)}`
      const deadline = now() + timeoutMs

      for (;;) {
        const current = readLock(storage, name)

        if (!current || current.expiresAt <= now()) {
          storage.setItem(
            name,
            JSON.stringify({ owner, expiresAt: now() + leaseMs } satisfies LockRecord),
          )

          // Give another tab a chance to publish its competing claim.
          await sleep(0)

          if (readLock(storage, name)?.owner === owner) {
            try {
              return await callback()
            }
            finally {
              if (readLock(storage, name)?.owner === owner) {
                storage.removeItem(name)
              }
            }
          }
        }

        if (now() >= deadline) return callback()

        await sleep(pollMs + Math.floor(random() * pollMs))
      }
    },
  }
}

/**
 * Web Locks coordinates refreshes across tabs in modern browsers. Fall back to
 * a storage lease where it is unavailable, and never throw during setup.
 */
export function createRefreshLockManager(): LockManagerLike | null {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return null
  }

  const locks = navigator.locks

  if (locks && typeof locks.request === 'function') {
    return locks
  }

  try {
    return createStorageLockManager({ storage: window.localStorage })
  }
  catch {
    return null
  }
}
