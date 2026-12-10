<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    quantity: number
    label: string
    min?: number
    max?: number
    pending?: boolean
  }>(),
  { min: 1, max: 100, pending: false },
)

const emit = defineEmits<{
  increment: []
  decrement: []
}>()

const buttonClass
  = 'grid size-8 place-items-center text-ink-muted transition-colors duration-[120ms] hover:bg-canvas-subtle hover:text-ink disabled:cursor-not-allowed disabled:opacity-40'
</script>

<template>
  <div
    class="inline-flex items-center overflow-hidden rounded-md border border-line-strong bg-surface"
    :aria-busy="props.pending || undefined"
  >
    <button
      type="button"
      :class="buttonClass"
      :disabled="props.pending || props.quantity <= props.min"
      :aria-label="`Decrease quantity for ${props.label}`"
      @click="emit('decrement')"
    >
      <BaseIcon
        name="minus"
        :size="14"
      />
    </button>

    <span
      class="grid h-8 w-9 place-items-center border-x border-line text-sm tabular-nums text-ink"
      aria-live="polite"
    >
      {{ props.quantity }}
    </span>

    <button
      type="button"
      :class="buttonClass"
      :disabled="props.pending || props.quantity >= props.max"
      :aria-label="`Increase quantity for ${props.label}`"
      @click="emit('increment')"
    >
      <BaseIcon
        name="plus"
        :size="14"
      />
    </button>
  </div>
</template>
