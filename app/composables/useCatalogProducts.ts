import { computed, type Ref } from 'vue'
import type { Category, Product, ProductsResponse } from '~/types/models'
import { cachedPayloadData } from '~/utils/async-data'
import {
  catalogQueryToRecord,
  dedupeProducts,
  parseCatalogQuery,
  resolveCategoryId,
  toCatalogApiQuery,
} from '~/utils/catalog'

/**
 * SSR catalog page data. The key contains the normalised query and the
 * resolved category UUID, so filters, sorting, and pagination each get their
 * own cache entry and stale requests are aborted when the key changes.
 *
 * The returned object deliberately mirrors the async-data fields instead of
 * spreading the whole request: spreading keeps the thenable `then` method, so
 * `await` would resolve to the async-data object and drop `query`/`categoryId`.
 */
export async function useCatalogProducts(categories: Ref<Category[]>) {
  const route = useRoute()
  const query = computed(() =>
    parseCatalogQuery(route.query as Record<string, unknown>),
  )
  const categoryId = computed(() =>
    resolveCategoryId(categories.value, query.value.category),
  )

  const key = computed(() =>
    `catalog:products:${JSON.stringify([
      catalogQueryToRecord(query.value),
      categoryId.value ?? null,
    ])}`,
  )

  const request = useAsyncData<Product[]>(
    key,
    async ({ signal }) => {
      const response = await useServerApi()<ProductsResponse>(
        '/api/v1/products',
        {
          query: toCatalogApiQuery(query.value, categoryId.value),
          signal: signal as AbortSignal,
        },
      )

      return dedupeProducts(response.products ?? [])
    },
    {
      default: () => [],
      getCachedData: key => cachedPayloadData<Product[]>(key),
    },
  )

  // SSR must block so the first HTML already contains products. Client
  // navigations stay non-blocking, which lets the grid show its updating state
  // and lets `useDelayedFlag` control when the skeleton appears.
  if (import.meta.server) {
    await request
  }

  return {
    data: request.data,
    error: request.error,
    status: request.status,
    refresh: request.refresh,
    query,
    categoryId,
  }
}
