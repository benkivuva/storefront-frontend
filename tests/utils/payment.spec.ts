import { describe, expect, it } from 'vitest'
import {
  MAX_PAYMENT_POLLS,
  isTerminalPaymentStatus,
  paymentFingerprint,
  paymentIntent,
  paymentMethodLabel,
  paymentMethodRequiresPhone,
  paymentPollDelay,
  paymentStatusLabel,
  paymentStatusTone,
  safePaymentRedirectUrl,
} from '~/utils/payment'

describe('payment status', () => {
  it('treats every provider terminal state as terminal', () => {
    for (const status of [
      'SUCCEEDED',
      'FAILED',
      'EXPIRED',
      'ORPHANED',
      'REFUNDED',
    ] as const) {
      expect(isTerminalPaymentStatus(status)).toBe(true)
    }
  })

  it('keeps an attempt active while the provider is still processing', () => {
    expect(isTerminalPaymentStatus('INITIATED')).toBe(false)
    expect(isTerminalPaymentStatus('PENDING')).toBe(false)
  })

  it('humanizes and tones every status', () => {
    expect(paymentStatusLabel('SUCCEEDED')).toBe('Paid')
    expect(paymentStatusLabel('ORPHANED')).toBe('Needs review')
    expect(paymentStatusTone('FAILED')).toBe('danger')
    expect(paymentStatusTone('SUCCEEDED')).toBe('success')
    expect(paymentStatusTone('REFUNDED')).toBe('info')
  })
})

describe('payment methods', () => {
  it('labels methods and requires a phone only for mobile money', () => {
    expect(paymentMethodLabel('card')).toBe('Card')
    expect(paymentMethodLabel('mpesa')).toBe('M-Pesa')
    expect(paymentMethodLabel('airtel_money')).toBe('Airtel Money')
    expect(paymentMethodRequiresPhone('card')).toBe(false)
    expect(paymentMethodRequiresPhone('mpesa')).toBe(true)
    expect(paymentMethodRequiresPhone('airtel_money')).toBe(true)
  })
})

describe('payment idempotency', () => {
  it('keys an intent by order and payment details', () => {
    const order = '00000000-0000-4000-8000-000000009001'

    expect(paymentIntent(order)).toBe(`payment:${order}`)
    expect(paymentFingerprint(order, 'card')).toBe(`${order}:card:`)
    expect(paymentFingerprint(order, 'mpesa', '+254712345678')).toBe(
      `${order}:mpesa:+254712345678`,
    )
    expect(paymentFingerprint(order, 'mpesa', '+254712345678')).not.toBe(
      paymentFingerprint(order, 'airtel_money', '+254712345678'),
    )
  })
})

describe('payment polling', () => {
  it('grows the delay but never exceeds the last interval', () => {
    const first = paymentPollDelay(0)
    const later = paymentPollDelay(2)
    const last = paymentPollDelay(MAX_PAYMENT_POLLS + 5)

    expect(first).toBeGreaterThan(0)
    expect(later).toBeGreaterThan(first)
    expect(last).toBe(paymentPollDelay(4))
  })
})

describe('safePaymentRedirectUrl', () => {
  it('accepts an https provider page', () => {
    expect(
      safePaymentRedirectUrl('https://pay.example.test/checkout/abc'),
    ).toBe('https://pay.example.test/checkout/abc')
  })

  it('allows http only for local development', () => {
    expect(safePaymentRedirectUrl('http://localhost:3000/return')).toBe(
      'http://localhost:3000/return',
    )
    expect(safePaymentRedirectUrl('http://127.0.0.1:8080/return')).toBe(
      'http://127.0.0.1:8080/return',
    )
    expect(safePaymentRedirectUrl('http://pay.example.test/return')).toBeNull()
  })

  it('rejects unsafe or ambiguous targets', () => {
    expect(safePaymentRedirectUrl('javascript:alert(1)')).toBeNull()
    expect(safePaymentRedirectUrl('data:text/html,hi')).toBeNull()
    expect(safePaymentRedirectUrl('/checkout')).toBeNull()
    expect(
      safePaymentRedirectUrl('https://user:pass@pay.example.test/checkout'),
    ).toBeNull()
    expect(safePaymentRedirectUrl('')).toBeNull()
    expect(safePaymentRedirectUrl(undefined)).toBeNull()
  })
})
