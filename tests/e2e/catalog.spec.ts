import { expect, test } from '@playwright/test'
import { mockApi } from './support/api'

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
})

test('renders the catalog in server HTML without authentication', async ({
  request,
}) => {
  const response = await request.get('/products')
  expect(response.status()).toBe(200)

  const html = await response.text()
  expect(html).toContain('Aster Notebook')
  expect(html).toContain('KSh 1,299.00')
  expect(html).toContain('Electronics')
  expect(html).toContain('Search by name or SKU')
})

test('opens a product detail from the grid', async ({ page }) => {
  await mockApi(page)
  await page.goto('/products')

  await expect(
    page.getByRole('heading', { level: 1, name: 'All products' }),
  ).toBeVisible()
  await expect(
    page.getByRole('link', { name: /Aster Notebook/ }),
  ).toBeVisible()

  await page.getByRole('link', { name: /Aster Notebook/ }).click()

  await expect(page).toHaveURL(
    /\/products\/00000000-0000-4000-8000-000000000001$/,
  )
  await expect(
    page.getByRole('heading', { level: 1, name: 'Aster Notebook' }),
  ).toBeVisible()
  await expect(page.getByText('KSh 1,299.00').first()).toBeVisible()
  await expect(page.getByText('Includes 16% VAT').first()).toBeVisible()
  await expect(page.getByText('ELC-100').first()).toBeVisible()
  await expect(
    page.getByRole('link', { name: 'Browse more products' }),
  ).toBeVisible()
})

test('keeps category, availability, sort, search, and price in the URL', async ({
  page,
}) => {
  await mockApi(page)
  await page.goto('/products')

  await page.getByRole('link', { name: 'Electronics', exact: true }).click()
  await expect(page).toHaveURL(/category=electronics/)
  await expect(
    page.getByRole('heading', { level: 1, name: 'Electronics' }),
  ).toBeVisible()
  await expect(page.getByRole('link', { name: /Aster Notebook/ })).toBeVisible()
  await expect(page.getByRole('link', { name: /Coca-Cola/ })).toHaveCount(0)

  await page.reload()
  await expect(
    page.getByRole('heading', { level: 1, name: 'Electronics' }),
  ).toBeVisible()
  await expect(page.getByRole('link', { name: /Aster Notebook/ })).toBeVisible()

  await page.getByLabel('In stock only').check()
  await expect(page).toHaveURL(/in_stock=true/)
  await expect(page.getByRole('link', { name: /Electric Kettle/ })).toHaveCount(0)

  await page.getByLabel('Sort').selectOption('price_asc')
  await expect(page).toHaveURL(/sort=price_asc/)
  await expect(
    page.locator('main [role="list"] h2').first(),
  ).toHaveText('Air Freshener 3')

  await page.getByLabel('Search products').fill('kettle')
  await expect(page).toHaveURL(/q=kettle/)

  await page.getByRole('button', { name: 'Clear search' }).click()
  await expect(page).not.toHaveURL(/q=/)

  const minimum = page.getByLabel('Minimum')
  const maximum = page.getByLabel('Maximum')
  await minimum.fill('100')
  await maximum.fill('300')

  const requestPromise = page.waitForRequest((request) => {
    const url = new URL(request.url())
    return (
      url.pathname === '/api/v1/products'
      && url.searchParams.get('min_price') === '10000'
      && url.searchParams.get('max_price') === '30000'
    )
  })

  await page.getByRole('button', { name: 'Apply price' }).click()
  await requestPromise

  await expect(page).toHaveURL(/min_price=100/)
  await expect(page).toHaveURL(/max_price=300/)
  await expect(page.getByRole('link', { name: /Aster Notebook/ })).toHaveCount(0)

  await page.reload()
  await expect(page.getByLabel('Minimum')).toHaveValue('100')
  await expect(page.getByLabel('Maximum')).toHaveValue('300')
})

test('paginates forward and back for offset sorts', async ({ page }) => {
  await mockApi(page)
  await page.goto('/products?sort=price_asc')

  const firstProduct = page.locator('main [role="list"] h2').first()
  await expect(firstProduct).toHaveText('Coca-Cola 500ml')

  // Delay the client fetch so the loading surface is observable while the
  // next page is in flight.
  await page.route('**/api/v1/products*', async (route) => {
    await new Promise(resolve => setTimeout(resolve, 600))
    await route.continue()
  })

  await page.getByRole('link', { name: 'Next' }).click()

  await expect(
    page.getByRole('status', { name: 'Loading products' }),
  ).toBeVisible()

  await expect(page).toHaveURL(/sort=price_asc/)
  await expect(page).toHaveURL(/cursor=20/)
  await expect(page.getByText('Page 2')).toBeVisible()
  await expect(page.locator('main [role="list"] h2').first()).not.toHaveText(
    'Coca-Cola 500ml',
  )

  const gridTop = await page
    .locator('main [role="list"]')
    .evaluate(element => element.getBoundingClientRect().top)
  expect(gridTop).toBeGreaterThan(0)
  expect(gridTop).toBeLessThan(300)

  await page.getByRole('link', { name: 'Previous' }).click()

  await expect(page).not.toHaveURL(/cursor=20/)
  await expect(page.locator('main [role="list"] h2').first()).toHaveText(
    'Coca-Cola 500ml',
  )
})

test('paginates newest products with a created_at cursor', async ({ page }) => {
  await mockApi(page)
  await page.goto('/products')

  await expect(page.getByRole('link', { name: /Aster Notebook/ })).toBeVisible()

  for (let pageNumber = 2; pageNumber <= 6; pageNumber += 1) {
    await page.getByRole('link', { name: 'Next' }).click()
    await expect(page).toHaveURL(
      new RegExp(`[?&]page=${pageNumber}(?:&|$)`),
    )
    await expect(page.getByText(`Page ${pageNumber}`)).toBeVisible()
  }

  await expect(
    page.getByRole('link', { name: /Aster Notebook/ }),
  ).toHaveCount(0)

  await page.getByRole('link', { name: 'Previous' }).click()

  await expect(page.getByText('Page 5')).toBeVisible()
  await expect(page).toHaveURL(/[?&]page=5(?:&|$)/)
})

test('shows designed empty and error states', async ({ page }) => {
  await mockApi(page)

  await page.goto('/products?q=no-such-product')
  await expect(page.getByText('No products match these filters')).toBeVisible()

  await page.getByRole('button', { name: 'Clear filters' }).click()
  await expect(page).toHaveURL(/\/products$/)
  await expect(page.getByRole('link', { name: /Aster Notebook/ })).toBeVisible()

  await page.goto('/products?q=trigger-error')
  await expect(page.getByRole('alert')).toContainText(
    'We couldn’t load the catalog',
  )
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible()
})

test('handles missing and failing product details', async ({ page }) => {
  await mockApi(page)

  await page.goto('/products/00000000-0000-4000-8000-000000000404')
  await expect(
    page.getByRole('heading', { name: 'Page not found' }),
  ).toBeVisible()

  await page.goto('/products/00000000-0000-4000-8000-00000000e500')
  await expect(page.getByRole('alert')).toContainText(
    'We couldn’t load this product',
  )
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible()
})

test('suggests products while typing and navigates with the keyboard', async ({
  page,
}) => {
  await mockApi(page)
  await page.goto('/products')

  const search = page.getByRole('combobox', { name: 'Search products' })

  const typeaheadRequest = page.waitForRequest((request) => {
    const url = new URL(request.url())
    return (
      url.pathname === '/api/v1/products'
      && url.searchParams.get('q') === 'pana'
      && url.searchParams.get('limit') === '5'
    )
  })

  await search.fill('pana')
  await typeaheadRequest

  const listbox = page.getByRole('listbox', { name: 'Product suggestions' })
  await expect(listbox).toBeVisible()

  const option = page.getByRole('option', { name: /Panadol Extra 500mg/ })
  await expect(option).toContainText('KSh 120.00')

  await search.press('ArrowDown')
  await expect(option).toHaveAttribute('aria-selected', 'true')

  await search.press('Enter')
  await expect(page).toHaveURL(
    /\/products\/00000000-0000-4000-8000-000000000010$/,
  )
  await expect(
    page.getByRole('heading', { level: 1, name: 'Panadol Extra 500mg' }),
  ).toBeVisible()
})

test('closes suggestions on escape and outside clicks, and reports no matches', async ({
  page,
}) => {
  await mockApi(page)
  await page.goto('/products')

  const search = page.getByRole('combobox', { name: 'Search products' })

  await search.fill('a')
  await expect(
    page.getByRole('listbox').getByRole('option'),
  ).toHaveCount(5)

  await search.fill('zzzz')
  await expect(page.getByText('No matches found')).toBeVisible()

  await page.getByRole('heading', { level: 1, name: 'All products' }).click()
  await expect(page.getByRole('listbox')).toHaveCount(0)

  await search.fill('pana')
  await expect(page.getByRole('listbox')).toBeVisible()
  await search.press('Escape')
  await expect(page.getByRole('listbox')).toHaveCount(0)

  await search.fill('pana')
  await page.getByRole('option', { name: /Panadol Extra 500mg/ }).click()
  await expect(page).toHaveURL(
    /\/products\/00000000-0000-4000-8000-000000000010$/,
  )
})

test('highlights the active search term in product titles', async ({ page }) => {
  await mockApi(page)
  await page.goto('/products?q=towel')

  const highlighted = page.locator('main [role="list"] h2 mark').first()
  await expect(highlighted).toBeVisible()
  await expect(highlighted).toHaveText('Towel')
  await expect(highlighted).toHaveClass(/font-semibold/)
  await expect(
    page.locator('main [role="list"] h2').first(),
  ).toHaveText('Bath Towel')
})

test('updates the URL on Enter and clears the search on Escape', async ({
  page,
}) => {
  await mockApi(page)
  await page.goto('/products')

  const search = page.getByRole('combobox', { name: 'Search products' })

  await search.fill('kettle')
  await search.press('Enter')

  await expect(page).toHaveURL(/[?&]q=kettle(?:&|$)/)
  await expect(search).toHaveValue('kettle')

  await search.press('Escape')

  await expect(search).toHaveValue('')
  await expect(page).toHaveURL(/\/products$/)
})

test('opens the filters in a mobile sheet', async ({ page }) => {
  await mockApi(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/products')

  await expect(page.locator('aside').first()).toBeHidden()

  const filtersButton = page.getByRole('button', { name: /^Filters/ })
  await expect(filtersButton).toBeVisible()
  await filtersButton.click()

  const dialog = page.getByRole('dialog', { name: 'Filter products' })
  await expect(dialog).toBeVisible()
  await expect(dialog.getByLabel('In stock only')).toBeVisible()

  await dialog.getByLabel('In stock only').check()
  await expect(page).toHaveURL(/in_stock=true/)

  await dialog.getByRole('button', { name: 'Show results' }).click()
  await expect(dialog).toBeHidden()
})
