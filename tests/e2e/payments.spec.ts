import { expect, test } from '@playwright/test'
import {
  mockApi,
  seedMockOrder,
  setMockPaymentOutcome,
} from './support/api'

const aster = '00000000-0000-4000-8000-000000000001'
const corsHeaders = {
  'access-control-allow-origin': 'http://localhost:3100',
  'access-control-allow-credentials': 'true',
  'content-type': 'application/problem+json',
}

function problem(code: string, status: number, title: string) {
  return { type: 'about:blank', title, status, code }
}

async function start(page: Parameters<typeof mockApi>[0]) {
  await mockApi(page, { session: true })
}

async function seedPendingOrder() {
  return seedMockOrder({
    items: [{ product_id: aster, quantity: 1 }],
  })
}

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
})

test('completes login, cart, checkout, mock payment, and a paid order', async ({
  page,
}) => {
  await mockApi(page, {
    state: { cart: [{ product_id: aster, quantity: 1 }] },
  })

  await page.goto('/login')
  await page.getByLabel('Email').fill('demo@example.test')
  await page.getByLabel(/^Password/).fill('Demo-Password-123!')
  await page.getByRole('button', { name: 'Sign in' }).click()

  await expect(page).toHaveURL(/\/account$/)

  await page.goto('/cart')
  await expect(page.getByText('Aster Notebook')).toBeVisible()
  await page.getByRole('link', { name: 'Proceed to checkout' }).click()

  await expect(
    page.getByRole('heading', { name: 'Review and place your order' }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Place order' }).click()

  await expect(page).toHaveURL(/\/orders\/00000000-0000-4000-8000-000000009001$/)
  await expect(
    page.getByRole('heading', { level: 2, name: 'Payment' }),
  ).toBeVisible()

  await page.getByRole('radio', { name: /M-Pesa/i }).check()
  await page.getByLabel('Mobile money phone number').fill('+254712345678')
  await page.getByRole('button', { name: 'Send M-Pesa request' }).click()

  await expect(page.getByText('Payment received')).toBeVisible()
  await expect(page.getByText('Paid').first()).toBeVisible()
})

test('requires a payment method and a valid mobile money phone', async ({
  page,
}) => {
  await start(page)
  const order = await seedPendingOrder()
  await page.goto(`/orders/${order.id}`)

  await expect(page.getByRole('button', { name: 'Pay now' })).toBeVisible()

  const radios = page.getByRole('radio')
  await expect(radios).toHaveCount(3)
  for (let index = 0; index < 3; index += 1) {
    await expect(radios.nth(index)).not.toBeChecked()
  }

  await page.getByRole('button', { name: 'Pay now' }).click()
  await expect(page.getByText('Choose a payment method.')).toBeVisible()

  await page.getByRole('radio', { name: /M-Pesa/i }).check()
  await page.getByRole('button', { name: 'Send M-Pesa request' }).click()
  await expect(
    page.getByText('Enter a valid phone number in international format.'),
  ).toBeVisible()
})

test('shows a validated redirect and rejects an unsafe provider link', async ({
  page,
}) => {
  await start(page)
  const redirectOrder = await seedPendingOrder()

  await setMockPaymentOutcome({
    status: 'PENDING',
    after_polls: 99,
    next_action: {
      type: 'redirect',
      url: 'https://pay.mock.test/checkout/abc',
    },
  })

  await page.goto(`/orders/${redirectOrder.id}`)
  await page.getByRole('radio', { name: /Card/i }).check()
  await page.getByRole('button', { name: 'Continue to payment' }).click()

  const redirect = page.getByRole('link', {
    name: 'Continue to secure payment',
  })
  await expect(redirect).toBeVisible()
  await expect(redirect).toHaveAttribute(
    'href',
    'https://pay.mock.test/checkout/abc',
  )
  await expect(page).toHaveURL(new RegExp(`/orders/${redirectOrder.id}$`))

  const unsafeOrder = await seedPendingOrder()
  await setMockPaymentOutcome({
    status: 'PENDING',
    after_polls: 99,
    next_action: { type: 'redirect', url: 'javascript:alert(1)' },
  })

  await page.goto(`/orders/${unsafeOrder.id}`)
  await page.getByRole('radio', { name: /Card/i }).check()
  await page.getByRole('button', { name: 'Continue to payment' }).click()

  await expect(
    page.getByText('The payment provider returned an unsafe link.'),
  ).toBeVisible()
  await expect(
    page.getByRole('link', { name: 'Continue to secure payment' }),
  ).toHaveCount(0)
})

test('renders every terminal payment state without a false success', async ({
  page,
}) => {
  await start(page)

  const succeeded = await seedMockOrder({
    status: 'PAID',
    items: [{ product_id: aster, quantity: 1 }],
    payment: { status: 'SUCCEEDED', method: 'card' },
  })
  const failed = await seedMockOrder({
    items: [{ product_id: aster, quantity: 1 }],
    payment: {
      status: 'FAILED',
      method: 'card',
      failure_reason: 'Card declined.',
    },
  })
  const expired = await seedMockOrder({
    items: [{ product_id: aster, quantity: 1 }],
    payment: { status: 'EXPIRED', method: 'mpesa' },
  })
  const orphaned = await seedMockOrder({
    status: 'CANCELLED',
    items: [{ product_id: aster, quantity: 1 }],
    payment: { status: 'ORPHANED', method: 'card' },
  })
  const refunded = await seedMockOrder({
    status: 'REFUNDED',
    items: [{ product_id: aster, quantity: 1 }],
    payment: { status: 'REFUNDED', method: 'card' },
    refunds: [
      {
        status: 'SUCCEEDED',
        amount_minor: 179_900,
        reason: 'Customer request.',
      },
    ],
  })

  await page.goto(`/orders/${succeeded.id}`)
  await expect(page.getByText('Payment received')).toBeVisible()

  await page.goto(`/orders/${failed.id}`)
  await expect(page.getByText('Payment failed').first()).toBeVisible()
  await expect(page.getByText('Card declined.')).toBeVisible()
  await expect(
    page.getByRole('button', { name: 'Try payment again' }),
  ).toBeVisible()

  await page.goto(`/orders/${expired.id}`)
  await expect(page.getByText('Payment expired').first()).toBeVisible()

  await page.goto(`/orders/${orphaned.id}`)
  await expect(page.getByText('Payment needs review')).toBeVisible()
  await expect(page.getByText('Payment received')).toHaveCount(0)

  await page.goto(`/orders/${refunded.id}`)
  await expect(page.getByText('Payment refunded').first()).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Refunds' })).toBeVisible()
  await expect(page.getByText('Customer request.')).toBeVisible()
})

test('starts a new attempt after a failed payment', async ({ page }) => {
  await start(page)
  const order = await seedMockOrder({
    items: [{ product_id: aster, quantity: 1 }],
    payment: {
      status: 'FAILED',
      method: 'card',
      failure_reason: 'Card declined.',
    },
  })
  await page.goto(`/orders/${order.id}`)

  await page.getByRole('button', { name: 'Try payment again' }).click()
  await page.getByRole('radio', { name: /M-Pesa/i }).check()
  await page.getByLabel('Mobile money phone number').fill('+254712345678')
  await page.getByRole('button', { name: 'Send M-Pesa request' }).click()

  await expect(page.getByText('Payment received')).toBeVisible()
})

test('surfaces a session expiry during payment initiation', async ({ page }) => {
  await start(page)
  const order = await seedPendingOrder()
  await page.goto(`/orders/${order.id}`)
  await expect(page.getByRole('button', { name: 'Pay now' })).toBeVisible()

  await page.route('**/api/v1/orders/*/payments', async (route) => {
    if (route.request().method() !== 'POST') {
      await route.continue()
      return
    }

    await route.fulfill({
      status: 401,
      headers: corsHeaders,
      json: problem('TOKEN_EXPIRED', 401, 'Session expired'),
    })
  })

  await page.getByRole('radio', { name: /Card/i }).check()
  await page.getByRole('button', { name: 'Continue to payment' }).click()

  await expect(page.getByText('Your session expired').first()).toBeVisible()
  await expect(page.getByRole('link', { name: 'Sign in again' })).toBeVisible()
})

test('keeps the payment form available after a 429 response', async ({
  page,
}) => {
  await start(page)
  const order = await seedPendingOrder()
  await page.goto(`/orders/${order.id}`)
  await expect(page.getByRole('button', { name: 'Pay now' })).toBeVisible()

  await page.route('**/api/v1/orders/*/payments', async (route) => {
    if (route.request().method() !== 'POST') {
      await route.continue()
      return
    }

    await route.fulfill({
      status: 429,
      headers: {
        ...corsHeaders,
        'access-control-expose-headers': 'retry-after, x-request-id',
        'retry-after': '2',
      },
      json: problem('RATE_LIMITED', 429, 'Too many requests'),
    })
  })

  await page.getByRole('radio', { name: /Card/i }).check()
  await page.getByRole('button', { name: 'Continue to payment' }).click()

  await expect(
    page.getByText('Too many requests. Try again in 2 seconds.'),
  ).toBeVisible()
  await expect(
    page.getByRole('button', { name: 'Continue to payment' }),
  ).toBeVisible()
})
