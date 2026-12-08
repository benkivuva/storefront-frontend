import { z } from 'zod'

export const problemSchema = z
  .object({
    type: z.string().default('about:blank'),
    title: z.string(),
    status: z.number().int().min(400).max(599),
    code: z.string(),
  })
  .catchall(z.unknown())

export type Problem = z.infer<typeof problemSchema>

export class ApiError extends Error {
  constructor(
    readonly problem: Problem,
    readonly status: number,
    readonly requestId?: string,
    readonly retryAfterSeconds?: number,
  ) {
    super(problem.title)
    this.name = 'ApiError'
  }

  get code(): string {
    return this.problem.code
  }

  get isRateLimited(): boolean {
    return this.status === 429 || this.problem.code === 'RATE_LIMITED'
  }

  get isUnauthorized(): boolean {
    return this.status === 401
  }

  get isNetwork(): boolean {
    return this.status === 0
  }
}
