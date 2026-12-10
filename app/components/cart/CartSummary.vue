<script setup lang="ts">
import { formatMoney } from '~/utils/money'

const props = withDefaults(
  defineProps<{
    subtotalMinor: number
    deliveryMinor: number
    totalMinor: number
    currency: string
    totalLabel?: string
  }>(),
  { totalLabel: 'Estimated total' },
)
</script>

<template>
  <div class="rounded-lg border border-line bg-surface p-5">
    <h2 class="text-sm font-semibold text-ink">
      Order summary
    </h2>

    <dl class="mt-4 space-y-3 text-sm">
      <div class="flex items-center justify-between gap-4">
        <dt class="text-ink-muted">
          Subtotal
        </dt>
        <dd class="tabular-nums text-ink">
          {{ formatMoney(props.subtotalMinor, props.currency) }}
        </dd>
      </div>

      <div class="flex items-center justify-between gap-4">
        <dt class="text-ink-muted">
          Delivery
        </dt>
        <dd class="tabular-nums text-ink">
          {{ formatMoney(props.deliveryMinor, props.currency) }}
        </dd>
      </div>

      <div class="flex items-center justify-between gap-4 border-t border-line pt-3">
        <dt class="text-sm font-semibold text-ink">
          {{ props.totalLabel }}
        </dt>
        <dd class="text-lg font-semibold tabular-nums text-ink">
          {{ formatMoney(props.totalMinor, props.currency) }}
        </dd>
      </div>
    </dl>

    <p class="mt-3 text-xs text-ink-faint">
      Prices include VAT. Delivery is a flat
      {{ formatMoney(props.deliveryMinor, props.currency) }}.
    </p>

    <div
      v-if="$slots.actions"
      class="mt-5"
    >
      <slot name="actions" />
    </div>
  </div>
</template>
