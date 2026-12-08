import { expect, test } from '@playwright/test'
import { mockApi } from './support/api'

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
})

test('renders the storefront shell', async ({ page }) => {
  await mockApi(page)
  await page.goto('/')

  await expect(
    page.getByRole('heading', { level: 1, name: /everyday essentials/i }),
  ).toBeVisible()
  await expect(
    page.getByRole('link', { name: 'Storefront home' }),
  ).toBeVisible()
  await expect(page.getByRole('link', { name: 'Sign in' })).toBeVisible()
})

test('toggles dark mode and persists the preference', async ({ page }) => {
  await mockApi(page)
  await page.goto('/')

  const html = page.locator('html')
  await expect(html).not.toHaveClass(/dark/)

  await page.getByRole('button', { name: 'Toggle color theme' }).click()
  await expect(html).toHaveClass(/dark/)

  const stored = await page.evaluate(() =>
    localStorage.getItem('storefront-theme'),
  )
  expect(stored).toBe('dark')

  await page.reload()
  await expect(page.locator('html')).toHaveClass(/dark/)
})

test('renders a useful not-found page', async ({ page }) => {
  await mockApi(page)
  await page.goto('/no-such-page')

  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible()
  await page.getByRole('button', { name: 'Back home' }).click()
  await expect(page).toHaveURL(/\/$/)
})
