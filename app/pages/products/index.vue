<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import type { CatalogQuery } from '~/utils/catalog'
import {
  applyCatalogFilters,
  catalogActiveFilterCount,
  catalogFilterSignature,
  catalogLocation,
  catalogQueryToRecord,
  nextCatalogCursor,
  previousCatalogOffset,
} from '~/utils/catalog'

const config = useRuntimeConfig()
const problem = useProblem()

const categoriesRequest = await useCategories()
const catalogRequest = await useCatalogProducts(categoriesRequest.data)

const { data: products, error: catalogError, status: catalogStatus, refresh: refreshCatalog } = catalogRequest
const query = catalogRequest.query

const categories = computed(() => categoriesRequest.data.value ?? [])
const productsList = computed(() => products.value ?? [])
const selectedCategory = computed(() =>
  categories.value.find(category => category.slug === query.value.category),
)
const activeFilterCount = computed(() => catalogActiveFilterCount(query.value))
const busy = computed(() => catalogStatus.value === 'pending')
// Nuxt carries the previous async-data value into a new key, so the old grid
// would otherwise stay on screen until the next page arrives. Replace it with
// the geometry-matched skeleton for the whole request instead.
const showSkeleton = computed(() => busy.value)

const categoriesFailed = computed(() => Boolean(categoriesRequest.error.value))
const unknownCategory = computed(
  () =>
    Boolean(query.value.category)
    && !categoriesFailed.value
    && categoriesRequest.status.value === 'success'
    && !selectedCategory.value,
)

const catalogErrorMessage = computed(() => problem.message(catalogError.value))
const catalogSupportId = computed(() => problem.supportId(catalogError.value))
const catalogRetryable = computed(() => problem.retryable(catalogError.value))

const searchInput = ref(query.value.q)
const debouncedSearch = useDebouncedValue(searchInput, 300)

watch(
  () => query.value.q,
  (value) => {
    searchInput.value = value
  },
)

watch(debouncedSearch, (value) => {
  const next = value.trim()
  if (next === query.value.q) return
  applyPatch({ q: next })
})

function submitSearch() {
  const next = searchInput.value.trim()
  if (next === query.value.q) return
  applyPatch({ q: next })
}

function applyPatch(patch: Partial<CatalogQuery>) {
  void navigateTo(catalogLocation(applyCatalogFilters(query.value, patch)))
}

function clearFilters() {
  searchInput.value = ''
  void navigateTo({ path: '/products' })
}

function setSort(sort: CatalogQuery['sort']) {
  applyPatch({ sort })
}

const filtersOpen = ref(false)
const cursorTrail = ref<string[]>([])
const resultsTop = ref<HTMLElement | null>(null)

watch(
  () => catalogFilterSignature(query.value),
  () => {
    cursorTrail.value = []
  },
)

watch(
  () => query.value.page,
  (page, previousPage) => {
    if (page < previousPage) {
      cursorTrail.value = cursorTrail.value.slice(0, Math.max(0, page - 1))
    }
  },
)

function scrollToResults() {
  resultsTop.value?.scrollIntoView({ block: 'start' })
}

watch(
  () => `${query.value.page}:${query.value.cursor}`,
  async () => {
    await nextTick()
    scrollToResults()
  },
)

const nextCursor = computed(() =>
  nextCatalogCursor(query.value, productsList.value),
)
const hasNext = computed(
  () => productsList.value.length === query.value.limit && Boolean(nextCursor.value),
)
const nextLocation = computed(() =>
  hasNext.value && nextCursor.value
    ? catalogLocation({
        ...query.value,
        cursor: nextCursor.value,
        page: query.value.page + 1,
      })
    : null,
)

const previousLocation = computed(() => {
  if (query.value.page <= 1) return null

  if (query.value.sort === 'newest') {
    const cursor = cursorTrail.value.at(-1) ?? ''
    return catalogLocation({
      ...query.value,
      cursor,
      page: query.value.page - 1,
    })
  }

  const offset = previousCatalogOffset(query.value)
  return catalogLocation({
    ...query.value,
    cursor: offset > 0 ? String(offset) : '',
    page: query.value.page - 1,
  })
})

function handleNext() {
  if (query.value.sort === 'newest') {
    cursorTrail.value.push(query.value.cursor)
  }
}

const emptyTitle = computed(() => {
  if (query.value.page > 1) return 'No more products'
  if (activeFilterCount.value > 0) return 'No products match these filters'
  return 'No products yet'
})

const emptyDescription = computed(() => {
  if (query.value.page > 1) return 'You have reached the end of this result set.'
  if (activeFilterCount.value > 0) {
    return 'Try a different search or clear the filters.'
  }
  return 'The catalog is empty. Check back soon.'
})

const allProductsLocation = computed(() =>
  catalogLocation(applyCatalogFilters(query.value, { category: '' })),
)

const canonicalUrl = computed(() => {
  const site = String(config.public.siteUrl).replace(/\/$/, '')
  const record = catalogQueryToRecord({
    ...query.value,
    cursor: '',
    page: 1,
  })
  const search = new URLSearchParams(record).toString()
  return `${site}/products${search ? `?${search}` : ''}`
})

const pageTitle = computed(
  () => selectedCategory.value?.name ?? 'All products',
)
const pageDescription = computed(() =>
  selectedCategory.value
    ? `Browse ${selectedCategory.value.name} products at Storefront. Prices include VAT.`
    : 'Browse everyday essentials at Storefront. Prices include VAT.',
)

useSeoMeta({
  title: pageTitle,
  description: pageDescription,
  ogTitle: pageTitle,
  ogDescription: pageDescription,
  ogType: 'website',
  ogUrl: canonicalUrl,
  twitterCard: 'summary',
})

useHead({
  link: [{ rel: 'canonical', href: canonicalUrl }],
})
</script>

<template>
  <section class="mx-auto w-full max-w-[1200px] px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
    <header class="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
      <div>
        <p class="text-xs font-medium uppercase tracking-[0.08em] text-ink-faint">
          Catalog
        </p>
        <h1 class="mt-1 text-3xl font-semibold tracking-[-0.02em] text-ink">
          {{ selectedCategory?.name ?? 'All products' }}
        </h1>
        <p class="mt-2 max-w-[56ch] text-md text-ink-muted">
          Browse the full catalog. Prices include VAT.
        </p>
      </div>

      <div class="w-full md:max-w-[320px]">
        <CatalogSearch
          v-model="searchInput"
          @submit="submitSearch"
        />
      </div>
    </header>

    <div class="mt-8 grid gap-8 md:grid-cols-[240px_minmax(0,1fr)]">
      <aside class="hidden md:block">
        <div class="sticky top-20">
          <FilterRail
            :query="query"
            :categories="categories"
            @change="applyPatch"
            @apply="applyPatch"
            @clear="clearFilters"
          />
        </div>
      </aside>

      <div>
        <div class="scroll-mt-20">
          <SortToolbar
            :count="productsList.length"
            :sort="query.sort"
            :active-filter-count="activeFilterCount"
            :busy="busy"
            @update:sort="setSort"
            @open-filters="filtersOpen = true"
          />
        </div>

        <div
          v-if="categoriesFailed"
          class="mt-4"
        >
          <BaseAlert
            tone="warning"
            title="Category filter unavailable"
          >
            <p>You can still browse products.</p>
            <button
              type="button"
              class="link mt-2"
              @click="categoriesRequest.refresh()"
            >
              Try again
            </button>
          </BaseAlert>
        </div>

        <div
          v-if="unknownCategory"
          class="mt-4"
        >
          <BaseAlert
            tone="warning"
            title="Category not found"
          >
            <p>
              That category is no longer available. Showing all products.
            </p>
            <NuxtLink
              :to="allProductsLocation"
              class="link mt-2 inline-block"
            >
              Clear category
            </NuxtLink>
          </BaseAlert>
        </div>

        <div
          ref="resultsTop"
          class="mt-6 scroll-mt-20"
          :aria-busy="busy"
        >
          <CatalogSkeleton v-if="showSkeleton" />

          <BaseErrorState
            v-else-if="catalogError && productsList.length === 0"
            title="We couldn’t load the catalog"
            :message="catalogErrorMessage"
            :support-id="catalogSupportId"
            :retryable="catalogRetryable"
            :retrying="busy"
            @retry="refreshCatalog()"
          />

          <BaseEmptyState
            v-else-if="productsList.length === 0 && !busy"
            :title="emptyTitle"
            :description="emptyDescription"
          >
            <template
              v-if="activeFilterCount > 0 || previousLocation"
              #actions
            >
              <BaseButton
                v-if="activeFilterCount > 0"
                variant="secondary"
                @click="clearFilters"
              >
                Clear filters
              </BaseButton>
              <NuxtLink
                v-if="previousLocation"
                :to="previousLocation"
                class="inline-flex h-10 items-center rounded-md border border-line-strong bg-surface px-4 text-sm font-medium text-ink hover:bg-surface-hover"
              >
                Previous page
              </NuxtLink>
            </template>
          </BaseEmptyState>

          <template v-else>
            <BaseErrorState
              v-if="catalogError"
              title="Some products could not be updated"
              :message="catalogErrorMessage"
              :support-id="catalogSupportId"
              :retryable="catalogRetryable"
              :retrying="busy"
              class="mb-6"
              @retry="refreshCatalog()"
            />

            <ProductGrid
              :products="productsList"
              :categories="categories"
              :highlight="query.q"
            />
          </template>
        </div>

        <div @click="scrollToResults">
          <CatalogPagination
            v-if="productsList.length > 0 && !busy"
            :previous="previousLocation"
            :next="nextLocation"
            :page="query.page"
            :shown="productsList.length"
            @next="handleNext"
          />
        </div>
      </div>
    </div>

    <BaseDialog
      v-model:open="filtersOpen"
      title="Filter products"
      description="Narrow the catalog by category, availability, and price."
      placement="sheet"
    >
      <FilterRail
        :query="query"
        :categories="categories"
        embedded
        @change="applyPatch"
        @apply="applyPatch"
        @clear="clearFilters"
        @done="filtersOpen = false"
      />

      <template #footer>
        <BaseButton @click="filtersOpen = false">
          Show results
        </BaseButton>
      </template>
    </BaseDialog>
  </section>
</template>
