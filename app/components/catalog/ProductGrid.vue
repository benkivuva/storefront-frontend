<script setup lang="ts">
import { computed } from 'vue'
import type { Category } from '~/types/models'
import type { CatalogProduct } from '~/utils/catalog'

const props = withDefaults(
  defineProps<{
    products: CatalogProduct[]
    categories?: Category[]
    highlight?: string
  }>(),
  { categories: () => [], highlight: '' },
)

const categoryNames = computed(
  () => new Map(props.categories.map(category => [category.id, category.name])),
)

function categoryName(product: CatalogProduct): string | undefined {
  return product.category_id
    ? categoryNames.value.get(product.category_id)
    : undefined
}
</script>

<template>
  <ul
    role="list"
    class="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5"
  >
    <li
      v-for="product in props.products"
      :key="product.id"
    >
      <ProductCard
        :product="product"
        :category-name="categoryName(product)"
        :highlight="props.highlight"
      />
    </li>
  </ul>
</template>
