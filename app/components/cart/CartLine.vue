<script setup lang="ts">
import type { CartItem } from '~/types/models'
import { formatMoney } from '~/utils/money'

const props = defineProps<{
  item: CartItem
  pending?: boolean
}>()

const emit = defineEmits<{
  increment: []
  decrement: []
  remove: []
}>()
</script>

<template>
  <li
    class="flex gap-4 py-5"
    :aria-busy="props.pending || undefined"
  >
    <ProductMedia
      :sku="props.item.sku"
      :name="props.item.product_name"
      size="thumb"
      class="w-16 shrink-0"
    />

    <div class="min-w-0 flex-1">
      <div class="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
        <div class="min-w-0">
          <NuxtLink
            :to="`/products/${props.item.product_id}`"
            class="text-md font-medium text-ink hover:underline"
          >
            {{ props.item.product_name }}
          </NuxtLink>
          <p class="mt-1 font-mono text-2xs uppercase tracking-[0.12em] text-ink-faint">
            {{ props.item.sku }}
          </p>
          <p class="mt-1 text-sm tabular-nums text-ink-muted">
            {{ formatMoney(props.item.unit_price_minor, props.item.currency) }} each
          </p>
        </div>

        <p class="text-md font-medium tabular-nums text-ink">
          {{ formatMoney(props.item.subtotal_minor, props.item.currency) }}
        </p>
      </div>

      <div class="mt-3 flex flex-wrap items-center gap-3">
        <QuantityStepper
          :quantity="props.item.quantity"
          :label="props.item.product_name"
          :pending="props.pending"
          @increment="emit('increment')"
          @decrement="emit('decrement')"
        />

        <button
          type="button"
          class="inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-xs font-medium text-ink-muted transition-colors duration-[120ms] hover:bg-danger-surface hover:text-danger disabled:cursor-not-allowed disabled:opacity-50"
          :disabled="props.pending"
          :aria-label="`Remove ${props.item.product_name} from cart`"
          @click="emit('remove')"
        >
          <BaseIcon
            name="trash"
            :size="14"
          />
          Remove
        </button>
      </div>
    </div>
  </li>
</template>
