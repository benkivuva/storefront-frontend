<script setup lang="ts">
import { computed } from 'vue'
import type { PaymentStatus } from '~/types/models'
import type { ApiError } from '~/types/problem'
import { formatDateTime } from '~/utils/date'
import { formatMoney } from '~/utils/money'
import { paymentMethodLabel } from '~/utils/payment'

const props = withDefaults(
  defineProps<{
    payment?: PaymentStatus | null
    initiating: boolean
    polling: boolean
    paused: boolean
    exhausted: boolean
    awaitingPrompt: boolean
    redirectUrl?: string | null
    error?: ApiError | null
    pollError?: ApiError | null
    canRetry: boolean
    orderId: string
    orderNumber: number
  }>(),
  {
    payment: null,
    redirectUrl: null,
    error: null,
    pollError: null,
  },
)

const emit = defineEmits<{
  check: []
  retry: []
}>()

const problem = useProblem()

const status = computed(() => props.payment?.status ?? null)
const pending = computed(
  () =>
    status.value === 'INITIATED'
    || status.value === 'PENDING'
    || (!props.payment && (props.initiating || props.polling)),
)
const sessionExpired = computed(
  () =>
    props.error?.status === 401
    || props.error?.code === 'TOKEN_EXPIRED'
    || props.error?.code === 'UNAUTHORIZED',
)
const errorMessage = computed(() => problem.message(props.error))
const errorSupportId = computed(() => problem.supportId(props.error))
const pollMessage = computed(() => problem.message(props.pollError))
const pollSupportId = computed(() => problem.supportId(props.pollError))
const methodLabel = computed(() =>
  props.payment ? paymentMethodLabel(props.payment.method) : null,
)
const redirectHost = computed(() => {
  if (!props.redirectUrl) return null

  try {
    return new URL(props.redirectUrl).host
  }
  catch {
    return null
  }
})
const waitingTitle = computed(() =>
  props.awaitingPrompt ? 'Check your phone' : 'Waiting for payment',
)
const waitingText = computed(() => {
  if (props.paused) {
    return 'Status checks are paused while this tab is hidden. We resume when you return.'
  }

  if (props.awaitingPrompt) {
    return 'Approve the payment prompt on your phone. We will update this order as soon as the provider answers.'
  }

  return 'We are checking the payment status automatically. This can take a moment.'
})
const signInPath = computed(
  () => `/login?redirect=${encodeURIComponent(`/orders/${props.orderId}`)}`,
)
</script>

<template>
  <div
    class="space-y-4"
    aria-live="polite"
  >
    <div
      v-if="props.payment"
      class="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-surface p-4"
    >
      <div>
        <p class="text-xs font-medium uppercase tracking-[0.08em] text-ink-faint">
          Payment status
        </p>
        <div class="mt-1.5 flex flex-wrap items-center gap-2">
          <PaymentStatusBadge :status="props.payment.status" />
          <span
            v-if="methodLabel"
            class="text-sm text-ink-muted"
          >
            {{ methodLabel }}
          </span>
          <span class="text-sm font-medium tabular-nums text-ink">
            {{ formatMoney(props.payment.amount_minor, props.payment.currency) }}
          </span>
        </div>
      </div>

      <dl class="text-xs text-ink-faint">
        <div>
          <dt class="inline">
            Started
          </dt>
          <dd class="ms-1 inline">
            <time :datetime="props.payment.created_at">
              {{ formatDateTime(props.payment.created_at) }}
            </time>
          </dd>
        </div>
        <div class="mt-1">
          <dt class="inline">
            Updated
          </dt>
          <dd class="ms-1 inline">
            <time :datetime="props.payment.updated_at">
              {{ formatDateTime(props.payment.updated_at) }}
            </time>
          </dd>
        </div>
      </dl>
    </div>

    <BaseAlert
      v-if="props.error"
      tone="danger"
      :title="sessionExpired ? 'Your session expired' : 'We couldn’t start the payment'"
    >
      <p>{{ errorMessage }}</p>
      <p
        v-if="errorSupportId"
        class="mt-1 font-mono text-xs"
      >
        Request ID: {{ errorSupportId }}
      </p>
      <NuxtLink
        v-if="sessionExpired"
        :to="signInPath"
        class="link mt-2 inline-block text-sm"
      >
        Sign in again
      </NuxtLink>
    </BaseAlert>

    <BaseAlert
      v-if="props.pollError"
      tone="danger"
      title="We couldn’t check the payment"
    >
      <p>{{ pollMessage }}</p>
      <p
        v-if="pollSupportId"
        class="mt-1 font-mono text-xs"
      >
        Request ID: {{ pollSupportId }}
      </p>
      <BaseButton
        variant="secondary"
        size="sm"
        class="mt-3"
        @click="emit('check')"
      >
        Check status
      </BaseButton>
    </BaseAlert>

    <BaseAlert
      v-if="props.redirectUrl"
      tone="info"
      title="Continue with payment"
    >
      <p>
        Complete the payment on the provider’s secure page<template v-if="redirectHost">
          at
          <span class="font-medium text-ink">{{ redirectHost }}</span>
        </template>.
        Only continue if you trust this page.
      </p>
      <a
        :href="props.redirectUrl"
        rel="noopener noreferrer"
        class="mt-3 inline-flex h-10 items-center rounded-md bg-primary px-4 text-sm font-medium text-on-primary transition-colors duration-[120ms] hover:bg-primary-hover"
      >
        Continue to secure payment
      </a>
    </BaseAlert>

    <BaseAlert
      v-if="status === 'SUCCEEDED'"
      tone="success"
      title="Payment received"
    >
      <p>This order is paid. We’ll keep you updated as it is fulfilled.</p>
    </BaseAlert>

    <BaseAlert
      v-else-if="status === 'REFUNDED'"
      tone="info"
      title="Payment refunded"
    >
      <p>
        The provider refunded this payment. Refunds can take a few days to
        appear on your statement.
      </p>
    </BaseAlert>

    <BaseAlert
      v-else-if="status === 'ORPHANED'"
      tone="danger"
      title="Payment needs review"
    >
      <p>
        The provider reported a payment that no longer matches this order.
        We have not marked it as paid. Do not pay again; contact support with
        order #{{ props.orderNumber }}.
      </p>
      <NuxtLink
        to="/orders"
        class="link mt-2 inline-block text-sm"
      >
        View all orders
      </NuxtLink>
    </BaseAlert>

    <BaseAlert
      v-else-if="status === 'FAILED'"
      tone="danger"
      title="Payment failed"
    >
      <p>
        {{ props.payment?.failure_reason
          || 'The provider declined this payment. You can try again with another method.' }}
      </p>
      <BaseButton
        v-if="props.canRetry"
        variant="secondary"
        size="sm"
        class="mt-3"
        @click="emit('retry')"
      >
        Try payment again
      </BaseButton>
    </BaseAlert>

    <BaseAlert
      v-else-if="status === 'EXPIRED'"
      tone="warning"
      title="Payment expired"
    >
      <p>
        The payment window closed before this attempt was completed. You can
        try again while the order is still awaiting payment.
      </p>
      <BaseButton
        v-if="props.canRetry"
        variant="secondary"
        size="sm"
        class="mt-3"
        @click="emit('retry')"
      >
        Try payment again
      </BaseButton>
    </BaseAlert>

    <BaseAlert
      v-else-if="props.exhausted"
      tone="warning"
      title="We stopped checking automatically"
    >
      <p>
        We checked several times without a final result. Check the status to
        continue; the payment may still complete at the provider.
      </p>
      <BaseButton
        variant="secondary"
        size="sm"
        class="mt-3"
        @click="emit('check')"
      >
        Check status
      </BaseButton>
    </BaseAlert>

    <BaseAlert
      v-else-if="pending"
      tone="info"
      :title="waitingTitle"
    >
      <p>{{ waitingText }}</p>
      <BaseButton
        v-if="!props.initiating"
        variant="secondary"
        size="sm"
        class="mt-3"
        @click="emit('check')"
      >
        Check status
      </BaseButton>
    </BaseAlert>
  </div>
</template>
