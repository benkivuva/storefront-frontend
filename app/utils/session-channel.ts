/**
 * Cross-tab session events. The access token never crosses a tab boundary;
 * tabs coordinate through signals so each tab keeps its own memory-only token.
 */
export type SessionEndedReason = 'expired' | 'reused' | null

export type SessionEvent
  = | { type: 'login', at: number }
    | { type: 'logout', at: number }
    | { type: 'session-lost', at: number, reason: SessionEndedReason }

/**
 * Signals are stamped with the sending tab so a channel that is also open in
 * the same tab does not re-apply its own event. BroadcastChannel never echoes
 * to the sending object, but the sender and subscriber are separate objects.
 */
export type SessionSignal = SessionEvent & { origin?: string }

export const SESSION_CHANNEL_NAME = 'storefront-session'
export const SESSION_STORAGE_KEY = 'storefront-session-event'

const SESSION_TAB_ID = `${Date.now().toString(36)}-${
  Math.random().toString(36).slice(2)
}`

export interface SessionBroadcastChannel {
  postMessage: (value: unknown) => void
  close: () => void
  onmessage: ((event: MessageEvent) => void) | null
}

export interface StorageEventTarget {
  addEventListener: (
    type: 'storage',
    listener: (event: StorageEvent) => void,
  ) => void
  removeEventListener: (
    type: 'storage',
    listener: (event: StorageEvent) => void,
  ) => void
}

export interface SessionChannelOptions {
  /** Inject in tests. `null` forces the storage-event fallback. */
  broadcast?: SessionBroadcastChannel | null
  storage?: Storage | null
  target?: StorageEventTarget | null
  /** Override the tab identity in tests. */
  origin?: string
}

function isSessionEndedReason(value: unknown): value is SessionEndedReason {
  return value === null || value === 'expired' || value === 'reused'
}

function isSessionEvent(value: unknown): value is SessionSignal {
  if (!value || typeof value !== 'object') return false

  const event = value as {
    type?: unknown
    at?: unknown
    reason?: unknown
    origin?: unknown
  }

  if (typeof event.at !== 'number') return false
  if (event.origin !== undefined && typeof event.origin !== 'string') return false

  if (event.type === 'login' || event.type === 'logout') return true

  return event.type === 'session-lost' && isSessionEndedReason(event.reason)
}

export function parseSessionEvent(raw: unknown): SessionSignal | null {
  if (typeof raw === 'string') {
    try {
      return parseSessionEvent(JSON.parse(raw))
    }
    catch {
      return null
    }
  }

  return isSessionEvent(raw) ? raw : null
}

function browserBroadcastChannel(): SessionBroadcastChannel | null {
  if (typeof window === 'undefined') return null

  const Channel = window.BroadcastChannel

  if (typeof Channel !== 'function') return null

  try {
    return new Channel(SESSION_CHANNEL_NAME)
  }
  catch {
    return null
  }
}

/**
 * Subscribe to session signals from other tabs. BroadcastChannel is preferred;
 * the `storage` event is the fallback for browsers without it. Returns a
 * disposer, or `null` outside the browser.
 */
export function openSessionChannel(
  handler: (event: SessionEvent) => void,
  options: SessionChannelOptions = {},
): (() => void) | null {
  if (typeof window === 'undefined' && options.broadcast === undefined) {
    return null
  }

  const origin = options.origin ?? SESSION_TAB_ID
  const broadcast = options.broadcast === undefined
    ? browserBroadcastChannel()
    : options.broadcast

  if (broadcast) {
    broadcast.onmessage = (message) => {
      const event = parseSessionEvent(message.data)
      if (event && event.origin !== origin) handler(event)
    }

    return () => broadcast.close()
  }

  const target: StorageEventTarget | null = options.target === undefined
    ? (typeof window !== 'undefined'
        ? (window as unknown as StorageEventTarget)
        : null)
    : options.target
  const storage: Storage | null = options.storage === undefined
    ? (typeof window !== 'undefined' ? window.localStorage : null)
    : options.storage

  if (!target || !storage) return null

  const listener = (event: StorageEvent) => {
    if (event.key !== SESSION_STORAGE_KEY || !event.newValue) return

    const parsed = parseSessionEvent(event.newValue)
    if (parsed && parsed.origin !== origin) handler(parsed)
  }

  target.addEventListener('storage', listener)

  return () => target.removeEventListener('storage', listener)
}

let sender: SessionBroadcastChannel | null | undefined

function browserSender(): SessionBroadcastChannel | null {
  const broadcast = browserBroadcastChannel()
  if (broadcast) return broadcast

  if (typeof window === 'undefined') return null

  try {
    const storage = window.localStorage

    return {
      postMessage: value => storage.setItem(
        SESSION_STORAGE_KEY,
        JSON.stringify(value),
      ),
      close: () => {},
      onmessage: null,
    }
  }
  catch {
    return null
  }
}

/** Signal other tabs. A no-op during SSR and in storage-denied contexts. */
export function broadcastSessionEvent(event: SessionEvent): void {
  if (typeof window === 'undefined') return

  if (sender === undefined) sender = browserSender()

  sender?.postMessage({ ...event, origin: SESSION_TAB_ID })
}
