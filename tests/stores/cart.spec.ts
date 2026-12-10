import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useCartStore } from '~/stores/cart'
import type { Cart, CartItem, Product } from '~/types/models'
import { ApiError } from '~/types/problem'

const { api } = vi.hoisted(() => ({
  api: {
    request: vi.fn(),
    refreshAccessToken: vi.fn(),
  },
}))

mockNuxtImport('useApi', () => () => api)

const product: Product = {
  id: '00000000-0000-4000-8000-000000000001',
  sku: 'ELC-100',
  name: 'Aster Notebook',
  description: 'A notebook.',
  category_id: '00000000-0000-4000-8000-000000000101',
  price_minor: 129_900,
  currency: 'KES',
  tax_class: 'STANDARD_16',
  version: 1,
  created_at: '2026-12-06T09:20:00.000Z',
}

const secondProduct: Product = {
  ...product,
  id: '00000000-0000-4000-8000-000000000003',
  sku: 'BEV-100',
  name: 'Coca-Cola 500ml',
  price_minor: 7_000,
}

function line(productValue: Product, quantity: number): CartItem {
  return {
    product_id: productValue.id,
    product_name: productValue.name,
    sku: productValue.sku,
    quantity,
    unit_price_minor: productValue.price_minor,
    subtotal_minor: productValue.price_minor * quantity,
    currency: productValue.currency,
  }
}

function cartWith(items: CartItem[]): Cart {
  return {
    cart_id: '00000000-0000-4000-8000-000000000900',
    items,
    total_minor: items.reduce((sum, item) => sum + item.subtotal_minor, 0),
    currency: 'KES',
  }
}

const quantityError = new ApiError(
  {
    type: 'about:blank',
    title: 'Quantity limit exceeded',
    status: 400,
    code: 'QUANTITY_LIMIT_EXCEEDED',
  },
  400,
)

describe('useCartStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
  })

  it('loads the server cart and exposes integer totals', async () => {
    api.request.mockResolvedValueOnce(cartWith([line(product, 2)]))

    const cart = useCartStore()
    await cart.fetchCart()

    expect(api.request).toHaveBeenCalledWith('/api/v1/cart')
    expect(cart.items).toEqual([line(product, 2)])
    expect(cart.itemCount).toBe(2)
    expect(cart.subtotalMinor).toBe(259_800)
    expect(cart.totalMinor).toBe(309_800)
    expect(cart.isLoaded).toBe(true)
    expect(cart.isEmpty).toBe(false)
  })

  it('applies a quantity optimistically, then reconciles with the server', async () => {
    api.request
      .mockResolvedValueOnce(cartWith([line(product, 2)]))
      .mockResolvedValueOnce(undefined)
      .mockResolvedValueOnce(cartWith([line(product, 4)]))

    const cart = useCartStore()
    await cart.fetchCart()

    const update = cart.setQuantity(product.id, 4)

    expect(cart.items[0]?.quantity).toBe(4)
    expect(cart.items[0]?.subtotal_minor).toBe(519_600)
    expect(cart.isPending(product.id)).toBe(true)

    await update

    expect(cart.items[0]?.quantity).toBe(4)
    expect(cart.items[0]?.subtotal_minor).toBe(519_600)
    expect(cart.isPending(product.id)).toBe(false)
    expect(api.request).toHaveBeenCalledWith(
      `/api/v1/cart/items/${product.id}`,
      { method: 'PATCH', body: { quantity: 4 } },
    )
  })

  it('rolls back to the server snapshot when a mutation fails', async () => {
    api.request
      .mockResolvedValueOnce(cartWith([line(product, 2)]))
      .mockRejectedValueOnce(quantityError)
      .mockResolvedValueOnce(cartWith([line(product, 2)]))

    const cart = useCartStore()
    await cart.fetchCart()

    const update = cart.setQuantity(product.id, 8)
    expect(cart.items[0]?.quantity).toBe(8)

    await update

    expect(cart.items[0]?.quantity).toBe(2)
    expect(cart.lastError).toBe(quantityError)
    expect(cart.isPending(product.id)).toBe(false)
  })

  it('serializes rapid quantity changes and sends the latest value last', async () => {
    let serverQuantity = 2

    api.request.mockImplementation(
      async (path: string, options?: { method?: string, body?: { quantity?: number } }) => {
        if (path === '/api/v1/cart') {
          return cartWith([line(product, serverQuantity)])
        }

        if (options?.method === 'PATCH') {
          serverQuantity = options.body?.quantity ?? serverQuantity
          return undefined
        }

        return undefined
      },
    )

    const cart = useCartStore()
    await cart.fetchCart()

    const first = cart.setQuantity(product.id, 3)
    const second = cart.setQuantity(product.id, 5)

    expect(cart.items[0]?.quantity).toBe(5)

    await Promise.all([first, second])

    expect(cart.items[0]?.quantity).toBe(5)
    const patchCalls = api.request.mock.calls.filter(
      ([, options]) =>
        (options as { method?: string } | undefined)?.method === 'PATCH',
    )
    expect(patchCalls).toHaveLength(2)
    expect(patchCalls.at(-1)?.[1]).toMatchObject({ body: { quantity: 5 } })
  })

  it('adds a product optimistically and reconciles the new line', async () => {
    api.request
      .mockResolvedValueOnce(undefined)
      .mockResolvedValueOnce(cartWith([line(secondProduct, 1)]))

    const cart = useCartStore()

    const add = cart.add(secondProduct, 1)

    expect(cart.items).toEqual([line(secondProduct, 1)])

    await add

    expect(api.request).toHaveBeenCalledWith('/api/v1/cart/items', {
      method: 'POST',
      body: { product_id: secondProduct.id, quantity: 1 },
    })
    expect(cart.items).toEqual([line(secondProduct, 1)])
  })

  it('rolls back an optimistic add when the API rejects it', async () => {
    api.request
      .mockRejectedValueOnce(quantityError)
      .mockResolvedValueOnce(cartWith([]))

    const cart = useCartStore()

    await expect(cart.add(secondProduct, 1)).rejects.toBe(quantityError)

    expect(cart.items).toEqual([])
    expect(cart.lastError).toBe(quantityError)
  })

  it('removes a line optimistically and reconciles', async () => {
    api.request
      .mockResolvedValueOnce(cartWith([line(product, 2)]))
      .mockResolvedValueOnce(undefined)
      .mockResolvedValueOnce(cartWith([]))

    const cart = useCartStore()
    await cart.fetchCart()

    const removal = cart.remove(product.id)
    expect(cart.items).toEqual([])

    await removal

    expect(cart.items).toEqual([])
    expect(cart.isEmpty).toBe(true)
    expect(api.request).toHaveBeenCalledWith(
      `/api/v1/cart/items/${product.id}`,
      { method: 'DELETE' },
    )
  })

  it('refuses to exceed the per-line quantity limit', async () => {
    api.request.mockResolvedValueOnce(cartWith([line(product, 100)]))

    const cart = useCartStore()
    await cart.fetchCart()

    await expect(cart.add(product, 1)).rejects.toMatchObject({
      code: 'QUANTITY_LIMIT_EXCEEDED',
    })
    expect(cart.items[0]?.quantity).toBe(100)
  })

  it('clears local state without another request after checkout', async () => {
    api.request.mockResolvedValueOnce(cartWith([line(product, 1)]))

    const cart = useCartStore()
    await cart.fetchCart()

    cart.clear()

    expect(cart.items).toEqual([])
    expect(cart.isEmpty).toBe(true)
    expect(cart.totalMinor).toBe(50_000)
    expect(api.request).toHaveBeenCalledTimes(1)
  })
})
