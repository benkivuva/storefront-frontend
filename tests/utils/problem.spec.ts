import { describe, expect, it } from 'vitest'
import { ApiError } from '~/types/problem'
import { parseProblem, toApiError } from '~/utils/problem'

describe('parseProblem', () => {
  it('parses a problem document', () => {
    const problem = parseProblem({
      type: 'https://api.example/problems/invalid-credentials',
      title: 'Invalid credentials',
      status: 401,
      code: 'INVALID_CREDENTIALS',
      detail: 'Email or password is incorrect.',
    })

    expect(problem).toMatchObject({
      status: 401,
      code: 'INVALID_CREDENTIALS',
      detail: 'Email or password is incorrect.',
    })
  })

  it('parses a JSON string body', () => {
    expect(
      parseProblem(JSON.stringify({ title: 'Nope', status: 400, code: 'BAD' })),
    ).toMatchObject({ title: 'Nope', code: 'BAD' })
  })

  it('falls back for malformed data', () => {
    expect(parseProblem('<html>oops</html>')).toMatchObject({ code: 'INTERNAL' })
    expect(parseProblem(null)).toMatchObject({ code: 'INTERNAL' })
    expect(parseProblem({ title: 'Missing status and code' })).toMatchObject({
      code: 'INTERNAL',
    })
  })
})

describe('toApiError', () => {
  it('keeps an existing ApiError', () => {
    const error = new ApiError(
      { type: 'about:blank', title: 'Nope', status: 401, code: 'UNAUTHORIZED' },
      401,
    )

    expect(toApiError(error)).toBe(error)
  })

  it('reads the status, request id, and Retry-After header', () => {
    const headers = new Headers({
      'x-request-id': 'req-123',
      'retry-after': '5',
    })

    const error = toApiError({
      response: {
        status: 429,
        _data: { title: 'Slow down', status: 429, code: 'RATE_LIMITED' },
        headers,
      },
    })

    expect(error).toBeInstanceOf(ApiError)
    expect(error.status).toBe(429)
    expect(error.code).toBe('RATE_LIMITED')
    expect(error.requestId).toBe('req-123')
    expect(error.retryAfterSeconds).toBe(5)
    expect(error.isRateLimited).toBe(true)
  })

  it('maps a missing response to a network error', () => {
    const error = toApiError(new TypeError('Failed to fetch'))

    expect(error.status).toBe(0)
    expect(error.code).toBe('NETWORK')
    expect(error.isNetwork).toBe(true)
  })
})
