<script setup lang="ts">
withDefaults(
  defineProps<{
    lines?: number
    width?: string
    height?: string
    rounded?: 'sm' | 'md' | 'lg' | 'full'
    label?: string
  }>(),
  {
    lines: 1,
    width: '100%',
    height: '1rem',
    rounded: 'sm',
    label: 'Loading',
  },
)

const radius: Record<'sm' | 'md' | 'lg' | 'full', string> = {
  sm: 'rounded-sm',
  md: 'rounded-md',
  lg: 'rounded-lg',
  full: 'rounded-full',
}
</script>

<template>
  <div
    role="status"
    aria-busy="true"
    :aria-label="label"
  >
    <span
      v-for="line in lines"
      :key="line"
      class="skeleton mb-2 last:mb-0"
      :class="radius[rounded]"
      :style="{ width, height }"
    />
    <span class="sr-only">{{ label }}</span>
  </div>
</template>
