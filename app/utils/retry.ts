export interface RetryOptions {
  attempts?: number
  baseMs?: number
  capMs?: number
  random?: () => number
  wait?: (ms: number) => Promise<void>
}

export function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}

export async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  options: RetryOptions = {},
): Promise<T> {
  const {
    attempts = 4,
    baseMs = 500,
    capMs = 30_000,
    random = Math.random,
    wait = sleep,
  } = options

  let delay = baseMs

  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      return await fn()
    }
    catch (error) {
      const apiError = error as {
        status?: number
        code?: string
        retryAfterSeconds?: number
      }

      const retryable
        = apiError.code !== 'PROVIDER_REJECTED'
          && (apiError.status === 429 || (apiError.status ?? 0) >= 500)

      if (!retryable || attempt === attempts - 1) throw error

      const retryAfterMs = (apiError.retryAfterSeconds ?? 0) * 1000
      const jitter = random() * 250

      await wait(Math.max(retryAfterMs, delay) + jitter)
      delay = Math.min(delay * 2, capMs)
    }
  }

  throw new Error('unreachable')
}
