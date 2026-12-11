import { describe, expect, it, vi } from 'vitest'
import {
  createStorageLockManager,
  type LockStorage,
} from '~/utils/cross-tab-lock'

function memoryStorage(): LockStorage & { size: () => number } {
  const values = new Map<string, string>()

  return {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => {
      values.set(key, value)
    },
    removeItem: (key) => {
      values.delete(key)
    },
    size: () => values.size,
  }
}

function manager(storage: LockStorage) {
  return createStorageLockManager({
    storage,
    leaseMs: 1_000,
    timeoutMs: 2_000,
    pollMs: 5,
    random: () => 0,
  })
}

describe('createStorageLockManager', () => {
  it('serializes callers that share the lease', async () => {
    const storage = memoryStorage()
    const locks = manager(storage)
    const order: string[] = []
    let release!: () => void
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })

    const first = locks.request('storefront-auth-refresh', async () => {
      order.push('first:start')
      await gate
      order.push('first:end')
    })

    await vi.waitFor(() => expect(order).toEqual(['first:start']))

    const second = locks.request('storefront-auth-refresh', async () => {
      order.push('second')
    })

    await new Promise(resolve => setTimeout(resolve, 20))
    expect(order).toEqual(['first:start'])

    release()
    await Promise.all([first, second])

    expect(order).toEqual(['first:start', 'first:end', 'second'])
    expect(storage.size()).toBe(0)
  })

  it('takes over an expired lease', async () => {
    const storage = memoryStorage()
    storage.setItem(
      'storefront-auth-refresh',
      JSON.stringify({ owner: 'crashed-tab', expiresAt: 0 }),
    )

    const ran = vi.fn(async () => 'ok')

    await expect(manager(storage).request('storefront-auth-refresh', ran))
      .resolves
      .toBe('ok')
    expect(ran).toHaveBeenCalledTimes(1)
    expect(storage.size()).toBe(0)
  })

  it('releases the lease when the callback throws', async () => {
    const storage = memoryStorage()
    const failure = new Error('refresh failed')

    await expect(
      manager(storage).request('storefront-auth-refresh', async () => {
        throw failure
      }),
    ).rejects.toBe(failure)

    expect(storage.size()).toBe(0)
  })

  it('runs the callback after the wait deadline instead of deadlocking', async () => {
    const storage = memoryStorage()
    const ran = vi.fn(async () => 'ran')

    const locks = createStorageLockManager({
      storage,
      leaseMs: 60_000,
      timeoutMs: 0,
      pollMs: 1,
      random: () => 0,
    })

    storage.setItem(
      'storefront-auth-refresh',
      JSON.stringify({ owner: 'other-tab', expiresAt: Date.now() + 60_000 }),
    )

    await expect(locks.request('storefront-auth-refresh', ran))
      .resolves
      .toBe('ran')
    expect(ran).toHaveBeenCalledTimes(1)
  })
})
