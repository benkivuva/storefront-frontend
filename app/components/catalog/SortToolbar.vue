<script setup lang="ts">
import { computed } from 'vue'
import type { CatalogSort } from '~/utils/catalog'
import { isCatalogSort } from '~/utils/catalog'

const props = defineProps<{
  count: number
  sort: CatalogSort
  activeFilterCount: number
  busy?: boolean
}>()

const emit = defineEmits<{
  'update:sort': [sort: CatalogSort]
  'open-filters': []
}>()

const resultLabel = computed(() =>
  props.count === 1 ? '1 product' : `${props.count} products`,
)

const sortOptions: Array<{ value: CatalogSort, label: string }> = [
  { value: 'newest', label: 'Newest' },
  { value: 'price_asc', label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' },
  { value: 'name_asc', label: 'Name: A–Z' },
]

function updateSort(event: Event) {
  const value = (event.target as HTMLSelectElement).value
  if (isCatalogSort(value)) emit('update:sort', value)
}
</script>

<template>
  <div
    class="flex flex-col gap-3 border-b border-line pb-4 sm:flex-row sm:items-center sm:justify-between"
  >
    <div class="flex items-center gap-3">
      <p
        class="text-sm text-ink-muted"
        aria-live="polite"
      >
        {{ resultLabel }}
      </p>
      <span
        v-if="props.busy"
        role="status"
        class="text-xs text-ink-faint"
      >
        Updating…
      </span>
    </div>

    <div class="flex items-center gap-2">
      <BaseButton
        variant="secondary"
        class="md:hidden"
        @click="emit('open-filters')"
      >
        <BaseIcon
          name="sliders"
          :size="16"
        />
        <span>Filters</span>
        <span
          v-if="props.activeFilterCount"
          class="text-ink-muted"
        >({{ props.activeFilterCount }})</span>
      </BaseButton>

      <label
        for="catalog-sort"
        class="text-sm text-ink-muted"
      >
        Sort
      </label>

      <div class="relative">
        <select
          id="catalog-sort"
          :value="props.sort"
          class="h-10 appearance-none rounded-md border border-line-strong bg-surface ps-3 pe-9 text-sm text-ink transition-colors duration-[120ms] hover:bg-surface-hover"
          @change="updateSort"
        >
          <option
            v-for="option in sortOptions"
            :key="option.value"
            :value="option.value"
          >
            {{ option.label }}
          </option>
        </select>

        <BaseIcon
          name="chevron-down"
          :size="16"
          class="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-ink-muted"
        />
      </div>
    </div>
  </div>
</template>
