import { computed, onUnmounted, ref, shallowRef } from 'vue'
import type {
  InitiatePaymentResponse,
  NextAction,
  PaymentMethod,
  PaymentStatus,
} from '~/types/models'
import { ApiError } from '~/types/problem'
import { toApiError } from '~/utils/problem'
import { retryRequestInProgress } from '~/utils/idempotency'
import {
  MAX_PAYMENT_POLLS,
  isTerminalPaymentStatus,
  paymentFingerprint,
  paymentIntent,
  paymentPollDelay,
  safePaymentRedirectUrl,
} from '~/utils/payment'

export interface UsePaymentOptions {
  /** Called after a terminal payment state so the page can refresh the order. */
  onSettled?: () => void | Promise<void>
}

function isHidden(): boolean {
  return (
    typeof document !== 'undefined'
    && document.visibilityState === 'hidden'
  )
}

function shouldRetireKey(apiError: ApiError): boolean {
  if (apiError.code === 'REQUEST_IN_PROGRESS') return false
  if (apiError.code === 'PROVIDER_UNAVAILABLE') return false
  if (apiError.status === 401 || apiError.status === 429) return false
  if (apiError.code === 'PROVIDER_REJECTED') return true

  return apiError.status >= 400 && apiError.status < 500
}

/**
 * Own one payment attempt lifecycle for an order: idempotent initiation,
 * bounded polling, visibility pause, and manual retries. A payment is never
 * reported as successful unless the provider says `SUCCEEDED`.
 */
export function usePayment(
  orderId: () => string,
  options: UsePaymentOptions = {},
) {
  const status = shallowRef<PaymentStatus | null>(null)
  const initiation = shallowRef<InitiatePaymentResponse | null>(null)
  const redirectUrl = ref<string | null>(null)
  const initiating = ref(false)
  const polling = ref(false)
  const paused = ref(false)
  const exhausted = ref(false)
  const error = shallowRef<ApiError | null>(null)
  const pollError = shallowRef<ApiError | null>(null)

  let fingerprint = paymentFingerprint(orderId(), 'card')
  let timer: ReturnType<typeof setTimeout> | null = null
  let stopped = true
  let cycle = 0
  let visibilityBound = false
  let attempts = 0

  const idempotency = useIdempotency(
    paymentIntent(orderId()),
    () => fingerprint,
  )

  const terminal = computed(
    () =>
      status.value !== null
      && isTerminalPaymentStatus(status.value.status),
  )
  const canRetry = computed(
    () =>
      status.value?.status === 'FAILED'
      || status.value?.status === 'EXPIRED',
  )
  const awaitingPrompt = computed(
    () =>
      initiation.value?.next_action.type === 'await_prompt'
      || status.value?.next_action.type === 'await_prompt',
  )

  function clearTimer(): void {
    if (timer !== null) {
      clearTimeout(timer)
      timer = null
    }
  }

  function stop(): void {
    stopped = true
    clearTimer()
    polling.value = false
    paused.value = false
    cycle += 1
  }

  async function notifySettled(): Promise<void> {
    try {
      await options.onSettled?.()
    }
    catch {
      // A failed refresh must not turn a completed payment into an error.
    }
  }

  function applyNextAction(action: NextAction | undefined): void {
    if (!action || action.type !== 'redirect') {
      redirectUrl.value = null
      return
    }

    const safeUrl = safePaymentRedirectUrl(action.url)
    redirectUrl.value = safeUrl

    if (!safeUrl) {
      error.value = new ApiError(
        {
          type: 'about:blank',
          title: 'Unsafe payment redirect',
          status: 502,
          code: 'INVALID_PAYMENT_REDIRECT',
        },
        502,
      )
    }
  }

  async function finish(latest: PaymentStatus): Promise<void> {
    stop()
    status.value = latest
    redirectUrl.value = null
    exhausted.value = false
    await idempotency.retire().catch(() => {})
    await notifySettled()
  }

  function schedule(delay: number): void {
    if (stopped) return

    clearTimer()

    if (isHidden()) {
      paused.value = true
      return
    }

    paused.value = false
    timer = setTimeout(() => {
      timer = null
      void pollOnce()
    }, Math.max(0, delay))
  }

  async function pollOnce(): Promise<void> {
    if (stopped) return

    const activeCycle = cycle
    let nextDelay = paymentPollDelay(attempts)

    try {
      const latest = await useApi().request<PaymentStatus>(
        `/api/v1/orders/${orderId()}/payments/status`,
      )

      if (stopped || activeCycle !== cycle) return

      status.value = latest
      applyNextAction(latest.next_action)

      if (isTerminalPaymentStatus(latest.status)) {
        await finish(latest)
        return
      }
    }
    catch (caught) {
      if (stopped || activeCycle !== cycle) return

      const apiError = toApiError(caught)

      if (apiError.status === 401) {
        stop()
        error.value = apiError
        return
      }

      // A payment record may not be readable for a moment after initiation.
      if (apiError.status !== 404) pollError.value = apiError

      if (apiError.retryAfterSeconds) {
        nextDelay = apiError.retryAfterSeconds * 1_000
      }
    }

    attempts += 1

    if (attempts >= MAX_PAYMENT_POLLS) {
      stop()
      exhausted.value = true
      return
    }

    schedule(nextDelay)
  }

  function startPolling(delay = paymentPollDelay(0)): void {
    clearTimer()
    stopped = false
    polling.value = true
    paused.value = false
    exhausted.value = false
    attempts = 0
    cycle += 1
    schedule(delay)
  }

  function onVisibilityChange(): void {
    if (stopped || !polling.value) return

    if (isHidden()) {
      paused.value = true
      clearTimer()
      return
    }

    paused.value = false
    schedule(0)
  }

  if (import.meta.client && typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', onVisibilityChange)
    visibilityBound = true
  }

  onUnmounted(() => {
    stop()
    if (visibilityBound && typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  })

  async function loadExisting(): Promise<void> {
    error.value = null

    try {
      const latest = await useApi().request<PaymentStatus>(
        `/api/v1/orders/${orderId()}/payments/status`,
      )

      status.value = latest
      applyNextAction(latest.next_action)

      if (isTerminalPaymentStatus(latest.status)) {
        await idempotency.retire().catch(() => {})
        await notifySettled()
        return
      }

      startPolling()
    }
    catch (caught) {
      const apiError = toApiError(caught)

      if (apiError.status === 404) return
      if (apiError.status === 401) {
        error.value = apiError
        return
      }

      pollError.value = apiError
    }
  }

  function checkNow(): void {
    if (initiating.value) return

    pollError.value = null
    exhausted.value = false
    startPolling(0)
  }

  async function pay(method: PaymentMethod, phone?: string): Promise<void> {
    if (initiating.value) return

    initiating.value = true
    error.value = null
    pollError.value = null
    exhausted.value = false
    redirectUrl.value = null
    attempts = 0
    fingerprint = paymentFingerprint(orderId(), method, phone)

    try {
      const key = await idempotency.ensure()
      const response = await retryRequestInProgress(
        () =>
          useApi().request<InitiatePaymentResponse>(
            `/api/v1/orders/${orderId()}/payments`,
            {
              method: 'POST',
              headers: { 'Idempotency-Key': key },
              body: { method, ...(phone ? { phone } : {}) },
            },
          ),
        caught => toApiError(caught).code === 'REQUEST_IN_PROGRESS',
      )

      initiation.value = response
      applyNextAction(response.next_action)
      startPolling(0)
    }
    catch (caught) {
      const apiError = toApiError(caught)
      error.value = apiError

      if (shouldRetireKey(apiError)) {
        await idempotency.retire().catch(() => {})
      }
    }
    finally {
      initiating.value = false
    }
  }

  function reset(): void {
    stop()
    status.value = null
    initiation.value = null
    redirectUrl.value = null
    error.value = null
    pollError.value = null
    exhausted.value = false
    initiating.value = false
    attempts = 0
  }

  return {
    status,
    initiation,
    redirectUrl,
    initiating,
    polling,
    paused,
    exhausted,
    error,
    pollError,
    terminal,
    canRetry,
    awaitingPrompt,
    loadExisting,
    pay,
    checkNow,
    reset,
    stop,
  }
}
