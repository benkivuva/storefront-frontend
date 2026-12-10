import { defineStore } from 'pinia'
import { computed, ref, shallowRef } from 'vue'
import type { Cart, CartItem, Product } from '~/types/models'
import { ApiError, type ApiError as ApiErrorType } from '~/types/problem'
import { toApiError } from '~/utils/problem'
import {
  cartSubtotalMinor,
  clampCartQuantity,
  DELIVERY_FEE_MINOR,
  MAX_CART_QUANTITY,
} from '~/utils/cart'

type CartStatus = 'idle' | 'loading' | 'ready' | 'error'

export interface PendingCartAdd {
  product: Product
  quantity: number
}

function quantityLimitError(): ApiError {
  return new ApiError(
    {
      type: 'about:blank',
      title: 'Quantity limit exceeded',
      status: 400,
      code: 'QUANTITY_LIMIT_EXCEEDED',
    },
    400,
  )
}

function optimisticLine(product: Product, quantity: number): CartItem {
  return {
    product_id: product.id,
    product_name: product.name,
    sku: product.sku,
    quantity,
    unit_price_minor: product.price_minor,
    subtotal_minor: product.price_minor * quantity,
    currency: product.currency,
  }
}

export const useCartStore = defineStore('cart', () => {
  const cartId = ref<string | null>(null)
  const items = ref<CartItem[]>([])
  const currency = ref('KES')
  const serverTotalMinor = ref<number | null>(null)
  const status = ref<CartStatus>('idle')
  const lastError = shallowRef<ApiErrorType | null>(null)
  const pending = ref<Record<string, boolean>>({})
  const pendingAdd = shallowRef<PendingCartAdd | null>(null)

  // Non-reactive coordination state.
  const desired = new Map<string, number | null>()
  const runners = new Map<string, Promise<void>>()
  let inFlight: Promise<void> | null = null
  const loaded = ref(false)
  let epoch = 0

  const itemCount = computed(() =>
    items.value.reduce((total, item) => total + item.quantity, 0),
  )
  const subtotalMinor = computed(() => cartSubtotalMinor(items.value))
  const totalMinor = computed(() => subtotalMinor.value + DELIVERY_FEE_MINOR)
  const deliveryFeeMinor = computed(() => DELIVERY_FEE_MINOR)
  const isEmpty = computed(() => items.value.length === 0)
  const isBusy = computed(() => status.value === 'loading')
  const isLoaded = computed(() => loaded.value && status.value === 'ready')

  function isPending(productId: string): boolean {
    return Boolean(pending.value[productId])
  }

  function markPending(productId: string, active: boolean): void {
    if (!active) {
      pending.value = Object.fromEntries(
        Object.entries(pending.value).filter(([key]) => key !== productId),
      )
      return
    }

    pending.value = { ...pending.value, [productId]: true }
  }

  function protectedIds(): Set<string> {
    return new Set([...Object.keys(pending.value), ...desired.keys()])
  }

  function applyCart(cart: Cart): void {
    const protectedSet = protectedIds()
    const displayById = new Map(
      items.value.map(item => [item.product_id, item]),
    )
    const next: CartItem[] = []

    for (const serverItem of cart.items) {
      if (!protectedSet.has(serverItem.product_id)) {
        next.push(serverItem)
        continue
      }

      const optimisticItem = displayById.get(serverItem.product_id)
      // A missing optimistic line means the user removed it while the server
      // response was in flight. Do not resurrect it.
      if (!optimisticItem) continue

      next.push({
        ...serverItem,
        quantity: optimisticItem.quantity,
        subtotal_minor: serverItem.unit_price_minor * optimisticItem.quantity,
      })
    }

    for (const displayItem of items.value) {
      if (
        protectedSet.has(displayItem.product_id)
        && !next.some(item => item.product_id === displayItem.product_id)
      ) {
        next.push(displayItem)
      }
    }

    cartId.value = cart.cart_id
    currency.value = cart.currency || 'KES'
    serverTotalMinor.value = cart.total_minor
    items.value = next
  }

  async function fetchCart(force = false): Promise<void> {
    if (inFlight) return inFlight
    if (loaded.value && !force && status.value === 'ready') return

    const requestEpoch = epoch
    status.value = items.value.length > 0 ? 'ready' : 'loading'

    inFlight = (async () => {
      try {
        const cart = await useApi().request<Cart>('/api/v1/cart')
        if (requestEpoch !== epoch) return

        applyCart(cart)
        loaded.value = true
        status.value = 'ready'
        lastError.value = null
      }
      catch (error) {
        if (requestEpoch !== epoch) return

        const apiError = toApiError(error)
        lastError.value = apiError
        status.value = 'error'
        throw apiError
      }
      finally {
        inFlight = null
      }
    })()

    return inFlight
  }

  async function reconcile(): Promise<void> {
    const requestEpoch = epoch

    try {
      const cart = await useApi().request<Cart>('/api/v1/cart')
      if (requestEpoch !== epoch) return

      applyCart(cart)
      loaded.value = true
      status.value = 'ready'
    }
    catch (error) {
      if (requestEpoch !== epoch) return
      lastError.value = toApiError(error)
    }
  }

  function runProduct(productId: string): Promise<void> {
    const existing = runners.get(productId)
    if (existing) return existing

    const run = (async () => {
      const runEpoch = epoch

      while (desired.has(productId)) {
        const next = desired.get(productId)
        if (next === undefined) break
        desired.delete(productId)

        if (runEpoch !== epoch) return

        markPending(productId, true)

        try {
          if (next === null) {
            await useApi().request(`/api/v1/cart/items/${productId}`, {
              method: 'DELETE',
            })
          }
          else {
            await useApi().request(`/api/v1/cart/items/${productId}`, {
              method: 'PATCH',
              body: { quantity: next },
            })
          }

          if (runEpoch !== epoch) return

          markPending(productId, false)
          await reconcile()
        }
        catch (error) {
          if (runEpoch !== epoch) return

          markPending(productId, false)
          desired.delete(productId)
          lastError.value = toApiError(error)
          await reconcile()
          return
        }
      }
    })()

    const tracked = run.finally(() => {
      runners.delete(productId)
      // A quantity change can land after the loop reads an empty queue but
      // before this cleanup runs. Start a fresh runner for that value.
      if (desired.has(productId)) void runProduct(productId)
    })

    runners.set(productId, tracked)
    return tracked
  }

  function setQuantity(productId: string, quantity: number): Promise<void> {
    lastError.value = null

    const item = items.value.find(line => line.product_id === productId)
    if (!item) return Promise.resolve()

    const nextQuantity = clampCartQuantity(quantity)
    if (item.quantity === nextQuantity && !desired.has(productId)) {
      return runners.get(productId) ?? Promise.resolve()
    }

    item.quantity = nextQuantity
    item.subtotal_minor = item.unit_price_minor * nextQuantity
    desired.set(productId, nextQuantity)

    return runProduct(productId)
  }

  function increment(productId: string): Promise<void> {
    const item = items.value.find(line => line.product_id === productId)
    if (!item) return Promise.resolve()
    return setQuantity(productId, Math.min(item.quantity + 1, MAX_CART_QUANTITY))
  }

  function decrement(productId: string): Promise<void> {
    const item = items.value.find(line => line.product_id === productId)
    if (!item) return Promise.resolve()
    return setQuantity(productId, Math.max(item.quantity - 1, 1))
  }

  function remove(productId: string): Promise<void> {
    lastError.value = null

    const index = items.value.findIndex(line => line.product_id === productId)
    if (index >= 0) items.value.splice(index, 1)

    desired.set(productId, null)
    return runProduct(productId)
  }

  async function add(product: Product, quantity = 1): Promise<void> {
    lastError.value = null

    if (pending.value[product.id]) return

    const nextQuantity = Math.max(1, Math.trunc(quantity))
    const existing = items.value.find(line => line.product_id === product.id)

    if ((existing?.quantity ?? 0) + nextQuantity > MAX_CART_QUANTITY) {
      lastError.value = quantityLimitError()
      throw lastError.value
    }

    const requestEpoch = epoch

    if (existing) {
      existing.quantity += nextQuantity
      existing.subtotal_minor = existing.unit_price_minor * existing.quantity
    }
    else {
      items.value.push(optimisticLine(product, nextQuantity))
    }

    markPending(product.id, true)

    try {
      await useApi().request('/api/v1/cart/items', {
        method: 'POST',
        body: {
          product_id: product.id,
          quantity: nextQuantity,
        },
      })

      if (requestEpoch !== epoch) return

      markPending(product.id, false)
      await reconcile()
    }
    catch (error) {
      if (requestEpoch !== epoch) return

      markPending(product.id, false)
      lastError.value = toApiError(error)
      await reconcile()
      throw lastError.value
    }
  }

  function setPendingAdd(intent: PendingCartAdd | null): void {
    pendingAdd.value = intent
  }

  function clearPendingAdd(): void {
    pendingAdd.value = null
  }

  function clear(): void {
    epoch += 1
    cartId.value = null
    items.value = []
    serverTotalMinor.value = 0
    status.value = 'ready'
    lastError.value = null
    pending.value = {}
    desired.clear()
    loaded.value = true
  }

  function reset(): void {
    epoch += 1
    cartId.value = null
    items.value = []
    currency.value = 'KES'
    serverTotalMinor.value = null
    status.value = 'idle'
    lastError.value = null
    pending.value = {}
    pendingAdd.value = null
    desired.clear()
    loaded.value = false
    inFlight = null
  }

  return {
    cartId,
    items,
    currency,
    serverTotalMinor,
    status,
    lastError,
    pendingAdd,
    itemCount,
    subtotalMinor,
    totalMinor,
    deliveryFeeMinor,
    isEmpty,
    isBusy,
    isLoaded,
    isPending,
    fetchCart,
    setQuantity,
    increment,
    decrement,
    remove,
    add,
    setPendingAdd,
    clearPendingAdd,
    clear,
    reset,
  }
})
