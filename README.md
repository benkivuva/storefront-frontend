# Storefront Frontend

Nuxt 4 storefront for the Storefront platform. Universal SSR, direct calls to
the Go API, and no Nitro backend-for-frontend.

## Requirements

- Node 22 (`.node-version`)
- pnpm via Corepack (`corepack enable`)
- Docker and Go 1.22+ for the local backend stack
- The Go API running at `http://localhost:8080`

## Setup

Start the backend from this repository, then the storefront:

```bash
scripts/local-stack.sh up
cp .env.example .env
corepack pnpm install
corepack pnpm dev
```

`scripts/local-stack.sh` delegates to the sibling `../storefront-backend`
repository and fails with a clear message when Docker, Go, or the backend
checkout is missing. Set `STOREFRONT_BACKEND_DIR` when the backend lives
elsewhere. The backend stack seeds the catalog and demo fixtures, so no manual
database steps are needed.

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
| `scripts/local-stack.sh up` | Start the backend, seed, bootstrap, and smoke-test |

## Layout

```text
app/
  assets/css/main.css   design tokens, fonts, and base styles
  components/base/      BaseButton, BaseInput, BaseAlert, ...
  components/auth/      AuthPanel
  components/cart/      cart lines, quantity stepper, summary
  components/catalog/   product grid, filters, search, pagination
  components/checkout/  address form/picker and checkout progress
  components/layout/    header, footer, logo, theme toggle
  composables/          API, problem, catalog data, checkout, idempotency
  middleware/           auth and guest route guards
  pages/                home, products, cart, checkout, order, auth, account
  plugins/              session restore and cart reconciliation (client only)
  stores/auth.ts        in-memory session
  stores/cart.ts        optimistic cart state over the server snapshot
  utils/                API client, problem parsing, catalog, money, cart,
                        idempotency, order status
openapi/storefront.yaml pinned API contract
docs/                   visual QA record and release checklist
scripts/                API type and design contract checks, local stack wrapper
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
- Refresh is serialized across tabs. Web Locks is the primary mechanism; browsers
  without it fall back to a `localStorage` lease that expires on a crashed tab and
  gives up after a deadline instead of blocking forever.
- Login, logout, and terminal session loss are broadcast to other tabs over a
  `BroadcastChannel` with a `storage`-event fallback. A token never crosses the
  channel: the receiving tab clears its memory-only session, redirects protected
  pages to sign-in, or restores from the refresh cookie after another tab signs
  in.
- SSR is public-read only. The Nuxt server never holds a token and never
  refreshes a session.
- Registration does not sign the user in; the client calls login immediately
  afterward.

## Cart and checkout

- `/cart` and `/checkout` are authenticated, client-only views. SSR renders the
  page shell and a skeleton; the session is restored once on the client and the
  refresh cookie is never used by the Nuxt server.
- The cart store renders optimistic changes over the last server snapshot. Every
  mutation re-fetches the cart and reconciles against server truth. Mutations for
  one product are serialized, rapid quantity changes coalesce to the latest value,
  and a failed mutation rolls back to the server snapshot and surfaces the API
  problem.
- The cart re-fetches when the tab becomes visible or regains focus so cross-tab
  changes are reflected.
- Guests who add to cart are sent to `/login` with the product path as
  `redirect`. The pending add is held in memory and completed after the session
  is restored, returning the shopper to the product page.
- Money stays in integer minor units. The cart total excludes delivery; the
  checkout expected total is the cart subtotal plus the flat KES 500.00 delivery
  fee (`50_000`).
- Checkout sends `expected_total_minor` with an `Idempotency-Key`. The key is a
  UUID scoped to the user and checkout intent, is persisted in IndexedDB (with an
  in-memory hot path) for the same 48 hours as the backend, and rotates whenever
  the cart, address, or expected total changes. Retries of the same intent reuse
  the key; logout clears that user's pending keys.
- `409 REQUEST_IN_PROGRESS` retries the same key with backoff. `409 PRICE_CHANGED`
  re-fetches the cart, shows the new total for confirmation, and rotates the key.
  `409 INSUFFICIENT_STOCK` links back to the cart, and an empty cart links back to
  the catalog.
- A successful checkout clears the cart and opens `/orders/[id]`. The order page
  shows an honest `PENDING_PAYMENT` summary with the payment window and the
  totals the backend returned.

## Payments and orders

- `/orders` and `/orders/[id]` are authenticated, client-only views. SSR renders
  a shell and skeleton, and the session is restored once on the client.
- Payment methods are card, M-Pesa, and Airtel Money. No method is preselected.
  Mobile money requires an E.164 phone number; local Kenyan formats are
  normalized before sending.
- Initiation always sends an `Idempotency-Key`. The intent is scoped to the
  order, and the fingerprint is `orderId:method:phone`, so retrying the same
  payment reuses the key while changing any detail rotates it. The key survives
  network errors, `401`, `429`, `5xx`, and `409 REQUEST_IN_PROGRESS`; it is
  retired after a terminal client error, `PROVIDER_REJECTED`, or any terminal
  payment outcome.
- A provider redirect is validated before it is rendered: only absolute `https:`
  URLs, or `http:` on loopback hosts, without embedded credentials. `javascript:`,
  `data:`, relative, and malformed URLs are rejected and never linked.
- Status polling is bounded. It backs off to a capped interval, pauses while the
  tab is hidden and resumes on return, aborts on unmount, and offers a manual
  "Check status" once the automatic window is exhausted. There is no infinite
  polling.
- Terminal statuses are `SUCCEEDED`, `FAILED`, `EXPIRED`, `ORPHANED`, and
  `REFUNDED`. Only `SUCCEEDED` is presented as paid. `ORPHANED` is shown as
  needing review with an explicit "do not pay again" message; `FAILED` and
  `EXPIRED` can start a new attempt while the order is still pending.
- `GET /orders` returns the full history newest first with no server pagination.
  The list slices it into pages of 10 and clamps the page after the list changes.
- The order detail shows line items, subtotal, delivery, total, and an
  "includes VAT" note; tax is included in prices and never added on top. Only
  `PENDING_PAYMENT` orders can be cancelled, and cancellation asks for
  confirmation.
- Refunds are read-only. `REFUND_PENDING` and `REFUNDED` orders load
  `GET /orders/{id}/refunds` and show each refund's status, amount, reason, and
  timestamps. The order DTO has no address, status history, or invoice link, so
  the UI does not invent them.

## Testing

Unit and component tests use Vitest with `@nuxt/test-utils`. API behavior tests
cover problem parsing, retry policy, redirect sanitization, the single-flight
refresh, the auth store, catalog query normalization, money formatting, cart
totals and rollback, per-product mutation serialization, and idempotency key
lifecycle. Payment coverage includes terminal states, order/method/phone
fingerprints, polling bounds, and unsafe redirect rejection. Order coverage
includes pagination clamping and status humanization.

Playwright runs the app on `http://localhost:3100` against a small mock of the
public Go API on `http://localhost:8081`. The mock is seeded with 120 products
to exercise six catalog pages and supports partial search, cart mutations,
saved addresses, idempotent checkout, order retrieval, payment initiation and
status, cancellation, and refunds. It also exposes `/__e2e` helpers to seed
orders and queue payment outcomes so tests can drive every terminal state
deterministically. The mock server is required because the catalog is rendered
during SSR, where browser-level route interception cannot see the request. Auth
traffic is still mocked at the browser network layer. `mockApi()` resets cart,
address, order, payment, and idempotency state before each test; seeded carts,
orders, and price overrides are passed through its `state` option or seed
helpers. Set `CI=true` to serve the production build (`pnpm build` first).

The suite also covers two-tab logout and session loss, axe on all key pages,
keyboard and zoom behavior, LCP/CLS/INP budgets, and committed visual
baselines. Unit coverage is enforced by thresholds in `vitest.config.ts`.

## Accessibility, performance, and visual QA

- Axe (WCAG 2 A/AA) runs on every key page and flow. Keyboard-only coverage
  checks the skip link and its visible focus ring, focus restoration after a
  dialog closes, and horizontal-overflow freedom at 320px and at a 200% zoom
  viewport.
- A budgeted Playwright run collects LCP, CLS, and INP from
  `PerformanceObserver` on the catalog, a product page, and search typing. The
  budgets are 2,500 ms LCP, 0.1 CLS, and 200 ms INP. Inter is preloaded and the
  API origin is preconnected; `Geist Mono` is not preloaded because it is not
  used above the fold.
- Catalog responses are projected onto the card fields plus the newest cursor
  before they enter the hydration payload, so descriptions and tax metadata no
  longer ship twice. The catalog is SSR, not prerendered, so Nuxt payload
  extraction does not apply.
- Six committed screenshots guard the home, catalog, cart, sign-in, and paid
  order layouts. A separate pass writes the `design.md` §15 matrix (four widths,
  light and dark, populated, empty, loading, and error states, long content,
  focus, and 200% zoom) to `test-results/visual-matrix/` and fails on horizontal
  overflow. See `docs/visual-qa.md`.

## CI and release

CI is split into three jobs: lint/contracts/types, unit tests with coverage
thresholds, and the full Playwright suite against the production preview. The
end-to-end job uploads the visual matrix, and the unit job uploads coverage.
Branch protection and the release checklist live in `docs/release.md`; they are
repository settings rather than code.

## Status

Phases 1–5 are complete and the storefront is production-ready. Phase 4 added
payment selection, initiation, bounded status polling, order history, order
detail, cancellation, and refund visibility. Phase 5 added cross-tab session
coordination, the visual QA baseline and matrix, keyboard/zoom/contrast
coverage, performance budgets and catalog payload trimming, and the split CI
pipeline. The admin console remains out of scope.

