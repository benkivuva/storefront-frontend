<script setup lang="ts">
import type { CatalogLocation } from '~/utils/catalog'

const props = defineProps<{
  previous: CatalogLocation | null
  next: CatalogLocation | null
  page: number
  shown: number
}>()

const emit = defineEmits<{
  next: []
}>()

const linkClass = 'inline-flex h-8 items-center gap-1.5 rounded-md border border-line-strong bg-surface px-3 text-xs font-medium text-ink transition-colors duration-[120ms] hover:bg-surface-hover'
const disabledClass = 'inline-flex h-8 items-center gap-1.5 rounded-md border border-line-strong bg-surface px-3 text-xs font-medium text-ink opacity-40'
</script>

<template>
  <nav
    aria-label="Catalog pagination"
    class="mt-10 flex flex-col gap-4 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between"
  >
    <p class="text-sm text-ink-muted">
      Page {{ props.page }} ·
      {{ props.shown }} {{ props.shown === 1 ? 'product' : 'products' }} on this page
    </p>

    <div class="flex items-center gap-2">
      <NuxtLink
        v-if="props.previous"
        :to="props.previous"
        :prefetch="false"
        :class="linkClass"
      >
        <BaseIcon
          name="chevron-left"
          :size="16"
        />
        Previous
      </NuxtLink>
      <span
        v-else
        :class="disabledClass"
        aria-disabled="true"
      >
        <BaseIcon
          name="chevron-left"
          :size="16"
        />
        Previous
      </span>

      <NuxtLink
        v-if="props.next"
        :to="props.next"
        :prefetch="false"
        :class="linkClass"
        @click="emit('next')"
      >
        Next
        <BaseIcon
          name="chevron-right"
          :size="16"
        />
      </NuxtLink>
      <span
        v-else
        :class="disabledClass"
        aria-disabled="true"
      >
        Next
        <BaseIcon
          name="chevron-right"
          :size="16"
        />
      </span>
    </div>
  </nav>
</template>
