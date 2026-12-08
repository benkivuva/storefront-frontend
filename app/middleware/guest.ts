import { safeRedirectPath } from '~/utils/redirect'

export default defineNuxtRouteMiddleware(async (to) => {
  if (import.meta.server) return

  const auth = useAuthStore()

  if (!auth.isAuthenticated) {
    await auth.restore()
  }

  if (!auth.isAuthenticated) return

  return navigateTo(safeRedirectPath(to.query.redirect))
})
