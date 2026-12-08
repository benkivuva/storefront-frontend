import { $fetch } from 'ofetch'

/**
 * Public SSR reads only. The Nuxt server never holds an access token and never
 * refreshes a session, so no auth cookie is forwarded here.
 */
export function useServerApi() {
  const config = useRuntimeConfig()

  return $fetch.create({
    baseURL: import.meta.server ? config.apiBase : config.public.apiBase,
    credentials: import.meta.server ? 'omit' : 'include',
    retry: 0,
    timeout: 15_000,
  })
}
