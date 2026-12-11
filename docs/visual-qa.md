# Visual QA record

Phase 5 sign-off for `design.md` §15. The storefront has no image assets by
design: product media is a deterministic SKU monogram, so screenshots are
comparable run to run.

## What is automated

`tests/e2e/visual.spec.ts` does two things:

1. **Regression baselines.** Six viewport screenshots compared with
   `toHaveScreenshot`: home (light and dark, 1280px), catalog (light, 360px),
   empty cart (dark, 360px), sign-in (light, 1280px), and a paid order with a
   long reference (light, 1280px). Baselines live in
   `tests/e2e/visual.spec.ts-snapshots/` and use the pinned Playwright
   Chromium on Linux.
2. **Review matrix.** A single pass captures 72 screenshots into
   `test-results/visual-matrix/` and fails if any page scrolls horizontally.
   CI uploads `test-results/` as a build artifact.

Run both against the production preview:

```sh
CI=true pnpm exec playwright test tests/e2e/visual.spec.ts --workers=1
```

Regenerate baselines after an intentional visual change:

```sh
CI=true pnpm exec playwright test tests/e2e/visual.spec.ts --workers=1 \
  --update-snapshots
```

## Matrix coverage

| Surface | 360 | 768 | 1280 | 1440 | Light | Dark |
| --- | --- | --- | --- | --- | --- | --- |
| Home | yes | yes | yes | yes | yes | yes |
| Catalog, 20 products | yes | yes | yes | yes | yes | yes |
| Catalog, 100 products (`?limit=100`) | — | — | full page | — | yes | yes |
| Catalog, empty filter result | yes | — | yes | — | yes | yes |
| Catalog, API error | yes | — | yes | — | yes | yes |
| Product detail, long name | yes | — | yes | — | yes | yes |
| Empty cart | yes | yes | yes | yes | yes | yes |
| Cart skeleton | yes | — | yes | — | yes | yes |
| Cart error | yes | — | yes | — | yes | yes |
| Sign in | yes | yes | yes | yes | yes | yes |
| Orders, empty | yes | — | yes | — | yes | yes |
| Orders skeleton | yes | — | yes | — | yes | yes |
| Orders error | yes | — | yes | — | yes | yes |
| Paid order, long reference | yes | — | yes | — | yes | yes |
| Primary action focus ring | — | — | yes | — | yes | — |
| 200% zoom (640 CSS px at 2×) | yes | — | — | — | yes | — |

Skeleton states hold the API response open with `page.route` so the delayed
skeleton is captured at its final layout. Error states use the mock API's
`trigger-error` catalog query or a fulfilled problem document with an
`x-request-id` header. Long names and references come from the mock API, not
from fabricated production data.

## §15 checklist

1. **One clear primary action.** Home: “Browse products”. Catalog: search and
   sort are secondary to the product grid; each card has one link. Cart and
   checkout: one primary button per step.
2. **Hierarchy without color.** Headings, weight, rules, and spacing carry the
   hierarchy. Status badges pair a label with tone; no meaning is color-only.
3. **Skeleton matches the final layout.** Catalog keeps the filter rail and
   grid columns; cart keeps the 1fr/320px summary split; orders use the same
   stacked row heights. Verified at 360 and 1280.
4. **Keyboard reachable with a visible ring.** The skip link is first, moves
   focus to `#main`, and uses the tokenized 2px focus ring. The primary action
   is captured with the ring visible. The cancel dialog restores focus to its
   trigger (`tests/e2e/a11y.spec.ts`).
5. **Contrast.** Axe (WCAG 2 A/AA) passes on every audited page. Muted text on
   `--bg`, `--bg-subtle`, and `--bg-muted` clears 4.5:1 in both themes.
6. **No decorative gradient/orb/glass.** `pnpm design:check` bans them, and no
   screenshot shows one. Surfaces use flat token fills, 6px radii, and the two
   token shadows.
7. **Vertical whitespace.** Page sections use 32–80px rhythm. The home hero
   leaves the lower viewport empty on purpose: the footer stays at the bottom
   and nothing competes with the single primary action.
8. **Formatting.** Money is `KSh 1,299.00` (integer minor units, tax included).
   Dates use `en-KE` with a fixed `time` element. Counts read “20 products”,
   “1 item”, “2 items”.
9. **Empty state has one action.** Empty cart: “Browse products”. Empty
   catalog: “Clear filters” when filters are active. Empty orders: shop link.
10. **Error state has a request ID and recovery.** `BaseErrorState` shows the
    problem message and a retry button when the status is retryable, with the
    request ID available under “Details”. The catalog, cart, orders, and order
    detail errors were captured.
11. **200% zoom and 320px.** The 200% zoom capture renders at 640 CSS px with
    2× DPR and reflows without horizontal scrolling. The 320px run in
    `a11y.spec.ts` covers home, catalog, cart, orders, and sign-in.
12. **Belongs beside Linear/Stripe/Vercel.** Monochrome ink, one green accent
    for success, restrained type scale, and no template chrome. The paid order
    and catalog captures are the reference.
13. **Tokens, not library defaults.** `pnpm design:check` rejects raw hex,
    banned gradients/shadows, oversized radii, and spinner utilities outside
    the token layer.

## Known gaps

- The matrix runs in Chromium only. It is the release target for CI; WebKit and
  Firefox are not part of the supported matrix.
- Screenshots are viewport captures except the 100-product catalog, which is a
  full-page capture to review list density.
- The mock catalog tops out at 100 items per request (the API limit), so the
  “100 items” review point is exercised at exactly the maximum page size.
