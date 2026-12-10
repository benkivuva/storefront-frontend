<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import type { CreateAddressRequest } from '~/types/models'
import { formatMoney } from '~/utils/money'
import { asApiError } from '~/utils/problem'

definePageMeta({ middleware: 'auth' })

useSeoMeta({
  title: 'Checkout',
  description: 'Confirm delivery and place your Storefront order.',
})

useHead({
  meta: [{ name: 'robots', content: 'noindex' }],
})

const auth = useAuthStore()
const cart = useCartStore()
const problem = useProblem()
const checkout = useCheckout()

const addressDialogOpen = ref(false)
const creatingAddress = ref(false)
const addressError = ref('')

const showSkeleton = computed(
  () =>
    !auth.restored
    || auth.isRestoring
    || (checkout.loading.value && !cart.isLoaded),
)

const loadFailed = computed(
  () => Boolean(checkout.error.value) && !cart.isLoaded && cart.isEmpty,
)

const checkoutErrorCode = computed(() => checkout.error.value?.code ?? '')
const checkoutErrorMessage = computed(() => problem.message(checkout.error.value))
const checkoutErrorSupportId = computed(() =>
  problem.supportId(checkout.error.value),
)
const checkoutErrorRetryable = computed(() =>
  problem.retryable(checkout.error.value),
)

const showGenericError = computed(
  () =>
    Boolean(checkout.error.value)
    && !loadFailed.value
    && !['PRICE_CHANGED', 'INSUFFICIENT_STOCK', 'EMPTY_CART'].includes(
      checkoutErrorCode.value,
    ),
)

const placeLabel = computed(() =>
  checkout.priceChanged.value ? 'Confirm new total' : 'Place order',
)

async function createAddress(payload: CreateAddressRequest) {
  if (creatingAddress.value) return

  creatingAddress.value = true
  addressError.value = ''

  try {
    await checkout.createAddress(payload)
    addressDialogOpen.value = false
  }
  catch (caught) {
    addressError.value = problem.message(asApiError(caught))
  }
  finally {
    creatingAddress.value = false
  }
}

function openAddressDialog() {
  addressError.value = ''
  addressDialogOpen.value = true
}

function closeAddressDialog() {
  addressDialogOpen.value = false
  addressError.value = ''
}

async function placeOrder() {
  await checkout.placeOrder()
}

onMounted(checkout.load)
</script>

<template>
  <section class="mx-auto w-full max-w-[640px] px-4 py-8 sm:px-6 sm:py-12">
    <header>
      <p class="text-xs font-medium uppercase tracking-[0.08em] text-ink-faint">
        Checkout
      </p>
      <h1 class="mt-1 text-3xl font-semibold tracking-[-0.02em] text-ink">
        Review and place your order
      </h1>
      <p class="mt-2 text-md text-ink-muted">
        Confirm your items and delivery address. Payment is the next step.
      </p>
    </header>

    <div
      v-if="showSkeleton"
      class="mt-8 space-y-6"
    >
      <div class="grid gap-3 sm:grid-cols-3">
        <BaseSkeleton
          v-for="step in 3"
          :key="step"
          height="4.5rem"
          rounded="lg"
          label="Loading checkout"
        />
      </div>
      <BaseSkeleton
        :lines="4"
        height="0.875rem"
        width="100%"
        label="Loading checkout summary"
      />
    </div>

    <div
      v-else-if="loadFailed"
      class="mt-8"
    >
      <BaseErrorState
        title="We couldn’t load checkout"
        :message="checkoutErrorMessage"
        :support-id="checkoutErrorSupportId"
        :retryable="checkoutErrorRetryable"
        :retrying="checkout.loading.value"
        @retry="checkout.load"
      />
    </div>

    <BaseEmptyState
      v-else-if="cart.isLoaded && cart.isEmpty"
      title="Your cart is empty"
      description="Add a product before starting checkout."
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
      <CheckoutProgress
        :has-address="Boolean(checkout.selectedAddressId.value)"
        class="mt-8"
      />

      <BaseAlert
        v-if="checkout.priceChanged.value"
        tone="warning"
        title="Prices changed"
        class="mt-6"
      >
        <p>
          The cart total changed while you were reviewing it. The new total is
          <strong class="font-semibold tabular-nums text-ink">
            {{ formatMoney(cart.totalMinor, cart.currency) }}
          </strong>.
          Confirm the updated total to place the order.
        </p>
        <p
          v-if="checkout.previousTotalMinor.value !== null"
          class="mt-1 text-xs text-ink-muted"
        >
          Previous total:
          {{ formatMoney(checkout.previousTotalMinor.value, cart.currency) }}
        </p>
      </BaseAlert>

      <BaseAlert
        v-if="checkoutErrorCode === 'INSUFFICIENT_STOCK'"
        tone="danger"
        title="Some items are unavailable"
        class="mt-6"
      >
        <p>{{ checkoutErrorMessage }}</p>
        <NuxtLink
          to="/cart"
          class="link mt-2 inline-block text-sm"
        >
          Review your cart
        </NuxtLink>
      </BaseAlert>

      <BaseAlert
        v-if="showGenericError"
        tone="danger"
        title="We couldn’t place your order"
        class="mt-6"
      >
        <p>{{ checkoutErrorMessage }}</p>
        <p
          v-if="checkoutErrorSupportId"
          class="mt-1 font-mono text-xs"
        >
          Request ID: {{ checkoutErrorSupportId }}
        </p>
      </BaseAlert>

      <BaseAlert
        v-if="checkout.addressesError.value"
        tone="danger"
        title="We couldn’t load your addresses"
        class="mt-6"
      >
        <p>{{ problem.message(checkout.addressesError.value) }}</p>
        <BaseButton
          variant="secondary"
          size="sm"
          class="mt-3"
          @click="checkout.load"
        >
          Try again
        </BaseButton>
      </BaseAlert>

      <section class="mt-8 border-t border-line pt-6">
        <div class="flex items-center justify-between gap-3">
          <h2 class="text-lg font-semibold tracking-[-0.01em] text-ink">
            Items
          </h2>
          <NuxtLink
            to="/cart"
            class="link text-sm"
          >
            Edit cart
          </NuxtLink>
        </div>

        <ul class="mt-3 divide-y divide-line border-y border-line">
          <li
            v-for="item in cart.items"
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
                {{ formatMoney(item.unit_price_minor, item.currency) }}
              </p>
            </div>

            <p class="text-sm font-medium tabular-nums text-ink">
              {{ formatMoney(item.subtotal_minor, item.currency) }}
            </p>
          </li>
        </ul>
      </section>

      <section class="mt-8 border-t border-line pt-6">
        <AddressPicker
          :addresses="checkout.addresses.value"
          :model-value="checkout.selectedAddressId.value"
          :limit-reached="checkout.addressLimitReached.value"
          :disabled="checkout.placing.value"
          @update:model-value="checkout.selectAddress"
          @add="openAddressDialog"
        />
      </section>

      <section class="mt-8 border-t border-line pt-6">
        <h2 class="text-lg font-semibold tracking-[-0.01em] text-ink">
          Payment
        </h2>
        <p class="mt-2 text-sm text-ink-muted">
          After you place the order, you will choose card or mobile money and
          complete payment. Your items are reserved while payment is pending.
        </p>
      </section>

      <CartSummary
        :subtotal-minor="cart.subtotalMinor"
        :delivery-minor="cart.deliveryFeeMinor"
        :total-minor="cart.totalMinor"
        :currency="cart.currency"
        total-label="Total to confirm"
        class="mt-8"
      >
        <template #actions>
          <BaseButton
            block
            size="lg"
            :loading="checkout.placing.value"
            :disabled="!checkout.canPlaceOrder.value"
            @click="placeOrder"
          >
            {{ placeLabel }}
          </BaseButton>

          <p
            v-if="!checkout.selectedAddressId.value"
            class="mt-3 text-center text-xs text-ink-faint"
          >
            Add a delivery address to continue.
          </p>
        </template>
      </CartSummary>
    </template>

    <BaseDialog
      v-model:open="addressDialogOpen"
      title="Add a delivery address"
      description="We use this address for this order and future deliveries."
      size="md"
    >
      <AddressForm
        :submitting="creatingAddress"
        :server-error="addressError"
        @submit="createAddress"
        @cancel="closeAddressDialog"
      />
    </BaseDialog>
  </section>
</template>
