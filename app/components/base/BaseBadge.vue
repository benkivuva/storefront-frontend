<script setup lang="ts">
type BadgeTone = 'neutral' | 'success' | 'warning' | 'danger' | 'info'

withDefaults(
  defineProps<{
    tone?: BadgeTone
  }>(),
  { tone: 'neutral' },
)

const tones: Record<BadgeTone, string> = {
  neutral: 'border-line bg-canvas-subtle text-ink-muted',
  success: 'border-success-line bg-success-surface text-success',
  warning: 'border-warning-line bg-warning-surface text-warning',
  danger: 'border-danger-line bg-danger-surface text-danger',
  info: 'border-info-line bg-info-surface text-info',
}
</script>

<template>
  <span
    :class="[
      'inline-flex h-5 items-center rounded-sm border px-1.5 text-xs font-medium',
      tones[tone],
    ]"
  >
    <slot />
  </span>
</template>
