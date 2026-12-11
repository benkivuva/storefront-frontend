import { defineConfig, devices } from '@playwright/test'

const appUrl = 'http://localhost:3100'
const mockApiUrl = 'http://localhost:8081'

const appEnv = {
  NUXT_API_BASE: mockApiUrl,
  NUXT_PUBLIC_API_BASE: mockApiUrl,
  NUXT_PUBLIC_SITE_URL: appUrl,
}

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  workers: 1,
  reporter: process.env.CI
    ? [['github'], ['html', { open: 'never' }]]
    : [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: appUrl,
    trace: 'on-first-retry',
  },
  expect: {
    toHaveScreenshot: {
      animations: 'disabled',
      caret: 'hide',
      maxDiffPixelRatio: 0.01,
    },
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: [
    {
      // SSR catalog reads happen on the Nuxt server, outside page.route().
      command: 'node tests/e2e/support/mock-api.mjs',
      url: `${mockApiUrl}/health`,
      reuseExistingServer: !process.env.CI,
      timeout: 30_000,
    },
    {
      command: process.env.CI
        ? 'corepack pnpm preview --port 3100'
        : 'corepack pnpm dev --port 3100',
      url: appUrl,
      reuseExistingServer: !process.env.CI,
      timeout: 180_000,
      env: appEnv,
    },
  ],
})
