import type { FetchError } from 'ofetch'
import { ApiError, problemSchema, type Problem } from '~/types/problem'

const fallbackProblem: Problem = {
  type: 'about:blank',
  title: 'Unexpected error',
  status: 500,
  code: 'INTERNAL',
}

export function parseProblem(data: unknown): Problem {
  let candidate = data

  if (typeof candidate === 'string') {
    try {
      candidate = JSON.parse(candidate)
    }
    catch {
      return fallbackProblem
    }
  }

  const parsed = problemSchema.safeParse(candidate)
  return parsed.success ? parsed.data : fallbackProblem
}

function readRetryAfter(headers?: Headers): number | undefined {
  const raw = headers?.get('retry-after')
  if (!raw) return undefined

  const seconds = Number(raw)
  if (Number.isFinite(seconds) && seconds > 0) return seconds

  const timestamp = Date.parse(raw)
  if (Number.isNaN(timestamp)) return undefined

  const diff = Math.ceil((timestamp - Date.now()) / 1000)
  return diff > 0 ? diff : undefined
}

export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error

  const fetchError = error as FetchError | undefined
  const response = fetchError?.response

  if (!response) {
    return new ApiError(
      {
        type: 'about:blank',
        title: 'Network error',
        status: 0,
        code: 'NETWORK',
      },
      0,
    )
  }

  const problem = parseProblem(response._data)

  return new ApiError(
    problem,
    response.status,
    response.headers?.get('x-request-id') ?? undefined,
    readRetryAfter(response.headers),
  )
}

interface ErrorWithCause {
  cause?: unknown
  status?: number
  statusCode?: number
}

/**
 * Recover the API problem from a `useAsyncData` error. Nuxt re-wraps thrown
 * errors with `createError`, so the original `ApiError` is reachable through
 * `cause`. After hydration the cause may not survive serialization, so fall
 * back to the HTTP status that Nuxt preserved.
 */
export function asApiError(error: unknown): ApiError | null {
  if (error instanceof ApiError) return error
  if (!error || typeof error !== 'object') return null

  const candidate = error as ErrorWithCause

  if (candidate.cause instanceof ApiError) return candidate.cause

  // `useAsyncData` wraps a thrown ofetch error in an HTTPError. The FetchError
  // is kept on `cause`, and it still has the response and problem document.
  if (candidate.cause && typeof candidate.cause === 'object') {
    const fetchError = candidate.cause as FetchError
    if (fetchError.response) return toApiError(fetchError)
  }

  const status = candidate.status ?? candidate.statusCode

  if (typeof status === 'number' && status > 0) {
    return new ApiError(
      {
        type: 'about:blank',
        title: 'Request failed',
        status,
        code: status === 404 ? 'NOT_FOUND' : 'INTERNAL',
      },
      status,
    )
  }

  return null
}
