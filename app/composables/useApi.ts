import { $fetch } from 'ofetch'
import type { ApiClient, ApiFetch } from '~/utils/api-client'
import { createApiClient } from '~/utils/api-client'
import { createRefreshLockManager } from '~/utils/cross-tab-lock'
import type { User } from '~/types/models'

let client: ApiClient | null = null

export function useApi(): ApiClient {
  if (client) return client

  const config = useRuntimeConfig()

  const transport = $fetch.create({
    baseURL: config.public.apiBase,
    credentials: 'include',
    retry: 0,
    timeout: 20_000,
  })

  const fetch = ((path, options) => transport(path, options)) as ApiFetch

  client = createApiClient({
    fetch,
    getAccessToken: () => useAuthStore().accessToken,
    onSession: (token, user) => useAuthStore().setSession(token, user as User),
    onSessionLost: error => useAuthStore().setSessionLost(error),
    // Web Locks is origin-wide, so it serializes refreshes across tabs as well
    // as within this tab. The util provides a storage lease fallback.
    lockManager: createRefreshLockManager(),
  })

  return client
}

export function resetApiClient(): void {
  client = null
}
