<template>
  <div class="flex min-h-dvh flex-col bg-canvas">
    <a
      href="#main"
      class="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:border focus:border-line focus:bg-surface focus:px-3 focus:py-2 focus:text-sm focus:text-ink"
    >
      Skip to content
    </a>

    <AppHeader />

    <main
      id="main"
      tabindex="-1"
      class="flex-1 focus:outline-none"
    >
      <slot />
    </main>

    <AppFooter />
  </div>
</template>
