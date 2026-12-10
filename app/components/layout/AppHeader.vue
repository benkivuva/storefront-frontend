<script setup lang="ts">
const auth = useAuthStore()
const cart = useCartStore()

const cartLabel = computed(() => {
  if (cart.itemCount === 0) return 'Cart'
  return `Cart, ${cart.itemCount} ${cart.itemCount === 1 ? 'item' : 'items'}`
})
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
        <NuxtLink
          v-if="auth.isAuthenticated"
          to="/orders"
          class="inline-flex h-11 items-center rounded-md px-3 text-sm font-medium text-ink-muted transition-colors duration-[120ms] hover:bg-canvas-subtle hover:text-ink"
        >
          Orders
        </NuxtLink>
      </nav>

      <div class="ms-auto flex items-center gap-2">
        <NuxtLink
          to="/cart"
          class="inline-flex h-11 items-center gap-2 rounded-md px-3 text-sm font-medium text-ink-muted transition-colors duration-[120ms] hover:bg-canvas-subtle hover:text-ink"
          :aria-label="cartLabel"
        >
          <span class="relative inline-flex">
            <BaseIcon
              name="cart"
              :size="18"
            />
            <span
              v-if="cart.itemCount > 0"
              class="absolute -end-2 -top-2 grid h-4 min-w-4 place-items-center rounded-full bg-primary px-1 text-2xs font-medium leading-none text-on-primary"
              aria-hidden="true"
            >
              {{ cart.itemCount > 99 ? '99+' : cart.itemCount }}
            </span>
          </span>
          <span class="hidden sm:inline">Cart</span>
        </NuxtLink>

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
