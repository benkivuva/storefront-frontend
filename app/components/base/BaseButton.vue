<script setup lang="ts">
import { computed } from 'vue'

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger'
type ButtonSize = 'sm' | 'md' | 'lg'

const props = withDefaults(
  defineProps<{
    variant?: ButtonVariant
    size?: ButtonSize
    type?: 'button' | 'submit' | 'reset'
    loading?: boolean
    disabled?: boolean
    block?: boolean
  }>(),
  {
    variant: 'primary',
    size: 'md',
    type: 'button',
    loading: false,
    disabled: false,
    block: false,
  },
)

const emit = defineEmits<{
  click: [event: MouseEvent]
}>()

const variants: Record<ButtonVariant, string> = {
  primary:
    'bg-primary text-on-primary hover:bg-primary-hover active:bg-primary-active',
  secondary:
    'border border-line-strong bg-surface text-ink hover:bg-surface-hover',
  ghost: 'text-ink-muted hover:bg-canvas-subtle hover:text-ink',
  danger:
    'bg-danger text-ink-inverse hover:bg-danger/90 active:bg-danger/80',
}

const sizes: Record<ButtonSize, string> = {
  sm: 'h-8 gap-1.5 px-3 text-xs',
  md: 'h-10 gap-2 px-4 text-sm',
  lg: 'h-12 gap-2 px-5 text-base',
}

const isDisabled = computed(() => props.disabled || props.loading)

const classes = computed(() => [
  'relative inline-flex select-none items-center justify-center whitespace-nowrap rounded-md font-medium transition-colors duration-[120ms]',
  'disabled:cursor-not-allowed aria-disabled:cursor-not-allowed',
  variants[props.variant],
  sizes[props.size],
  props.block && 'w-full',
  isDisabled.value && !props.loading && 'opacity-40',
])

function onClick(event: MouseEvent) {
  if (isDisabled.value) {
    event.preventDefault()
    return
  }

  emit('click', event)
}
</script>

<template>
  <button
    :type="props.type"
    :class="classes"
    :disabled="isDisabled"
    :aria-disabled="isDisabled || undefined"
    :aria-busy="props.loading || undefined"
    @click="onClick"
  >
    <span
      class="inline-flex items-center gap-2"
      :class="props.loading ? 'invisible' : undefined"
    >
      <slot />
    </span>

    <span
      v-if="props.loading"
      class="absolute inset-0 grid place-items-center"
      aria-hidden="true"
    >
      <svg
        class="btn-spinner"
        width="16"
        height="16"
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
      >
        <path d="M8 2a6 6 0 1 1-6 6" />
      </svg>
    </span>
  </button>
</template>
