import { expect, test } from '@playwright/test'
import { mockApi, seedMockOrder } from './support/api'

const aster = '00000000-0000-4000-8000-000000000001'
const coke = '00000000-0000-4000-8000-000000000003'

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
})

test('lists orders newest first and paginates the full history', async ({
  page,
}) => {
  await mockApi(page, { session: true })

  for (let index = 1; index <= 12; index += 1) {
    await seedMockOrder({
      items: [{ product_id: aster, quantity: 1 }],
      status: index % 2 === 0 ? 'PAID' : 'PENDING_PAYMENT',
      created_at: `2026-12-${String(index).padStart(2, '0')}T09:00:00Z`,
    })
  }

  await page.goto('/orders')

  await expect(
    page.getByRole('heading', { name: 'Your orders' }),
  ).toBeVisible()
  await expect(page.getByText('Showing 1–10 of 12 orders')).toBeVisible()
  await expect(page.getByText('Page 1 of 2')).toBeVisible()

  const listItems = page.locator('section > ul > li')
  await expect(listItems).toHaveCount(10)

  await page.getByRole('button', { name: 'Next' }).click()

  await expect(page.getByText('Showing 11–12 of 12 orders')).toBeVisible()
  await expect(page.getByText('Page 2 of 2')).toBeVisible()
  await expect(listItems).toHaveCount(2)
  await expect(
    page.getByRole('button', { name: 'Next' }),
  ).toBeDisabled()
})

test('shows an empty state before the first order', async ({ page }) => {
  await mockApi(page, { session: true })
  await page.goto('/orders')

  await expect(page.getByText('No orders yet')).toBeVisible()
  await expect(
    page.getByRole('link', { name: 'Browse products' }),
  ).toBeVisible()
})

test('cancels a pending order after confirmation', async ({ page }) => {
  await mockApi(page, { session: true })
  const order = await seedMockOrder({
    items: [{ product_id: coke, quantity: 2 }],
  })

  await page.goto(`/orders/${order.id}`)
  await expect(page.getByText('Pending payment').first()).toBeVisible()

  await page.getByRole('button', { name: 'Cancel order' }).click()
  await expect(
    page.getByText('This releases your reserved items and cannot be undone.'),
  ).toBeVisible()

  await page.getByRole('button', { name: 'Yes, cancel order' }).click()

  await expect(page.getByText('Cancelled').first()).toBeVisible()
  await expect(
    page.getByRole('button', { name: 'Cancel order' }),
  ).toHaveCount(0)
  await expect(page.getByText('This order was cancelled.')).toBeVisible()
})

test('shows refund details for a refunded order', async ({ page }) => {
  await mockApi(page, { session: true })
  const order = await seedMockOrder({
    status: 'REFUND_PENDING',
    items: [{ product_id: aster, quantity: 1 }],
    payment: { status: 'SUCCEEDED', method: 'card' },
    refunds: [
      {
        status: 'PENDING',
        amount_minor: 50_000,
        reason: 'Damaged on arrival.',
      },
    ],
  })

  await page.goto(`/orders/${order.id}`)

  await expect(page.getByRole('heading', { name: 'Refunds' })).toBeVisible()
  await expect(page.getByText('Refund pending').first()).toBeVisible()
  await expect(page.getByText('Damaged on arrival.')).toBeVisible()
  const refund = page
    .getByRole('listitem')
    .filter({ hasText: 'Damaged on arrival.' })
  await expect(refund.getByText('KSh 500.00')).toBeVisible()
})
