import { ref } from 'vue'
import { useIdempotencyRegistry } from '~/utils/idempotency-storage'

/**
 * Manage one idempotent intent for the signed-in user.
 *
 * `fingerprint` must describe the exact payload. The key is reused while the
 * fingerprint is unchanged and rotated as soon as the intent changes.
 */
export function useIdempotency(
  intent: string,
  fingerprint: () => string,
) {
  const auth = useAuthStore()
  const registry = useIdempotencyRegistry()
  const key = ref<string | null>(null)

  function userId(): string {
    const id = auth.user?.id
    if (!id) throw new Error('An authenticated user is required for idempotency')
    return id
  }

  async function ensure(): Promise<string> {
    key.value = await registry.ensure(userId(), intent, fingerprint())
    return key.value
  }

  async function retire(): Promise<void> {
    const id = auth.user?.id
    if (!id) return
    await registry.retire(id, intent)
    key.value = null
  }

  async function rotate(): Promise<string> {
    await retire()
    return ensure()
  }

  return { key, ensure, retire, rotate }
}
