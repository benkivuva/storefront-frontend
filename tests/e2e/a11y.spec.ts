import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { mockApi } from './support/api'

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
})

test('home page has no detectable accessibility violations', async ({ page }) => {
  await mockApi(page)
  await page.goto('/')

  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa'])
    .analyze()

  expect(results.violations).toEqual([])
})

test('login page has no detectable accessibility violations', async ({ page }) => {
  await mockApi(page)
  await page.goto('/login')

  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa'])
    .analyze()

  expect(results.violations).toEqual([])
})

test('register page has no detectable accessibility violations', async ({
  page,
}) => {
  await mockApi(page)
  await page.goto('/register')

  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa'])
    .analyze()

  expect(results.violations).toEqual([])
})

test('catalog page has no detectable accessibility violations', async ({
  page,
}) => {
  await mockApi(page)
  await page.goto('/products')

  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa'])
    .analyze()

  expect(results.violations).toEqual([])
})

test('product detail has no detectable accessibility violations', async ({
  page,
}) => {
  await mockApi(page)
  await page.goto('/products/00000000-0000-4000-8000-000000000001')

  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa'])
    .analyze()

  expect(results.violations).toEqual([])
})

test('search suggestions have no detectable accessibility violations', async ({
  page,
}) => {
  await mockApi(page)
  await page.goto('/products')

  await page.getByRole('combobox', { name: 'Search products' }).fill('towel')
  await expect(
    page.getByRole('listbox', { name: 'Product suggestions' }),
  ).toBeVisible()

  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa'])
    .analyze()

  expect(results.violations).toEqual([])
})

test('cart page has no detectable accessibility violations', async ({
  page,
}) => {
  await mockApi(page, {
    session: true,
    state: {
      cart: [
        { product_id: '00000000-0000-4000-8000-000000000001', quantity: 2 },
        { product_id: '00000000-0000-4000-8000-000000000003', quantity: 3 },
      ],
    },
  })
  await page.goto('/cart')

  await expect(page.getByText('5 items')).toBeVisible()

  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa'])
    .analyze()

  expect(results.violations).toEqual([])
})

test('checkout page has no detectable accessibility violations', async ({
  page,
}) => {
  await mockApi(page, {
    session: true,
    state: {
      cart: [
        { product_id: '00000000-0000-4000-8000-000000000001', quantity: 1 },
      ],
    },
  })
  await page.goto('/checkout')

  await expect(
    page.getByRole('button', { name: 'Place order' }),
  ).toBeVisible()

  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa'])
    .analyze()

  expect(results.violations).toEqual([])
})
