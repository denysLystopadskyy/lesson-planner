# Batch 5.2b — The catch-all matched one segment, and rate limiting had no table

Phase 5 · [Plan home](README.md) · Prev: [5.2a](p5-02a-better-auth.md) · Next: [5.2](p5-02-better-auth-google-allowlist.md)

**Merged** on 2026-09-17 in #68 (`fdab92e`); the production result was recorded
in #69. Shortened on 2026-12-09; the full page is
`39106ad:docs/plan/p5-02b-api-routing-and-rate-limit.md`.

## Goal

Fix two faults of [5.2a](p5-02a-better-auth.md), both found by requesting real
routes on production after the merge.

## What landed

- **The catch-all matched one segment below `/api`.** `/api/auth/get-session`
  and `/api/a/b/c` got Vercel's `NOT_FOUND`; the function was never called.
  `vercel.json` gained a rewrite from `/api/:path*` to `/api/[...all]`. This
  cannot be verified locally: `scripts/serve.mjs` routes with Hono.
- **Database rate limiting needed a `rateLimit` table**, so every `/api/auth/*`
  request answered 500. Migration `0001_rate_limit.sql` added it.
- The test now asserts status 200 and a `null` body, not "not 404".
- 360 unit tests, 189 end-to-end tests.
- On production at `fdab92e`: `/api/a/b/c` changed to Hono's 404, so the
  rewrite works. `/api/auth/get-session` still answered 500, because the Neon
  production database had no tables, on purpose (the DPA gate).

## Decisions

- The `/api/:path*` rewrite: [deployment.md](../../.claude/context/deployment.md),
  [backend.md](../../.claude/context/backend.md).

## Defects and lessons

- [Lesson 33](lessons-learned.md): the catch-all was proven only on the depth
  anyone had tried, and a test that asserts what a response is not says almost
  nothing.

## TDD log

**Not recorded** (the batch is older than the TDD rule of batch T.3).
