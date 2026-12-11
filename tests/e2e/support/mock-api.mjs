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
    'access-control-allow-headers':
      'content-type, authorization, accept, idempotency-key',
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

const DELIVERY_FEE_MINOR = 50_000

const seedAddresses = [
  {
    id: '00000000-0000-4000-8000-000000005000',
    recipient: 'Demo Shopper',
    phone: '+254712345678',
    line1: '12 Market Street',
    line2: 'Apartment 4B',
    town: 'Nairobi',
    county: 'Nairobi',
    created_at: '2026-01-02T09:00:00.000Z',
  },
]

const initialPrices = new Map(
  catalog.map(product => [product.id, product.price_minor]),
)

const initialNames = new Map(
  catalog.map(product => [product.id, product.name]),
)

const state = {
  cartLines: new Map(),
  addresses: [],
  orders: [],
  nextOrderNumber: 1001,
  nextAddressNumber: 5001,
  idempotency: new Map(),
  paymentIdempotency: new Map(),
  payments: new Map(),
  paymentOutcomes: [],
  paymentCounter: 1,
  refunds: new Map(),
  nextRefundNumber: 6001,
  nextSeedOrderId: 8_001,
  nextSeedOrderNumber: 2_001,
  prices: new Map(initialPrices),
  outOfStock: new Set(),
  nextOrderId: 9_001,
}

function resetState(options = {}) {
  state.cartLines = new Map()
  state.addresses = (Array.isArray(options.addresses)
    ? options.addresses
    : seedAddresses
  ).map((address, index) => ({
    id: address.id ?? `00000000-0000-4000-8000-${String(5_000 + index).padStart(12, '0')}`,
    recipient: String(address.recipient ?? 'Demo Shopper'),
    phone: String(address.phone ?? '+254712345678'),
    line1: String(address.line1 ?? '12 Market Street'),
    ...(address.line2 ? { line2: String(address.line2) } : {}),
    town: String(address.town ?? 'Nairobi'),
    ...(address.county ? { county: String(address.county) } : {}),
    created_at: address.created_at ?? '2026-01-02T09:00:00.000Z',
  }))
  state.orders = []
  state.nextOrderNumber = 1001
  state.nextAddressNumber = 5_001
  state.idempotency = new Map()
  state.paymentIdempotency = new Map()
  state.payments = new Map()
  state.paymentOutcomes = []
  state.paymentCounter = 1
  state.refunds = new Map()
  state.nextRefundNumber = 6_001
  state.nextSeedOrderId = 8_001
  state.nextSeedOrderNumber = 2_001
  state.prices = new Map(initialPrices)
  state.outOfStock = new Set(options.out_of_stock ?? [])
  state.nextOrderId = 9_001

  for (const product of catalog) {
    product.name = initialNames.get(product.id) ?? product.name
  }

  for (const [id, price] of Object.entries(options.prices ?? {})) {
    if (!initialPrices.has(id)) continue
    const value = Math.trunc(Number(price))
    if (Number.isInteger(value)) state.prices.set(id, value)
  }

  for (const entry of options.cart ?? []) {
    if (!entry || !initialPrices.has(entry.product_id)) continue
    const quantity = Math.trunc(Number(entry.quantity ?? 1))
    if (!Number.isInteger(quantity) || quantity < 1) continue
    state.cartLines.set(entry.product_id, Math.min(quantity, 100))
  }
}

function productPrice(product) {
  return state.prices.get(product.id) ?? product.price_minor
}

function cartItems() {
  const items = []

  for (const [productId, quantity] of state.cartLines) {
    const product = catalog.find(item => item.id === productId)
    if (!product) continue

    const unitPrice = productPrice(product)
    items.push({
      product_id: product.id,
      product_name: product.name,
      sku: product.sku,
      quantity,
      unit_price_minor: unitPrice,
      subtotal_minor: unitPrice * quantity,
      currency: 'KES',
    })
  }

  return items
}

function cartPayload() {
  const items = cartItems()

  return {
    cart_id: '00000000-0000-4000-8000-000000000900',
    items,
    total_minor: items.reduce((total, item) => total + item.subtotal_minor, 0),
    currency: 'KES',
  }
}

function orderItemsFrom(lines) {
  return lines.map((item) => {
    const product = catalog.find(entry => entry.id === item.product_id)
    const taxClass = product?.tax_class ?? 'STANDARD_16'
    const taxRateBp = taxClass === 'STANDARD_16' ? 1_600 : 0
    const gross = item.subtotal_minor
    const vat = taxRateBp
      ? Math.round((gross * taxRateBp) / (10_000 + taxRateBp))
      : 0

    return {
      product_id: item.product_id,
      sku: item.sku,
      product_name: item.product_name,
      quantity: item.quantity,
      unit_price_minor: item.unit_price_minor,
      tax_class: taxClass,
      tax_rate_bp: taxRateBp,
      line_vat_minor: vat,
      line_gross_minor: gross,
    }
  })
}

function totalsFor(items) {
  return {
    subtotal: items.reduce((total, item) => total + item.line_gross_minor, 0),
    tax: items.reduce((total, item) => total + item.line_vat_minor, 0),
  }
}

function buildOrder() {
  const items = orderItemsFrom(cartItems())
  const totals = totalsFor(items)
  const now = new Date()

  const order = {
    id: `00000000-0000-4000-8000-${String(state.nextOrderId).padStart(12, '0')}`,
    order_number: state.nextOrderNumber,
    status: 'PENDING_PAYMENT',
    subtotal_minor: totals.subtotal,
    tax_minor: totals.tax,
    delivery_fee_minor: DELIVERY_FEE_MINOR,
    total_minor: totals.subtotal + DELIVERY_FEE_MINOR,
    currency: 'KES',
    items,
    payment_expires_at: new Date(now.getTime() + 30 * 60_000).toISOString(),
    created_at: now.toISOString(),
  }

  state.nextOrderId += 1
  state.nextOrderNumber += 1
  return order
}

const terminalPaymentStatuses = new Set([
  'SUCCEEDED',
  'FAILED',
  'EXPIRED',
  'ORPHANED',
  'REFUNDED',
])

function paymentProvider(method) {
  if (method === 'mpesa') return 'mpesa_daraja'
  if (method === 'airtel_money') return 'paystack'
  return 'mock'
}

function defaultPaymentNextAction(method, paymentId) {
  return method === 'card'
    ? { type: 'redirect', url: `https://pay.mock.test/checkout/${paymentId}` }
    : { type: 'await_prompt' }
}

function createPaymentRecord(order, spec = {}) {
  const method = spec.method ?? 'mpesa'
  const status = spec.status ?? 'PENDING'
  const paymentId = spec.payment_id
    ?? `00000000-0000-4000-8000-${String(7_000 + state.paymentCounter++).padStart(12, '0')}`
  const now = new Date().toISOString()
  const terminal = terminalPaymentStatuses.has(status)

  const payment = {
    payment_id: paymentId,
    order_id: order.id,
    provider: spec.provider ?? paymentProvider(method),
    provider_reference: spec.provider_reference ?? `MOCK-${paymentId.slice(-4)}`,
    method,
    status,
    amount_minor: spec.amount_minor ?? order.total_minor,
    currency: spec.currency ?? order.currency,
    ...(spec.failure_reason ? { failure_reason: String(spec.failure_reason) } : {}),
    created_at: spec.created_at ?? now,
    updated_at: spec.updated_at ?? now,
    next_action: spec.next_action
      ?? (terminal ? { type: 'none' } : defaultPaymentNextAction(method, paymentId)),
    _after_polls: spec.after_polls ?? 1,
    _outcome: spec.outcome ?? (terminal ? status : 'SUCCEEDED'),
    _poll_count: 0,
  }

  state.payments.set(order.id, payment)
  return payment
}

function createRefundRecord(order, payment, spec = {}) {
  const now = new Date().toISOString()
  const refundId = spec.refund_id
    ?? `00000000-0000-4000-8000-${String(state.nextRefundNumber++).padStart(12, '0')}`

  return {
    refund_id: refundId,
    payment_id: spec.payment_id
      ?? payment?.payment_id
      ?? '00000000-0000-4000-8000-000000007000',
    order_id: order.id,
    amount_minor: Math.trunc(Number(spec.amount_minor ?? order.total_minor)),
    currency: spec.currency ?? order.currency,
    status: spec.status ?? 'PENDING',
    provider_reference: spec.provider_reference ?? `REF-${refundId.slice(-4)}`,
    ...(spec.reason ? { reason: String(spec.reason) } : {}),
    ...(spec.failure_reason
      ? { failure_reason: String(spec.failure_reason) }
      : {}),
    created_at: spec.created_at ?? now,
    updated_at: spec.updated_at ?? now,
  }
}

function createSeedOrder(options = {}) {
  const requestedLines = Array.isArray(options.items) && options.items.length > 0
    ? options.items
    : [{ product_id: catalog[0].id, quantity: 1 }]

  const lines = requestedLines.flatMap((line) => {
    const product = catalog.find(entry => entry.id === line.product_id)
    if (!product) return []

    const quantity = Math.min(
      Math.max(1, Math.trunc(Number(line.quantity ?? 1))),
      100,
    )
    const unitPrice = productPrice(product)

    return [{
      product_id: product.id,
      product_name: product.name,
      sku: product.sku,
      quantity,
      unit_price_minor: unitPrice,
      subtotal_minor: unitPrice * quantity,
      currency: 'KES',
    }]
  })

  const items = orderItemsFrom(lines)
  const totals = totalsFor(items)
  const now = new Date()
  const order = {
    id: options.id
      ?? `00000000-0000-4000-8000-${String(state.nextSeedOrderId++).padStart(12, '0')}`,
    order_number: options.order_number ?? state.nextSeedOrderNumber++,
    status: options.status ?? 'PENDING_PAYMENT',
    subtotal_minor: options.subtotal_minor ?? totals.subtotal,
    tax_minor: options.tax_minor ?? totals.tax,
    delivery_fee_minor: options.delivery_fee_minor ?? DELIVERY_FEE_MINOR,
    total_minor: options.total_minor
      ?? totals.subtotal + (options.delivery_fee_minor ?? DELIVERY_FEE_MINOR),
    currency: 'KES',
    items,
    payment_expires_at: options.payment_expires_at
      ?? new Date(now.getTime() + 30 * 60_000).toISOString(),
    created_at: options.created_at ?? now.toISOString(),
  }

  state.orders = [order, ...state.orders]

  const payment = options.payment
    ? createPaymentRecord(order, options.payment)
    : null

  if (Array.isArray(options.refunds)) {
    state.refunds.set(
      order.id,
      options.refunds.map(refund => createRefundRecord(order, payment, refund)),
    )
  }

  return order
}

function serializePayment(payment) {
  return {
    payment_id: payment.payment_id,
    order_id: payment.order_id,
    provider: payment.provider,
    ...(payment.provider_reference
      ? { provider_reference: payment.provider_reference }
      : {}),
    method: payment.method,
    status: payment.status,
    amount_minor: payment.amount_minor,
    currency: payment.currency,
    ...(payment.failure_reason
      ? { failure_reason: payment.failure_reason }
      : {}),
    created_at: payment.created_at,
    updated_at: payment.updated_at,
    next_action: payment.next_action,
  }
}

function applyPaymentOutcome(payment) {
  const order = state.orders.find(entry => entry.id === payment.order_id)

  payment.status = payment._outcome
  payment.updated_at = new Date().toISOString()
  payment.next_action = { type: 'none' }

  if (payment.status === 'SUCCEEDED' && order?.status === 'PENDING_PAYMENT') {
    order.status = 'PAID'
  }

  if (payment.status === 'REFUNDED' && order) {
    order.status = 'REFUNDED'
  }
}

function readJson(request) {
  return new Promise((resolve, reject) => {
    let raw = ''

    request.on('data', (chunk) => {
      raw += chunk
    })
    request.on('end', () => {
      if (!raw) {
        resolve({})
        return
      }

      try {
        resolve(JSON.parse(raw))
      }
      catch (error) {
        reject(error)
      }
    })
    request.on('error', reject)
  })
}

function sendNoContent(response, origin) {
  response.writeHead(204, corsHeaders(origin))
  response.end()
}

function isAuthorized(request) {
  return Boolean(request.headers.authorization?.startsWith('Bearer '))
}

resetState()

const server = createServer(async (request, response) => {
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

  if (url.pathname === '/__e2e/reset' && request.method === 'POST') {
    const body = await readJson(request).catch(() => ({}))
    resetState(body)
    sendJson(response, 200, { ok: true }, origin)
    return
  }

  if (url.pathname === '/__e2e/price' && request.method === 'POST') {
    const body = await readJson(request).catch(() => ({}))
    const productId = String(body.product_id ?? '')

    if (!initialPrices.has(productId)) {
      sendProblem(
        response,
        404,
        'NOT_FOUND',
        'Product not found',
        origin,
        'req_e2e_price',
      )
      return
    }

    state.prices.set(productId, Math.trunc(Number(body.price_minor)))
    sendJson(response, 200, { ok: true }, origin)
    return
  }

  if (url.pathname === '/__e2e/product-name' && request.method === 'POST') {
    const body = await readJson(request).catch(() => ({}))
    const product = catalog.find(
      item => item.id === String(body.product_id ?? ''),
    )

    if (!product) {
      sendProblem(
        response,
        404,
        'NOT_FOUND',
        'Product not found',
        origin,
        'req_e2e_name',
      )
      return
    }

    product.name = String(body.name ?? product.name)
    sendJson(response, 200, { ok: true }, origin)
    return
  }

  if (url.pathname === '/__e2e/order' && request.method === 'POST') {
    const body = await readJson(request).catch(() => ({}))
    const order = createSeedOrder(body)
    sendJson(response, 201, order, origin)
    return
  }

  if (url.pathname === '/__e2e/payment-outcome' && request.method === 'POST') {
    const body = await readJson(request).catch(() => ({}))
    state.paymentOutcomes.push(body)
    sendJson(response, 200, { ok: true }, origin)
    return
  }

  if (url.pathname === '/api/v1/cart' && request.method === 'GET') {
    if (!isAuthorized(request)) {
      sendProblem(
        response,
        401,
        'TOKEN_EXPIRED',
        'Session expired',
        origin,
        'req_cart_unauthorized',
      )
      return
    }

    sendJson(response, 200, cartPayload(), origin)
    return
  }

  if (url.pathname === '/api/v1/cart/items' && request.method === 'POST') {
    if (!isAuthorized(request)) {
      sendProblem(
        response,
        401,
        'TOKEN_EXPIRED',
        'Session expired',
        origin,
        'req_cart_unauthorized',
      )
      return
    }

    const body = await readJson(request).catch(() => null)
    const product = body
      ? catalog.find(item => item.id === body.product_id)
      : undefined
    const quantity = Math.trunc(Number(body?.quantity))

    if (!product) {
      sendProblem(
        response,
        404,
        'NOT_FOUND',
        'Product not found',
        origin,
        'req_cart_missing',
      )
      return
    }

    if (!Number.isInteger(quantity) || quantity < 1) {
      sendProblem(
        response,
        400,
        'INVALID_QUANTITY',
        'Invalid quantity',
        origin,
        'req_cart_invalid',
      )
      return
    }

    const current = state.cartLines.get(product.id) ?? 0

    if (current + quantity > 100) {
      sendProblem(
        response,
        400,
        'QUANTITY_LIMIT_EXCEEDED',
        'Quantity limit exceeded',
        origin,
        'req_cart_limit',
      )
      return
    }

    state.cartLines.set(product.id, current + quantity)
    sendNoContent(response, origin)
    return
  }

  const cartItemMatch = url.pathname.match(/^\/api\/v1\/cart\/items\/([^/]+)$/)

  if (cartItemMatch) {
    if (!isAuthorized(request)) {
      sendProblem(
        response,
        401,
        'TOKEN_EXPIRED',
        'Session expired',
        origin,
        'req_cart_unauthorized',
      )
      return
    }

    const productId = cartItemMatch[1]

    if (request.method === 'PATCH') {
      const body = await readJson(request).catch(() => null)
      const quantity = Math.trunc(Number(body?.quantity))

      if (!state.cartLines.has(productId)) {
        sendProblem(
          response,
          404,
          'NOT_FOUND',
          'Cart item not found',
          origin,
          'req_cart_missing',
        )
        return
      }

      if (!Number.isInteger(quantity) || quantity < 1 || quantity > 100) {
        sendProblem(
          response,
          400,
          'INVALID_QUANTITY',
          'Invalid quantity',
          origin,
          'req_cart_invalid',
        )
        return
      }

      state.cartLines.set(productId, quantity)
      sendNoContent(response, origin)
      return
    }

    if (request.method === 'DELETE') {
      if (!state.cartLines.has(productId)) {
        sendProblem(
          response,
          404,
          'NOT_FOUND',
          'Cart item not found',
          origin,
          'req_cart_missing',
        )
        return
      }

      state.cartLines.delete(productId)
      sendNoContent(response, origin)
      return
    }
  }

  if (url.pathname === '/api/v1/me/addresses') {
    if (!isAuthorized(request)) {
      sendProblem(
        response,
        401,
        'TOKEN_EXPIRED',
        'Session expired',
        origin,
        'req_addresses_unauthorized',
      )
      return
    }

    if (request.method === 'GET') {
      sendJson(response, 200, { addresses: state.addresses }, origin)
      return
    }

    if (request.method === 'POST') {
      const body = await readJson(request).catch(() => null)
      const required = ['recipient', 'phone', 'line1', 'town']

      if (
        !body
        || required.some(field => !String(body[field] ?? '').trim())
        || !/^\+[1-9]\d{7,14}$/.test(String(body.phone))
      ) {
        sendProblem(
          response,
          400,
          'VALIDATION_FAILED',
          'Invalid address',
          origin,
          'req_address_invalid',
        )
        return
      }

      if (state.addresses.length >= 10) {
        sendProblem(
          response,
          409,
          'ADDRESS_LIMIT',
          'Address limit reached',
          origin,
          'req_address_limit',
        )
        return
      }

      const address = {
        id: `00000000-0000-4000-8000-${String(state.nextAddressNumber).padStart(12, '0')}`,
        recipient: String(body.recipient).trim(),
        phone: String(body.phone),
        line1: String(body.line1).trim(),
        ...(body.line2 ? { line2: String(body.line2).trim() } : {}),
        town: String(body.town).trim(),
        ...(body.county ? { county: String(body.county).trim() } : {}),
        created_at: new Date().toISOString(),
      }

      state.nextAddressNumber += 1
      state.addresses.push(address)
      sendJson(response, 201, address, origin)
      return
    }
  }

  if (url.pathname === '/api/v1/checkout' && request.method === 'POST') {
    if (!isAuthorized(request)) {
      sendProblem(
        response,
        401,
        'TOKEN_EXPIRED',
        'Session expired',
        origin,
        'req_checkout_unauthorized',
      )
      return
    }

    const key = request.headers['idempotency-key']

    if (!key) {
      sendProblem(
        response,
        400,
        'IDEMPOTENCY_KEY_REQUIRED',
        'Idempotency key required',
        origin,
        'req_checkout_key',
      )
      return
    }

    const body = await readJson(request).catch(() => null)

    if (!body) {
      sendProblem(
        response,
        400,
        'VALIDATION_FAILED',
        'Invalid request body',
        origin,
        'req_checkout_invalid',
      )
      return
    }

    const fingerprint = JSON.stringify({
      address_id: body.address_id,
      expected_total_minor: body.expected_total_minor,
    })
    const replay = state.idempotency.get(key)

    if (replay) {
      if (replay.fingerprint !== fingerprint) {
        sendProblem(
          response,
          409,
          'IDEMPOTENCY_MISMATCH',
          'Idempotency key reused with a different request',
          origin,
          'req_checkout_mismatch',
        )
        return
      }

      sendJson(response, 201, replay.order, origin, {
        'idempotency-replayed': 'true',
      })
      return
    }

    if (!state.addresses.some(address => address.id === body.address_id)) {
      sendProblem(
        response,
        404,
        'NOT_FOUND',
        'Address not found',
        origin,
        'req_checkout_address',
      )
      return
    }

    const items = cartItems()

    if (items.length === 0) {
      sendProblem(
        response,
        409,
        'EMPTY_CART',
        'The cart is empty',
        origin,
        'req_checkout_empty',
      )
      return
    }

    const subtotal = items.reduce(
      (total, item) => total + item.subtotal_minor,
      0,
    )

    if (
      Math.trunc(Number(body.expected_total_minor))
      !== subtotal + DELIVERY_FEE_MINOR
    ) {
      sendProblem(
        response,
        409,
        'PRICE_CHANGED',
        'Prices changed',
        origin,
        'req_checkout_price',
      )
      return
    }

    const unavailable = items.some((item) => {
      const product = catalog.find(entry => entry.id === item.product_id)
      return !product?.stock || state.outOfStock.has(item.product_id)
    })

    if (unavailable) {
      sendProblem(
        response,
        409,
        'INSUFFICIENT_STOCK',
        'Insufficient stock',
        origin,
        'req_checkout_stock',
      )
      return
    }

    const order = buildOrder()
    state.idempotency.set(key, { fingerprint, order })
    state.orders = [order, ...state.orders]
    state.cartLines = new Map()
    sendJson(response, 201, order, origin)
    return
  }

  if (url.pathname === '/api/v1/orders' && request.method === 'GET') {
    if (!isAuthorized(request)) {
      sendProblem(
        response,
        401,
        'TOKEN_EXPIRED',
        'Session expired',
        origin,
        'req_orders_unauthorized',
      )
      return
    }

    sendJson(response, 200, { orders: state.orders }, origin)
    return
  }

  const paymentStatusMatch = url.pathname.match(
    /^\/api\/v1\/orders\/([^/]+)\/payments\/status$/,
  )

  if (paymentStatusMatch && request.method === 'GET') {
    if (!isAuthorized(request)) {
      sendProblem(
        response,
        401,
        'TOKEN_EXPIRED',
        'Session expired',
        origin,
        'req_payment_unauthorized',
      )
      return
    }

    const order = state.orders.find(entry => entry.id === paymentStatusMatch[1])

    if (!order) {
      sendProblem(
        response,
        404,
        'NOT_FOUND',
        'Order not found',
        origin,
        'req_payment_order',
      )
      return
    }

    const payment = state.payments.get(order.id)

    if (!payment) {
      sendProblem(
        response,
        404,
        'NOT_FOUND',
        'Payment not found',
        origin,
        'req_payment_missing',
      )
      return
    }

    if (payment.status === 'INITIATED' || payment.status === 'PENDING') {
      payment._poll_count += 1

      if (payment._poll_count >= payment._after_polls) {
        applyPaymentOutcome(payment)
      }
    }

    sendJson(response, 200, serializePayment(payment), origin)
    return
  }

  const paymentMatch = url.pathname.match(
    /^\/api\/v1\/orders\/([^/]+)\/payments$/,
  )

  if (paymentMatch && request.method === 'POST') {
    if (!isAuthorized(request)) {
      sendProblem(
        response,
        401,
        'TOKEN_EXPIRED',
        'Session expired',
        origin,
        'req_payment_unauthorized',
      )
      return
    }

    const key = request.headers['idempotency-key']

    if (!key) {
      sendProblem(
        response,
        400,
        'IDEMPOTENCY_KEY_REQUIRED',
        'Idempotency key required',
        origin,
        'req_payment_key',
      )
      return
    }

    const body = await readJson(request).catch(() => null)
    const order = state.orders.find(entry => entry.id === paymentMatch[1])

    if (!order) {
      sendProblem(
        response,
        404,
        'NOT_FOUND',
        'Order not found',
        origin,
        'req_payment_order',
      )
      return
    }

    const methods = ['card', 'mpesa', 'airtel_money']
    const method = body?.method
    const phone = String(body?.phone ?? '').trim()

    if (
      !methods.includes(method)
      || (method !== 'card' && !/^\+[1-9]\d{7,14}$/.test(phone))
    ) {
      sendProblem(
        response,
        422,
        'VALIDATION_FAILED',
        'Invalid payment request',
        origin,
        'req_payment_invalid',
      )
      return
    }

    const fingerprint = JSON.stringify({
      order_id: order.id,
      method,
      phone: method === 'card' ? '' : phone,
    })
    const replay = state.paymentIdempotency.get(key)

    if (replay) {
      if (replay.fingerprint !== fingerprint) {
        sendProblem(
          response,
          422,
          'IDEMPOTENCY_MISMATCH',
          'Idempotency key reused with a different request',
          origin,
          'req_payment_mismatch',
        )
        return
      }

      sendJson(response, 202, replay.response, origin, {
        'idempotency-replayed': 'true',
      })
      return
    }

    if (order.status !== 'PENDING_PAYMENT') {
      sendProblem(
        response,
        409,
        'ORDER_NOT_PAYABLE',
        'This order can no longer be paid',
        origin,
        'req_payment_not_payable',
      )
      return
    }

    const outcome = state.paymentOutcomes.shift() ?? {}
    const payment = createPaymentRecord(order, {
      method,
      status: outcome.initial_status ?? 'INITIATED',
      after_polls: outcome.after_polls ?? 1,
      outcome: outcome.status ?? 'SUCCEEDED',
      ...(outcome.failure_reason
        ? { failure_reason: outcome.failure_reason }
        : {}),
      ...(outcome.next_action ? { next_action: outcome.next_action } : {}),
    })

    const responseBody = {
      payment_id: payment.payment_id,
      provider: payment.provider,
      provider_reference: payment.provider_reference,
      status: 'PENDING',
      next_action: payment.next_action,
    }

    state.paymentIdempotency.set(key, { fingerprint, response: responseBody })
    sendJson(response, 202, responseBody, origin)
    return
  }

  const cancelMatch = url.pathname.match(
    /^\/api\/v1\/orders\/([^/]+)\/cancel$/,
  )

  if (cancelMatch && request.method === 'POST') {
    if (!isAuthorized(request)) {
      sendProblem(
        response,
        401,
        'TOKEN_EXPIRED',
        'Session expired',
        origin,
        'req_cancel_unauthorized',
      )
      return
    }

    const order = state.orders.find(entry => entry.id === cancelMatch[1])

    if (!order) {
      sendProblem(
        response,
        404,
        'NOT_FOUND',
        'Order not found',
        origin,
        'req_cancel_missing',
      )
      return
    }

    if (order.status !== 'PENDING_PAYMENT') {
      sendProblem(
        response,
        409,
        'ORDER_NOT_CANCELLABLE',
        'This order can no longer be cancelled',
        origin,
        'req_cancel_conflict',
      )
      return
    }

    order.status = 'CANCELLED'
    sendJson(response, 200, order, origin)
    return
  }

  const refundsMatch = url.pathname.match(
    /^\/api\/v1\/orders\/([^/]+)\/refunds$/,
  )

  if (refundsMatch && request.method === 'GET') {
    if (!isAuthorized(request)) {
      sendProblem(
        response,
        401,
        'TOKEN_EXPIRED',
        'Session expired',
        origin,
        'req_refunds_unauthorized',
      )
      return
    }

    const order = state.orders.find(entry => entry.id === refundsMatch[1])

    if (!order) {
      sendProblem(
        response,
        404,
        'NOT_FOUND',
        'Order not found',
        origin,
        'req_refunds_missing',
      )
      return
    }

    sendJson(
      response,
      200,
      { refunds: state.refunds.get(order.id) ?? [] },
      origin,
    )
    return
  }

  const orderMatch = url.pathname.match(/^\/api\/v1\/orders\/([^/]+)$/)

  if (orderMatch && request.method === 'GET') {
    if (!isAuthorized(request)) {
      sendProblem(
        response,
        401,
        'TOKEN_EXPIRED',
        'Session expired',
        origin,
        'req_orders_unauthorized',
      )
      return
    }

    const order = state.orders.find(entry => entry.id === orderMatch[1])

    if (!order) {
      sendProblem(
        response,
        404,
        'NOT_FOUND',
        'Order not found',
        origin,
        'req_order_missing',
      )
      return
    }

    sendJson(response, 200, order, origin)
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
