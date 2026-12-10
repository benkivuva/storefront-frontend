import { describe, expect, it } from 'vitest'
import type { Order } from '~/types/models'
import {
  ORDERS_PAGE_SIZE,
  isPayableOrder,
  isRefundOrder,
  orderItemCount,
  paginateOrders,
} from '~/utils/orders'

function makeOrder(index: number, overrides: Partial<Order> = {}): Order {
  return {
    id: `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`,
    order_number: 1_000 + index,
    status: 'PENDING_PAYMENT',
    subtotal_minor: 10_000,
    tax_minor: 1_379,
    delivery_fee_minor: 50_000,
    total_minor: 60_000,
    currency: 'KES',
    items: [
      {
        product_id: '00000000-0000-4000-8000-000000000001',
        sku: 'ELC-100',
        product_name: 'Aster Notebook',
        quantity: 2,
        unit_price_minor: 5_000,
        tax_class: 'STANDARD_16',
        tax_rate_bp: 1_600,
        line_vat_minor: 1_379,
        line_gross_minor: 10_000,
      },
    ],
    payment_expires_at: '2026-12-10T10:00:00Z',
    created_at: '2026-12-10T09:30:00Z',
    ...overrides,
  }
}

describe('order helpers', () => {
  it('counts every unit in the order', () => {
    const order = makeOrder(1)
    order.items.push({
      ...order.items[0]!,
      product_id: '00000000-0000-4000-8000-000000000003',
      quantity: 3,
    })

    expect(orderItemCount(order)).toBe(5)
  })

  it('identifies payable and refundable orders', () => {
    expect(isPayableOrder(makeOrder(1))).toBe(true)
    expect(isPayableOrder(makeOrder(1, { status: 'PAID' }))).toBe(false)
    expect(isRefundOrder(makeOrder(1, { status: 'REFUND_PENDING' }))).toBe(true)
    expect(isRefundOrder(makeOrder(1, { status: 'REFUNDED' }))).toBe(true)
    expect(isRefundOrder(makeOrder(1, { status: 'PAID' }))).toBe(false)
  })
})

describe('paginateOrders', () => {
  it('slices the full history into explicit pages', () => {
    const orders = Array.from({ length: 12 }, (_, index) => makeOrder(index + 1))
    const first = paginateOrders(orders, 1)
    const second = paginateOrders(orders, 2)

    expect(first.page).toBe(1)
    expect(first.pageCount).toBe(2)
    expect(first.items).toHaveLength(ORDERS_PAGE_SIZE)
    expect(first.from).toBe(1)
    expect(first.to).toBe(10)
    expect(second.items).toHaveLength(2)
    expect(second.from).toBe(11)
    expect(second.to).toBe(12)
  })

  it('clamps an out-of-range page after the list shrinks', () => {
    const orders = Array.from({ length: 3 }, (_, index) => makeOrder(index + 1))
    const page = paginateOrders(orders, 9)

    expect(page.page).toBe(1)
    expect(page.pageCount).toBe(1)
    expect(page.items).toHaveLength(3)
  })

  it('returns a stable empty page', () => {
    const page = paginateOrders([], 2)

    expect(page.page).toBe(1)
    expect(page.pageCount).toBe(1)
    expect(page.total).toBe(0)
    expect(page.from).toBe(0)
    expect(page.to).toBe(0)
  })
})
