import { expect, test } from '@playwright/test'
import { mockApi, setMockPrice } from './support/api'

const aster = {
  product_id: '00000000-0000-4000-8000-000000000001',
  quantity: 2,
}
const cocaCola = {
  product_id: '00000000-0000-4000-8000-000000000003',
  quantity: 3,
}
const uuidPattern
  = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
})

test('places an order with the expected total and lands on the order page', async ({
  page,
}) => {
  await mockApi(page, {
    session: true,
    state: { cart: [aster, cocaCola] },
  })
  await page.goto('/checkout')

  await expect(
    page.getByRole('heading', { level: 1, name: 'Review and place your order' }),
  ).toBeVisible()

  const progress = page.getByRole('navigation', { name: 'Checkout progress' })
  await expect(progress.getByText('Cart', { exact: true })).toBeVisible()
  await expect(progress.getByText('Delivery', { exact: true })).toBeVisible()
  await expect(progress.getByText('Payment', { exact: true })).toBeVisible()

  await expect(page.getByRole('radio', { name: /Demo Shopper/ })).toBeChecked()
  await expect(page.getByText('KSh 3,308.00')).toBeVisible()

  const checkoutRequest = page.waitForRequest(
    request =>
      request.method() === 'POST'
      && new URL(request.url()).pathname === '/api/v1/checkout',
  )

  await page.getByRole('button', { name: 'Place order' }).click()

  const request = await checkoutRequest
  const body = request.postDataJSON()

  expect(body.address_id).toBe('00000000-0000-4000-8000-000000005000')
  expect(body.expected_total_minor).toBe(330_800)
  expect(request.headers()['idempotency-key']).toMatch(uuidPattern)

  await expect(page).toHaveURL(
    /\/orders\/00000000-0000-4000-8000-000000009001$/,
  )
  await expect(
    page.getByRole('heading', { level: 1, name: '#1001' }),
  ).toBeVisible()
  await expect(page.getByText('Pending payment')).toBeVisible()
  await expect(
    page.locator('dd').filter({ hasText: 'KSh 3,308.00' }),
  ).toBeVisible()

  // The cart is cleared and the header count returns to zero.
  await expect(
    page.getByRole('link', { name: 'Cart', exact: true }),
  ).toBeVisible()
})

test('reuses the idempotency key when a retryable failure is retried', async ({
  page,
}) => {
  await mockApi(page, {
    session: true,
    state: { cart: [aster, cocaCola] },
  })
  await page.goto('/checkout')

  const keys: string[] = []
  let attempts = 0

  await page.route('**/api/v1/checkout', async (route) => {
    if (route.request().method() !== 'POST') {
      await route.continue()
      return
    }

    const key = route.request().headers()['idempotency-key']
    if (key) keys.push(key)

    attempts += 1

    if (attempts === 1) {
      await route.fulfill({
        status: 500,
        headers: {
          'access-control-allow-origin': 'http://localhost:3100',
          'access-control-allow-credentials': 'true',
          'content-type': 'application/problem+json',
        },
        json: {
          type: 'about:blank',
          title: 'Internal error',
          status: 500,
          code: 'INTERNAL',
        },
      })
      return
    }

    await route.continue()
  })

  await page.getByRole('button', { name: 'Place order' }).click()

  await expect(
    page.getByText('We couldn’t place your order'),
  ).toBeVisible()

  await page.getByRole('button', { name: 'Place order' }).click()

  await expect(page).toHaveURL(/\/orders\//)

  expect(keys).toHaveLength(2)
  expect(keys[0]).toMatch(uuidPattern)
  expect(keys[1]).toBe(keys[0])
})

test('re-confirms after a price change and retries with a new key', async ({
  page,
}) => {
  await mockApi(page, {
    session: true,
    state: { cart: [{ ...aster, quantity: 1 }] },
  })
  await page.goto('/checkout')

  await expect(page.getByText('KSh 1,799.00')).toBeVisible()

  const keys: string[] = []
  page.on('request', (request) => {
    if (
      request.method() === 'POST'
      && new URL(request.url()).pathname === '/api/v1/checkout'
    ) {
      const key = request.headers()['idempotency-key']
      if (key) keys.push(key)
    }
  })

  // The backend re-prices before the client confirms the new total.
  await setMockPrice(aster.product_id, 139_900)

  await page.getByRole('button', { name: 'Place order' }).click()

  const priceAlert = page
    .getByRole('alert')
    .filter({ hasText: 'Prices changed' })

  await expect(priceAlert).toBeVisible()
  await expect(priceAlert).toContainText('KSh 1,899.00')
  await expect(priceAlert).toContainText('Previous total:')
  await expect(priceAlert).toContainText('KSh 1,799.00')

  await page.getByRole('button', { name: 'Confirm new total' }).click()

  await expect(page).toHaveURL(/\/orders\//)
  await expect(
    page.locator('dd').filter({ hasText: 'KSh 1,899.00' }),
  ).toBeVisible()

  expect(keys).toHaveLength(2)
  expect(keys[0]).toMatch(uuidPattern)
  expect(keys[1]).toMatch(uuidPattern)
  expect(keys[1]).not.toBe(keys[0])
})

test('handles an empty cart with a catalog recovery path', async ({ page }) => {
  await mockApi(page, { session: true })
  await page.goto('/checkout')

  await expect(page.getByText('Your cart is empty')).toBeVisible()
  await expect(
    page.getByRole('link', { name: 'Browse products' }),
  ).toBeVisible()
})

test('surfaces insufficient stock with a review-cart path', async ({
  page,
}) => {
  await mockApi(page, {
    session: true,
    state: {
      cart: [{ ...aster, quantity: 1 }],
      out_of_stock: [aster.product_id],
    },
  })
  await page.goto('/checkout')

  await page.getByRole('button', { name: 'Place order' }).click()

  await expect(page.getByText('Some items are unavailable')).toBeVisible()
  await expect(
    page.getByRole('link', { name: 'Review your cart' }),
  ).toBeVisible()
})
