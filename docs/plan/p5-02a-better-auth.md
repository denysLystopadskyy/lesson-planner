# Batch 5.2a — Better Auth, the allowlist, and the door the tests use

Phase 5 · [Plan home](README.md) · Prev: [5.1b](p5-01b-inline-the-seam.md) · Next: [5.2](p5-02-better-auth-google-allowlist.md)

**Merged** on 2026-09-17 in #67 (`fa2f1c6`). Shortened on 2026-12-09; the full
page is `39106ad:docs/plan/p5-02a-better-auth.md`.

## Goal

Everything about sign-in that a laptop can prove: the Better Auth server, the
Google provider, the allowlist, a fenced test-only path and the schema. The
server was later replaced by Neon Auth ([5.5](p5-05-switch-to-neon-auth.md),
[5.7](p5-07-neon-auth-client.md)).

## What landed

- `better-auth` 1.7.5, pinned. The configuration in `api/[...all].ts`: Drizzle
  adapter, Google provider, `trustedOrigins`, database sessions, rate limiting
  with `storage: "database"`.
- The allowlist in `user.validateUserInfo`. Read in the installed library: it
  runs on user creation, on account linking and on every returning sign-in, and
  it fails closed.
- `parseAllowlist` and `isAllowed` as pure functions, and `api/auth.test.ts`
  with twelve cases (equivalence partitioning, boundary value analysis). The
  real adapter round-trips a user through the real migration on PGlite.
- The four tables live in `api/[...all].ts`; `db/schema.ts` re-exports them,
  because the entry cannot import project TypeScript and drizzle-kit cannot
  glob a file named `[...all].ts`. The first migration, `0000_*.sql`.
- `scripts/serve.mjs` set `AUTH_TEST_MODE=1` (removed in
  [5.10](p5-10-dead-test-door.md), DEF-028).
- `npm audit`: the same 4 moderate findings (`drizzle-kit` → `esbuild`,
  GHSA-67mh-4wv8-2f99) now in the production tree too, because `better-auth`
  has an optional peer on `drizzle-kit`. Recorded with reasons, not fixed.
- 359 unit tests, 189 end-to-end tests.

## Defects and lessons

- The guard from 5.1b caught a `.ts` import of the schema in this batch.
- [Lesson 33](lessons-learned.md): the auth test asserted "not 404" while the
  route answered 500. Fixed in [5.2b](p5-02b-api-routing-and-rate-limit.md).

## TDD log

**Not recorded** (the batch is older than the TDD rule of batch T.3).
