import { expect, test } from '@playwright/test'
import { mockApi } from './support/api'

const corsHeaders = {
  'access-control-allow-origin': 'http://localhost:3100',
  'access-control-allow-credentials': 'true',
  'access-control-expose-headers': 'retry-after, x-request-id',
  'content-type': 'application/problem+json',
}

function sessionExpired() {
  return { type: 'about:blank', title: 'Session expired', status: 401, code: 'TOKEN_EXPIRED' }
}

test('signing out in one tab signs out the others', async ({ context }) => {
  const first = await context.newPage()
  await mockApi(first, { session: true })
  await first.goto('/account')
  await expect(first.getByRole('heading', { name: 'Demo Shopper' })).toBeVisible()

  const second = await context.newPage()
  await mockApi(second, { session: true })
  await second.goto('/account')
  await expect(second.getByRole('heading', { name: 'Demo Shopper' })).toBeVisible()

  await first.getByRole('button', { name: 'Sign out' }).click()

  await expect(first.getByRole('link', { name: 'Sign in' })).toBeVisible()
  await expect(second.getByRole('link', { name: 'Sign in' })).toBeVisible()
})

test('a terminal session loss clears the other tabs', async ({ context }) => {
  const first = await context.newPage()
  await mockApi(first, { session: true })
  await first.goto('/account')
  await expect(first.getByRole('heading', { name: 'Demo Shopper' })).toBeVisible()

  const second = await context.newPage()
  await mockApi(second, { session: true })
  await second.goto('/account')
  await expect(second.getByRole('heading', { name: 'Demo Shopper' })).toBeVisible()

  await first.route('**/api/v1/auth/refresh', async (route) => {
    await route.fulfill({
      status: 401,
      headers: corsHeaders,
      json: sessionExpired(),
    })
  })
  await first.route('**/api/v1/orders', async (route) => {
    await route.fulfill({
      status: 401,
      headers: corsHeaders,
      json: sessionExpired(),
    })
  })

  await first.goto('/orders')

  await expect(second.getByRole('link', { name: 'Sign in' })).toBeVisible()
})
