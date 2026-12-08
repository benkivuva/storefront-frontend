import { describe, expect, it, vi } from 'vitest'
import { retryWithBackoff } from '~/utils/retry'

function apiError(status: number, code = 'INTERNAL', retryAfterSeconds?: number) {
  return { status, code, retryAfterSeconds }
}

describe('retryWithBackoff', () => {
  it('returns the first successful result', async () => {
    const fn = vi.fn().mockResolvedValue('ok')

    await expect(retryWithBackoff(fn)).resolves.toBe('ok')
    expect(fn).toHaveBeenCalledTimes(1)
  })

  it('retries server errors with exponential backoff', async () => {
    const fn = vi
      .fn()
      .mockRejectedValueOnce(apiError(500))
      .mockRejectedValueOnce(apiError(503))
      .mockResolvedValue('ok')
    const wait = vi.fn().mockResolvedValue(undefined)

    await expect(
      retryWithBackoff(fn, { attempts: 4, baseMs: 100, random: () => 0, wait }),
    ).resolves.toBe('ok')

    expect(fn).toHaveBeenCalledTimes(3)
    expect(wait.mock.calls.map(([ms]) => ms)).toEqual([100, 200])
  })

  it('honours Retry-After on rate limits', async () => {
    const fn = vi
      .fn()
      .mockRejectedValueOnce(apiError(429, 'RATE_LIMITED', 3))
      .mockResolvedValue('ok')
    const wait = vi.fn().mockResolvedValue(undefined)

    await retryWithBackoff(fn, { baseMs: 100, random: () => 0, wait })

    expect(wait).toHaveBeenCalledWith(3000)
  })

  it('does not retry client errors or provider rejections', async () => {
    const badRequest = vi.fn().mockRejectedValue(apiError(400))
    await expect(retryWithBackoff(badRequest)).rejects.toMatchObject({ status: 400 })
    expect(badRequest).toHaveBeenCalledTimes(1)

    const rejected = vi.fn().mockRejectedValue(apiError(500, 'PROVIDER_REJECTED'))
    await expect(retryWithBackoff(rejected)).rejects.toMatchObject({
      code: 'PROVIDER_REJECTED',
    })
    expect(rejected).toHaveBeenCalledTimes(1)
  })

  it('stops after the configured number of attempts', async () => {
    const fn = vi.fn().mockRejectedValue(apiError(500))
    const wait = vi.fn().mockResolvedValue(undefined)

    await expect(
      retryWithBackoff(fn, { attempts: 3, baseMs: 10, random: () => 0, wait }),
    ).rejects.toMatchObject({ status: 500 })

    expect(fn).toHaveBeenCalledTimes(3)
    expect(wait).toHaveBeenCalledTimes(2)
  })
})
