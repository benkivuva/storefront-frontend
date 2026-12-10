import { describe, expect, it } from 'vitest'
import type { CartItem } from '~/types/models'
import {
  cartSubtotalMinor,
  cartTotalMinor,
  checkoutFingerprint,
  clampCartQuantity,
  DELIVERY_FEE_MINOR,
  MAX_CART_QUANTITY,
} from '~/utils/cart'

function line(overrides: Partial<CartItem> = {}): CartItem {
  return {
    product_id: '00000000-0000-4000-8000-000000000001',
    product_name: 'Aster Notebook',
    sku: 'ELC-100',
    quantity: 2,
    unit_price_minor: 129_900,
    subtotal_minor: 259_800,
    currency: 'KES',
    ...overrides,
  }
}

describe('cart money', () => {
  it('sums integer minor units without floating-point drift', () => {
    const items = [
      line(),
      line({
        product_id: '00000000-0000-4000-8000-000000000003',
        product_name: 'Coca-Cola 500ml',
        sku: 'BEV-100',
        quantity: 3,
        unit_price_minor: 7_000,
        subtotal_minor: 21_000,
      }),
    ]

    expect(cartSubtotalMinor(items)).toBe(280_800)
    expect(Number.isInteger(cartSubtotalMinor(items))).toBe(true)
  })

  it('adds the flat delivery fee for the estimated total', () => {
    const items = [line()]

    expect(cartSubtotalMinor(items)).toBe(259_800)
    expect(cartTotalMinor(items)).toBe(259_800 + DELIVERY_FEE_MINOR)
    expect(DELIVERY_FEE_MINOR).toBe(50_000)
    expect(cartTotalMinor([])).toBe(50_000)
  })

  it('rounds quantities to integers and caps them at the API limit', () => {
    expect(clampCartQuantity(0)).toBe(1)
    expect(clampCartQuantity(-2)).toBe(1)
    expect(clampCartQuantity(2.8)).toBe(2)
    expect(clampCartQuantity(101)).toBe(MAX_CART_QUANTITY)
    expect(clampCartQuantity(Number.NaN)).toBe(1)
  })
})

describe('checkout fingerprint', () => {
  it('changes when the cart, address, or total changes', () => {
    const base = checkoutFingerprint('cart-1', 'address-1', 309_800)

    expect(checkoutFingerprint('cart-1', 'address-1', 309_800)).toBe(base)
    expect(checkoutFingerprint('cart-2', 'address-1', 309_800)).not.toBe(base)
    expect(checkoutFingerprint('cart-1', 'address-2', 309_800)).not.toBe(base)
    expect(checkoutFingerprint('cart-1', 'address-1', 300_000)).not.toBe(base)
  })
})
