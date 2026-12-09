<script setup lang="ts">
withDefaults(
  defineProps<{
    count?: number
  }>(),
  { count: 10 },
)
</script>

<template>
  <div
    role="status"
    aria-busy="true"
    aria-label="Loading products"
  >
    <div
      class="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5"
      aria-hidden="true"
    >
      <div
        v-for="index in count"
        :key="index"
      >
        <div class="skeleton aspect-[4/3] w-full rounded-lg" />
        <div class="skeleton mt-3 h-3.5 w-11/12" />
        <div class="skeleton mt-2 h-3.5 w-2/3" />
        <div class="skeleton mt-3 h-4 w-24" />
      </div>
    </div>
    <span class="sr-only">Loading products</span>
  </div>
</template>
