<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    title: string
    description?: string
    compact?: boolean
  }>(),
  { compact: false },
)
</script>

<template>
  <div
    :class="[
      'flex flex-col items-center justify-center rounded-lg border border-line bg-surface px-6 text-center',
      props.compact ? 'min-h-[160px] py-8' : 'min-h-[240px] py-12',
    ]"
  >
    <div
      v-if="$slots.icon"
      class="mb-3 text-ink-faint"
    >
      <slot name="icon" />
    </div>

    <p class="text-md font-semibold text-ink">
      {{ props.title }}
    </p>
    <p
      v-if="props.description"
      class="mt-1.5 max-w-[48ch] text-sm text-ink-muted"
    >
      {{ props.description }}
    </p>

    <div
      v-if="$slots.actions"
      class="mt-5 flex flex-wrap justify-center gap-2"
    >
      <slot name="actions" />
    </div>
  </div>
</template>
