<script setup lang="ts">
import type { Product } from '~/types/models'
import { formatMoney } from '~/utils/money'

const props = defineProps<{
  product: Product
  categoryName?: string
}>()
</script>

<template>
  <article class="group flex flex-col">
    <NuxtLink
      :to="`/products/${props.product.id}`"
      class="flex flex-1 flex-col rounded-lg"
    >
      <ProductMedia
        :sku="props.product.sku"
        :name="props.product.name"
      />

      <div class="flex flex-1 flex-col pt-3">
        <p
          v-if="props.categoryName"
          class="text-xs text-ink-faint"
        >
          {{ props.categoryName }}
        </p>

        <h2
          class="mt-1 line-clamp-2 min-h-[2.8em] text-sm font-medium leading-[1.4] text-ink group-hover:underline"
        >
          {{ props.product.name }}
        </h2>

        <p class="mt-2 text-md font-medium tabular-nums text-ink">
          {{ formatMoney(props.product.price_minor, props.product.currency) }}
        </p>
      </div>
    </NuxtLink>
  </article>
</template>
