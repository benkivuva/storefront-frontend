import type { CartItem } from '~/types/models'

/** Flat delivery fee for every order, in minor units. */
export const DELIVERY_FEE_MINOR = 50_000

/** The API caps a single cart line at 100 units. */
export const MAX_CART_QUANTITY = 100

export function clampCartQuantity(quantity: number): number {
  if (!Number.isFinite(quantity)) return 1
  return Math.min(Math.max(Math.trunc(quantity), 1), MAX_CART_QUANTITY)
}

export function cartSubtotalMinor(items: ReadonlyArray<CartItem>): number {
  return items.reduce(
    (total, item) =>
      total + Math.trunc(item.unit_price_minor) * Math.trunc(item.quantity),
    0,
  )
}

export function cartTotalMinor(items: ReadonlyArray<CartItem>): number {
  return cartSubtotalMinor(items) + DELIVERY_FEE_MINOR
}

export function checkoutFingerprint(
  cartId: string,
  addressId: string,
  expectedTotalMinor: number,
): string {
  return `${cartId}:${addressId}:${expectedTotalMinor}`
}
