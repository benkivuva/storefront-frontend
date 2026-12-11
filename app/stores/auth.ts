import { defineStore, skipHydrate } from 'pinia'
import { computed, ref, shallowRef } from 'vue'
import type { ApiError } from '~/types/problem'
import type { LoginResponse, RegisterResponse, User } from '~/types/models'
import { toApiError } from '~/utils/problem'
import { useIdempotencyRegistry } from '~/utils/idempotency-storage'
import {
  broadcastSessionEvent,
  type SessionEndedReason,
} from '~/utils/session-channel'

type AuthStatus = 'idle' | 'restoring' | 'authenticated' | 'anonymous'

let restorePromise: Promise<void> | null = null

export const useAuthStore = defineStore('auth', () => {
  // The access token never enters an SSR payload or durable browser storage.
  const accessToken = skipHydrate(shallowRef<string | null>(null))
  const user = shallowRef<User | null>(null)
  const status = ref<AuthStatus>('idle')
  const lastError = shallowRef<ApiError | null>(null)
  const sessionEndedReason = ref<SessionEndedReason>(null)
  const restored = ref(false)
  const restoreStarted = ref(false)

  const isAuthenticated = computed(
    () => Boolean(accessToken.value) && Boolean(user.value),
  )
  const isAdmin = computed(() => user.value?.role === 'admin')
  const isRestoring = computed(() => status.value === 'restoring')
  const displayName = computed(() => {
    const name = user.value?.name?.trim()
    if (name) return name
    return user.value?.email?.split('@')[0] ?? 'Account'
  })

  function setSession(token: string, nextUser: User): void {
    accessToken.value = token
    user.value = nextUser
    status.value = 'authenticated'
    lastError.value = null
    sessionEndedReason.value = null
    restored.value = true
    restoreStarted.value = true
  }

  function clearSession(): void {
    accessToken.value = null
    user.value = null
    status.value = 'anonymous'
    restored.value = true
  }

  function setSessionLost(error: ApiError): void {
    lastError.value = error

    if (error.code === 'TOKEN_REUSED') sessionEndedReason.value = 'reused'
    else if (error.code === 'TOKEN_EXPIRED') sessionEndedReason.value = 'expired'

    accessToken.value = null
    user.value = null
    status.value = 'anonymous'
    restored.value = true

    broadcastSessionEvent({
      type: 'session-lost',
      at: Date.now(),
      reason: sessionEndedReason.value,
    })
  }

  function applyRemoteLogout(): void {
    clearSession()
    sessionEndedReason.value = null
    lastError.value = null
  }

  function applyRemoteSessionLost(reason: SessionEndedReason): void {
    clearSession()
    sessionEndedReason.value = reason
    lastError.value = null
  }

  async function restore(force = false): Promise<void> {
    if (!import.meta.client) return
    if (restored.value && !force) return
    if (restorePromise) return restorePromise

    status.value = 'restoring'
    restoreStarted.value = true

    restorePromise = (async () => {
      try {
        const token = await useApi().refreshAccessToken()
        if (!token) clearSession()
      }
      finally {
        restored.value = true
        restorePromise = null
      }
    })()

    return restorePromise
  }

  async function login(email: string, password: string): Promise<User> {
    lastError.value = null
    sessionEndedReason.value = null

    try {
      const response = await useApi().request<LoginResponse>('/api/v1/auth/login', {
        method: 'POST',
        body: { email, password },
      })

      setSession(response.access_token, response.user)
      broadcastSessionEvent({ type: 'login', at: Date.now() })
      return response.user
    }
    catch (error) {
      const apiError = toApiError(error)
      lastError.value = apiError
      throw apiError
    }
  }

  async function register(
    email: string,
    password: string,
    name?: string,
  ): Promise<User> {
    lastError.value = null

    await useApi().request<RegisterResponse>('/api/v1/auth/register', {
      method: 'POST',
      body: { email, password, name: name?.trim() || undefined },
    })

    return login(email, password)
  }

  async function logout(): Promise<void> {
    const userId = user.value?.id

    try {
      await useApi().request('/api/v1/auth/logout', { method: 'POST' })
    }
    catch {
      // A failed revocation must not leave the user visually signed in.
    }
    finally {
      clearSession()
      sessionEndedReason.value = null
      lastError.value = null
      broadcastSessionEvent({ type: 'logout', at: Date.now() })

      if (userId) {
        try {
          await useIdempotencyRegistry().clearUser(userId)
        }
        catch {
          // Pending keys are scoped and expire on their own; never block logout.
        }
      }
    }
  }

  return {
    accessToken,
    user,
    status,
    lastError,
    sessionEndedReason,
    restored,
    restoreStarted,
    isAuthenticated,
    isAdmin,
    isRestoring,
    displayName,
    setSession,
    clearSession,
    setSessionLost,
    applyRemoteLogout,
    applyRemoteSessionLost,
    restore,
    login,
    register,
    logout,
  }
})
