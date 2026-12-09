import type { Page } from '@playwright/test'

export const demoUser = {
  id: '3f1b2a7c-0000-4000-8000-000000000001',
  email: 'demo@example.test',
  name: 'Demo Shopper',
  role: 'customer' as const,
  is_email_verified: true,
  created_at: '2026-01-01T09:00:00Z',
}

const apiOrigin = 'http://localhost:8081'

const corsHeaders = {
  'access-control-allow-origin': 'http://localhost:3100',
  'access-control-allow-credentials': 'true',
  'access-control-allow-headers': 'content-type, authorization',
  'access-control-allow-methods': 'GET, POST, PATCH, DELETE, OPTIONS',
}

type LoginMode = 'success' | 'invalid' | 'rate-limited'

interface MockApiOptions {
  login?: LoginMode
  /** Start the page load with a valid refresh cookie. */
  session?: boolean
}

function problem(code: string, status: number, title: string) {
  return { type: 'about:blank', title, status, code }
}

export async function mockApi(page: Page, options: MockApiOptions = {}) {
  const loginMode = options.login ?? 'success'
  let refreshValid = options.session ?? false

  await page.route(`${apiOrigin}/api/v1/auth/**`, async (route) => {
    const request = route.request()

    if (request.method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: corsHeaders })
      return
    }

    const { pathname } = new URL(request.url())

    if (pathname === '/api/v1/auth/refresh') {
      if (refreshValid) {
        await route.fulfill({
          status: 200,
          headers: { ...corsHeaders, 'content-type': 'application/json' },
          json: { access_token: 'e2e-access-token', user: demoUser },
        })
        return
      }

      await route.fulfill({
        status: 401,
        headers: {
          ...corsHeaders,
          'content-type': 'application/problem+json',
        },
        json: problem('TOKEN_EXPIRED', 401, 'Session expired'),
      })
      return
    }

    if (pathname === '/api/v1/auth/login') {
      if (loginMode === 'invalid') {
        await route.fulfill({
          status: 401,
          headers: {
            ...corsHeaders,
            'content-type': 'application/problem+json',
          },
          json: problem('INVALID_CREDENTIALS', 401, 'Invalid credentials'),
        })
        return
      }

      if (loginMode === 'rate-limited') {
        await route.fulfill({
          status: 429,
          headers: {
            ...corsHeaders,
            'content-type': 'application/problem+json',
            'retry-after': '2',
          },
          json: problem('RATE_LIMITED', 429, 'Too many requests'),
        })
        return
      }

      refreshValid = true
      await route.fulfill({
        status: 200,
        headers: { ...corsHeaders, 'content-type': 'application/json' },
        json: { access_token: 'e2e-access-token', user: demoUser },
      })
      return
    }

    if (pathname === '/api/v1/auth/register') {
      await route.fulfill({
        status: 200,
        headers: { ...corsHeaders, 'content-type': 'application/json' },
        json: { user: demoUser },
      })
      return
    }

    if (pathname === '/api/v1/auth/logout') {
      refreshValid = false
      await route.fulfill({ status: 204, headers: corsHeaders })
      return
    }

    await route.fulfill({
      status: 404,
      headers: { ...corsHeaders, 'content-type': 'application/problem+json' },
      json: problem('NOT_FOUND', 404, 'Not found'),
    })
  })
}
