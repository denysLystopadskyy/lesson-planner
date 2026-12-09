# Batch 5.6 — The allowlist, as a webhook

Phase 5 · [Plan home](README.md) · Prev: [5.5](p5-05-switch-to-neon-auth.md) · Next: [5.8](p5-08-a-session-for-specs.md)

**Merged** on 2026-09-17 in #75 (`2f38ec3`); the real Neon call was recorded in
#76. Shortened on 2026-12-09; the full page is
`39106ad:docs/plan/p5-06-allowlist-webhook.md`.

## Goal

"Only these two people may sign in", enforced on the server, now that Neon runs
the sign-in server.

## What landed

- `POST /api/hooks/neon-auth` in `api/[...all].ts`, for Neon's blocking
  `user.before_create` event. It verifies the Ed25519 signature over the raw
  body with keys from `<NEON_AUTH_BASE_URL>/.well-known/jwks.json`, refuses a
  timestamp older than five minutes, and answers `{allowed: true}` only for a
  signed request whose address is in `ALLOWED_EMAILS`.
- It fails closed (401 unsigned, 500 with no `NEON_AUTH_BASE_URL`, 400 for a
  body that is not JSON) and is idempotent, because the answer depends only on
  the address and the list.
- `api/webhook.test.ts`, sixteen cases, with a real Ed25519 key pair. Fault
  seeding: verification always `true` made 7 of 16 fail; removing the
  freshness check made exactly 1 fail. `e2e/features/auth-webhook.spec.ts`
  checks the route is mounted.
- 384 unit tests, 204 end-to-end tests.
- **Proven against a real Neon call**, 2026-09-17 at `2f38ec3`: an unsigned
  request got 401; a sign-up for an address not on the list got HTTP 403 with
  our own `NOT_ALLOWED` message; `neon_auth.user` and `neon_auth.session` held
  0 rows afterwards.

## Decisions

- The webhook contract and the handler rules:
  [security-auth.md](../../.claude/context/security-auth.md).

## Defects and lessons

- The end-to-end spec expected 401 and got 500. The code was right (the local
  server has no `NEON_AUTH_BASE_URL`), so the spec changed.
- `check:pii` refused a fixture UUID with a twelve-digit run; the fixture
  changed.
- A refusal does not prove an allowed address is allowed. The first real
  sign-ins on production were on 2026-12-09 ([4.3](p4-03-cutover-to-vercel.md)).

## TDD log

**Not recorded** (the batch is older than the TDD rule of batch T.3).
