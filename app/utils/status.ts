import type { Order, Refund } from '~/types/models'
import { formatMoney } from '~/utils/money'

export type OrderStatus = Order['status']
export type RefundStatus = Refund['status']
export type BadgeTone = 'neutral' | 'success' | 'warning' | 'danger' | 'info'

const orderStatusLabels: Record<OrderStatus, string> = {
  PENDING_PAYMENT: 'Pending payment',
  PAID: 'Paid',
  FULFILLING: 'Fulfilling',
  SHIPPED: 'Shipped',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
  REFUND_PENDING: 'Refund pending',
  REFUNDED: 'Refunded',
}

const orderStatusTones: Record<OrderStatus, BadgeTone> = {
  PENDING_PAYMENT: 'warning',
  PAID: 'success',
  FULFILLING: 'info',
  SHIPPED: 'info',
  DELIVERED: 'success',
  CANCELLED: 'neutral',
  REFUND_PENDING: 'warning',
  REFUNDED: 'neutral',
}

export function orderStatusLabel(status: OrderStatus): string {
  return orderStatusLabels[status]
}

export function orderStatusTone(status: OrderStatus): BadgeTone {
  return orderStatusTones[status]
}

const refundStatusLabels: Record<RefundStatus, string> = {
  REQUESTED: 'Refund requested',
  PENDING: 'Refund pending',
  SUCCEEDED: 'Refunded',
  FAILED: 'Refund failed',
}

const refundStatusTones: Record<RefundStatus, BadgeTone> = {
  REQUESTED: 'warning',
  PENDING: 'warning',
  SUCCEEDED: 'success',
  FAILED: 'danger',
}

export function refundStatusLabel(status: RefundStatus): string {
  return refundStatusLabels[status]
}

export function refundStatusTone(status: RefundStatus): BadgeTone {
  return refundStatusTones[status]
}

export function includedVatNote(taxMinor: number, currency = 'KES'): string {
  return taxMinor > 0
    ? `Includes ${formatMoney(taxMinor, currency)} VAT`
    : 'VAT included where applicable'
}
