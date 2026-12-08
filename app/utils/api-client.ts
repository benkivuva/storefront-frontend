import type { FetchOptions } from 'ofetch'
import type { ApiError } from '~/types/problem'
import { toApiError } from '~/utils/problem'

export type ApiFetch = <T = unknown>(
  path: string,
  options?: FetchOptions,
) => Promise<T>

export interface LockManagerLike {
  request: <T>(name: string, callback: () => Promise<T>) => Promise<T>
}

export interface ApiClientDeps {
  fetch: ApiFetch
  getAccessToken: () => string | null
  onSession: (token: string, user: unknown) => void
  onSessionLost: (error: ApiError) => void
  lockManager?: LockManagerLike | null
  isBrowser?: () => boolean
}

export interface ApiRequestOptions extends FetchOptions {
  _retried?: boolean
}

export interface ApiClient {
  request: <T>(path: string, options?: ApiRequestOptions) => Promise<T>
  refreshAccessToken: () => Promise<string | null>
}

const REFRESH_LOCK = 'storefront-auth-refresh'

function isAuthRoute(path: string): boolean {
  return path.startsWith('/api/v1/auth/')
}

export function createApiClient(deps: ApiClientDeps): ApiClient {
  const isBrowser = deps.isBrowser ?? (() => typeof window !== 'undefined')

  let refreshPromise: Promise<string | null> | null = null

  function transportOptions(
    path: string,
    options: FetchOptions,
  ): FetchOptions {
    const headers = new Headers(options.headers)
    headers.set('Accept', 'application/json')

    const token = deps.getAccessToken()
    if (token && !isAuthRoute(path)) {
      headers.set('Authorization', `Bearer ${token}`)
    }

    return {
      ...options,
      credentials: 'include',
      headers,
    }
  }

  async function performRefresh(): Promise<string | null> {
    try {
      const response = await deps.fetch<{ access_token: string, user: unknown }>(
        '/api/v1/auth/refresh',
        { method: 'POST' },
      )

      deps.onSession(response.access_token, response.user)
      return response.access_token
    }
    catch (error) {
      deps.onSessionLost(toApiError(error))
      return null
    }
  }

  function refreshAccessToken(): Promise<string | null> {
    if (!isBrowser()) return Promise.resolve(null)
    if (refreshPromise) return refreshPromise

    const tokenAtStart = deps.getAccessToken()

    const run = async (): Promise<string | null> => {
      // Another request in this tab may have refreshed while this one waited.
      // The token is memory-only, so re-check before rotating again.
      const current = deps.getAccessToken()
      if (current && current !== tokenAtStart) return current
      return performRefresh()
    }

    const locks
      = deps.lockManager
        ?? (typeof navigator !== 'undefined' ? (navigator.locks as LockManagerLike) : undefined)

    const locked
      = locks && typeof locks.request === 'function'
        ? locks.request(REFRESH_LOCK, run)
        : run()

    const pending = Promise.resolve(locked).finally(() => {
      if (refreshPromise === pending) refreshPromise = null
    })

    refreshPromise = pending
    return pending
  }

  async function request<T>(
    path: string,
    options: ApiRequestOptions = {},
  ): Promise<T> {
    const { _retried, ...fetchOptions } = options

    try {
      return await deps.fetch<T>(path, transportOptions(path, fetchOptions))
    }
    catch (error) {
      const apiError = toApiError(error)

      if (apiError.status === 401 && !_retried && !isAuthRoute(path)) {
        const token = await refreshAccessToken()

        if (token) {
          try {
            return await deps.fetch<T>(path, transportOptions(path, fetchOptions))
          }
          catch (retryError) {
            const retryApiError = toApiError(retryError)

            if (retryApiError.status === 401) {
              deps.onSessionLost(retryApiError)
            }

            throw retryApiError
          }
        }
      }

      throw apiError
    }
  }

  return { request, refreshAccessToken }
}
