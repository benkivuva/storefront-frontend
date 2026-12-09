<script setup lang="ts">
const auth = useAuthStore()
</script>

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
          class="inline-flex h-11 items-center rounded-md px-3 text-sm font-medium text-ink-muted transition-colors duration-[120ms] hover:bg-canvas-subtle hover:text-ink"
        >
          Home
        </NuxtLink>
        <NuxtLink
          to="/products"
          class="inline-flex h-11 items-center rounded-md px-3 text-sm font-medium text-ink-muted transition-colors duration-[120ms] hover:bg-canvas-subtle hover:text-ink"
        >
          Products
        </NuxtLink>
      </nav>

      <div class="ms-auto flex items-center gap-2">
        <NuxtLink
          v-if="auth.isAuthenticated"
          to="/account"
          class="inline-flex h-11 items-center gap-2 rounded-md px-3 text-sm font-medium text-ink-muted transition-colors duration-[120ms] hover:bg-canvas-subtle hover:text-ink"
        >
          <BaseIcon
            name="user"
            :size="18"
          />
          <span class="hidden sm:inline">Account</span>
          <span class="sr-only sm:hidden">Account</span>
        </NuxtLink>

        <NuxtLink
          v-else
          to="/login"
          class="inline-flex h-11 items-center rounded-md px-3 text-sm font-medium text-ink-muted transition-colors duration-[120ms] hover:bg-canvas-subtle hover:text-ink"
        >
          Sign in
        </NuxtLink>

        <ThemeToggle />
      </div>
    </div>
  </header>
</template>
