<script setup lang="ts">
import { computed, onMounted, ref, shallowRef, watch } from 'vue'
import type { Order, OrdersResponse } from '~/types/models'
import type { ApiError } from '~/types/problem'
import { asApiError } from '~/utils/problem'
import { paginateOrders } from '~/utils/orders'

definePageMeta({ middleware: 'auth' })

useSeoMeta({
  title: 'Orders',
  description: 'Your Storefront order history.',
})

useHead({
  meta: [{ name: 'robots', content: 'noindex' }],
})

const auth = useAuthStore()
const problem = useProblem()

const orders = ref<Order[]>([])
const loading = ref(true)
const loaded = ref(false)
const error = shallowRef<ApiError | null>(null)
const page = ref(1)

const showSkeleton = computed(
  () =>
    !auth.restored
    || auth.isRestoring
    || (loading.value && !loaded.value),
)
const pagination = computed(() => paginateOrders(orders.value, page.value))
const errorMessage = computed(() => problem.message(error.value))
const errorSupportId = computed(() => problem.supportId(error.value))
const errorRetryable = computed(() => problem.retryable(error.value))

watch(orders, () => {
  if (page.value > pagination.value.pageCount) {
    page.value = pagination.value.pageCount
  }
})

function previousPage() {
  if (pagination.value.page > 1) page.value = pagination.value.page - 1
}

function nextPage() {
  if (pagination.value.page < pagination.value.pageCount) {
    page.value = pagination.value.page + 1
  }
}

async function load() {
  loading.value = true
  error.value = null

  try {
    await auth.restore()
    if (!auth.isAuthenticated) return

    const response = await useApi().request<OrdersResponse>('/api/v1/orders')
    orders.value = response.orders ?? []
    loaded.value = true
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
  <section class="mx-auto w-full max-w-[840px] px-4 py-8 sm:px-6 sm:py-12">
    <header>
      <p class="text-xs font-medium uppercase tracking-[0.08em] text-ink-faint">
        Orders
      </p>
      <h1 class="mt-1 text-3xl font-semibold tracking-[-0.02em] text-ink">
        Your orders
      </h1>
      <p class="mt-2 text-md text-ink-muted">
        Track payment and fulfillment from one place.
      </p>
    </header>

    <div
      v-if="showSkeleton"
      class="mt-8 space-y-3"
    >
      <BaseSkeleton
        v-for="item in 3"
        :key="item"
        height="6rem"
        rounded="lg"
        label="Loading orders"
      />
    </div>

    <div
      v-else-if="error && orders.length === 0"
      class="mt-8"
    >
      <BaseErrorState
        title="We couldn’t load your orders"
        :message="errorMessage"
        :support-id="errorSupportId"
        :retryable="errorRetryable"
        :retrying="loading"
        @retry="load"
      />
    </div>

    <BaseEmptyState
      v-else-if="loaded && orders.length === 0"
      title="No orders yet"
      description="When you place an order, it will appear here with its payment and delivery status."
      class="mt-8"
    >
      <template #actions>
        <NuxtLink
          to="/products"
          class="inline-flex h-10 items-center rounded-md bg-primary px-4 text-sm font-medium text-on-primary transition-colors duration-[120ms] hover:bg-primary-hover"
        >
          Browse products
        </NuxtLink>
      </template>
    </BaseEmptyState>

    <template v-else>
      <BaseAlert
        v-if="error && orders.length > 0"
        tone="warning"
        title="We couldn’t refresh your orders"
        class="mt-6"
      >
        <p>{{ errorMessage }}</p>
        <BaseButton
          variant="secondary"
          size="sm"
          class="mt-3"
          :loading="loading"
          @click="load"
        >
          Try again
        </BaseButton>
      </BaseAlert>

      <ul class="mt-6 space-y-3">
        <OrderListItem
          v-for="order in pagination.items"
          :key="order.id"
          :order="order"
        />
      </ul>

      <nav
        v-if="pagination.pageCount > 1"
        aria-label="Order pages"
        class="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4"
      >
        <p class="text-xs text-ink-faint">
          Showing {{ pagination.from }}–{{ pagination.to }} of
          {{ pagination.total }} orders
        </p>

        <div class="flex items-center gap-2">
          <BaseButton
            variant="secondary"
            size="sm"
            :disabled="pagination.page === 1"
            @click="previousPage"
          >
            Previous
          </BaseButton>
          <span class="text-xs font-medium text-ink-muted">
            Page {{ pagination.page }} of {{ pagination.pageCount }}
          </span>
          <BaseButton
            variant="secondary"
            size="sm"
            :disabled="pagination.page === pagination.pageCount"
            @click="nextPage"
          >
            Next
          </BaseButton>
        </div>
      </nav>
    </template>
  </section>
</template>
