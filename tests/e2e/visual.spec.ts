import { mkdir } from 'node:fs/promises'
import path from 'node:path'
import { expect, test, type Browser, type Page } from '@playwright/test'
import {
  mockApi,
  seedMockOrder,
  setMockProductName,
} from './support/api'

const aster = '00000000-0000-4000-8000-000000000001'

const longProductName
  = 'Aster Hardcover Notebook with 200 Dot-Grid Pages, Elastic Closure, and Ribbon Marker in Deep Charcoal'

const cors = {
  'access-control-allow-origin': 'http://localhost:3100',
  'access-control-allow-credentials': 'true',
  'access-control-allow-headers': 'authorization, content-type',
  'access-control-allow-methods': 'GET, OPTIONS',
  'access-control-expose-headers': 'retry-after, x-request-id',
  'content-type': 'application/problem+json',
}

type Theme = 'light' | 'dark'

async function openThemedPage(
  browser: Browser,
  width: number,
  theme: Theme,
  dpr = 1,
): Promise<{ context: Awaited<ReturnType<Browser['newContext']>>, page: Page }> {
  const context = await browser.newContext({
    viewport: { width, height: width < 768 ? 800 : 900 },
    deviceScaleFactor: dpr,
    colorScheme: theme,
  })

  // Nuxt color mode reads this key before the app boots, so the first frame is
  // already in the requested theme.
  await context.addInitScript((value) => {
    try {
      window.localStorage.setItem('storefront-theme', value)
    }
    catch {
      // Storage can be unavailable on the initial about:blank document.
    }
  }, theme)

  return { context, page: await context.newPage() }
}

async function settle(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await document.fonts.ready

    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
    })
  })
}

async function expectNoHorizontalOverflow(page: Page): Promise<void> {
  const overflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth
      - document.documentElement.clientWidth,
  )

  expect(overflow).toBeLessThanOrEqual(1)
}

async function focusByKeyboard(page: Page, label: RegExp): Promise<void> {
  for (let press = 0; press < 30; press += 1) {
    await page.keyboard.press('Tab')

    const focused = await page.evaluate(
      () => document.activeElement?.textContent?.trim() ?? '',
    )

    if (label.test(focused)) return
  }

  throw new Error(`Could not reach ${label} with the keyboard`)
}

type Scenario = (page: Page) => Promise<{ fullPage?: boolean }>

const scenarios: Record<string, Scenario> = {
  'home': async (page) => {
    await mockApi(page)
    await page.goto('/')
    await expect(
      page.getByRole('heading', { name: /Everyday essentials/ }),
    ).toBeVisible()
    return {}
  },

  'home-focus': async (page) => {
    await mockApi(page)
    await page.goto('/')
    await focusByKeyboard(page, /Browse products/)
    await expect(
      page.getByRole('link', { name: /Browse products/ }),
    ).toBeFocused()
    return {}
  },

  'zoom-200': async page => scenarios.home(page),

  'products': async (page) => {
    await mockApi(page)
    await page.goto('/products')
    await expect(
      page.getByRole('heading', { name: 'All products', exact: true }),
    ).toBeVisible()
    return {}
  },

  'products-empty': async (page) => {
    await mockApi(page)
    await page.goto('/products?q=zzzzzzzz')
    await expect(
      page.getByText('No products match these filters', { exact: true }),
    ).toBeVisible()
    return {}
  },

  'products-error': async (page) => {
    await mockApi(page)
    await page.goto('/products?q=trigger-error')
    await expect(
      page.getByText('We couldn’t load the catalog', { exact: true }),
    ).toBeVisible()
    return {}
  },

  'products-100': async (page) => {
    await mockApi(page)
    await page.goto('/products?limit=100')
    await expect(
      page.getByRole('heading', { name: 'All products', exact: true }),
    ).toBeVisible()
    return { fullPage: true }
  },

  'product-long-name': async (page) => {
    await mockApi(page)
    await setMockProductName(aster, longProductName)
    await page.goto(`/products/${aster}`)
    await expect(
      page.getByRole('heading', { name: longProductName, exact: true }),
    ).toBeVisible()
    return {}
  },

  'cart-empty': async (page) => {
    await mockApi(page, { session: true })
    await page.goto('/cart')
    await expect(
      page.getByText('Your cart is empty', { exact: true }),
    ).toBeVisible()
    return {}
  },

  'cart-loading': async (page) => {
    await mockApi(page, { session: true })

    await page.route('**/api/v1/cart', async (route) => {
      if (route.request().method() === 'OPTIONS') {
        await route.continue()
        return
      }

      // Hold the response so the delayed skeleton stays on screen.
      await new Promise(resolve => setTimeout(resolve, 15_000))
      await route.continue().catch(() => {})
    })

    await page.goto('/cart')
    await expect(
      page.getByRole('status', { name: 'Loading cart' }).first(),
    ).toBeVisible()
    return {}
  },

  'cart-error': async (page) => {
    await mockApi(page, { session: true })

    await page.route('**/api/v1/cart', async (route) => {
      if (route.request().method() === 'OPTIONS') {
        await route.fulfill({ status: 204, headers: cors })
        return
      }

      await route.fulfill({
        status: 500,
        headers: { ...cors, 'x-request-id': 'req_visual_cart' },
        json: {
          type: 'about:blank',
          title: 'Internal error',
          status: 500,
          code: 'INTERNAL',
        },
      })
    })

    await page.goto('/cart')
    await expect(
      page.getByText('We couldn’t load your cart', { exact: true }),
    ).toBeVisible()
    return {}
  },

  'login': async (page) => {
    await mockApi(page)
    await page.goto('/login')
    await expect(
      page.getByRole('heading', { name: 'Sign in', exact: true }),
    ).toBeVisible()
    return {}
  },

  'orders-empty': async (page) => {
    await mockApi(page, { session: true })
    await page.goto('/orders')
    await expect(
      page.getByText('No orders yet', { exact: true }),
    ).toBeVisible()
    return {}
  },

  'orders-loading': async (page) => {
    await mockApi(page, { session: true })

    await page.route('**/api/v1/orders', async (route) => {
      if (route.request().method() === 'OPTIONS') {
        await route.continue()
        return
      }

      await new Promise(resolve => setTimeout(resolve, 15_000))
      await route.continue().catch(() => {})
    })

    await page.goto('/orders')
    await expect(
      page.getByRole('status', { name: 'Loading orders' }).first(),
    ).toBeVisible()
    return {}
  },

  'orders-error': async (page) => {
    await mockApi(page, { session: true })

    await page.route('**/api/v1/orders', async (route) => {
      if (route.request().method() === 'OPTIONS') {
        await route.fulfill({ status: 204, headers: cors })
        return
      }

      await route.fulfill({
        status: 500,
        headers: { ...cors, 'x-request-id': 'req_visual_orders' },
        json: {
          type: 'about:blank',
          title: 'Internal error',
          status: 500,
          code: 'INTERNAL',
        },
      })
    })

    await page.goto('/orders')
    await expect(
      page.getByText('We couldn’t load your orders', { exact: true }),
    ).toBeVisible()
    return {}
  },

  'order-detail': async (page) => {
    await mockApi(page, { session: true })

    const order = await seedMockOrder({
      items: [{ product_id: aster, quantity: 1 }],
      order_number: 1_000_000_000_001,
      status: 'PAID',
      created_at: '2026-12-06T09:20:00.000Z',
      payment_expires_at: '2026-12-06T09:50:00.000Z',
      payment: {
        status: 'SUCCEEDED',
        method: 'card',
        created_at: '2026-12-06T09:21:00.000Z',
        updated_at: '2026-12-06T09:21:30.000Z',
      },
    })

    await page.goto(`/orders/${order.id}`)
    await expect(
      page.getByRole('heading', {
        name: `#${order.order_number}`,
        exact: true,
      }),
    ).toBeVisible()
    return {}
  },
}

interface MatrixCase {
  name: keyof typeof scenarios
  widths?: number[]
  themes?: Theme[]
  dpr?: number
}

const widths = [360, 768, 1280, 1440]
const themes: Theme[] = ['light', 'dark']

const matrix: MatrixCase[] = [
  { name: 'home' },
  { name: 'products' },
  { name: 'products-empty', widths: [360, 1280] },
  { name: 'products-error', widths: [360, 1280] },
  { name: 'products-100', widths: [1280] },
  { name: 'product-long-name', widths: [360, 1280] },
  { name: 'cart-empty' },
  { name: 'cart-loading', widths: [360, 1280] },
  { name: 'cart-error', widths: [360, 1280] },
  { name: 'login' },
  { name: 'orders-empty', widths: [360, 1280] },
  { name: 'orders-loading', widths: [360, 1280] },
  { name: 'orders-error', widths: [360, 1280] },
  { name: 'order-detail', widths: [360, 1280] },
  { name: 'home-focus', widths: [1280], themes: ['light'] },
  { name: 'zoom-200', widths: [640], themes: ['light'], dpr: 2 },
]

test.describe('visual regression', () => {
  const baselines: Array<{
    name: keyof typeof scenarios
    width: number
    theme: Theme
    fullPage?: boolean
  }> = [
    { name: 'home', width: 1280, theme: 'light' },
    { name: 'home', width: 1280, theme: 'dark' },
    { name: 'products', width: 360, theme: 'light' },
    { name: 'cart-empty', width: 360, theme: 'dark' },
    { name: 'login', width: 1280, theme: 'light' },
    { name: 'order-detail', width: 1280, theme: 'light' },
  ]

  for (const baseline of baselines) {
    test(`${baseline.name} at ${baseline.width}px in ${baseline.theme} mode`, async ({
      browser,
    }) => {
      const { context, page } = await openThemedPage(
        browser,
        baseline.width,
        baseline.theme,
      )

      try {
        const { fullPage } = await scenarios[baseline.name](page)
        await settle(page)

        await expect(page).toHaveScreenshot(
          `${baseline.name}-${baseline.theme}-${baseline.width}.png`,
          { fullPage: fullPage ?? baseline.fullPage ?? false },
        )
      }
      finally {
        await context.close()
      }
    })
  }
})

test.describe('review matrix', () => {
  test.setTimeout(300_000)

  test('captures the design review matrix', async ({ browser }) => {
    const directory = path.join(
      process.cwd(),
      'test-results',
      'visual-matrix',
    )
    await mkdir(directory, { recursive: true })

    for (const entry of matrix) {
      const entryThemes = entry.themes ?? themes
      const entryWidths = entry.widths ?? widths

      for (const theme of entryThemes) {
        for (const width of entryWidths) {
          const { context, page } = await openThemedPage(
            browser,
            width,
            theme,
            entry.dpr,
          )

          try {
            const { fullPage } = await scenarios[entry.name](page)
            await settle(page)
            await expectNoHorizontalOverflow(page)

            const suffix = entry.dpr === 2 ? '-2x' : ''
            const file = path.join(
              directory,
              `${theme}-${width}${suffix}-${entry.name}.png`,
            )

            await page.screenshot({
              path: file,
              fullPage: fullPage ?? false,
              animations: 'disabled',
              caret: 'hide',
            })
          }
          finally {
            await context.close()
          }
        }
      }
    }
  })
})
