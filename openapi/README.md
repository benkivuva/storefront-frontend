# OpenAPI contract snapshot

This directory contains a pinned copy of the backend contract used to generate
the frontend API types.

- Source: `storefront-backend/api/openapi.yaml`
- Backend commit: `88c3f32` (`fix(payments): correctly route daraja webhooks to the daraja adapter`)
- Snapshot date: 2026-12-07
- Contract version: OpenAPI 3.1, API `v1.0.0`

Do not edit `storefront.yaml` by hand. When the backend contract changes, replace
this file from the backend repository, run `pnpm api:types`, and commit both the
snapshot and the generated `app/types/api.ts`.
