<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue'
import type { Product } from '~/types/models'
import type { ApiError } from '~/types/problem'
import { asApiError } from '~/utils/problem'
import {
  applyCatalogFilters,
  catalogLocation,
  defaultCatalogQuery,
  isUuid,
  taxNote,
} from '~/utils/catalog'
import { formatMoney } from '~/utils/money'

const route = useRoute()
const config = useRuntimeConfig()
const problem = useProblem()

const id = computed(() => {
  const value = route.params.id
  return Array.isArray(value) ? (value[0] ?? '') : (value ?? '')
})

if (!isUuid(id.value)) {
  throw createError({
    statusCode: 404,
    statusMessage: 'Product not found',
    fatal: true,
  })
}

const [productRequest, categoriesRequest] = await Promise.all([
  useProduct(id),
  useCategories(),
])

const catalogError = productRequest.error
const product = computed(() => productRequest.data.value ?? null)
const busy = computed(() => productRequest.status.value === 'pending')
const showSkeleton = useDelayedFlag(
  computed(() => busy.value && !product.value),
)

const catalogApiError = asApiError(catalogError.value)
if (
  catalogApiError
  && (catalogApiError.status === 404 || catalogApiError.code === 'INVALID_ID')
) {
  throw createError({
    statusCode: 404,
    statusMessage: 'Product not found',
    fatal: true,
  })
}

const auth = useAuthStore()
const cart = useCartStore()

const adding = ref(false)
const added = ref(false)
const addError = shallowRef<ApiError | null>(null)
const addPending = computed(() =>
  product.value ? cart.isPending(product.value.id) : false,
)

async function addProduct(target: Product, quantity = 1) {
  adding.value = true
  added.value = false
  addError.value = null

  try {
    await cart.add(target, quantity)
    added.value = true
  }
  catch (caught) {
    addError.value = asApiError(caught)
  }
  finally {
    adding.value = false
  }
}

async function handleAddToCart() {
  const target = product.value
  if (!target || adding.value || addPending.value) return

  if (!auth.isAuthenticated) {
    cart.setPendingAdd({ product: target, quantity: 1 })
    await navigateTo({
      path: '/login',
      query: { redirect: route.fullPath },
    })
    return
  }

  await addProduct(target, 1)
}

// A guest who added to cart is sent to sign in and returned here. Finish the
// add once the restored session is available.
watch(
  [() => auth.isAuthenticated, () => product.value?.id],
  async ([authenticated]) => {
    if (!authenticated) return

    const intent = cart.pendingAdd
    if (!intent || intent.product.id !== product.value?.id) return

    cart.clearPendingAdd()
    await addProduct(intent.product, intent.quantity)
  },
  { immediate: true },
)

const categories = computed(() => categoriesRequest.data.value ?? [])
const category = computed(() =>
  categories.value.find(item => item.id === product.value?.category_id),
)
const categoryLocation = computed(() =>
  category.value
    ? catalogLocation(
        applyCatalogFilters(defaultCatalogQuery(), {
          category: category.value.slug,
        }),
      )
    : null,
)

const errorMessage = computed(() => problem.message(catalogError.value))
const errorSupportId = computed(() => problem.supportId(catalogError.value))
const errorRetryable = computed(() => problem.retryable(catalogError.value))

const description = computed(() => {
  const text = product.value?.description?.trim()
  if (text) return text
  return product.value
    ? `${product.value.name} is part of the Storefront catalog.`
    : 'Product details at Storefront.'
})

const metaDescription = computed(() => {
  const text = product.value?.description?.trim()
  return text ? text.slice(0, 160) : description.value
})

const pageTitle = computed(() => product.value?.name ?? 'Product')
const canonicalUrl = computed(
  () => `${String(config.public.siteUrl).replace(/\/$/, '')}/products/${id.value}`,
)

useSeoMeta({
  title: pageTitle,
  description: metaDescription,
  ogTitle: pageTitle,
  ogDescription: metaDescription,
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
    <nav
      aria-label="Breadcrumb"
      class="text-sm text-ink-muted"
    >
      <ol class="flex flex-wrap items-center gap-2">
        <li>
          <NuxtLink
            to="/products"
            class="hover:text-ink"
          >
            Products
          </NuxtLink>
        </li>
        <li aria-hidden="true">
          /
        </li>
        <template v-if="category">
          <li>
            <NuxtLink
              v-if="categoryLocation"
              :to="categoryLocation"
              class="hover:text-ink"
            >
              {{ category.name }}
            </NuxtLink>
          </li>
          <li aria-hidden="true">
            /
          </li>
        </template>
        <li
          aria-current="page"
          class="text-ink"
        >
          {{ product?.name ?? 'Product' }}
        </li>
      </ol>
    </nav>

    <div
      v-if="showSkeleton"
      class="mt-8 grid gap-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]"
    >
      <div class="skeleton aspect-[4/3] w-full rounded-lg" />
      <div>
        <BaseSkeleton
          height="0.75rem"
          width="8rem"
          label="Loading product"
        />
        <BaseSkeleton
          height="2rem"
          width="80%"
          class="mt-4"
          label="Loading product"
        />
        <BaseSkeleton
          height="1rem"
          width="10rem"
          class="mt-4"
          label="Loading product"
        />
        <BaseSkeleton
          height="2rem"
          width="12rem"
          class="mt-8"
          label="Loading product"
        />
      </div>
    </div>

    <div
      v-else-if="catalogError && !product"
      class="mt-10"
    >
      <BaseErrorState
        title="We couldn’t load this product"
        :message="errorMessage"
        :support-id="errorSupportId"
        :retryable="errorRetryable"
        :retrying="busy"
        @retry="productRequest.refresh()"
      />
    </div>

    <template v-else-if="product">
      <div class="mt-8 grid gap-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <ProductMedia
          :sku="product.sku"
          :name="product.name"
          size="hero"
        />

        <div class="lg:sticky lg:top-20 lg:self-start">
          <p
            v-if="category"
            class="text-xs font-medium uppercase tracking-[0.08em] text-ink-faint"
          >
            {{ category.name }}
          </p>

          <h1 class="mt-2 text-3xl font-semibold tracking-[-0.02em] text-ink">
            {{ product.name }}
          </h1>

          <p class="mt-2 font-mono text-xs uppercase tracking-[0.12em] text-ink-faint">
            {{ product.sku }}
          </p>

          <p class="mt-6 text-3xl font-semibold tabular-nums tracking-[-0.02em] text-ink">
            {{ formatMoney(product.price_minor, product.currency) }}
          </p>
          <p class="mt-1 text-sm text-ink-muted">
            {{ taxNote(product.tax_class) }}
          </p>

          <div class="mt-8 border-t border-line pt-6">
            <BaseButton
              block
              size="lg"
              :loading="adding || addPending"
              @click="handleAddToCart"
            >
              Add to cart
            </BaseButton>

            <p
              v-if="added"
              role="status"
              class="mt-3 text-sm text-ink-muted"
            >
              Added to cart.
              <NuxtLink
                to="/cart"
                class="link"
              >View cart</NuxtLink>
            </p>

            <BaseAlert
              v-if="addError"
              tone="danger"
              title="Could not add this item"
              class="mt-3"
            >
              {{ problem.message(addError) }}
            </BaseAlert>

            <NuxtLink
              to="/products"
              class="mt-4 inline-flex h-10 items-center gap-2 rounded-md border border-line-strong bg-surface px-4 text-sm font-medium text-ink transition-colors duration-[120ms] hover:bg-surface-hover"
            >
              Browse more products
              <BaseIcon
                name="arrow-right"
                :size="16"
              />
            </NuxtLink>
          </div>
        </div>
      </div>

      <section class="mt-12 border-t border-line pt-8">
        <h2 class="text-lg font-semibold tracking-[-0.01em] text-ink">
          Details
        </h2>

        <p class="mt-3 max-w-[68ch] whitespace-pre-line text-md text-ink-muted">
          {{ description }}
        </p>

        <dl class="mt-8 max-w-[560px] divide-y divide-line border-y border-line">
          <div class="grid gap-1 py-3 sm:grid-cols-[140px_1fr] sm:gap-4">
            <dt class="text-sm font-medium text-ink-muted">
              SKU
            </dt>
            <dd class="font-mono text-sm text-ink">
              {{ product.sku }}
            </dd>
          </div>

          <div
            v-if="category && categoryLocation"
            class="grid gap-1 py-3 sm:grid-cols-[140px_1fr] sm:gap-4"
          >
            <dt class="text-sm font-medium text-ink-muted">
              Category
            </dt>
            <dd class="text-sm text-ink">
              <NuxtLink
                :to="categoryLocation"
                class="link"
              >
                {{ category.name }}
              </NuxtLink>
            </dd>
          </div>

          <div class="grid gap-1 py-3 sm:grid-cols-[140px_1fr] sm:gap-4">
            <dt class="text-sm font-medium text-ink-muted">
              Tax
            </dt>
            <dd class="text-sm text-ink">
              {{ taxNote(product.tax_class) }}
            </dd>
          </div>
        </dl>
      </section>
    </template>
  </section>
</template>
