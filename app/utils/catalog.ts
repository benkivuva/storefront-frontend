import type { Category, Product } from '~/types/models'

export const CATALOG_PAGE_SIZE = 20
export const CATALOG_MAX_LIMIT = 100

export const catalogSorts = ['newest', 'price_asc', 'price_desc', 'name_asc'] as const
export type CatalogSort = (typeof catalogSorts)[number]

export interface CatalogQuery {
  q: string
  category: string
  inStock: boolean
  minPrice: number | null
  maxPrice: number | null
  sort: CatalogSort
  cursor: string
  page: number
  limit: number
}

export interface CatalogApiQuery {
  limit: number
  sort: CatalogSort
  cursor?: string
  category?: string
  q?: string
  in_stock?: boolean
  min_price?: number
  max_price?: number
}

export interface CatalogLocation {
  path: '/products'
  query: Record<string, string>
}

type CatalogQuerySource = Record<string, unknown>

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const numericCursorPattern = /^\d+$/
const filterKeys: Array<keyof CatalogQuery> = [
  'q',
  'category',
  'inStock',
  'minPrice',
  'maxPrice',
  'sort',
]

function firstString(value: unknown): string {
  if (Array.isArray(value)) {
    return typeof value[0] === 'string' ? value[0] : ''
  }

  return typeof value === 'string' ? value : ''
}

export function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    value,
  )
}

function parseInteger(value: string): number | null {
  if (!numericCursorPattern.test(value)) return null

  const number = Number(value)
  return Number.isSafeInteger(number) ? number : null
}

function normalizeLimit(value: number): number {
  if (!Number.isInteger(value) || value < 1) return CATALOG_PAGE_SIZE
  return Math.min(value, CATALOG_MAX_LIMIT)
}

function normalizePage(value: number): number {
  if (!Number.isInteger(value) || value < 1) return 1
  return Math.min(value, 100_000)
}

function normalizePrice(value: number | null | undefined): number | null {
  if (value === null || value === undefined) return null
  if (!Number.isSafeInteger(value) || value < 0) return null
  return value
}

function normalizeCategory(value: string): string {
  const slug = value.trim().toLowerCase()
  return slugPattern.test(slug) ? slug : ''
}

export function isCatalogSort(value: unknown): value is CatalogSort {
  return typeof value === 'string' && (catalogSorts as readonly string[]).includes(value)
}

function normalizeCursor(value: string, sort: CatalogSort): string {
  const cursor = value.trim().slice(0, 256)
  if (!cursor) return ''

  if (sort === 'newest') {
    return Number.isNaN(Date.parse(cursor)) ? '' : cursor
  }

  return numericCursorPattern.test(cursor) ? cursor : ''
}

function pageForOffset(offset: number, limit: number): number {
  return Math.floor(offset / limit) + 1
}

/**
 * Typed, shareable query state. Invalid URL values are ignored rather than
 * forwarded to the API, whose invalid cursor/sort responses would break a
 * link that is otherwise recoverable.
 */
export function normalizeCatalogQuery(query: CatalogQuery): CatalogQuery {
  const sort = isCatalogSort(query.sort) ? query.sort : 'newest'
  const limit = normalizeLimit(query.limit)
  const q = (query.q ?? '').trim().slice(0, 100)
  const category = normalizeCategory(query.category ?? '')

  let minPrice = normalizePrice(query.minPrice)
  let maxPrice = normalizePrice(query.maxPrice)

  if (minPrice !== null && maxPrice !== null && minPrice > maxPrice) {
    const swap = minPrice
    minPrice = maxPrice
    maxPrice = swap
  }

  const cursor = normalizeCursor(query.cursor ?? '', sort)
  let page = normalizePage(query.page)

  if (sort === 'newest') {
    page = cursor ? Math.max(2, page) : 1
  }
  else {
    const offset = cursor ? parseInteger(cursor) : null
    if (offset !== null) page = pageForOffset(offset, limit)
  }

  return {
    q,
    category,
    inStock: query.inStock === true,
    minPrice,
    maxPrice,
    sort,
    cursor,
    page,
    limit,
  }
}

export function parseCatalogQuery(source: CatalogQuerySource = {}): CatalogQuery {
  const rawSort = firstString(source.sort)
  const rawMin = firstString(source.min_price)
  const rawMax = firstString(source.max_price)

  return normalizeCatalogQuery({
    q: firstString(source.q),
    category: firstString(source.category),
    inStock: firstString(source.in_stock) === 'true',
    minPrice: parseInteger(rawMin),
    maxPrice: parseInteger(rawMax),
    sort: isCatalogSort(rawSort) ? rawSort : 'newest',
    cursor: firstString(source.cursor),
    page: parseInteger(firstString(source.page)) ?? 1,
    limit: parseInteger(firstString(source.limit)) ?? CATALOG_PAGE_SIZE,
  })
}

export function defaultCatalogQuery(): CatalogQuery {
  return normalizeCatalogQuery({
    q: '',
    category: '',
    inStock: false,
    minPrice: null,
    maxPrice: null,
    sort: 'newest',
    cursor: '',
    page: 1,
    limit: CATALOG_PAGE_SIZE,
  })
}

/** Apply a filter patch and return to page one. Pagination patches keep place. */
export function applyCatalogFilters(
  base: CatalogQuery,
  patch: Partial<CatalogQuery>,
): CatalogQuery {
  const resetsPagination = filterKeys.some(key =>
    Object.prototype.hasOwnProperty.call(patch, key),
  )

  const next = normalizeCatalogQuery({ ...base, ...patch })

  if (resetsPagination) {
    next.cursor = ''
    next.page = 1
  }

  return next
}

export function catalogQueryToRecord(
  query: CatalogQuery,
): Record<string, string> {
  const record: Record<string, string> = {}

  if (query.q) record.q = query.q
  if (query.category) record.category = query.category
  if (query.inStock) record.in_stock = 'true'
  if (query.minPrice !== null) record.min_price = String(query.minPrice)
  if (query.maxPrice !== null) record.max_price = String(query.maxPrice)
  if (query.sort !== 'newest') record.sort = query.sort
  if (query.cursor) record.cursor = query.cursor
  if (query.page > 1) record.page = String(query.page)
  if (query.limit !== CATALOG_PAGE_SIZE) record.limit = String(query.limit)

  return record
}

export function catalogLocation(query: CatalogQuery): CatalogLocation {
  return { path: '/products', query: catalogQueryToRecord(query) }
}

export function catalogFilterSignature(query: CatalogQuery): string {
  return JSON.stringify({
    q: query.q,
    category: query.category,
    inStock: query.inStock,
    minPrice: query.minPrice,
    maxPrice: query.maxPrice,
    sort: query.sort,
    limit: query.limit,
  })
}

export function catalogActiveFilterCount(query: CatalogQuery): number {
  let count = 0
  if (query.q) count += 1
  if (query.category) count += 1
  if (query.inStock) count += 1
  if (query.minPrice !== null || query.maxPrice !== null) count += 1
  if (query.sort !== 'newest') count += 1
  return count
}

export function catalogOffset(query: CatalogQuery): number {
  if (query.sort === 'newest') return 0

  const cursorOffset = query.cursor ? parseInteger(query.cursor) : null
  if (cursorOffset !== null) return cursorOffset

  return (query.page - 1) * query.limit
}

export function toCatalogApiQuery(
  query: CatalogQuery,
  categoryId: string | undefined,
): CatalogApiQuery {
  const api: CatalogApiQuery = {
    limit: query.limit,
    sort: query.sort,
  }

  if (query.q) api.q = query.q
  if (categoryId) api.category = categoryId
  if (query.inStock) api.in_stock = true
  if (query.minPrice !== null) api.min_price = query.minPrice * 100
  if (query.maxPrice !== null) api.max_price = query.maxPrice * 100

  if (query.sort === 'newest') {
    if (query.cursor) api.cursor = query.cursor
  }
  else {
    const offset = catalogOffset(query)
    if (offset > 0) api.cursor = String(offset)
  }

  return api
}

export function nextCatalogCursor(
  query: CatalogQuery,
  products: Array<Pick<Product, 'created_at'>>,
): string | null {
  const last = products.at(-1)
  if (!last) return null

  if (query.sort === 'newest') {
    return last.created_at ?? null
  }

  return String(catalogOffset(query) + products.length)
}

export function previousCatalogOffset(query: CatalogQuery): number {
  return Math.max(0, catalogOffset(query) - query.limit)
}

export function resolveCategoryId(
  categories: Category[],
  slug: string,
): string | undefined {
  if (!slug) return undefined
  return categories.find(category => category.slug === slug)?.id
}

export function dedupeProducts(products: Product[]): Product[] {
  const seen = new Set<string>()
  const unique: Product[] = []

  for (const product of products) {
    if (seen.has(product.id)) continue
    seen.add(product.id)
    unique.push(product)
  }

  return unique
}

/**
 * The catalog list only needs the fields the cards, category names, and the
 * newest cursor use. Dropping descriptions and tax metadata from the SSR
 * hydration payload keeps the first response small without changing the API.
 */
export type CatalogProduct = Pick<
  Product,
  | 'id'
  | 'sku'
  | 'name'
  | 'category_id'
  | 'price_minor'
  | 'currency'
  | 'created_at'
>

export function toCatalogProduct(product: Product): CatalogProduct {
  return {
    id: product.id,
    sku: product.sku,
    name: product.name,
    category_id: product.category_id,
    price_minor: product.price_minor,
    currency: product.currency,
    created_at: product.created_at,
  }
}

export function toCatalogProducts(products: Product[]): CatalogProduct[] {
  return dedupeProducts(products).map(toCatalogProduct)
}

export function taxNote(taxClass: Product['tax_class'] | undefined): string {
  switch (taxClass) {
    case 'STANDARD_16':
      return 'Includes 16% VAT'
    case 'ZERO_RATED':
      return 'Zero-rated VAT'
    case 'EXEMPT':
      return 'VAT exempt'
    default:
      return 'Tax included'
  }
}
