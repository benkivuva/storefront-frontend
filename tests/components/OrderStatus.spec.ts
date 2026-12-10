import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it } from 'vitest'
import OrderListItem from '~/components/orders/OrderListItem.vue'
import OrderStatusBadge from '~/components/orders/OrderStatusBadge.vue'
import type { Order } from '~/types/models'

const order: Order = {
  id: '00000000-0000-4000-8000-000000008001',
  order_number: 2001,
  status: 'PENDING_PAYMENT',
  subtotal_minor: 129_900,
  tax_minor: 17_917,
  delivery_fee_minor: 50_000,
  total_minor: 179_900,
  currency: 'KES',
  items: [
    {
      product_id: '00000000-0000-4000-8000-000000000001',
      sku: 'ELC-100',
      product_name: 'Aster Notebook',
      quantity: 1,
      unit_price_minor: 129_900,
      tax_class: 'STANDARD_16',
      tax_rate_bp: 1_600,
      line_vat_minor: 17_917,
      line_gross_minor: 129_900,
    },
  ],
  payment_expires_at: '2026-12-10T10:00:00Z',
  created_at: '2026-12-10T09:30:00Z',
}

describe('OrderStatusBadge', () => {
  it('renders every backend status with humanized text', async () => {
    const cases: Array<[Order['status'], string]> = [
      ['PENDING_PAYMENT', 'Pending payment'],
      ['PAID', 'Paid'],
      ['FULFILLING', 'Fulfilling'],
      ['SHIPPED', 'Shipped'],
      ['DELIVERED', 'Delivered'],
      ['CANCELLED', 'Cancelled'],
      ['REFUND_PENDING', 'Refund pending'],
      ['REFUNDED', 'Refunded'],
    ]

    for (const [status, label] of cases) {
      const wrapper = await mountSuspended(OrderStatusBadge, {
        props: { status },
      })
      expect(wrapper.text()).toBe(label)
    }
  })
})

describe('OrderListItem', () => {
  it('shows the order number, date, count, status, total, and action', async () => {
    const wrapper = await mountSuspended(OrderListItem, {
      props: { order },
    })

    expect(wrapper.text()).toContain('#2001')
    expect(wrapper.text()).toContain('10 Dec 2026, 12:30')
    expect(wrapper.text()).toContain('1 item')
    expect(wrapper.text()).toContain('Pending payment')
    expect(wrapper.text()).toContain('KSh 1,799.00')
    expect(wrapper.text()).toContain('Pay now')
    expect(wrapper.get('a').attributes('href')).toBe(`/orders/${order.id}`)
  })

  it('asks a paid order to be viewed instead of paid again', async () => {
    const wrapper = await mountSuspended(OrderListItem, {
      props: { order: { ...order, status: 'PAID' } },
    })

    expect(wrapper.text()).toContain('View order')
    expect(wrapper.text()).not.toContain('Pay now')
  })
})
