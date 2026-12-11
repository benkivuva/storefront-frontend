import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { mockApi, seedMockOrder } from './support/api'

const aster = '00000000-0000-4000-8000-000000000001'

async function expectNoHorizontalOverflow(page: Page) {
  await expect
    .poll(async () =>
      page.evaluate(
        () =>
          document.documentElement.scrollWidth
          - document.documentElement.clientWidth,
      ),
    )
    .toBeLessThanOrEqual(1)
}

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

test('orders list has no detectable accessibility violations', async ({
  page,
}) => {
  await mockApi(page, { session: true })
  await page.goto('/orders')

  await expect(page.getByText('No orders yet')).toBeVisible()

  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa'])
    .analyze()

  expect(results.violations).toEqual([])
})

test('order detail with payment methods has no detectable accessibility violations', async ({
  page,
}) => {
  await mockApi(page, { session: true })
  const order = await seedMockOrder({
    items: [{ product_id: '00000000-0000-4000-8000-000000000001', quantity: 1 }],
  })
  await page.goto(`/orders/${order.id}`)

  await page.getByRole('radio', { name: /M-Pesa/i }).check()
  await expect(
    page.getByLabel('Mobile money phone number'),
  ).toBeVisible()

  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa'])
    .analyze()

  expect(results.violations).toEqual([])
})

test('the skip link moves focus into the main landmark with a visible ring', async ({
  page,
}) => {
  await mockApi(page)
  await page.goto('/')

  await page.keyboard.press('Tab')

  const skipLink = page.getByRole('link', { name: 'Skip to content' })
  await expect(skipLink).toBeFocused()

  const outline = await skipLink.evaluate((element) => {
    const style = getComputedStyle(element)
    return {
      style: style.outlineStyle,
      width: Number.parseFloat(style.outlineWidth),
    }
  })

  expect(outline.style).not.toBe('none')
  expect(outline.width).toBeGreaterThan(0)

  await page.keyboard.press('Enter')
  await expect(page.locator('#main')).toBeFocused()
})

test('closing the cancel dialog restores focus to its trigger', async ({
  page,
}) => {
  await mockApi(page, { session: true })
  const order = await seedMockOrder({
    items: [{ product_id: aster, quantity: 1 }],
  })

  await page.goto(`/orders/${order.id}`)

  const trigger = page.getByRole('button', { name: 'Cancel order' })
  await trigger.focus()
  await trigger.press('Enter')

  await expect(page.getByRole('dialog')).toBeVisible()

  await page.keyboard.press('Escape')

  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(trigger).toBeFocused()
})

test('key pages fit a 320px viewport without horizontal scrolling', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 720 })
  await mockApi(page, { session: true })

  for (const path of ['/', '/products', '/cart', '/orders', '/login']) {
    await page.goto(path)
    await expectNoHorizontalOverflow(page)
  }
})

test.describe('200% zoom', () => {
  // A 1280px window at 200% zoom exposes a 640px CSS viewport at 2x DPR.
  test.use({
    viewport: { width: 640, height: 450 },
    deviceScaleFactor: 2,
  })

  test('key pages reflow without horizontal scrolling', async ({ page }) => {
    await mockApi(page, { session: true })

    for (const path of ['/', '/products', '/cart', '/orders']) {
      await page.goto(path)
      await expectNoHorizontalOverflow(page)
    }
  })
})
