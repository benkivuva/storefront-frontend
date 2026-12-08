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
