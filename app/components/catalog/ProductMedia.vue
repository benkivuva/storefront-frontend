<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(
  defineProps<{
    sku: string
    name?: string
    size?: 'thumb' | 'card' | 'hero'
  }>(),
  { name: '', size: 'card' },
)

const monogram = computed(() => {
  const fromSku = props.sku.replace(/[^a-z0-9]/gi, '').slice(0, 2)
  const fallback = props.name.replace(/[^a-z0-9]/gi, '').slice(0, 2)
  return (fromSku || fallback || 'ST').toUpperCase()
})
</script>

<template>
  <div
    aria-hidden="true"
    :class="[
      'relative flex flex-col justify-between overflow-hidden rounded-lg border border-line bg-canvas-subtle',
      props.size === 'hero'
        ? 'aspect-[4/3] p-6'
        : props.size === 'thumb'
          ? 'aspect-square p-2'
          : 'aspect-[4/3] p-4',
    ]"
  >
    <span
      :class="[
        'font-semibold leading-none tracking-[-0.04em] text-ink-faint',
        props.size === 'hero'
          ? 'text-5xl'
          : props.size === 'thumb'
            ? 'text-lg'
            : 'text-3xl',
      ]"
    >
      {{ monogram }}
    </span>

    <span
      v-if="props.size !== 'thumb'"
      class="font-mono text-2xs uppercase tracking-[0.16em] text-ink-faint"
    >
      {{ props.sku }}
    </span>
  </div>
</template>
