<script setup lang="ts">
import { computed } from 'vue'
import type { CatalogProduct } from '~/utils/catalog'
import { formatMoney } from '~/utils/money'
import { highlightSegments } from '~/utils/search'

const props = defineProps<{
  product: CatalogProduct
  categoryName?: string
  highlight?: string
}>()

const nameSegments = computed(() =>
  highlightSegments(props.product.name, props.highlight ?? ''),
)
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
          <template
            v-for="(segment, index) in nameSegments"
            :key="index"
          >
            <mark
              v-if="segment.match"
              class="rounded-sm bg-surface-hover px-0.5 font-semibold text-ink"
            >{{ segment.text }}</mark>
            <template v-else>{{ segment.text }}</template>
          </template>
        </h2>

        <p class="mt-2 text-md font-medium tabular-nums text-ink">
          {{ formatMoney(props.product.price_minor, props.product.currency) }}
        </p>
      </div>
    </NuxtLink>
  </article>
</template>
