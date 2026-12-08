import type { FetchOptions } from 'ofetch'
import { describe, expect, it, vi } from 'vitest'
import { ApiError } from '~/types/problem'
import { createApiClient, type ApiFetch, type ApiClientDeps } from '~/utils/api-client'

function unauthorized(code = 'UNAUTHORIZED') {
  return new ApiError(
    { type: 'about:blank', title: 'Unauthorized', status: 401, code },
    401,
  )
}

function authorization(options?: FetchOptions): string | null {
  return new Headers(options?.headers).get('Authorization')
}

function buildDeps(overrides: Partial<ApiClientDeps> = {}) {
  const fetchMock = vi.fn()

  const deps: ApiClientDeps = {
    fetch: fetchMock as unknown as ApiFetch,
    getAccessToken: () => 'old-token',
    onSession: vi.fn(),
    onSessionLost: vi.fn(),
    isBrowser: () => true,
    ...overrides,
  }

  return { deps, fetchMock }
}

describe('createApiClient', () => {
  it('attaches the bearer token, credentials, and Accept header', async () => {
    const { deps, fetchMock } = buildDeps()
    fetchMock.mockResolvedValue({ ok: true })

    await createApiClient(deps).request('/api/v1/cart')

    const [path, options] = fetchMock.mock.calls[0] as [string, FetchOptions]
    expect(path).toBe('/api/v1/cart')
    expect(options.credentials).toBe('include')
    expect(authorization(options)).toBe('Bearer old-token')
    expect(new Headers(options.headers).get('Accept')).toBe('application/json')
  })

  it('never sends the bearer token to auth routes', async () => {
    const { deps, fetchMock } = buildDeps()
    fetchMock.mockResolvedValue({ ok: true })

    await createApiClient(deps).request('/api/v1/auth/login', { method: 'POST' })

    const [, options] = fetchMock.mock.calls[0] as [string, FetchOptions]
    expect(authorization(options)).toBeNull()
  })

  it('refreshes once for concurrent 401 responses and retries them', async () => {
    let token = 'old-token'
    let refreshCalls = 0
    const lockNames: string[] = []

    const fetchMock = vi.fn(async (path: string, options?: FetchOptions) => {
      if (path === '/api/v1/auth/refresh') {
        refreshCalls++
        await Promise.resolve()
        return { access_token: 'new-token', user: { id: 'user-1' } }
      }

      if (authorization(options) === 'Bearer new-token') {
        return { path }
      }

      throw unauthorized()
    })

    const onSession = vi.fn((nextToken: string) => {
      token = nextToken
    })

    const client = createApiClient({
      fetch: fetchMock as unknown as ApiFetch,
      getAccessToken: () => token,
      onSession,
      onSessionLost: vi.fn(),
      isBrowser: () => true,
      lockManager: {
        request: async <T>(name: string, callback: () => Promise<T>) => {
          lockNames.push(name)
          return callback()
        },
      },
    })

    const results = await Promise.all([
      client.request('/api/v1/cart'),
      client.request('/api/v1/orders'),
    ])

    expect(results).toEqual([
      { path: '/api/v1/cart' },
      { path: '/api/v1/orders' },
    ])
    expect(refreshCalls).toBe(1)
    expect(lockNames).toEqual(['storefront-auth-refresh'])
    expect(onSession).toHaveBeenCalledWith('new-token', { id: 'user-1' })
  })

  it('reports a lost session when the refresh fails', async () => {
    const fetchMock = vi.fn(async (path: string) => {
      if (path === '/api/v1/auth/refresh') {
        throw unauthorized('TOKEN_REUSED')
      }

      throw unauthorized()
    })

    const onSessionLost = vi.fn()

    const client = createApiClient({
      fetch: fetchMock as unknown as ApiFetch,
      getAccessToken: () => 'old-token',
      onSession: vi.fn(),
      onSessionLost,
      isBrowser: () => true,
    })

    await expect(client.request('/api/v1/account')).rejects.toMatchObject({
      status: 401,
    })

    expect(onSessionLost).toHaveBeenCalledTimes(1)
    expect(onSessionLost.mock.calls[0]?.[0]).toMatchObject({
      code: 'TOKEN_REUSED',
    })
  })

  it('reports a lost session when the retried request fails again', async () => {
    const fetchMock = vi.fn(async (path: string) => {
      if (path === '/api/v1/auth/refresh') {
        return { access_token: 'new-token', user: { id: 'user-1' } }
      }

      throw unauthorized()
    })

    const onSessionLost = vi.fn()

    const client = createApiClient({
      fetch: fetchMock as unknown as ApiFetch,
      getAccessToken: () => 'new-token',
      onSession: vi.fn(),
      onSessionLost,
      isBrowser: () => true,
    })

    await expect(client.request('/api/v1/account')).rejects.toMatchObject({
      status: 401,
    })

    expect(onSessionLost).toHaveBeenCalledTimes(1)
  })

  it('does not refresh on a 401 from an auth route', async () => {
    const { deps, fetchMock } = buildDeps({
      getAccessToken: () => null,
    })
    fetchMock.mockRejectedValue(unauthorized('INVALID_CREDENTIALS'))

    await expect(
      createApiClient(deps).request('/api/v1/auth/login', { method: 'POST' }),
    ).rejects.toMatchObject({ status: 401 })

    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('never refreshes during SSR', async () => {
    const { deps, fetchMock } = buildDeps({ isBrowser: () => false })

    await expect(createApiClient(deps).refreshAccessToken()).resolves.toBeNull()
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
