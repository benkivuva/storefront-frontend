import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useAuthStore } from '~/stores/auth'
import type { User } from '~/types/models'
import { ApiError } from '~/types/problem'
import { broadcastSessionEvent } from '~/utils/session-channel'

vi.mock('~/utils/session-channel', async (importOriginal) => {
  const actual = await importOriginal<typeof import('~/utils/session-channel')>()

  return { ...actual, broadcastSessionEvent: vi.fn() }
})

const { api } = vi.hoisted(() => ({
  api: {
    request: vi.fn(),
    refreshAccessToken: vi.fn(),
  },
}))

mockNuxtImport('useApi', () => () => api)

const user: User = {
  id: '3f1b2a7c-0000-4000-8000-000000000001',
  email: 'demo@example.test',
  name: 'Demo Shopper',
  role: 'customer',
  is_email_verified: true,
  created_at: '2026-01-01T09:00:00Z',
}

const invalidCredentials = new ApiError(
  {
    type: 'about:blank',
    title: 'Invalid credentials',
    status: 401,
    code: 'INVALID_CREDENTIALS',
  },
  401,
)

describe('useAuthStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
  })

  it('stores the session after login', async () => {
    api.request.mockResolvedValue({ access_token: 'access-token', user })

    const auth = useAuthStore()
    await expect(auth.login('demo@example.test', 'secret')).resolves.toEqual(user)

    expect(api.request).toHaveBeenCalledWith('/api/v1/auth/login', {
      method: 'POST',
      body: { email: 'demo@example.test', password: 'secret' },
    })
    expect(auth.accessToken).toBe('access-token')
    expect(auth.user).toEqual(user)
    expect(auth.status).toBe('authenticated')
    expect(auth.isAuthenticated).toBe(true)
    expect(auth.restored).toBe(true)
    expect(broadcastSessionEvent).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'login' }),
    )
  })

  it('keeps the error when login fails and does not grant a session', async () => {
    api.request.mockRejectedValue(invalidCredentials)

    const auth = useAuthStore()

    await expect(auth.login('demo@example.test', 'wrong')).rejects.toBe(
      invalidCredentials,
    )
    expect(auth.isAuthenticated).toBe(false)
    expect(auth.lastError).toBe(invalidCredentials)
  })

  it('registers and then signs in with the same credentials', async () => {
    api.request
      .mockResolvedValueOnce({ user })
      .mockResolvedValueOnce({ access_token: 'access-token', user })

    const auth = useAuthStore()
    await expect(
      auth.register('demo@example.test', 'Demo-Password-123!', 'Demo Shopper'),
    ).resolves.toEqual(user)

    expect(api.request.mock.calls[0]).toEqual([
      '/api/v1/auth/register',
      {
        method: 'POST',
        body: {
          email: 'demo@example.test',
          password: 'Demo-Password-123!',
          name: 'Demo Shopper',
        },
      },
    ])
    expect(api.request.mock.calls[1]?.[0]).toBe('/api/v1/auth/login')
    expect(auth.accessToken).toBe('access-token')
  })

  it('omits an empty optional name when registering', async () => {
    api.request
      .mockResolvedValueOnce({ user })
      .mockResolvedValueOnce({ access_token: 'access-token', user })

    const auth = useAuthStore()
    await auth.register('demo@example.test', 'Demo-Password-123!', '   ')

    expect(api.request.mock.calls[0]?.[1]).toMatchObject({
      body: { name: undefined },
    })
  })

  it('clears the session and records why it ended', () => {
    const auth = useAuthStore()
    auth.setSession('access-token', user)

    const reused = new ApiError(
      {
        type: 'about:blank',
        title: 'Token reused',
        status: 401,
        code: 'TOKEN_REUSED',
      },
      401,
    )

    auth.setSessionLost(reused)

    expect(auth.isAuthenticated).toBe(false)
    expect(auth.accessToken).toBeNull()
    expect(auth.sessionEndedReason).toBe('reused')
    expect(auth.lastError).toBe(reused)
  })

  it('broadcasts a terminal session loss with its reason', () => {
    const auth = useAuthStore()
    auth.setSession('access-token', user)

    auth.setSessionLost(new ApiError(
      {
        type: 'about:blank',
        title: 'Session expired',
        status: 401,
        code: 'TOKEN_EXPIRED',
      },
      401,
    ))

    expect(broadcastSessionEvent).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'session-lost', reason: 'expired' }),
    )
  })

  it('restores the session once for concurrent callers', async () => {
    api.refreshAccessToken.mockImplementation(async () => {
      useAuthStore().setSession('access-token', user)
      return 'access-token'
    })

    const auth = useAuthStore()
    await Promise.all([auth.restore(), auth.restore()])

    expect(api.refreshAccessToken).toHaveBeenCalledTimes(1)
    expect(auth.isAuthenticated).toBe(true)
    expect(auth.status).toBe('authenticated')
  })

  it('clears the restored session when no refresh token exists', async () => {
    api.refreshAccessToken.mockResolvedValue(null)

    const auth = useAuthStore()
    await auth.restore()

    expect(auth.isAuthenticated).toBe(false)
    expect(auth.status).toBe('anonymous')
    expect(auth.restored).toBe(true)
  })

  it('clears the local session even when logout fails', async () => {
    api.request.mockRejectedValue(new TypeError('Failed to fetch'))

    const auth = useAuthStore()
    auth.setSession('access-token', user)

    await auth.logout()

    expect(auth.isAuthenticated).toBe(false)
    expect(auth.accessToken).toBeNull()
    expect(auth.user).toBeNull()
    expect(auth.status).toBe('anonymous')
  })

  it('broadcasts logout even when the revocation request fails', async () => {
    api.request.mockRejectedValue(new TypeError('Failed to fetch'))

    const auth = useAuthStore()
    auth.setSession('access-token', user)

    await auth.logout()

    expect(broadcastSessionEvent).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'logout' }),
    )
  })

  it('applies remote logout and session loss without calling the API', () => {
    const auth = useAuthStore()
    auth.setSession('access-token', user)
    api.request.mockClear()

    auth.applyRemoteLogout()

    expect(auth.isAuthenticated).toBe(false)
    expect(auth.sessionEndedReason).toBeNull()

    auth.setSession('access-token', user)
    auth.applyRemoteSessionLost('reused')

    expect(auth.isAuthenticated).toBe(false)
    expect(auth.sessionEndedReason).toBe('reused')
    expect(api.request).not.toHaveBeenCalled()
  })

  it('falls back to the email local-part for the display name', () => {
    const auth = useAuthStore()
    auth.setSession('access-token', { ...user, name: undefined })

    expect(auth.displayName).toBe('demo')
  })
})
