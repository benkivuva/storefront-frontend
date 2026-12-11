# Release and CI

## Pipeline

`.github/workflows/ci.yml` runs three jobs on every push to `main` and every
pull request:

| Job | Check |
| --- | --- |
| Lint, contracts, and types | ESLint, design bans, OpenAPI type drift, `nuxt typecheck` |
| Unit tests | Vitest with V8 coverage and the thresholds in `vitest.config.ts` |
| End-to-end against the production build | Playwright on `pnpm preview`, including the visual baselines and review matrix |

The end-to-end job waits for the first two, installs Chromium, builds, and then
runs the full suite with `CI=true`. It uploads `coverage/`, the 72-image review
matrix, and the Playwright report on failure.

## Branch protection

Branch protection is repository settings, not code, so it cannot be committed.
Configure `main` once in **Settings → Branches**:

- Require a pull request before merging, with at least one approval.
- Dismiss stale approvals when new commits are pushed.
- Require review from Code Owners if a `CODEOWNERS` file is added.
- Require status checks to pass before merging, and require branches to be up
  to date. Select all three jobs:
  - `Lint, contracts, and types`
  - `Unit tests`
  - `End-to-end against the production build`
- Require conversation resolution.
- Require linear history; block force pushes and deletions.
- Include administrators so the rules apply to maintainers too.

Do not mark the end-to-end job as optional: it is the only check that runs the
application against the production build.

## Release checklist

1. `scripts/local-stack.sh up` succeeds from a clean checkout, then
   `pnpm dev` renders the catalog without console errors.
2. The pull request is green on all three CI jobs.
3. `test-results/visual-matrix/` was reviewed for the surfaces touched by the
   change; any intentional baseline change was regenerated and explained in the
   PR.
4. The visual, accessibility, and performance specs pass against the production
   preview (`CI=true pnpm exec playwright test`, after `pnpm build`).
5. Environment variables for the target are set (see below) and
   `pnpm build` was produced with them.
6. Deploy and smoke-test the public paths in order: home, catalog and filters,
   product detail, sign-in, cart, checkout, payment redirect, order detail, order
   history, sign-out. Confirm the browser talks only to the API origin and that
   no access token appears in storage or the SSR payload.
7. Record the deployed commit and keep the previous build available for
   rollback.

## Environment

| Variable | Purpose | Default |
| --- | --- | --- |
| `NUXT_API_BASE` | Server-side SSR reads | `http://localhost:8080` |
| `NUXT_PUBLIC_API_BASE` | Browser API origin, also preconnected | `http://localhost:8080` |
| `NUXT_PUBLIC_SITE_URL` | Canonical and Open Graph URLs | `http://localhost:3000` |
| `NUXT_PUBLIC_DEMO_MODE` | Show the demo-account shortcut on sign-in | `false` |

Build and run with Node 22:

```sh
pnpm install --frozen-lockfile
pnpm build
node .output/server/index.mjs
```

The server is the only process that needs `NUXT_API_BASE`; the browser needs
`NUXT_PUBLIC_API_BASE` to match the API's CORS allowlist. The API origin must
allow the storefront origin with credentials for refresh-cookie requests.

## Rollback

Redeploy the previous build and keep the same API contract. The storefront has
no database or server-side session state, so a rollback only changes the
served bundle. Clear the CDN cache for HTML and `_nuxt/` assets if one is used.
