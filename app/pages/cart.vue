<script setup lang="ts">
import { computed, onMounted, shallowRef } from 'vue'
import type { ApiError } from '~/types/problem'
import { formatMoney } from '~/utils/money'
import { asApiError } from '~/utils/problem'

definePageMeta({ middleware: 'auth' })

useSeoMeta({
  title: 'Cart',
  description: 'Review the items in your Storefront cart.',
})

useHead({
  meta: [{ name: 'robots', content: 'noindex' }],
})

const auth = useAuthStore()
const cart = useCartStore()
const problem = useProblem()

const loadError = shallowRef<ApiError | null>(null)

const showSkeleton = computed(
  () =>
    !auth.restored
    || auth.isRestoring
    || (cart.isBusy && cart.isEmpty && !loadError.value),
)

const errorMessage = computed(() => problem.message(loadError.value))
const errorSupportId = computed(() => problem.supportId(loadError.value))
const errorRetryable = computed(() => problem.retryable(loadError.value))

async function load() {
  loadError.value = null

  try {
    await auth.restore()

    if (!auth.isAuthenticated) return
    await cart.fetchCart(true)
  }
  catch (caught) {
    loadError.value = asApiError(caught)
  }
}

onMounted(load)
</script>

<template>
  <section class="mx-auto w-full max-w-[1000px] px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
    <header class="flex flex-wrap items-end justify-between gap-3">
      <div>
        <p class="text-xs font-medium uppercase tracking-[0.08em] text-ink-faint">
          Cart
        </p>
        <h1 class="mt-1 text-3xl font-semibold tracking-[-0.02em] text-ink">
          Your cart
        </h1>
      </div>

      <p
        v-if="cart.isLoaded && !cart.isEmpty"
        class="text-sm text-ink-muted"
      >
        {{ cart.itemCount }} {{ cart.itemCount === 1 ? 'item' : 'items' }}
      </p>
    </header>

    <div
      v-if="showSkeleton"
      class="mt-8 grid gap-8 md:grid-cols-[minmax(0,1fr)_320px]"
    >
      <div>
        <BaseSkeleton
          v-for="line in 2"
          :key="line"
          :lines="3"
          height="0.875rem"
          width="70%"
          class="mb-8"
          label="Loading cart"
        />
      </div>
      <div class="rounded-lg border border-line bg-surface p-5">
        <BaseSkeleton
          :lines="4"
          height="0.875rem"
          width="100%"
          label="Loading order summary"
        />
      </div>
    </div>

    <div
      v-else-if="loadError && cart.isEmpty"
      class="mt-8"
    >
      <BaseErrorState
        title="We couldn’t load your cart"
        :message="errorMessage"
        :support-id="errorSupportId"
        :retryable="errorRetryable"
        :retrying="cart.isBusy"
        @retry="load"
      />
    </div>

    <BaseEmptyState
      v-else-if="cart.isEmpty"
      title="Your cart is empty"
      description="Browse the catalog and add a product to get started."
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
        v-if="cart.lastError"
        tone="danger"
        title="We couldn’t update your cart"
        class="mt-6"
      >
        <p>{{ problem.message(cart.lastError) }}</p>
        <p
          v-if="problem.supportId(cart.lastError)"
          class="mt-1 font-mono text-xs"
        >
          Request ID: {{ problem.supportId(cart.lastError) }}
        </p>
      </BaseAlert>

      <div class="mt-8 grid gap-8 md:grid-cols-[minmax(0,1fr)_320px] md:items-start">
        <ul class="divide-y divide-line border-y border-line">
          <CartLine
            v-for="item in cart.items"
            :key="item.product_id"
            :item="item"
            :pending="cart.isPending(item.product_id)"
            @increment="void cart.increment(item.product_id)"
            @decrement="void cart.decrement(item.product_id)"
            @remove="void cart.remove(item.product_id)"
          />
        </ul>

        <CartSummary
          :subtotal-minor="cart.subtotalMinor"
          :delivery-minor="cart.deliveryFeeMinor"
          :total-minor="cart.totalMinor"
          :currency="cart.currency"
          class="md:sticky md:top-20"
        >
          <template #actions>
            <NuxtLink
              to="/checkout"
              class="inline-flex h-10 w-full items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-on-primary transition-colors duration-[120ms] hover:bg-primary-hover"
            >
              Proceed to checkout
            </NuxtLink>

            <p class="mt-3 text-center text-xs text-ink-faint">
              You will confirm delivery and place the order next.
            </p>
          </template>
        </CartSummary>
      </div>

      <p class="mt-6 text-sm text-ink-muted">
        Delivery is a flat {{ formatMoney(cart.deliveryFeeMinor, cart.currency) }}
        and is included in the estimated total.
      </p>
    </template>
  </section>
</template>
