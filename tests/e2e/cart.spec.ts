import { expect, test } from '@playwright/test'
import { mockApi } from './support/api'

const aster = {
  product_id: '00000000-0000-4000-8000-000000000001',
  quantity: 2,
}
const cocaCola = {
  product_id: '00000000-0000-4000-8000-000000000003',
  quantity: 3,
}

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
})

test('renders a demo cart with two line items and reconciled totals', async ({
  page,
}) => {
  await mockApi(page, {
    session: true,
    state: { cart: [aster, cocaCola] },
  })
  await page.goto('/cart')

  await expect(
    page.getByRole('heading', { level: 1, name: 'Your cart' }),
  ).toBeVisible()
  await expect(page.getByText('5 items')).toBeVisible()

  await expect(page.getByText('Aster Notebook')).toBeVisible()
  await expect(page.getByText('Coca-Cola 500ml')).toBeVisible()

  // Subtotal 2,808.00 + flat 500.00 delivery.
  await expect(page.getByText('KSh 2,808.00')).toBeVisible()
  await expect(page.getByText('KSh 3,308.00')).toBeVisible()
})

test('updates quantities and removes a line without losing the summary', async ({
  page,
}) => {
  await mockApi(page, {
    session: true,
    state: { cart: [aster, cocaCola] },
  })
  await page.goto('/cart')

  await page
    .getByRole('button', { name: 'Increase quantity for Aster Notebook' })
    .click()

  await expect(page.getByText('6 items')).toBeVisible()
  await expect(page.getByText('KSh 4,607.00')).toBeVisible()

  await page
    .getByRole('button', { name: 'Remove Coca-Cola 500ml from cart' })
    .click()

  await expect(page.getByText('Coca-Cola 500ml')).toHaveCount(0)
  await expect(page.getByText('3 items')).toBeVisible()
  await expect(page.getByText('KSh 4,397.00')).toBeVisible()
})

test('shows the empty state with a way back to the catalog', async ({
  page,
}) => {
  await mockApi(page, { session: true })
  await page.goto('/cart')

  await expect(page.getByText('Your cart is empty')).toBeVisible()
  await expect(
    page.getByRole('link', { name: 'Browse products' }),
  ).toBeVisible()
})

test('sends a guest to sign in and completes the pending add on return', async ({
  page,
}) => {
  await mockApi(page)
  await page.goto('/products/00000000-0000-4000-8000-000000000001')

  await page.getByRole('button', { name: 'Add to cart' }).click()

  await expect(page).toHaveURL(/\/login\?redirect=/)

  await page.getByLabel('Email').fill('demo@example.test')
  await page.getByLabel(/^Password/).fill('Demo-Password-123!')
  await page.getByRole('button', { name: 'Sign in' }).click()

  await expect(page).toHaveURL(
    /\/products\/00000000-0000-4000-8000-000000000001$/,
  )
  await expect(page.getByText('Added to cart.')).toBeVisible()
  await expect(
    page.getByRole('link', { name: 'Cart, 1 item' }),
  ).toBeVisible()

  await page.getByRole('link', { name: 'View cart' }).click()

  await expect(
    page.getByRole('heading', { level: 1, name: 'Your cart' }),
  ).toBeVisible()
  await expect(page.getByText('Aster Notebook')).toBeVisible()
  await expect(page.getByText('KSh 1,799.00')).toBeVisible()
})
