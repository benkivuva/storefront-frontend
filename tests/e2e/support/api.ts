import type { Page } from '@playwright/test'

export const demoUser = {
  id: '3f1b2a7c-0000-4000-8000-000000000001',
  email: 'demo@example.test',
  name: 'Demo Shopper',
  role: 'customer' as const,
  is_email_verified: true,
  created_at: '2026-01-01T09:00:00Z',
}

const apiOrigin = 'http://localhost:8081'

const corsHeaders = {
  'access-control-allow-origin': 'http://localhost:3100',
  'access-control-allow-credentials': 'true',
  'access-control-allow-headers': 'content-type, authorization',
  'access-control-allow-methods': 'GET, POST, PATCH, DELETE, OPTIONS',
}

type LoginMode = 'success' | 'invalid' | 'rate-limited'

export interface MockCartSeed {
  product_id: string
  quantity: number
}

export interface MockStateOptions {
  /** Cart lines to seed before the test starts. */
  cart?: MockCartSeed[]
  /** Replaces the default saved address; pass `[]` to start with none. */
  addresses?: Array<Record<string, unknown>>
  /** Price overrides keyed by product ID, in minor units. */
  prices?: Record<string, number>
  /** Product IDs the mock treats as out of stock. */
  out_of_stock?: string[]
}

interface MockApiOptions {
  login?: LoginMode
  /** Start the page load with a valid refresh cookie. */
  session?: boolean
  /** Reset cart, address, order, and idempotency state for this test. */
  state?: MockStateOptions
}

export async function resetMockApi(
  options: MockStateOptions = {},
): Promise<void> {
  const response = await fetch(`${apiOrigin}/__e2e/reset`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(options),
  })

  if (!response.ok) {
    throw new Error(`Mock API reset failed with status ${response.status}`)
  }
}

export async function setMockPrice(
  productId: string,
  priceMinor: number,
): Promise<void> {
  const response = await fetch(`${apiOrigin}/__e2e/price`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ product_id: productId, price_minor: priceMinor }),
  })

  if (!response.ok) {
    throw new Error(`Mock API price change failed with status ${response.status}`)
  }
}

/** Rename a catalog product so visual checks can include long names. */
export async function setMockProductName(
  productId: string,
  name: string,
): Promise<void> {
  const response = await fetch(`${apiOrigin}/__e2e/product-name`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ product_id: productId, name }),
  })

  if (!response.ok) {
    throw new Error(`Mock API name change failed with status ${response.status}`)
  }
}

export interface MockOrderSeed {
  status?: string
  items?: Array<{ product_id: string, quantity: number }>
  payment?: Record<string, unknown>
  refunds?: Array<Record<string, unknown>>
  created_at?: string
  payment_expires_at?: string
  [key: string]: unknown
}

export interface MockOrder {
  id: string
  order_number: number
  status: string
  total_minor: number
  [key: string]: unknown
}

export interface MockPaymentOutcome {
  status?: string
  initial_status?: string
  after_polls?: number
  failure_reason?: string
  next_action?: { type: string, url?: string }
}

export async function seedMockOrder(
  options: MockOrderSeed = {},
): Promise<MockOrder> {
  const response = await fetch(`${apiOrigin}/__e2e/order`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(options),
  })

  if (!response.ok) {
    throw new Error(`Mock API order seed failed with status ${response.status}`)
  }

  return response.json() as Promise<MockOrder>
}

export async function setMockPaymentOutcome(
  outcome: MockPaymentOutcome,
): Promise<void> {
  const response = await fetch(`${apiOrigin}/__e2e/payment-outcome`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(outcome),
  })

  if (!response.ok) {
    throw new Error(
      `Mock API payment outcome failed with status ${response.status}`,
    )
  }
}

function problem(code: string, status: number, title: string) {
  return { type: 'about:blank', title, status, code }
}

export async function mockApi(page: Page, options: MockApiOptions = {}) {
  const loginMode = options.login ?? 'success'
  let refreshValid = options.session ?? false

  await resetMockApi(options.state)

  await page.route(`${apiOrigin}/api/v1/auth/**`, async (route) => {
    const request = route.request()

    if (request.method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: corsHeaders })
      return
    }

    const { pathname } = new URL(request.url())

    if (pathname === '/api/v1/auth/refresh') {
      if (refreshValid) {
        await route.fulfill({
          status: 200,
          headers: { ...corsHeaders, 'content-type': 'application/json' },
          json: { access_token: 'e2e-access-token', user: demoUser },
        })
        return
      }

      await route.fulfill({
        status: 401,
        headers: {
          ...corsHeaders,
          'content-type': 'application/problem+json',
        },
        json: problem('TOKEN_EXPIRED', 401, 'Session expired'),
      })
      return
    }

    if (pathname === '/api/v1/auth/login') {
      if (loginMode === 'invalid') {
        await route.fulfill({
          status: 401,
          headers: {
            ...corsHeaders,
            'content-type': 'application/problem+json',
          },
          json: problem('INVALID_CREDENTIALS', 401, 'Invalid credentials'),
        })
        return
      }

      if (loginMode === 'rate-limited') {
        await route.fulfill({
          status: 429,
          headers: {
            ...corsHeaders,
            'content-type': 'application/problem+json',
            'retry-after': '2',
          },
          json: problem('RATE_LIMITED', 429, 'Too many requests'),
        })
        return
      }

      refreshValid = true
      await route.fulfill({
        status: 200,
        headers: { ...corsHeaders, 'content-type': 'application/json' },
        json: { access_token: 'e2e-access-token', user: demoUser },
      })
      return
    }

    if (pathname === '/api/v1/auth/register') {
      await route.fulfill({
        status: 200,
        headers: { ...corsHeaders, 'content-type': 'application/json' },
        json: { user: demoUser },
      })
      return
    }

    if (pathname === '/api/v1/auth/logout') {
      refreshValid = false
      await route.fulfill({ status: 204, headers: corsHeaders })
      return
    }

    await route.fulfill({
      status: 404,
      headers: { ...corsHeaders, 'content-type': 'application/problem+json' },
      json: problem('NOT_FOUND', 404, 'Not found'),
    })
  })
}
