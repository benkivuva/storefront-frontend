<script setup lang="ts">
import { computed } from 'vue'
import type { Order } from '~/types/models'
import { formatDateTime } from '~/utils/date'
import { formatMoney } from '~/utils/money'
import { isPayableOrder, orderItemCount } from '~/utils/orders'

const props = defineProps<{
  order: Order
}>()

const itemCount = computed(() => orderItemCount(props.order))
const payable = computed(() => isPayableOrder(props.order))
const actionLabel = computed(() => (payable.value ? 'Pay now' : 'View order'))
</script>

<template>
  <li
    class="rounded-lg border border-line bg-surface p-4 sm:grid sm:grid-cols-[minmax(0,1.3fr)_auto_minmax(0,0.7fr)] sm:items-center sm:gap-4"
  >
    <div class="min-w-0">
      <NuxtLink
        :to="`/orders/${props.order.id}`"
        :aria-label="`Order #${props.order.order_number}`"
        class="font-mono text-md font-semibold tracking-[-0.01em] text-ink underline-offset-2 hover:underline"
      >
        #{{ props.order.order_number }}
      </NuxtLink>
      <p class="mt-1 text-xs text-ink-faint">
        <time :datetime="props.order.created_at">
          {{ formatDateTime(props.order.created_at) }}
        </time>
        · {{ itemCount }} {{ itemCount === 1 ? 'item' : 'items' }}
      </p>
    </div>

    <div class="mt-3 sm:mt-0">
      <OrderStatusBadge :status="props.order.status" />
    </div>

    <div
      class="mt-3 flex items-center justify-between gap-3 sm:mt-0 sm:flex-col sm:items-end"
    >
      <p class="text-sm font-semibold tabular-nums text-ink">
        {{ formatMoney(props.order.total_minor, props.order.currency) }}
      </p>
      <NuxtLink
        :to="`/orders/${props.order.id}`"
        class="link text-sm"
      >
        {{ actionLabel }}
      </NuxtLink>
    </div>
  </li>
</template>
