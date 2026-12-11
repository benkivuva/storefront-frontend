import { openSessionChannel } from '~/utils/session-channel'

function routeIsProtected(): boolean {
  const middleware = useRoute().meta.middleware

  return Array.isArray(middleware)
    ? middleware.includes('auth')
    : middleware === 'auth'
}

export default defineNuxtPlugin(() => {
  if (!import.meta.client) return

  const auth = useAuthStore()

  // Do not block hydration. Middleware awaits the same promise when it needs a
  // decision, so restore runs exactly once per page load.
  void auth.restore()

  openSessionChannel((event) => {
    if (event.type === 'logout') {
      auth.applyRemoteLogout()

      if (routeIsProtected()) void navigateTo('/login')

      return
    }

    if (event.type === 'session-lost') {
      auth.applyRemoteSessionLost(event.reason)

      if (routeIsProtected()) {
        const query: Record<string, string> = {}
        if (event.reason) query.reason = event.reason
        void navigateTo({ path: '/login', query })
      }

      return
    }

    // Another tab signed in. Restore from the refresh cookie instead of
    // copying a token across the channel.
    if (!auth.isAuthenticated) void auth.restore(true)
  })
})
