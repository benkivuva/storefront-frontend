<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { Category } from '~/types/models'
import type { CatalogQuery } from '~/utils/catalog'
import {
  applyCatalogFilters,
  catalogActiveFilterCount,
  catalogLocation,
} from '~/utils/catalog'

const props = withDefaults(
  defineProps<{
    query: CatalogQuery
    categories: Category[]
    embedded?: boolean
  }>(),
  { embedded: false },
)

const emit = defineEmits<{
  change: [patch: Partial<CatalogQuery>]
  apply: [patch: Partial<CatalogQuery>]
  clear: []
  done: []
}>()

const activeFilterCount = computed(() => catalogActiveFilterCount(props.query))

const minInput = ref(
  props.query.minPrice === null ? '' : String(props.query.minPrice),
)
const maxInput = ref(
  props.query.maxPrice === null ? '' : String(props.query.maxPrice),
)
const priceError = ref('')

watch(
  () => [props.query.minPrice, props.query.maxPrice] as const,
  ([min, max]) => {
    minInput.value = min === null ? '' : String(min)
    maxInput.value = max === null ? '' : String(max)
    priceError.value = ''
  },
)

function categoryTo(slug: string) {
  return catalogLocation(applyCatalogFilters(props.query, { category: slug }))
}

function isActiveCategory(slug: string): boolean {
  return props.query.category === slug
}

function categoryClass(slug: string): string {
  return isActiveCategory(slug)
    ? 'bg-canvas-subtle font-medium text-ink'
    : 'text-ink-muted hover:bg-canvas-subtle hover:text-ink'
}

function toggleStock(event: Event) {
  emit('change', { inStock: (event.target as HTMLInputElement).checked })
}

function applyPrice() {
  const minRaw = minInput.value.trim()
  const maxRaw = maxInput.value.trim()

  if ((minRaw && !/^\d+$/.test(minRaw)) || (maxRaw && !/^\d+$/.test(maxRaw))) {
    priceError.value = 'Use whole shillings, for example 150.'
    return
  }

  const minPrice = minRaw ? Number(minRaw) : null
  const maxPrice = maxRaw ? Number(maxRaw) : null

  if (
    minPrice !== null
    && maxPrice !== null
    && minPrice > maxPrice
  ) {
    priceError.value = 'Minimum price must be lower than maximum price.'
    return
  }

  priceError.value = ''
  emit('apply', { minPrice, maxPrice })
  emit('done')
}

function clearAll() {
  emit('clear')
  emit('done')
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <div class="flex items-center justify-between gap-3">
      <h2
        v-if="!props.embedded"
        class="text-sm font-semibold text-ink"
      >
        Filters
      </h2>

      <button
        v-if="activeFilterCount > 0"
        type="button"
        class="text-xs font-medium text-ink-muted underline decoration-line-strong underline-offset-2 hover:text-ink"
        @click="clearAll"
      >
        Clear all
      </button>
    </div>

    <nav aria-label="Product categories">
      <h3 class="text-xs font-medium text-ink-faint">
        Categories
      </h3>

      <ul class="mt-2 space-y-0.5">
        <li>
          <NuxtLink
            :to="categoryTo('')"
            :aria-current="props.query.category ? undefined : 'page'"
            :class="[
              'relative flex h-9 items-center rounded-md px-3 text-sm transition-colors duration-[120ms]',
              categoryClass(''),
            ]"
            @click="emit('done')"
          >
            <span
              v-if="!props.query.category"
              aria-hidden="true"
              class="absolute inset-y-1.5 start-0 w-0.5 rounded-full bg-primary"
            />
            All products
          </NuxtLink>
        </li>

        <li
          v-for="category in props.categories"
          :key="category.id"
        >
          <NuxtLink
            :to="categoryTo(category.slug)"
            :aria-current="isActiveCategory(category.slug) ? 'page' : undefined"
            :class="[
              'relative flex h-9 items-center rounded-md px-3 text-sm transition-colors duration-[120ms]',
              categoryClass(category.slug),
            ]"
            @click="emit('done')"
          >
            <span
              v-if="isActiveCategory(category.slug)"
              aria-hidden="true"
              class="absolute inset-y-1.5 start-0 w-0.5 rounded-full bg-primary"
            />
            {{ category.name }}
          </NuxtLink>
        </li>
      </ul>
    </nav>

    <div>
      <h3 class="text-xs font-medium text-ink-faint">
        Availability
      </h3>

      <label class="mt-3 flex min-h-9 items-center gap-2.5 text-sm text-ink">
        <input
          type="checkbox"
          class="size-4 rounded-sm border border-line-strong accent-[var(--primary)]"
          :checked="props.query.inStock"
          @change="toggleStock"
        >
        <span>In stock only</span>
      </label>
    </div>

    <form
      class="flex flex-col gap-3"
      @submit.prevent="applyPrice"
    >
      <div>
        <h3 class="text-xs font-medium text-ink-faint">
          Price (KES)
        </h3>
        <p class="mt-1 text-xs text-ink-faint">
          Whole shillings.
        </p>
      </div>

      <BaseInput
        v-model="minInput"
        label="Minimum"
        type="text"
        inputmode="numeric"
        placeholder="0"
        maxlength="9"
      />
      <BaseInput
        v-model="maxInput"
        label="Maximum"
        type="text"
        inputmode="numeric"
        placeholder="Any"
        maxlength="9"
      />

      <p
        v-if="priceError"
        role="alert"
        class="text-xs text-danger"
      >
        {{ priceError }}
      </p>

      <BaseButton
        type="submit"
        variant="secondary"
        class="w-full"
      >
        Apply price
      </BaseButton>
    </form>
  </div>
</template>
