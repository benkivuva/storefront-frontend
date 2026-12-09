import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it } from 'vitest'
import CatalogPagination from '~/components/catalog/CatalogPagination.vue'
import FilterRail from '~/components/catalog/FilterRail.vue'
import ProductCard from '~/components/catalog/ProductCard.vue'
import ProductGrid from '~/components/catalog/ProductGrid.vue'
import SortToolbar from '~/components/catalog/SortToolbar.vue'
import type { Category, Product } from '~/types/models'
import { defaultCatalogQuery } from '~/utils/catalog'

const product: Product = {
  id: '00000000-0000-4000-8000-000000000001',
  sku: 'GRO-001',
  name: 'Unga wa Jogoo 2kg',
  category_id: '00000000-0000-4000-8000-000000000010',
  price_minor: 21600,
  currency: 'KES',
  tax_class: 'ZERO_RATED',
  version: 1,
  created_at: '2026-12-06T09:20:40Z',
}

const categories: Category[] = [
  {
    id: '00000000-0000-4000-8000-000000000010',
    slug: 'groceries',
    name: 'Groceries',
  },
  {
    id: '00000000-0000-4000-8000-000000000011',
    slug: 'electronics',
    name: 'Electronics',
  },
]

describe('ProductCard', () => {
  it('renders the name, category, formatted price, and product link', async () => {
    const wrapper = await mountSuspended(ProductCard, {
      props: { product, categoryName: 'Groceries' },
    })

    expect(wrapper.text()).toContain('Unga wa Jogoo 2kg')
    expect(wrapper.text()).toContain('Groceries')
    expect(wrapper.text()).toContain('KSh 216.00')
    expect(wrapper.get('a').attributes('href')).toBe(
      `/products/${product.id}`,
    )
  })

  it('highlights matching title text while keeping the full name', async () => {
    const wrapper = await mountSuspended(ProductCard, {
      props: { product, highlight: 'jogoo' },
    })

    expect(wrapper.get('mark').text()).toBe('Jogoo')
    expect(wrapper.get('h2').text()).toBe('Unga wa Jogoo 2kg')
  })
})

describe('ProductGrid', () => {
  it('maps category UUIDs to names', async () => {
    const wrapper = await mountSuspended(ProductGrid, {
      props: { products: [product], categories },
    })

    expect(wrapper.text()).toContain('Groceries')
    expect(wrapper.findAll('li')).toHaveLength(1)
  })
})

describe('SortToolbar', () => {
  it('emits the selected sort and opens the mobile filters', async () => {
    const wrapper = await mountSuspended(SortToolbar, {
      props: { count: 3, sort: 'newest', activeFilterCount: 2 },
    })

    expect(wrapper.text()).toContain('3 products')
    expect(wrapper.text()).toContain('(2)')

    await wrapper.get('select').setValue('price_asc')
    expect(wrapper.emitted('update:sort')?.[0]).toEqual(['price_asc'])

    await wrapper.get('button').trigger('click')
    expect(wrapper.emitted('open-filters')).toHaveLength(1)
  })

  it('uses the singular label for one result', async () => {
    const wrapper = await mountSuspended(SortToolbar, {
      props: { count: 1, sort: 'newest', activeFilterCount: 0 },
    })

    expect(wrapper.text()).toContain('1 product')
    expect(wrapper.get('button').text()).toContain('Filters')
  })
})

describe('FilterRail', () => {
  it('links categories through shareable query URLs', async () => {
    const wrapper = await mountSuspended(FilterRail, {
      props: { query: defaultCatalogQuery(), categories },
    })

    const links = wrapper.findAll('a')
    expect(links.some(link => link.attributes('href') === '/products?category=electronics')).toBe(true)
    expect(wrapper.get('[aria-current="page"]').text()).toContain('All products')
  })

  it('emits stock and price changes', async () => {
    const wrapper = await mountSuspended(FilterRail, {
      props: { query: defaultCatalogQuery(), categories },
    })

    await wrapper.get('input[type="checkbox"]').setValue(true)
    expect(wrapper.emitted('change')?.[0]).toEqual([{ inStock: true }])

    const inputs = wrapper.findAll('input[type="text"]')
    await inputs[0]!.setValue('100')
    await inputs[1]!.setValue('500')
    await wrapper.get('form').trigger('submit')

    expect(wrapper.emitted('apply')?.[0]).toEqual([
      { minPrice: 100, maxPrice: 500 },
    ])
    expect(wrapper.emitted('done')).toHaveLength(1)
  })

  it('rejects an inverted price range before emitting', async () => {
    const wrapper = await mountSuspended(FilterRail, {
      props: { query: defaultCatalogQuery(), categories },
    })

    const inputs = wrapper.findAll('input[type="text"]')
    await inputs[0]!.setValue('500')
    await inputs[1]!.setValue('100')
    await wrapper.get('form').trigger('submit')

    expect(wrapper.text()).toContain('Minimum price must be lower than maximum price.')
    expect(wrapper.emitted('apply')).toBeUndefined()
  })
})

describe('CatalogPagination', () => {
  it('renders a disabled previous state and an active next link', async () => {
    const wrapper = await mountSuspended(CatalogPagination, {
      props: {
        previous: null,
        next: {
          path: '/products',
          query: { cursor: '20', page: '2', sort: 'price_asc' },
        },
        page: 1,
        shown: 20,
      },
    })

    expect(wrapper.text()).toContain('Page 1 · 20 products on this page')
    expect(wrapper.get('[aria-disabled="true"]').text()).toContain('Previous')
    expect(wrapper.get('a').attributes('href')).toContain('cursor=20')

    await wrapper.get('a').trigger('click')
    expect(wrapper.emitted('next')).toHaveLength(1)
  })
})
