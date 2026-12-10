<script setup lang="ts">
import { computed, onMounted, ref, shallowRef } from 'vue'
import type { Order } from '~/types/models'
import type { ApiError } from '~/types/problem'
import { isUuid } from '~/utils/catalog'
import { formatDateTime } from '~/utils/date'
import { formatMoney } from '~/utils/money'
import { asApiError } from '~/utils/problem'
import { includedVatNote, orderStatusLabel, orderStatusTone } from '~/utils/status'

definePageMeta({ middleware: 'auth' })

const route = useRoute()
const auth = useAuthStore()
const problem = useProblem()

const id = computed(() => {
  const value = route.params.id
  return Array.isArray(value) ? (value[0] ?? '') : (value ?? '')
})

if (!isUuid(id.value)) {
  throw createError({
    statusCode: 404,
    statusMessage: 'Order not found',
    fatal: true,
  })
}

useSeoMeta({
  title: 'Order',
  description: 'Your Storefront order.',
})

useHead({
  meta: [{ name: 'robots', content: 'noindex' }],
})

const order = ref<Order | null>(null)
const loading = ref(true)
const error = shallowRef<ApiError | null>(null)

const showSkeleton = computed(
  () => !auth.restored || auth.isRestoring || (loading.value && !order.value),
)
const errorMessage = computed(() => problem.message(error.value))
const errorSupportId = computed(() => problem.supportId(error.value))
const errorRetryable = computed(() => problem.retryable(error.value))

async function load() {
  loading.value = true
  error.value = null

  try {
    await auth.restore()
    if (!auth.isAuthenticated) return

    order.value = await useApi().request<Order>(`/api/v1/orders/${id.value}`)
  }
  catch (caught) {
    error.value = asApiError(caught)
  }
  finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<template>
  <section class="mx-auto w-full max-w-[640px] px-4 py-8 sm:px-6 sm:py-12">
    <div
      v-if="showSkeleton"
      class="space-y-6"
    >
      <BaseSkeleton
        height="2rem"
        width="14rem"
        label="Loading order"
      />
      <BaseSkeleton
        :lines="4"
        height="0.875rem"
        width="100%"
        label="Loading order details"
      />
    </div>

    <div
      v-else-if="error && !order"
      class="mt-2"
    >
      <BaseErrorState
        title="We couldn’t load this order"
        :message="errorMessage"
        :support-id="errorSupportId"
        :retryable="errorRetryable"
        :retrying="loading"
        @retry="load"
      />
    </div>

    <template v-else-if="order">
      <header>
        <p class="text-xs font-medium uppercase tracking-[0.08em] text-ink-faint">
          Order
        </p>
        <div class="mt-1 flex flex-wrap items-center gap-3">
          <h1 class="font-mono text-3xl font-semibold tracking-[-0.02em] text-ink">
            #{{ order.order_number }}
          </h1>
          <BaseBadge :tone="orderStatusTone(order.status)">
            {{ orderStatusLabel(order.status) }}
          </BaseBadge>
        </div>
        <p class="mt-2 text-md text-ink-muted">
          Placed <time :datetime="order.created_at">{{ formatDateTime(order.created_at) }}</time>.
        </p>
      </header>

      <BaseAlert
        tone="info"
        title="Payment is the next step"
        class="mt-6"
      >
        <p>
          Your items are reserved until
          <time :datetime="order.payment_expires_at">{{ formatDateTime(order.payment_expires_at) }}</time>.
          Payment for this order has not been started.
        </p>
      </BaseAlert>

      <section class="mt-8 border-t border-line pt-6">
        <h2 class="text-lg font-semibold tracking-[-0.01em] text-ink">
          Items
        </h2>

        <ul class="mt-3 divide-y divide-line border-y border-line">
          <li
            v-for="item in order.items"
            :key="item.product_id"
            class="flex items-center gap-3 py-3"
          >
            <ProductMedia
              :sku="item.sku"
              :name="item.product_name"
              size="thumb"
              class="w-12 shrink-0"
            />

            <div class="min-w-0 flex-1">
              <p class="truncate text-sm font-medium text-ink">
                {{ item.product_name }}
              </p>
              <p class="mt-0.5 text-xs text-ink-faint">
                {{ item.quantity }} ×
                {{ formatMoney(item.unit_price_minor, order.currency) }}
              </p>
            </div>

            <p class="text-sm font-medium tabular-nums text-ink">
              {{ formatMoney(item.line_gross_minor, order.currency) }}
            </p>
          </li>
        </ul>
      </section>

      <dl class="mt-6 space-y-3 text-sm">
        <div class="flex items-center justify-between gap-4">
          <dt class="text-ink-muted">
            Subtotal
          </dt>
          <dd class="tabular-nums text-ink">
            {{ formatMoney(order.subtotal_minor, order.currency) }}
          </dd>
        </div>

        <div class="flex items-center justify-between gap-4">
          <dt class="text-ink-muted">
            Delivery
          </dt>
          <dd class="tabular-nums text-ink">
            {{ formatMoney(order.delivery_fee_minor, order.currency) }}
          </dd>
        </div>

        <div class="flex items-center justify-between gap-4 border-t border-line pt-3">
          <dt class="text-sm font-semibold text-ink">
            Total
          </dt>
          <dd class="text-lg font-semibold tabular-nums text-ink">
            {{ formatMoney(order.total_minor, order.currency) }}
          </dd>
        </div>
      </dl>

      <p class="mt-2 text-xs text-ink-faint">
        {{ includedVatNote(order.tax_minor, order.currency) }}
      </p>

      <div class="mt-8 flex flex-wrap items-center gap-4 border-t border-line pt-6">
        <NuxtLink
          to="/products"
          class="link text-sm"
        >
          Continue shopping
        </NuxtLink>
        <NuxtLink
          to="/cart"
          class="link text-sm"
        >
          View cart
        </NuxtLink>
      </div>
    </template>
  </section>
</template>
