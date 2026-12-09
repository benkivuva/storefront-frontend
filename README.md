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
  components/catalog/   product grid, filters, search, pagination
  components/layout/    header, footer, logo, theme toggle
  composables/          API, problem, catalog data, debounced search
  middleware/           auth and guest route guards
  pages/                home, products, product detail, auth, account
  plugins/              session restore (client only)
  stores/auth.ts        in-memory session
  utils/                API client, problem parsing, catalog query, money
openapi/storefront.yaml pinned API contract
scripts/                API type and design contract checks
tests/                  Vitest and Playwright tests
```

## Catalog

- `/products` is a public SSR page. The Nuxt server fetches products and
  categories directly from the Go API; no token or refresh cookie is involved.
- Search is partially matching. The input debounces for 300 ms and shows a
  keyboard-accessible typeahead with the top five name/price matches
  (`limit=5`). Enter submits the search, Escape closes the suggestions and
  clears the term. Matching text is highlighted in product card titles.
- Filters, sort, and pagination live in the URL and survive a reload:
  `q`, `category` (slug), `in_stock`, `min_price`, `max_price`, `sort`,
  `cursor`, `page`, and `limit`.
- Below 768px the filter rail becomes a slide-over panel opened from the
  Filters button. Pagination scrolls back to the top of the grid and shows a
  geometry-matched skeleton while the next page loads.
- Price fields in the URL are whole KES shillings. They are converted to minor
  units at the API boundary. All money rendering is deterministic and uses
  integer minor units.
- `sort=newest` uses the last product's `created_at` as its cursor. The other
  sorts use an offset cursor. The API does not return a total count or a next
  cursor, so the UI shows the count on the current page and offers
  previous/next rather than inventing a total.
- `/products/[id]` is keyed by the product UUID. Invalid or missing IDs render
  the 404 page.
- The contract has no product images or stock count. Cards use a restrained
  typographic media tile and do not show fabricated availability. Checkout is
  the authoritative stock check.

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
refresh, the auth store, catalog query normalization, money formatting, and the
catalog components.

Playwright runs the app on `http://localhost:3100` against a small mock of the
public Go API on `http://localhost:8081`. The mock is seeded with 120 products
to exercise six catalog pages and supports partial search. The mock server is
required because the catalog is rendered during SSR, where browser-level route
interception cannot see the request. Auth traffic is still mocked at the browser
network layer. Set `CI=true` to serve the production build (`pnpm build` first).

## Status

Phase 2 (catalog) is complete. Cart, checkout, payments, and orders are not
built yet.
