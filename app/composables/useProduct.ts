import { computed, type Ref } from 'vue'
import type { Product } from '~/types/models'
import { cachedPayloadData } from '~/utils/async-data'

export function useProduct(id: Ref<string>) {
  const key = computed(() => `catalog:product:${id.value}`)

  return useAsyncData<Product>(
    key,
    async ({ signal }) => {
      return await useServerApi()<Product>(`/api/v1/products/${id.value}`, {
        signal: signal as AbortSignal,
      })
    },
    {
      getCachedData: key => cachedPayloadData<Product>(key),
    },
  )
}
