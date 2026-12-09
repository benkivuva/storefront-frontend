<script setup lang="ts">
useSeoMeta({
  title: 'Home',
  description: 'Everyday essentials from the Storefront.',
})
</script>

<template>
  <section class="mx-auto w-full max-w-[1200px] px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
    <p class="text-xs font-medium uppercase tracking-[0.08em] text-ink-faint">
      Storefront
    </p>
    <h1
      class="mt-2 max-w-[20ch] text-3xl font-semibold tracking-[-0.02em] text-ink sm:text-4xl"
    >
      Everyday essentials, without the noise.
    </h1>
    <p class="mt-4 max-w-[58ch] text-md text-ink-muted">
      A small, careful storefront for the things you buy again.
    </p>

    <div class="mt-8">
      <NuxtLink
        to="/products"
        class="inline-flex h-10 items-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-on-primary transition-colors duration-[120ms] hover:bg-primary-hover active:bg-primary-active"
      >
        Browse products
        <BaseIcon
          name="arrow-right"
          :size="16"
        />
      </NuxtLink>
    </div>
  </section>
</template>
