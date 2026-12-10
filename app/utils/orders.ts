import type { Order } from '~/types/models'

export const ORDERS_PAGE_SIZE = 10

export interface OrderPage {
  items: Order[]
  page: number
  pageCount: number
  total: number
  from: number
  to: number
}

export function orderItemCount(order: Order): number {
  return order.items.reduce((total, item) => total + item.quantity, 0)
}

export function isPayableOrder(order: Order): boolean {
  return order.status === 'PENDING_PAYMENT'
}

export function isRefundOrder(order: Order): boolean {
  return order.status === 'REFUND_PENDING' || order.status === 'REFUNDED'
}

/**
 * The orders endpoint has no server pagination. Slice a stable, newest-first
 * list in the client and clamp an out-of-range page instead of showing a blank
 * screen after an order disappears.
 */
export function paginateOrders(
  orders: Order[],
  page: number,
  pageSize = ORDERS_PAGE_SIZE,
): OrderPage {
  const size = Math.max(1, Math.trunc(pageSize))
  const total = orders.length
  const pageCount = Math.max(1, Math.ceil(total / size))
  const current = Math.min(Math.max(1, Math.trunc(page) || 1), pageCount)
  const start = (current - 1) * size
  const items = orders.slice(start, start + size)

  return {
    items,
    page: current,
    pageCount,
    total,
    from: total === 0 ? 0 : start + 1,
    to: start + items.length,
  }
}
