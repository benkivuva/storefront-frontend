<script setup lang="ts">
import type { NuxtError } from '#app'

const props = defineProps<{
  error: NuxtError
}>()

const isNotFound = computed(() => props.error.statusCode === 404)

function goHome() {
  clearError({ redirect: '/' })
}
</script>

<template>
  <div class="flex min-h-dvh flex-col bg-canvas">
    <main
      id="main"
      tabindex="-1"
      class="mx-auto flex w-full max-w-[640px] flex-1 flex-col justify-center px-4 py-16 focus:outline-none sm:px-6"
    >
      <p class="text-xs font-medium text-ink-faint">
        {{ isNotFound ? '404' : 'Error' }}
      </p>
      <h1 class="mt-2 text-2xl font-semibold tracking-[-0.02em] text-ink">
        {{ isNotFound ? 'Page not found' : 'Something went wrong' }}
      </h1>
      <p class="mt-3 max-w-[58ch] text-md text-ink-muted">
        {{
          isNotFound
            ? 'The page you are looking for does not exist or has moved.'
            : 'The page could not be loaded. Please try again.'
        }}
      </p>
      <div class="mt-8">
        <button
          type="button"
          class="inline-flex h-10 items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-on-primary transition-colors duration-[120ms] hover:bg-primary-hover"
          @click="goHome"
        >
          Back home
        </button>
      </div>
    </main>
  </div>
</template>
