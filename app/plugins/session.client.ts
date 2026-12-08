export default defineNuxtPlugin(() => {
  if (!import.meta.client) return

  const auth = useAuthStore()

  // Do not block hydration. Middleware awaits the same promise when it needs a
  // decision, so restore runs exactly once per page load.
  void auth.restore()
})
