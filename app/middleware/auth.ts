export default defineNuxtRouteMiddleware(async (to) => {
  // The access token is browser-only. Render the shell during SSR and decide
  // on the client after the session restore promise settles.
  if (import.meta.server) return

  const auth = useAuthStore()

  if (!auth.isAuthenticated) {
    await auth.restore()
  }

  if (auth.isAuthenticated) return

  const query: Record<string, string> = { redirect: to.fullPath }
  if (auth.sessionEndedReason) query.reason = auth.sessionEndedReason

  return navigateTo({ path: '/login', query })
})
