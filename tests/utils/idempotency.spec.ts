import { describe, expect, it, vi } from 'vitest'
import {
  createIdempotencyKey,
  IDEMPOTENCY_TTL_MS,
  IdempotencyRegistry,
  idempotencyStorageKey,
  isIdempotencyExpired,
  MemoryIdempotencyStorage,
  resolveIdempotencyRecord,
  retryRequestInProgress,
} from '~/utils/idempotency'

describe('idempotency keys', () => {
  it('generates RFC 4122 version 4 keys', () => {
    const key = createIdempotencyKey()

    expect(key).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    )
  })

  it('scopes storage keys to the user and intent', () => {
    expect(idempotencyStorageKey('user-1', 'checkout')).toBe('user-1:checkout')
    expect(idempotencyStorageKey('user-2', 'checkout')).not.toBe(
      idempotencyStorageKey('user-1', 'checkout'),
    )
  })

  it('reuses a record while the fingerprint is unchanged', () => {
    const existing = {
      key: 'key-1',
      fingerprint: 'cart:address:total',
      createdAt: 1_000,
    }

    expect(
      resolveIdempotencyRecord(existing, existing.fingerprint, 2_000, () => 'new'),
    ).toBe(existing)
  })

  it('rotates the key when the payload changes', () => {
    const existing = {
      key: 'key-1',
      fingerprint: 'cart:address:old-total',
      createdAt: 1_000,
    }

    const record = resolveIdempotencyRecord(
      existing,
      'cart:address:new-total',
      2_000,
      () => 'key-2',
    )

    expect(record.key).toBe('key-2')
    expect(record.fingerprint).toBe('cart:address:new-total')
  })

  it('rotates the key after the backend retention window', () => {
    const existing = {
      key: 'key-1',
      fingerprint: 'same',
      createdAt: 1_000,
    }

    expect(
      isIdempotencyExpired(existing, 1_000 + IDEMPOTENCY_TTL_MS + 1),
    ).toBe(true)

    const record = resolveIdempotencyRecord(
      existing,
      'same',
      1_000 + IDEMPOTENCY_TTL_MS + 1,
      () => 'key-2',
    )

    expect(record.key).toBe('key-2')
  })
})

describe('IdempotencyRegistry', () => {
  it('persists, reuses, and retires a key', async () => {
    const storage = new MemoryIdempotencyStorage()
    const registry = new IdempotencyRegistry(storage, () => 5_000)

    const first = await registry.ensure('user-1', 'checkout', 'fingerprint-a')
    const second = await registry.ensure('user-1', 'checkout', 'fingerprint-a')

    expect(second).toBe(first)
    expect(await storage.get('user-1:checkout')).toMatchObject({
      key: first,
      fingerprint: 'fingerprint-a',
    })

    await registry.retire('user-1', 'checkout')
    expect(await storage.get('user-1:checkout')).toBeNull()
  })

  it('rotates when the fingerprint changes', async () => {
    const storage = new MemoryIdempotencyStorage()
    const registry = new IdempotencyRegistry(storage, () => 5_000)

    const first = await registry.ensure('user-1', 'checkout', 'fingerprint-a')
    const second = await registry.ensure('user-1', 'checkout', 'fingerprint-b')

    expect(second).not.toBe(first)
  })

  it('clears only the signed-out user’s records', async () => {
    const storage = new MemoryIdempotencyStorage()
    const registry = new IdempotencyRegistry(storage, () => 5_000)

    await registry.ensure('user-1', 'checkout', 'a')
    await registry.ensure('user-1', 'payment', 'b')
    await registry.ensure('user-2', 'checkout', 'c')

    await registry.clearUser('user-1')

    expect(await storage.get('user-1:checkout')).toBeNull()
    expect(await storage.get('user-1:payment')).toBeNull()
    expect(await storage.get('user-2:checkout')).not.toBeNull()
  })

  it('prunes records older than the retention window', async () => {
    const storage = new MemoryIdempotencyStorage()
    await storage.put('user-1:checkout', {
      key: 'old',
      fingerprint: 'a',
      createdAt: 1_000,
    })
    await storage.put('user-1:payment', {
      key: 'new',
      fingerprint: 'b',
      createdAt: IDEMPOTENCY_TTL_MS + 2_000,
    })

    const registry = new IdempotencyRegistry(
      storage,
      () => IDEMPOTENCY_TTL_MS + 5_000,
    )
    await registry.prune()

    expect(await storage.get('user-1:checkout')).toBeNull()
    expect(await storage.get('user-1:payment')).not.toBeNull()
  })
})

describe('REQUEST_IN_PROGRESS retry', () => {
  it('retries only matching errors and reuses the same call', async () => {
    const wait = vi.fn(async () => {})
    const inProgress = { code: 'REQUEST_IN_PROGRESS' }
    const fn = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(inProgress)
      .mockRejectedValueOnce(inProgress)
      .mockResolvedValue('done')

    await expect(
      retryRequestInProgress(
        fn,
        error => (error as { code?: string }).code === 'REQUEST_IN_PROGRESS',
        { wait, random: () => 0 },
      ),
    ).resolves.toBe('done')

    expect(fn).toHaveBeenCalledTimes(3)
    expect(wait.mock.calls).toEqual([[300], [750]])
  })

  it('does not retry other failures', async () => {
    const fn = vi.fn<() => Promise<void>>().mockRejectedValue({
      code: 'PROVIDER_REJECTED',
    })

    await expect(
      retryRequestInProgress(fn, () => false, { wait: async () => {} }),
    ).rejects.toMatchObject({ code: 'PROVIDER_REJECTED' })

    expect(fn).toHaveBeenCalledTimes(1)
  })
})
