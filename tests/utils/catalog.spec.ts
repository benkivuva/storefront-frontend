import { describe, expect, it } from 'vitest'
import type { Category, Product } from '~/types/models'
import {
  applyCatalogFilters,
  catalogActiveFilterCount,
  catalogLocation,
  catalogOffset,
  catalogQueryToRecord,
  dedupeProducts,
  defaultCatalogQuery,
  isUuid,
  nextCatalogCursor,
  normalizeCatalogQuery,
  parseCatalogQuery,
  previousCatalogOffset,
  resolveCategoryId,
  taxNote,
  toCatalogApiQuery,
  toCatalogProducts,
} from '~/utils/catalog'

function product(
  id: string,
  name: string,
  createdAt: string,
  price = 10_000,
): Product {
  return {
    id,
    sku: `SKU-${id}`,
    name,
    price_minor: price,
    currency: 'KES',
    tax_class: 'STANDARD_16',
    version: 1,
    created_at: createdAt,
  }
}

const categories: Category[] = [
  { id: 'cat-electronics', slug: 'electronics', name: 'Electronics' },
  { id: 'cat-groceries', slug: 'groceries', name: 'Groceries' },
]

describe('parseCatalogQuery', () => {
  it('defaults to the first page sorted newest', () => {
    expect(parseCatalogQuery()).toEqual({
      q: '',
      category: '',
      inStock: false,
      minPrice: null,
      maxPrice: null,
      sort: 'newest',
      cursor: '',
      page: 1,
      limit: 20,
    })
  })

  it('reads every shareable filter from the URL', () => {
    const query = parseCatalogQuery({
      q: '  laptop  ',
      category: 'Electronics',
      in_stock: 'true',
      min_price: '150',
      max_price: '5000',
      sort: 'price_asc',
      limit: '40',
    })

    expect(query).toMatchObject({
      q: 'laptop',
      category: 'electronics',
      inStock: true,
      minPrice: 150,
      maxPrice: 5000,
      sort: 'price_asc',
      limit: 40,
    })
  })

  it('ignores invalid values instead of forwarding API errors', () => {
    const query = parseCatalogQuery({
      category: 'not a slug',
      in_stock: 'yes',
      min_price: '-1',
      max_price: 'abc',
      sort: 'popular',
      cursor: 'not-a-date',
      page: '0',
      limit: '1000',
    })

    expect(query.category).toBe('')
    expect(query.inStock).toBe(false)
    expect(query.minPrice).toBeNull()
    expect(query.maxPrice).toBeNull()
    expect(query.sort).toBe('newest')
    expect(query.cursor).toBe('')
    expect(query.page).toBe(1)
    expect(query.limit).toBe(100)
  })

  it('falls back to the default page size for zero and non-numeric limits', () => {
    expect(parseCatalogQuery({ limit: '0' }).limit).toBe(20)
    expect(parseCatalogQuery({ limit: 'nope' }).limit).toBe(20)
  })

  it('swaps an inverted price range so a shared URL still works', () => {
    const query = parseCatalogQuery({ min_price: '500', max_price: '100' })
    expect(query.minPrice).toBe(100)
    expect(query.maxPrice).toBe(500)
  })

  it('derives the page from an offset cursor', () => {
    const query = parseCatalogQuery({ sort: 'price_asc', cursor: '40' })
    expect(query.page).toBe(3)
  })

  it('treats a newest cursor as at least page two', () => {
    const query = parseCatalogQuery({
      cursor: '2026-12-06T09:20:42.261609Z',
    })
    expect(query.page).toBe(2)
  })

  it('resets a newest page without a cursor', () => {
    const query = parseCatalogQuery({ page: '4' })
    expect(query.page).toBe(1)
  })
})

describe('catalog serialization', () => {
  it('omits defaults and keeps the URL readable', () => {
    const record = catalogQueryToRecord(defaultCatalogQuery())
    expect(record).toEqual({})
  })

  it('serializes filters, sort, cursor, page, and limit', () => {
    const query = normalizeCatalogQuery({
      ...defaultCatalogQuery(),
      q: 'laptop',
      category: 'electronics',
      inStock: true,
      minPrice: 150,
      maxPrice: 5000,
      sort: 'price_asc',
      cursor: '80',
      page: 3,
      limit: 40,
    })

    expect(catalogLocation(query)).toEqual({
      path: '/products',
      query: {
        q: 'laptop',
        category: 'electronics',
        in_stock: 'true',
        min_price: '150',
        max_price: '5000',
        sort: 'price_asc',
        cursor: '80',
        page: '3',
        limit: '40',
      },
    })
  })

  it('resets pagination when a filter changes', () => {
    const base = normalizeCatalogQuery({
      ...defaultCatalogQuery(),
      sort: 'price_asc',
      cursor: '40',
      page: 3,
    })

    const next = applyCatalogFilters(base, { inStock: true })
    expect(next.cursor).toBe('')
    expect(next.page).toBe(1)
  })

  it('preserves page position for a pagination-only patch', () => {
    const base = parseCatalogQuery({ sort: 'price_asc' })
    const next = applyCatalogFilters(base, { cursor: '20', page: 2 })

    expect(next.cursor).toBe('20')
    expect(next.page).toBe(2)
  })
})

describe('catalog API mapping', () => {
  it('converts KES shillings in the URL to minor units for the API', () => {
    const query = parseCatalogQuery({
      q: 'laptop',
      min_price: '150',
      max_price: '5000',
      in_stock: 'true',
    })

    expect(toCatalogApiQuery(query, 'cat-electronics')).toEqual({
      limit: 20,
      sort: 'newest',
      q: 'laptop',
      category: 'cat-electronics',
      in_stock: true,
      min_price: 15_000,
      max_price: 500_000,
    })
  })

  it('derives an offset cursor from a page number', () => {
    const query = parseCatalogQuery({ sort: 'name_asc', page: '3', limit: '20' })
    expect(catalogOffset(query)).toBe(40)
    expect(toCatalogApiQuery(query, undefined).cursor).toBe('40')
  })

  it('omits the cursor on the first offset page', () => {
    const query = parseCatalogQuery({ sort: 'price_desc' })
    expect(catalogOffset(query)).toBe(0)
    expect(toCatalogApiQuery(query, undefined).cursor).toBeUndefined()
  })
})

describe('catalog pagination', () => {
  it('uses the last created_at for newest', () => {
    const query = parseCatalogQuery({ limit: '2' })
    const products = [
      product('1', 'A', '2026-12-06T09:20:43Z'),
      product('2', 'B', '2026-12-06T09:20:42Z'),
    ]

    expect(nextCatalogCursor(query, products)).toBe('2026-12-06T09:20:42Z')
  })

  it('uses the offset plus the current page length for other sorts', () => {
    const query = parseCatalogQuery({ sort: 'price_asc', cursor: '20', limit: '20' })
    expect(nextCatalogCursor(query, [product('1', 'A', '2026-12-06T09:20:43Z')])).toBe('21')
  })

  it('returns no cursor for an empty page', () => {
    expect(nextCatalogCursor(defaultCatalogQuery(), [])).toBeNull()
  })

  it('moves back one page and stops at zero', () => {
    expect(previousCatalogOffset(parseCatalogQuery({ sort: 'price_asc', cursor: '40' }))).toBe(20)
    expect(previousCatalogOffset(parseCatalogQuery({ sort: 'price_asc' }))).toBe(0)
  })
})

describe('catalog helpers', () => {
  it('validates UUID route parameters', () => {
    expect(isUuid('00000000-0000-4000-8000-000000000001')).toBe(true)
    expect(isUuid('01a24aa7-d820-71cf-ac18-605c3d623ff5')).toBe(true)
    expect(isUuid('not-a-uuid')).toBe(false)
    expect(isUuid('00000000-0000-4000-8000-00000000000')).toBe(false)
  })

  it('counts active filter groups', () => {
    expect(catalogActiveFilterCount(defaultCatalogQuery())).toBe(0)
    expect(
      catalogActiveFilterCount(
        parseCatalogQuery({
          q: 'laptop',
          category: 'electronics',
          in_stock: 'true',
          min_price: '100',
          max_price: '500',
          sort: 'price_asc',
        }),
      ),
    ).toBe(5)
  })

  it('resolves category slugs to UUIDs', () => {
    expect(resolveCategoryId(categories, 'electronics')).toBe('cat-electronics')
    expect(resolveCategoryId(categories, 'missing')).toBeUndefined()
    expect(resolveCategoryId(categories, '')).toBeUndefined()
  })

  it('deduplicates products by id while preserving order', () => {
    const products = [
      product('1', 'A', '2026-12-06T09:20:43Z'),
      product('2', 'B', '2026-12-06T09:20:42Z'),
      product('1', 'A duplicate', '2026-12-06T09:20:43Z'),
    ]

    expect(dedupeProducts(products).map(item => item.name)).toEqual(['A', 'B'])
  })

  it('extracts only the fields the catalog cards and cursor need', () => {
    const [summary] = toCatalogProducts([
      product('1', 'A', '2026-12-06T09:20:43Z'),
    ])

    expect(summary).toEqual({
      id: '1',
      sku: 'SKU-1',
      name: 'A',
      price_minor: 10_000,
      currency: 'KES',
      created_at: '2026-12-06T09:20:43Z',
    })
    expect(summary).not.toHaveProperty('description')
    expect(summary).not.toHaveProperty('tax_class')
  })

  it('describes tax treatment without implying an add-on', () => {
    expect(taxNote('STANDARD_16')).toBe('Includes 16% VAT')
    expect(taxNote('ZERO_RATED')).toBe('Zero-rated VAT')
    expect(taxNote('EXEMPT')).toBe('VAT exempt')
  })
})
