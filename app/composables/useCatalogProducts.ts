import { computed, type Ref } from 'vue'
import type { Category, ProductsResponse } from '~/types/models'
import { cachedPayloadData } from '~/utils/async-data'
import {
  catalogQueryToRecord,
  parseCatalogQuery,
  resolveCategoryId,
  toCatalogApiQuery,
  toCatalogProducts,
  type CatalogProduct,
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

  const request = useAsyncData<CatalogProduct[]>(
    key,
    async ({ signal }) => {
      const response = await useServerApi()<ProductsResponse>(
        '/api/v1/products',
        {
          query: toCatalogApiQuery(query.value, categoryId.value),
          signal: signal as AbortSignal,
        },
      )

      return toCatalogProducts(response.products ?? [])
    },
    {
      default: () => [],
      getCachedData: key => cachedPayloadData<CatalogProduct[]>(key),
    },
  )

  // SSR must block so the first HTML already contains products. Client
  // navigations stay non-blocking, which lets the page render its skeleton and
  // updating state while the next key is fetched.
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
