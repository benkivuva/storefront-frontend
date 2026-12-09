import { onScopeDispose, ref, watch, type Ref } from 'vue'
import type { Product, ProductsResponse } from '~/types/models'

export const PRODUCT_SEARCH_LIMIT = 5

export type ProductSearchStatus = 'idle' | 'loading' | 'success' | 'error'

/**
 * Typeahead data for the catalog search input. The term is debounced so a
 * burst of keystrokes produces one request, and each request aborts the
 * previous one to keep a slow response from replacing fresher results.
 */
export function useProductSearch(term: Ref<string>, delay = 300) {
  const debouncedTerm = useDebouncedValue(term, delay)
  const results = ref<Product[]>([])
  const status = ref<ProductSearchStatus>('idle')

  let controller: AbortController | null = null

  watch(debouncedTerm, async (value) => {
    const q = value.trim()

    controller?.abort()
    controller = null

    if (!q) {
      results.value = []
      status.value = 'idle'
      return
    }

    const current = new AbortController()
    controller = current
    results.value = []
    status.value = 'loading'

    try {
      const response = await useServerApi()<ProductsResponse>(
        '/api/v1/products',
        {
          query: { q, limit: PRODUCT_SEARCH_LIMIT },
          signal: current.signal,
        },
      )

      if (current.signal.aborted) return

      results.value = (response.products ?? []).slice(0, PRODUCT_SEARCH_LIMIT)
      status.value = 'success'
    }
    catch {
      if (current.signal.aborted) return

      results.value = []
      status.value = 'error'
    }
  })

  onScopeDispose(() => controller?.abort())

  return { results, status, debouncedTerm }
}
