# Storefront Frontend

Nuxt 4 storefront for the Storefront platform. Universal SSR, direct calls to
the Go API, and no Nitro backend-for-frontend.

## Requirements

- Node 22 (`.node-version`)
- pnpm via Corepack (`corepack enable`)
- The Go API running at `http://localhost:8080`

## Setup

```bash
cp .env.example .env
corepack pnpm install
corepack pnpm dev
```

The app runs at `http://localhost:3000`. Local CORS on the API allows exactly
`http://localhost:3000` and `http://localhost:5173`.

API documentation and the interactive console are available at
`http://localhost:9090/api/v1/docs` while the backend is running. The full
backend runbook lives in `frontend-handover.md`.

## Scripts

| Script | What it does |
| --- | --- |
| `pnpm dev` | Nuxt dev server on port 3000 |
| `pnpm build` | Production build |
| `pnpm preview` | Serve the production build |
| `pnpm lint` | ESLint (Nuxt, Vue, TypeScript) |
| `pnpm typecheck` | `nuxt typecheck` |
| `pnpm test:unit` | Vitest unit and component tests |
| `pnpm test:coverage` | Unit tests with V8 coverage |
| `pnpm test:e2e` | Playwright end-to-end tests |
| `pnpm api:types` | Regenerate `app/types/api.ts` from the OpenAPI snapshot |
| `pnpm api:check` | Fail if generated API types drift |
| `pnpm design:check` | Enforce the design contract bans and required tokens |

## Layout

```text
app/
  assets/css/main.css   design tokens, fonts, and base styles
  components/base/      BaseButton, BaseInput, BaseAlert, ...
  components/auth/      AuthPanel
  components/layout/    header, footer, logo, theme toggle
  composables/          useApi, useServerApi, useProblem
  middleware/           auth and guest route guards
  pages/                login, register, account
  plugins/              session restore (client only)
  stores/auth.ts        in-memory session
  utils/                API client, problem parsing, retry, redirects
openapi/storefront.yaml pinned API contract
scripts/                API type and design contract checks
tests/                  Vitest and Playwright tests
```

## Authentication

- The access token lives in browser memory only. It is never written to
  `localStorage`, cookies, or the SSR payload.
- The refresh token is an HttpOnly cookie scoped to `/api/v1/auth`. Browser
  requests use `credentials: 'include'`.
- A 401 on a protected request triggers one single-flight refresh using the Web
  Locks API, then retries once.
- SSR is public-read only. The Nuxt server never holds a token and never
  refreshes a session.
- Registration does not sign the user in; the client calls login immediately
  afterward.

## Testing

Unit and component tests use Vitest with `@nuxt/test-utils`. API behavior tests
cover problem parsing, retry policy, redirect sanitization, the single-flight
refresh, and the auth store.

Playwright tests run against the app with the API mocked at the browser network
layer, so they verify the real client code without requiring a seeded backend.
Set `CI=true` to serve the production build (`pnpm build` first).

## Status

Phase 1 (scaffold, design system, and auth) is complete. Catalog, cart,
checkout, payments, and orders are not built yet.
