import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it } from 'vitest'
import PaymentMethodPicker from '~/components/payments/PaymentMethodPicker.vue'
import PaymentStatusBadge from '~/components/payments/PaymentStatusBadge.vue'
import PaymentStatusPanel from '~/components/payments/PaymentStatusPanel.vue'
import type { PaymentStatus } from '~/types/models'

function makePayment(overrides: Partial<PaymentStatus> = {}): PaymentStatus {
  return {
    payment_id: '00000000-0000-4000-8000-000000007001',
    order_id: '00000000-0000-4000-8000-000000008001',
    provider: 'mock',
    provider_reference: 'MOCK-1',
    method: 'mpesa',
    status: 'PENDING',
    amount_minor: 179_900,
    currency: 'KES',
    created_at: '2026-12-10T09:30:00Z',
    updated_at: '2026-12-10T09:30:00Z',
    next_action: { type: 'await_prompt' },
    ...overrides,
  }
}

describe('PaymentStatusBadge', () => {
  it('renders every payment status with humanized text', async () => {
    const cases: Array<[PaymentStatus['status'], string]> = [
      ['INITIATED', 'Payment started'],
      ['PENDING', 'Payment pending'],
      ['SUCCEEDED', 'Paid'],
      ['FAILED', 'Payment failed'],
      ['EXPIRED', 'Payment expired'],
      ['ORPHANED', 'Needs review'],
      ['REFUNDED', 'Refunded'],
    ]

    for (const [status, label] of cases) {
      const wrapper = await mountSuspended(PaymentStatusBadge, {
        props: { status },
      })
      expect(wrapper.text()).toBe(label)
    }
  })
})

describe('PaymentMethodPicker', () => {
  it('starts with no method selected and asks for a phone for mobile money', async () => {
    const wrapper = await mountSuspended(PaymentMethodPicker, {
      props: { modelValue: null, phone: '' },
    })

    const radios = wrapper.findAll('input[type="radio"]')
    expect(radios).toHaveLength(3)
    expect(radios.some(radio => radio.element.checked)).toBe(false)
    expect(wrapper.text()).not.toContain('Mobile money phone number')

    await wrapper.setProps({ modelValue: 'mpesa' })

    expect(wrapper.get('input[type="tel"]').exists()).toBe(true)
    expect(wrapper.text()).toContain('Mobile money phone number')
  })

  it('emits the chosen method and the edited phone number', async () => {
    const wrapper = await mountSuspended(PaymentMethodPicker, {
      props: { modelValue: 'mpesa', phone: '' },
    })

    await wrapper.findAll('input[type="radio"]')[0]!.trigger('change')
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual(['card'])

    await wrapper.get('input[type="tel"]').setValue('+254712345678')
    expect(wrapper.emitted('update:phone')?.[0]).toEqual(['+254712345678'])
  })
})

describe('PaymentStatusPanel', () => {
  it('never presents an orphaned payment as success', async () => {
    const wrapper = await mountSuspended(PaymentStatusPanel, {
      props: {
        payment: makePayment({ status: 'ORPHANED' }),
        initiating: false,
        polling: false,
        paused: false,
        exhausted: false,
        awaitingPrompt: false,
        canRetry: false,
        orderId: '00000000-0000-4000-8000-000000008001',
        orderNumber: 2001,
      },
    })

    expect(wrapper.text()).toContain('Payment needs review')
    expect(wrapper.text()).not.toContain('Payment received')
    expect(wrapper.text()).toContain('Do not pay again')
  })

  it('confirms a successful payment', async () => {
    const wrapper = await mountSuspended(PaymentStatusPanel, {
      props: {
        payment: makePayment({ status: 'SUCCEEDED', next_action: { type: 'none' } }),
        initiating: false,
        polling: false,
        paused: false,
        exhausted: false,
        awaitingPrompt: false,
        canRetry: false,
        orderId: '00000000-0000-4000-8000-000000008001',
        orderNumber: 2001,
      },
    })

    expect(wrapper.text()).toContain('Payment received')
    expect(wrapper.text()).toContain('Paid')
  })

  it('offers a new attempt after a failed payment', async () => {
    const wrapper = await mountSuspended(PaymentStatusPanel, {
      props: {
        payment: makePayment({
          status: 'FAILED',
          failure_reason: 'Not enough funds.',
          next_action: { type: 'none' },
        }),
        initiating: false,
        polling: false,
        paused: false,
        exhausted: false,
        awaitingPrompt: false,
        canRetry: true,
        orderId: '00000000-0000-4000-8000-000000008001',
        orderNumber: 2001,
      },
    })

    expect(wrapper.text()).toContain('Not enough funds.')
    await wrapper.get('button').trigger('click')
    expect(wrapper.emitted('retry')).toHaveLength(1)
  })
})
