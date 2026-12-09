<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'
import type { Product } from '~/types/models'
import { formatMoney } from '~/utils/money'

const model = defineModel<string>({ default: '' })

const emit = defineEmits<{
  submit: []
}>()

const inputId = useId()
const listboxId = useId()
const inputRef = ref<HTMLInputElement | null>(null)
const rootRef = ref<HTMLFormElement | null>(null)

const open = ref(false)
const activeIndex = ref(-1)

const { results, status, debouncedTerm } = useProductSearch(model)

const trimmed = computed(() => model.value.trim())
const showPanel = computed(
  () =>
    open.value
    && trimmed.value.length > 0
    && status.value !== 'idle',
)
const resultsAreCurrent = computed(
  () => debouncedTerm.value.trim() === trimmed.value,
)
const showNoMatches = computed(
  () =>
    resultsAreCurrent.value
    && status.value === 'success'
    && results.value.length === 0,
)
const activeOptionId = computed(() =>
  activeIndex.value >= 0 ? optionId(activeIndex.value) : undefined,
)

function optionId(index: number): string {
  return `${listboxId}-option-${index}`
}

watch(model, (value) => {
  activeIndex.value = -1
  if (!value.trim()) open.value = false
})

watch(results, () => {
  if (activeIndex.value >= results.value.length) activeIndex.value = -1
})

function onInput() {
  activeIndex.value = -1
  open.value = Boolean(trimmed.value)
}

function onFocus() {
  if (trimmed.value) open.value = true
}

function close() {
  open.value = false
  activeIndex.value = -1
}

function clear() {
  model.value = ''
  close()
  emit('submit')
  void nextTick(() => inputRef.value?.focus())
}

async function select(product: Product) {
  close()
  await navigateTo(`/products/${product.id}`)
}

function onSubmit() {
  close()
  emit('submit')
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    if (showPanel.value || model.value) {
      event.preventDefault()
      clear()
    }
    return
  }

  if (!showPanel.value || results.value.length === 0) return

  if (event.key === 'ArrowDown') {
    event.preventDefault()
    activeIndex.value = (activeIndex.value + 1) % results.value.length
    scrollActiveIntoView()
  }
  else if (event.key === 'ArrowUp') {
    event.preventDefault()
    activeIndex.value = activeIndex.value <= 0
      ? results.value.length - 1
      : activeIndex.value - 1
    scrollActiveIntoView()
  }
  else if (event.key === 'Enter' && activeIndex.value >= 0) {
    event.preventDefault()
    const product = results.value[activeIndex.value]
    if (product) void select(product)
  }
}

async function scrollActiveIntoView() {
  await nextTick()
  const id = activeOptionId.value
  if (!id) return
  document.getElementById(id)?.scrollIntoView({ block: 'nearest' })
}

function onFocusOut(event: FocusEvent) {
  const next = event.relatedTarget as Node | null
  if (!next || !rootRef.value?.contains(next)) close()
}

function onPointerDown(event: PointerEvent) {
  if (!rootRef.value?.contains(event.target as Node)) close()
}

onMounted(() => {
  document.addEventListener('pointerdown', onPointerDown)
})

onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', onPointerDown)
})
</script>

<template>
  <form
    ref="rootRef"
    role="search"
    class="relative w-full"
    @submit.prevent="onSubmit"
    @focusout="onFocusOut"
  >
    <label
      :for="inputId"
      class="sr-only"
    >
      Search products
    </label>

    <BaseIcon
      name="search"
      :size="18"
      class="pointer-events-none absolute start-3 top-1/2 z-10 -translate-y-1/2 text-ink-faint"
    />

    <input
      :id="inputId"
      ref="inputRef"
      v-model="model"
      type="search"
      role="combobox"
      autocomplete="off"
      enterkeyhint="search"
      maxlength="100"
      placeholder="Search by name or SKU"
      aria-autocomplete="list"
      aria-haspopup="listbox"
      :aria-expanded="showPanel"
      :aria-controls="results.length > 0 ? listboxId : undefined"
      :aria-activedescendant="activeOptionId"
      class="h-10 w-full appearance-none rounded-md border border-line-strong bg-surface ps-9 pe-9 text-md text-ink transition-colors duration-[120ms] placeholder:text-ink-muted sm:text-base [&::-webkit-search-cancel-button]:appearance-none"
      @input="onInput"
      @focus="onFocus"
      @keydown="onKeydown"
    >

    <button
      v-if="model"
      type="button"
      class="absolute end-1 top-1/2 z-10 grid size-8 -translate-y-1/2 place-items-center rounded-md text-ink-faint hover:bg-canvas-subtle hover:text-ink"
      aria-label="Clear search"
      @click="clear"
    >
      <BaseIcon
        name="x"
        :size="16"
      />
    </button>

    <div
      v-if="showPanel"
      class="absolute inset-x-0 top-full z-30 mt-2 overflow-hidden rounded-md border border-line bg-surface"
    >
      <ul
        v-if="results.length > 0"
        :id="listboxId"
        role="listbox"
        aria-label="Product suggestions"
        class="max-h-[18rem] overflow-y-auto py-1"
      >
        <li
          v-for="(product, index) in results"
          :id="optionId(index)"
          :key="product.id"
          role="option"
          :aria-selected="index === activeIndex"
          :class="[
            'cursor-pointer px-3 py-2',
            index === activeIndex ? 'bg-surface-hover' : '',
          ]"
          @mousedown.prevent
          @mouseenter="activeIndex = index"
          @click="select(product)"
        >
          <span class="block truncate text-sm font-medium text-ink">
            {{ product.name }}
          </span>
          <span class="mt-0.5 block text-xs tabular-nums text-ink-muted">
            {{ formatMoney(product.price_minor, product.currency) }}
          </span>
        </li>
      </ul>

      <p
        v-else-if="status === 'loading'"
        role="status"
        class="px-3 py-3 text-sm text-ink-muted"
      >
        Searching…
      </p>

      <p
        v-else-if="showNoMatches"
        role="status"
        class="px-3 py-3 text-sm text-ink-muted"
      >
        No matches found
      </p>

      <p
        v-else-if="status === 'error'"
        role="status"
        class="px-3 py-3 text-sm text-ink-muted"
      >
        Search unavailable. Try again.
      </p>
    </div>
  </form>
</template>
