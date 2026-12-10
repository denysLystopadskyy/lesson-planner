# Batch 5.7 — The client moves to Neon, and the parked server goes

Phase 5 · [Plan home](README.md) · Prev: [5.8](p5-08-a-session-for-specs.md) · Next: [5.4](p5-04-security-review.md)

**Merged** on 2026-09-17 in #78 (`332a541`). Shortened on 2026-12-09; the full
page is `39106ad:docs/plan/p5-07-neon-auth-client.md`.

## Goal

The app signs in through Neon, and the self-run Better Auth server parked in
[5.5](p5-05-switch-to-neon-auth.md) is removed.

## What landed

- `app/src/auth-client.ts` uses `createAuthClient` from `@neondatabase/auth`,
  with the hooks from `@neondatabase/auth/react/adapters`, pointed at
  `VITE_NEON_AUTH_URL` (public, not a secret). With no URL there is no client
  and no account control.
- `connect-src` allows `https://*.neon.tech`. The `serve` script builds with
  `VITE_NEON_AUTH_URL=http://localhost:4173/__neon-auth`, so the suite runs
  under the production policy against the stub of
  [5.8](p5-08-a-session-for-specs.md).
- `authHealth` now reports `ready` or `unconfigured`: can the webhook verify
  Neon's requests (`NEON_AUTH_BASE_URL` set)?
- **What was removed:** `buildAuth` and the rest of the server configuration,
  the `/api/auth/*` route, the four Better Auth tables and `rate_limit`, their
  two migrations (never applied to a Neon branch), the `better-auth`
  dependency, and `api/auth.test.ts` except the allowlist tests.
  ~~`AUTH_TEST_MODE` and the e2e address from `scripts/serve.mjs`.~~
  **Correction (batch 5.9): this did not happen.** Recorded as DEF-028 in the
  [DEF registry](def-registry.md); batch [5.10](p5-10-dead-test-door.md)
  removed them.
- The main chunk grew from 258 KB to 548 KB, mostly `zod` inside the SDK. A
  lazy-loaded auth client would cut it; not done, re-measure first.
- 374 unit tests, 204 end-to-end tests.
- The owner step, `VITE_NEON_AUTH_URL` on Vercel, was not dated here. The
  sign-ins on production on 2026-12-09 ([4.3](p4-03-cutover-to-vercel.md))
  need it, so it is done.

## Decisions

- The per-request allowlist check waits for the first authenticated route
  (Phase 6). Sign-in as it runs now:
  [security-auth.md](../../.claude/context/security-auth.md).

## Defects and lessons

- [Lesson 35](lessons-learned.md): `connect-src 'self'` of
  [5.4a](p5-04a-response-headers.md) blocked every auth request after 5.5.
  The suite found it because it stubs the network, not the module.
- DEF-028 (above).

## TDD log

**Not recorded** (the batch is older than the TDD rule of batch T.3).
