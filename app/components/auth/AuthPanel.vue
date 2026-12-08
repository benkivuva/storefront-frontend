<script setup lang="ts">
const props = defineProps<{
  title: string
  description?: string
}>()
</script>

<template>
  <section class="mx-auto w-full max-w-[400px] px-4 py-12 sm:py-16">
    <h1 class="text-2xl font-semibold tracking-[-0.02em] text-ink">
      {{ props.title }}
    </h1>
    <p
      v-if="props.description"
      class="mt-2 text-md text-ink-muted"
    >
      {{ props.description }}
    </p>

    <div class="mt-8">
      <slot />
    </div>

    <div
      v-if="$slots.footer"
      class="mt-6 text-sm text-ink-muted"
    >
      <slot name="footer" />
    </div>
  </section>
</template>
