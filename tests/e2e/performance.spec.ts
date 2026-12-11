import { expect, test, type Page } from '@playwright/test'
import { mockApi } from './support/api'

const budgets = {
  lcp: 2_500,
  cls: 0.1,
  inp: 200,
}

const metricsScript = () => {
  const state: { lcp: number, cls: number, inp: number } = {
    lcp: 0,
    cls: 0,
    inp: 0,
  }

  Object.defineProperty(window, '__perf', { value: state, writable: true })

  new PerformanceObserver((list) => {
    const entries = list.getEntries()
    const last = entries.at(-1)
    if (last) state.lcp = last.startTime
  }).observe({ type: 'largest-contentful-paint', buffered: true })

  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      const shift = entry as PerformanceEntry & {
        value?: number
        hadRecentInput?: boolean
      }

      if (!shift.hadRecentInput) state.cls += shift.value ?? 0
    }
  }).observe({ type: 'layout-shift', buffered: true })

  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      if (entry.duration > state.inp) state.inp = entry.duration
    }
  }).observe({
    type: 'event',
    buffered: true,
    durationThreshold: 16,
  } as PerformanceObserverInit)
}

async function metrics(page: Page) {
  return page.evaluate(() => {
    const state = (window as unknown as {
      __perf: { lcp: number, cls: number, inp: number }
    }).__perf

    return { ...state }
  })
}

async function resetInp(page: Page): Promise<void> {
  await page.evaluate(() => {
    const state = (window as unknown as {
      __perf: { inp: number }
    }).__perf

    state.inp = 0
  })
}

async function settle(page: Page) {
  await page.waitForLoadState('load')
  await page.waitForTimeout(750)
}

test.describe('performance budget', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(metricsScript)
  })

  test('the catalog landing page paints quickly and stays stable', async ({
    page,
  }) => {
    await mockApi(page)
    await page.goto('/')
    await settle(page)

    const { lcp, cls } = await metrics(page)

    expect(lcp).toBeGreaterThan(0)
    expect(lcp).toBeLessThanOrEqual(budgets.lcp)
    expect(cls).toBeLessThanOrEqual(budgets.cls)
  })

  test('a product page paints quickly and stays stable', async ({ page }) => {
    await mockApi(page)
    await page.goto('/products')
    await settle(page)

    const { lcp, cls } = await metrics(page)

    expect(lcp).toBeGreaterThan(0)
    expect(lcp).toBeLessThanOrEqual(budgets.lcp)
    expect(cls).toBeLessThanOrEqual(budgets.cls)
  })

  test('typing in catalog search stays responsive', async ({ page }) => {
    await mockApi(page)
    await page.goto('/products')

    const search = page.getByRole('combobox', { name: 'Search products' })
    await search.click()
    await page.waitForTimeout(100)
    // Measure the typing interaction, not focus setup from the click.
    await resetInp(page)
    await search.pressSequentially('kettle', { delay: 40 })
    await page.waitForTimeout(400)

    const { inp } = await metrics(page)

    expect(inp).toBeGreaterThan(0)
    expect(inp).toBeLessThanOrEqual(budgets.inp)
  })

  test('the document preconnects to the API and preloads the UI font', async ({
    page,
  }) => {
    await mockApi(page)
    await page.goto('/')

    await expect(
      page.locator('link[rel="preconnect"][href="http://localhost:8081"]'),
    ).toHaveCount(1)
    await expect(
      page.locator('link[rel="preload"][href="/fonts/InterVariable.woff2"]'),
    ).toHaveCount(1)
  })
})
