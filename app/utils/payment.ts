import type { PaymentMethod, PaymentStatus } from '~/types/models'
import type { BadgeTone } from '~/utils/status'

export type PaymentStatusValue = PaymentStatus['status']
export type NextActionType = 'redirect' | 'await_prompt' | 'none'

/**
 * A payment is finished once the provider reports one of these states. The
 * client must stop polling at that point, including for failures and the
 * ambiguous `ORPHANED` case.
 */
export const TERMINAL_PAYMENT_STATUSES: readonly PaymentStatusValue[] = [
  'SUCCEEDED',
  'FAILED',
  'EXPIRED',
  'ORPHANED',
  'REFUNDED',
]

const paymentStatusLabels: Record<PaymentStatusValue, string> = {
  INITIATED: 'Payment started',
  PENDING: 'Payment pending',
  SUCCEEDED: 'Paid',
  FAILED: 'Payment failed',
  EXPIRED: 'Payment expired',
  ORPHANED: 'Needs review',
  REFUNDED: 'Refunded',
}

const paymentStatusTones: Record<PaymentStatusValue, BadgeTone> = {
  INITIATED: 'warning',
  PENDING: 'warning',
  SUCCEEDED: 'success',
  FAILED: 'danger',
  EXPIRED: 'warning',
  ORPHANED: 'danger',
  REFUNDED: 'info',
}

const paymentMethodLabels: Record<PaymentMethod, string> = {
  card: 'Card',
  mpesa: 'M-Pesa',
  airtel_money: 'Airtel Money',
}

export function isTerminalPaymentStatus(status: PaymentStatusValue): boolean {
  return TERMINAL_PAYMENT_STATUSES.includes(status)
}

export function paymentStatusLabel(status: PaymentStatusValue): string {
  return paymentStatusLabels[status]
}

export function paymentStatusTone(status: PaymentStatusValue): BadgeTone {
  return paymentStatusTones[status]
}

export function paymentMethodLabel(method: PaymentMethod): string {
  return paymentMethodLabels[method]
}

export function paymentMethodRequiresPhone(method: PaymentMethod): boolean {
  return method === 'mpesa' || method === 'airtel_money'
}

export function paymentFingerprint(
  orderId: string,
  method: PaymentMethod,
  phone?: string,
): string {
  return `${orderId}:${method}:${phone ?? ''}`
}

export function paymentIntent(orderId: string): string {
  return `payment:${orderId}`
}

/**
 * Poll delays are bounded and grow to a steady interval so a slow provider
 * does not cause a request storm.
 */
export const MAX_PAYMENT_POLLS = 20

const pollDelays = [1_200, 1_600, 2_400, 3_200, 4_000]

export function paymentPollDelay(attempt: number): number {
  if (attempt <= 0) return pollDelays[0] as number
  return pollDelays[Math.min(attempt, pollDelays.length - 1)] as number
}

function isLoopbackHost(hostname: string): boolean {
  return (
    hostname === 'localhost'
    || hostname === '127.0.0.1'
    || hostname === '[::1]'
  )
}

/**
 * Only https providers, plus http on a loopback host for local development,
 * may be opened from the checkout. This blocks `javascript:`, `data:` and
 * other unsafe redirect targets returned by a compromised provider response.
 */
export function safePaymentRedirectUrl(
  raw: string | null | undefined,
): string | null {
  if (!raw) return null

  let url: URL
  try {
    url = new URL(raw)
  }
  catch {
    return null
  }

  if (url.username || url.password) return null
  if (url.protocol === 'https:') return url.toString()
  if (url.protocol === 'http:' && isLoopbackHost(url.hostname)) {
    return url.toString()
  }

  return null
}
