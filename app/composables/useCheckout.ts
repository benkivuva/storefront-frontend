import { computed, ref, shallowRef, watch } from 'vue'
import type {
  Address,
  AddressesResponse,
  CreateAddressRequest,
  Order,
} from '~/types/models'
import type { ApiError } from '~/types/problem'
import { checkoutFingerprint } from '~/utils/cart'
import { retryRequestInProgress } from '~/utils/idempotency'
import { toApiError } from '~/utils/problem'

export function useCheckout() {
  const cart = useCartStore()

  const addresses = ref<Address[]>([])
  const selectedAddressId = ref<string | null>(null)
  const loading = ref(false)
  const placing = ref(false)
  const error = shallowRef<ApiError | null>(null)
  const addressesError = shallowRef<ApiError | null>(null)
  const priceChanged = ref(false)
  const previousTotalMinor = ref<number | null>(null)

  const idempotency = useIdempotency('checkout', () =>
    checkoutFingerprint(
      cart.cartId ?? '',
      selectedAddressId.value ?? '',
      cart.totalMinor,
    ),
  )

  const selectedAddress = computed(
    () =>
      addresses.value.find(address => address.id === selectedAddressId.value)
      ?? null,
  )
  const canPlaceOrder = computed(
    () =>
      Boolean(cart.cartId)
      && Boolean(selectedAddressId.value)
      && !cart.isEmpty
      && !placing.value,
  )
  const addressLimitReached = computed(() => addresses.value.length >= 10)

  function selectAddress(addressId: string): void {
    selectedAddressId.value = addressId
  }

  watch(selectedAddressId, () => {
    error.value = null
  })

  async function loadAddresses(): Promise<void> {
    addressesError.value = null

    try {
      const response = await useApi().request<AddressesResponse>(
        '/api/v1/me/addresses',
      )
      addresses.value = response.addresses ?? []

      if (
        !selectedAddressId.value
        || !addresses.value.some(
          address => address.id === selectedAddressId.value,
        )
      ) {
        selectedAddressId.value = addresses.value[0]?.id ?? null
      }
    }
    catch (caught) {
      addressesError.value = toApiError(caught)
      throw addressesError.value
    }
  }

  async function load(): Promise<void> {
    if (loading.value) return

    loading.value = true
    error.value = null

    const results = await Promise.allSettled([
      cart.fetchCart(true),
      loadAddresses(),
    ])

    const cartResult = results[0]
    if (cartResult.status === 'rejected') {
      error.value = toApiError(cartResult.reason)
    }

    loading.value = false
  }

  async function createAddress(
    payload: CreateAddressRequest,
  ): Promise<Address> {
    const address = await useApi().request<Address>('/api/v1/me/addresses', {
      method: 'POST',
      body: payload,
    })

    addresses.value = [...addresses.value, address]
    selectedAddressId.value = address.id
    return address
  }

  function isTerminalClientError(apiError: ApiError): boolean {
    return (
      apiError.status >= 400
      && apiError.status < 500
      && apiError.code !== 'REQUEST_IN_PROGRESS'
      && apiError.code !== 'PRICE_CHANGED'
    )
  }

  async function placeOrder(): Promise<Order | null> {
    if (!canPlaceOrder.value || !selectedAddressId.value) return null

    placing.value = true
    error.value = null

    const addressId = selectedAddressId.value
    const expectedTotalMinor = cart.totalMinor

    try {
      const key = await idempotency.ensure()
      const order = await retryRequestInProgress(
        () =>
          useApi().request<Order>('/api/v1/checkout', {
            method: 'POST',
            headers: { 'Idempotency-Key': key },
            body: {
              address_id: addressId,
              expected_total_minor: expectedTotalMinor,
            },
          }),
        caught => toApiError(caught).code === 'REQUEST_IN_PROGRESS',
      )

      await idempotency.retire()
      cart.clear()
      await navigateTo(`/orders/${order.id}`)
      return order
    }
    catch (caught) {
      const apiError = toApiError(caught)
      error.value = apiError

      if (apiError.code === 'PRICE_CHANGED') {
        previousTotalMinor.value = expectedTotalMinor
        priceChanged.value = true
        await idempotency.retire()
        await cart.fetchCart(true).catch(() => {})
        return null
      }

      if (apiError.code === 'EMPTY_CART') {
        await idempotency.retire()
        await cart.fetchCart(true).catch(() => {})
        return null
      }

      if (apiError.code === 'INSUFFICIENT_STOCK') {
        await idempotency.retire()
        await cart.fetchCart(true).catch(() => {})
        return null
      }

      if (isTerminalClientError(apiError)) {
        await idempotency.retire()
      }

      return null
    }
    finally {
      placing.value = false
    }
  }

  return {
    addresses,
    selectedAddress,
    selectedAddressId,
    addressLimitReached,
    loading,
    placing,
    error,
    addressesError,
    priceChanged,
    previousTotalMinor,
    canPlaceOrder,
    selectAddress,
    load,
    createAddress,
    placeOrder,
  }
}
