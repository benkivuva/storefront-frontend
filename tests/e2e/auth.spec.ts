import { expect, test } from '@playwright/test'
import { mockApi } from './support/api'

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
})

test('has a labelled sign-in form', async ({ page }) => {
  await mockApi(page)
  await page.goto('/login')

  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible()
  await expect(page.getByLabel('Email')).toBeVisible()
  await expect(page.getByLabel(/^Password/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible()
})

test('rejects invalid credentials without leaving the page', async ({ page }) => {
  await mockApi(page, { login: 'invalid' })
  await page.goto('/login')

  await page.getByLabel('Email').fill('demo@example.test')
  await page.getByLabel(/^Password/).fill('wrong-password')
  await page.getByRole('button', { name: 'Sign in' }).click()

  await expect(page.getByRole('alert')).toContainText(
    'Email or password is incorrect.',
  )
  await expect(page).toHaveURL(/\/login$/)
})

test('signs in and opens the account page', async ({ page }) => {
  await mockApi(page)
  await page.goto('/login')

  await page.getByLabel('Email').fill('demo@example.test')
  await page.getByLabel(/^Password/).fill('Demo-Password-123!')
  await page.getByRole('button', { name: 'Sign in' }).click()

  await expect(page).toHaveURL(/\/account$/)
  await expect(page.getByRole('heading', { name: 'Demo Shopper' })).toBeVisible()
  await expect(page.getByText('demo@example.test')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Account' })).toBeVisible()
})

test('returns visitors to the page they requested after signing in', async ({
  page,
}) => {
  await mockApi(page)
  await page.goto('/account')

  await expect(page).toHaveURL(
    /\/login\?redirect=(?:%2F|\/)account&reason=expired/,
  )
  await expect(page.getByText('Your session expired. Please sign in again.')).toBeVisible()

  await page.getByLabel('Email').fill('demo@example.test')
  await page.getByLabel(/^Password/).fill('Demo-Password-123!')
  await page.getByRole('button', { name: 'Sign in' }).click()

  await expect(page).toHaveURL(/\/account$/)
  await expect(page.getByRole('heading', { name: 'Demo Shopper' })).toBeVisible()
})

test('restores an existing session from the refresh cookie', async ({ page }) => {
  await mockApi(page, { session: true })
  await page.goto('/account')

  await expect(page.getByRole('heading', { name: 'Demo Shopper' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible()
})

test('validates the password confirmation before registering', async ({ page }) => {
  await mockApi(page)
  await page.goto('/register')

  await page.getByLabel('Email').fill('demo@example.test')
  await page.getByLabel(/^Password/).fill('Demo-Password-123!')
  await page.getByLabel('Confirm password').fill('Demo-Password-456!')
  await page.getByRole('button', { name: 'Create account' }).click()

  await expect(page.getByText('Passwords do not match.')).toBeVisible()
  await expect(page).toHaveURL(/\/register$/)
})

test('creates an account, signs in, and lands on the account page', async ({
  page,
}) => {
  await mockApi(page)
  await page.goto('/register')

  await page.getByLabel('Name').fill('Demo Shopper')
  await page.getByLabel('Email').fill('demo@example.test')
  await page.getByLabel(/^Password/).fill('Demo-Password-123!')
  await page.getByLabel('Confirm password').fill('Demo-Password-123!')
  await page.getByRole('button', { name: 'Create account' }).click()

  await expect(page).toHaveURL(/\/account$/)
  await expect(page.getByRole('heading', { name: 'Demo Shopper' })).toBeVisible()
})

test('signs out and returns to the login page', async ({ page }) => {
  await mockApi(page, { session: true })
  await page.goto('/account')

  await page.getByRole('button', { name: 'Sign out' }).click()

  await expect(page).toHaveURL(/\/login$/)
  await expect(page.getByRole('link', { name: 'Sign in' })).toBeVisible()
})
