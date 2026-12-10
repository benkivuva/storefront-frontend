export default defineNuxtPlugin(() => {
  if (!import.meta.client) return

  const auth = useAuthStore()
  const cart = useCartStore()

  // Prune expired idempotency records without blocking hydration.
  void useIdempotencyRegistry().prune().catch(() => {})

  watch(
    () => auth.isAuthenticated,
    (authenticated) => {
      if (authenticated) {
        void cart.fetchCart().catch(() => {})
        return
      }

      cart.reset()
    },
    { immediate: true },
  )

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && auth.isAuthenticated) {
        void cart.fetchCart(true).catch(() => {})
      }
    })

    window.addEventListener('focus', () => {
      if (auth.isAuthenticated) void cart.fetchCart(true).catch(() => {})
    })
  }
})
