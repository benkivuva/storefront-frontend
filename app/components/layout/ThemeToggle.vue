<script setup lang="ts">
const colorMode = useColorMode()

function toggle() {
  const next = colorMode.value === 'dark' ? 'light' : 'dark'
  colorMode.preference = next
}
</script>

<template>
  <button
    type="button"
    class="inline-flex size-11 items-center justify-center rounded-md border border-line bg-surface text-ink-muted transition-colors duration-[120ms] hover:bg-surface-hover hover:text-ink"
    aria-label="Toggle color theme"
    title="Toggle color theme"
    @click="toggle"
  >
    <BaseIcon
      name="sun"
      class="dark:hidden"
      :size="18"
    />
    <BaseIcon
      name="moon"
      class="hidden dark:block"
      :size="18"
    />
  </button>
</template>
