import type { CategoriesResponse, Category } from '~/types/models'
import { cachedPayloadData } from '~/utils/async-data'

/**
 * Public read. Categories are small and shared by the catalog and product
 * detail pages, so one payload key is reused across navigations.
 *
 * Fetch errors are allowed to propagate. `useAsyncData` wraps them, and
 * `asApiError` recovers the problem document from the wrapper, which also
 * keeps Nuxt from masking the status as a production 500.
 */
export function useCategories() {
  return useAsyncData<Category[]>(
    'catalog:categories',
    async ({ signal }) => {
      const response = await useServerApi()<CategoriesResponse>(
        '/api/v1/categories',
        { signal: signal as AbortSignal },
      )

      return response.categories ?? []
    },
    {
      default: () => [],
      getCachedData: key => cachedPayloadData<Category[]>(key),
    },
  )
}
