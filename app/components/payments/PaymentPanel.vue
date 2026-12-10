<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import type { Order, PaymentMethod } from '~/types/models'
import { formatMoney } from '~/utils/money'
import {
  paymentMethodLabel,
  paymentMethodRequiresPhone,
} from '~/utils/payment'
import { isValidPhone, normalizePhone } from '~/utils/phone'

const props = defineProps<{
  order: Order
}>()

const emit = defineEmits<{
  changed: []
}>()

const payment = usePayment(() => props.order.id, {
  onSettled: () => emit('changed'),
})

const method = ref<PaymentMethod | null>(null)
const phone = ref('')
const methodError = ref('')
const phoneError = ref('')

const pendingOrder = computed(() => props.order.status === 'PENDING_PAYMENT')
const sessionExpired = computed(
  () =>
    payment.error.value?.status === 401
    || payment.error.value?.code === 'TOKEN_EXPIRED'
    || payment.error.value?.code === 'UNAUTHORIZED',
)
const showPanel = computed(
  () =>
    Boolean(payment.status.value)
    || Boolean(payment.error.value)
    || Boolean(payment.pollError.value)
    || payment.polling.value
    || payment.initiating.value
    || Boolean(payment.redirectUrl.value),
)
const showForm = computed(
  () =>
    pendingOrder.value
    && !sessionExpired.value
    && !payment.status.value
    && !payment.polling.value
    && !payment.initiating.value,
)
const payLabel = computed(() => {
  if (!method.value) return 'Pay now'
  if (method.value === 'card') return 'Continue to payment'

  return `Send ${paymentMethodLabel(method.value)} request`
})
const canRetry = computed(
  () => payment.canRetry.value && pendingOrder.value,
)

function onMethodChange(value: PaymentMethod) {
  method.value = value
  methodError.value = ''
  phoneError.value = ''
}

function onPhoneChange(value: string) {
  phone.value = value
  phoneError.value = ''
}

function retry() {
  methodError.value = ''
  phoneError.value = ''
  payment.reset()
}

async function submitPayment() {
  methodError.value = ''
  phoneError.value = ''

  if (!method.value) {
    methodError.value = 'Choose a payment method.'
    return
  }

  let normalizedPhone: string | undefined

  if (paymentMethodRequiresPhone(method.value)) {
    if (!isValidPhone(phone.value)) {
      phoneError.value = 'Enter a valid phone number in international format.'
      return
    }

    normalizedPhone = normalizePhone(phone.value)
  }

  await payment.pay(method.value, normalizedPhone)
}

onMounted(payment.loadExisting)
</script>

<template>
  <section class="mt-8 border-t border-line pt-6">
    <div class="flex flex-wrap items-baseline justify-between gap-3">
      <h2 class="text-lg font-semibold tracking-[-0.01em] text-ink">
        Payment
      </h2>
      <p
        v-if="pendingOrder"
        class="text-sm font-medium tabular-nums text-ink"
      >
        {{ formatMoney(props.order.total_minor, props.order.currency) }}
      </p>
    </div>

    <p
      v-if="pendingOrder"
      class="mt-2 text-sm text-ink-muted"
    >
      Pay for order #{{ props.order.order_number }}. Your items stay reserved
      until the payment window closes.
    </p>

    <PaymentStatusPanel
      v-if="showPanel"
      :payment="payment.status.value"
      :initiating="payment.initiating.value"
      :polling="payment.polling.value"
      :paused="payment.paused.value"
      :exhausted="payment.exhausted.value"
      :awaiting-prompt="payment.awaitingPrompt.value"
      :redirect-url="payment.redirectUrl.value"
      :error="payment.error.value"
      :poll-error="payment.pollError.value"
      :can-retry="canRetry"
      :order-id="props.order.id"
      :order-number="props.order.order_number"
      class="mt-4"
      @check="payment.checkNow"
      @retry="retry"
    />

    <form
      v-if="showForm"
      class="mt-4 space-y-4"
      novalidate
      @submit.prevent="submitPayment"
    >
      <PaymentMethodPicker
        :model-value="method"
        :phone="phone"
        :phone-error="phoneError"
        :method-error="methodError"
        :disabled="payment.initiating.value"
        @update:model-value="onMethodChange"
        @update:phone="onPhoneChange"
      />

      <BaseButton
        type="submit"
        size="lg"
        :loading="payment.initiating.value"
      >
        {{ payLabel }}
      </BaseButton>
    </form>

    <BaseAlert
      v-else-if="!showPanel && !pendingOrder"
      tone="info"
      class="mt-4"
    >
      <p v-if="props.order.status === 'CANCELLED'">
        This order was cancelled. No payment is due.
      </p>
      <p v-else-if="props.order.status === 'REFUND_PENDING'">
        A refund is in progress for this order.
      </p>
      <p v-else-if="props.order.status === 'REFUNDED'">
        This order has been refunded.
      </p>
      <p v-else>
        This order is paid. Payment details are not available.
      </p>
    </BaseAlert>
  </section>
</template>
