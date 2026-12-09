import { createServer } from 'node:http'

// E2E-only mock of the public Go API. It exists because the catalog is rendered
// during SSR, where Playwright's browser-level route interception cannot see
// the request. Auth traffic is still intercepted in the browser by mockApi().
const port = Number(process.env.MOCK_API_PORT ?? 8081)

const allowedOrigins = new Set([
  'http://localhost:3000',
  'http://localhost:3100',
])

const categories = [
  {
    id: '00000000-0000-4000-8000-000000000101',
    slug: 'electronics',
    name: 'Electronics',
  },
  {
    id: '00000000-0000-4000-8000-000000000102',
    slug: 'household',
    name: 'Household',
  },
  {
    id: '00000000-0000-4000-8000-000000000103',
    slug: 'beverages',
    name: 'Beverages',
  },
  {
    id: '00000000-0000-4000-8000-000000000104',
    slug: 'groceries',
    name: 'Groceries',
  },
  {
    id: '00000000-0000-4000-8000-000000000105',
    slug: 'pharmacy',
    name: 'Pharmacy',
  },
]

const seeds = [
  ['Aster Notebook', 'ELC-100', 'electronics', 129900, 'STANDARD_16', true],
  ['Bamboo Cutting Board', 'HSE-100', 'household', 18500, 'STANDARD_16', true],
  ['Coca-Cola 500ml', 'BEV-100', 'beverages', 7000, 'STANDARD_16', true],
  ['Dawa Plus', 'PHA-100', 'pharmacy', 15000, 'EXEMPT', true],
  ['Unga wa Jogoo 2kg', 'GRO-100', 'groceries', 21600, 'ZERO_RATED', true],
  ['Electric Kettle', 'ELC-101', 'electronics', 349900, 'STANDARD_16', false],
  ['Glass Storage Jar', 'HSE-101', 'household', 45000, 'STANDARD_16', true],
  ['Mango Juice 1L', 'BEV-101', 'beverages', 22000, 'STANDARD_16', true],
  ['Rice 5kg', 'GRO-101', 'groceries', 68000, 'ZERO_RATED', true],
  ['Panadol Extra 500mg', 'PHA-101', 'pharmacy', 12000, 'EXEMPT', false],
]

const fillerNames = [
  'Aluminium Foil',
  'Bath Towel',
  'Chai Masala',
  'Dish Soap',
  'Exercise Book',
  'Face Towel',
  'Green Tea',
  'Hand Sanitiser',
  'Instant Coffee',
  'Jute Bag',
  'Kitchen Scale',
  'Laundry Basket',
  'Metal Straw Set',
  'Notebook Set',
  'Olive Oil',
  'Paper Towels',
  'Quinoa 1kg',
  'Reusable Bottle',
  'Storage Box',
  'Tea Towel',
  'Utensil Set',
  'Vacuum Flask',
  'Water Filter',
  'Yoga Mat',
  'Zip Pouch',
  'Air Freshener',
  'Broom',
  'Candle Set',
  'Detergent',
  'Egg Tray',
  'Floor Cleaner',
  'Glass Cups',
  'Honey 500g',
  'Ice Tray',
  'Jar Opener',
]

const categoryBySlug = new Map(categories.map(category => [category.slug, category]))
const baseTime = Date.UTC(2026, 11, 6, 9, 20, 0)

const catalog = seeds.map((seed, index) => {
  const [name, sku, slug, priceMinor, taxClass, stock] = seed
  const category = categoryBySlug.get(String(slug))

  return {
    id: `00000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
    sku: String(sku),
    name: String(name),
    description: `${name} from the ${category?.name ?? 'Storefront'} department.`,
    category_id: category?.id,
    price_minor: Number(priceMinor),
    currency: 'KES',
    tax_class: String(taxClass),
    version: 1,
    created_at: new Date(baseTime - index * 60_000).toISOString(),
    stock: Boolean(stock),
  }
})

const PRODUCT_COUNT = 120

for (let index = 0; catalog.length < PRODUCT_COUNT; index += 1) {
  const category = categories[index % categories.length]
  if (!category) continue

  const baseName = fillerNames[index % fillerNames.length]
  if (!baseName) continue

  const cycle = Math.floor(index / fillerNames.length)
  const name = cycle === 0 ? baseName : `${baseName} ${cycle + 1}`

  const productIndex = catalog.length
  const priceMinor = 9000 + ((index * 7919) % 240000)

  catalog.push({
    id: `00000000-0000-4000-8000-${String(productIndex + 1).padStart(12, '0')}`,
    sku: `GEN-${String(index + 1).padStart(3, '0')}`,
    name,
    description: `${name} from the ${category.name} department.`,
    category_id: category.id,
    price_minor: priceMinor,
    currency: 'KES',
    tax_class: index % 5 === 0 ? 'ZERO_RATED' : 'STANDARD_16',
    version: 1,
    created_at: new Date(baseTime - productIndex * 60_000).toISOString(),
    stock: index % 7 !== 0,
  })
}

function publicProduct(product) {
  const result = { ...product }
  delete result.stock
  return result
}

function corsHeaders(origin) {
  const allowedOrigin = origin && allowedOrigins.has(origin)
    ? origin
    : 'http://localhost:3100'

  return {
    'access-control-allow-origin': allowedOrigin,
    'access-control-allow-credentials': 'true',
    'access-control-allow-headers': 'content-type, authorization, accept',
    'access-control-allow-methods': 'GET, POST, PATCH, DELETE, OPTIONS',
    'vary': 'Origin',
  }
}

function sendJson(response, status, body, origin, extraHeaders = {}) {
  const payload = JSON.stringify(body)

  response.writeHead(status, {
    ...corsHeaders(origin),
    'content-type': 'application/json',
    'content-length': Buffer.byteLength(payload),
    ...extraHeaders,
  })
  response.end(payload)
}

function sendProblem(response, status, code, title, origin, requestId) {
  const payload = JSON.stringify({
    type: 'about:blank',
    title,
    status,
    code,
  })

  response.writeHead(status, {
    ...corsHeaders(origin),
    'content-type': 'application/problem+json',
    'content-length': Buffer.byteLength(payload),
    'x-request-id': requestId,
  })
  response.end(payload)
}

function compareText(a, b) {
  if (a < b) return -1
  if (a > b) return 1
  return 0
}

function listProducts(searchParams) {
  const q = (searchParams.get('q') ?? '').trim().toLowerCase()
  const categoryId = searchParams.get('category')
  const inStock = searchParams.get('in_stock') === 'true'
  const minPrice = Number(searchParams.get('min_price'))
  const maxPrice = Number(searchParams.get('max_price'))
  const sort = searchParams.get('sort') ?? 'newest'
  const cursor = searchParams.get('cursor')

  if (!['newest', 'price_asc', 'price_desc', 'name_asc'].includes(sort)) {
    return { error: { code: 'INVALID_SORT', title: 'Invalid sort' } }
  }

  let items = catalog.filter((product) => {
    if (q && !`${product.name} ${product.sku}`.toLowerCase().includes(q)) {
      return false
    }
    if (categoryId && product.category_id !== categoryId) return false
    if (inStock && !product.stock) return false
    if (Number.isFinite(minPrice) && searchParams.has('min_price')) {
      if (product.price_minor < minPrice) return false
    }
    if (Number.isFinite(maxPrice) && searchParams.has('max_price')) {
      if (product.price_minor > maxPrice) return false
    }
    return true
  })

  if (sort === 'price_asc') {
    items = [...items].sort(
      (a, b) => a.price_minor - b.price_minor || compareText(a.name, b.name),
    )
  }
  else if (sort === 'price_desc') {
    items = [...items].sort(
      (a, b) => b.price_minor - a.price_minor || compareText(a.name, b.name),
    )
  }
  else if (sort === 'name_asc') {
    items = [...items].sort((a, b) => compareText(a.name, b.name))
  }
  else {
    items = [...items].sort(
      (a, b) => compareText(b.created_at, a.created_at),
    )
  }

  if (cursor) {
    if (sort === 'newest') {
      if (Number.isNaN(Date.parse(cursor))) {
        return { error: { code: 'INVALID_CURSOR', title: 'Invalid cursor' } }
      }
      items = items.filter(product => product.created_at < cursor)
    }
    else {
      if (!/^\d+$/.test(cursor)) {
        return { error: { code: 'INVALID_CURSOR', title: 'Invalid cursor' } }
      }
      items = items.slice(Number(cursor))
    }
  }

  const limitValue = Number(searchParams.get('limit'))
  const limit = Number.isInteger(limitValue) && limitValue > 0
    ? Math.min(limitValue, 100)
    : 20

  return {
    products: items.slice(0, limit).map(publicProduct),
  }
}

const server = createServer((request, response) => {
  const origin = request.headers.origin
  const url = new URL(request.url ?? '/', `http://localhost:${port}`)

  if (request.method === 'OPTIONS') {
    response.writeHead(204, corsHeaders(origin))
    response.end()
    return
  }

  if (url.pathname === '/health') {
    sendJson(response, 200, { ok: true }, origin)
    return
  }

  if (url.pathname === '/api/v1/auth/refresh') {
    sendProblem(
      response,
      401,
      'TOKEN_EXPIRED',
      'Session expired',
      origin,
      'req_e2e_refresh',
    )
    return
  }

  if (url.pathname === '/api/v1/categories') {
    sendJson(response, 200, { categories }, origin)
    return
  }

  if (url.pathname === '/api/v1/products') {
    if (url.searchParams.get('q') === 'trigger-error') {
      sendProblem(
        response,
        500,
        'INTERNAL',
        'Internal error',
        origin,
        'req_catalog_error',
      )
      return
    }

    const result = listProducts(url.searchParams)

    if ('error' in result) {
      sendProblem(
        response,
        400,
        result.error.code,
        result.error.title,
        origin,
        'req_catalog_invalid',
      )
      return
    }

    sendJson(response, 200, result, origin)
    return
  }

  const productMatch = url.pathname.match(/^\/api\/v1\/products\/([^/]+)$/)

  if (productMatch) {
    const id = productMatch[1]

    if (id === '00000000-0000-4000-8000-00000000e500') {
      sendProblem(
        response,
        500,
        'INTERNAL',
        'Internal error',
        origin,
        'req_product_error',
      )
      return
    }

    const product = catalog.find(item => item.id === id)

    if (!product) {
      sendProblem(
        response,
        404,
        'NOT_FOUND',
        'Product not found',
        origin,
        'req_product_missing',
      )
      return
    }

    sendJson(response, 200, publicProduct(product), origin)
    return
  }

  sendProblem(
    response,
    404,
    'NOT_FOUND',
    'Not found',
    origin,
    'req_not_found',
  )
})

server.listen(port, () => {
  console.log(`Mock API listening on http://localhost:${port}`)
})

function shutdown() {
  server.close(() => process.exit(0))
}

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
