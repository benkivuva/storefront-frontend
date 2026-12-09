/**
 * Reuse SSR payload data on hydration and when navigating back to a key that
 * has already been fetched. This is the standard `getCachedData` source.
 */
export function cachedPayloadData<T>(key: string): T | undefined {
  const nuxtApp = useNuxtApp()

  return (nuxtApp.payload.data[key] ?? nuxtApp.static.data[key]) as T | undefined
}
