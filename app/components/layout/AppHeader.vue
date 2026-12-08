<template>
  <header class="sticky top-0 z-40 border-b border-line bg-canvas">
    <div
      class="mx-auto flex h-14 w-full max-w-[1200px] items-center gap-6 px-4 sm:px-6 lg:px-8"
    >
      <AppLogo />

      <nav
        aria-label="Primary"
        class="hidden items-center gap-1 sm:flex"
      >
        <NuxtLink
          to="/"
          class="inline-flex h-9 items-center rounded-md px-3 text-sm font-medium text-ink-muted transition-colors duration-[120ms] hover:bg-canvas-subtle hover:text-ink"
        >
          Home
        </NuxtLink>
      </nav>

      <div class="ms-auto flex items-center gap-2">
        <ThemeToggle />
      </div>
    </div>
  </header>
</template>
