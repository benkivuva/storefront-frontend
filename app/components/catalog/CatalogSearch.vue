<script setup lang="ts">
import { nextTick, ref, useId } from 'vue'

const model = defineModel<string>({ default: '' })

const emit = defineEmits<{
  submit: []
}>()

const inputId = useId()
const inputRef = ref<HTMLInputElement | null>(null)

function clear() {
  model.value = ''
  emit('submit')
  void nextTick(() => inputRef.value?.focus())
}
</script>

<template>
  <form
    role="search"
    class="relative w-full"
    @submit.prevent="emit('submit')"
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
      class="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-ink-faint"
    />

    <input
      :id="inputId"
      ref="inputRef"
      v-model="model"
      type="search"
      autocomplete="off"
      enterkeyhint="search"
      maxlength="100"
      placeholder="Search by name or SKU"
      class="h-10 w-full appearance-none rounded-md border border-line-strong bg-surface ps-9 pe-9 text-md text-ink transition-colors duration-[120ms] placeholder:text-ink-muted sm:text-base [&::-webkit-search-cancel-button]:appearance-none"
    >

    <button
      v-if="model"
      type="button"
      class="absolute end-1 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-md text-ink-faint hover:bg-canvas-subtle hover:text-ink"
      aria-label="Clear search"
      @click="clear"
    >
      <BaseIcon
        name="x"
        :size="16"
      />
    </button>
  </form>
</template>
