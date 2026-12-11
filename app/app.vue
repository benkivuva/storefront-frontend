<script setup lang="ts">
const config = useRuntimeConfig()

const apiOrigin = computed(() => {
  try {
    return new URL(config.public.apiBase).origin
  }
  catch {
    return null
  }
})

useHead(() => ({
  link: apiOrigin.value
    ? [
        { rel: 'preconnect', href: apiOrigin.value, crossorigin: 'anonymous' },
        { rel: 'dns-prefetch', href: apiOrigin.value },
      ]
    : [],
}))
</script>

<template>
  <UApp>
    <NuxtRouteAnnouncer />
    <NuxtLayout>
      <NuxtPage />
    </NuxtLayout>
  </UApp>
</template>
