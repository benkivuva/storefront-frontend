import { describe, expect, it, vi } from 'vitest'
import {
  openSessionChannel,
  parseSessionEvent,
  type SessionBroadcastChannel,
  type SessionEvent,
  type StorageEventTarget,
} from '~/utils/session-channel'

class FakeChannel implements SessionBroadcastChannel {
  onmessage: ((event: MessageEvent) => void) | null = null
  posts: unknown[] = []
  closed = false

  postMessage(value: unknown): void {
    this.posts.push(value)
  }

  close(): void {
    this.closed = true
  }

  receive(data: unknown): void {
    this.onmessage?.({ data } as MessageEvent)
  }
}

function fakeStorageTarget() {
  const listeners = new Set<(event: StorageEvent) => void>()

  const target: StorageEventTarget = {
    addEventListener: (_type, listener) => {
      listeners.add(listener)
    },
    removeEventListener: (_type, listener) => {
      listeners.delete(listener)
    },
  }

  return {
    target,
    emit(event: Partial<StorageEvent>) {
      for (const listener of listeners) {
        listener(event as StorageEvent)
      }
    },
    listeners,
  }
}

describe('parseSessionEvent', () => {
  it('accepts every supported signal', () => {
    expect(parseSessionEvent({ type: 'login', at: 1 })).toEqual({
      type: 'login',
      at: 1,
    })
    expect(parseSessionEvent({ type: 'logout', at: 2 })).toEqual({
      type: 'logout',
      at: 2,
    })
    expect(
      parseSessionEvent({ type: 'session-lost', at: 3, reason: 'expired' }),
    ).toEqual({ type: 'session-lost', at: 3, reason: 'expired' })
  })

  it('rejects unknown signals and malformed payloads', () => {
    expect(parseSessionEvent('not-json')).toBeNull()
    expect(parseSessionEvent('{"type":"logout"}')).toBeNull()
    expect(parseSessionEvent({ type: 'refresh', at: 1 })).toBeNull()
    expect(parseSessionEvent({ type: 'logout', at: 1, origin: 2 })).toBeNull()
    expect(parseSessionEvent({ type: 'session-lost', reason: 'nope' })).toBeNull()
    expect(parseSessionEvent(null)).toBeNull()
  })
})

describe('openSessionChannel', () => {
  it('delivers BroadcastChannel messages from other tabs and closes cleanly', () => {
    const channel = new FakeChannel()
    const handler = vi.fn<(event: SessionEvent) => void>()

    const close = openSessionChannel(handler, {
      broadcast: channel,
      storage: null,
      target: null,
      origin: 'tab-a',
    })

    channel.receive({ type: 'logout', at: 4, origin: 'tab-a' })
    channel.receive({ type: 'logout', at: 5, origin: 'tab-b' })
    channel.receive({ type: 'unknown' })

    expect(handler).toHaveBeenCalledTimes(1)
    expect(handler).toHaveBeenCalledWith({
      type: 'logout',
      at: 5,
      origin: 'tab-b',
    })

    close?.()
    expect(channel.closed).toBe(true)
  })

  it('falls back to the storage event without a BroadcastChannel', () => {
    const { target, emit, listeners } = fakeStorageTarget()
    const handler = vi.fn<(event: SessionEvent) => void>()

    const close = openSessionChannel(handler, {
      broadcast: null,
      storage: {} as Storage,
      target,
    })

    emit({ key: 'other', newValue: '{"type":"logout"}' })
    emit({ key: 'storefront-session-event', newValue: null })
    emit({
      key: 'storefront-session-event',
      newValue: '{"type":"session-lost","at":9,"reason":"reused"}',
    })

    expect(handler).toHaveBeenCalledTimes(1)
    expect(handler).toHaveBeenCalledWith({
      type: 'session-lost',
      at: 9,
      reason: 'reused',
    })

    close?.()
    expect(listeners.size).toBe(0)
  })

  it('returns null when no transport is available', () => {
    expect(
      openSessionChannel(vi.fn(), {
        broadcast: null,
        storage: null,
        target: null,
      }),
    ).toBeNull()
  })
})
