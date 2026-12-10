# Batch 5.4a — The response headers, and a policy somebody actually ran

Phase 5 · [Plan home](README.md) · Prev: [5.3b](p5-03b-hide-unavailable-sign-in.md) · Next: [5.4](p5-04-security-review.md)

**Merged** on 2026-09-17 in #72 (`36b27e5`); the production result was recorded
in #73. Shortened on 2026-12-09; the full page is
`39106ad:docs/plan/p5-04a-response-headers.md`.

## Goal

The rows of [5.4](p5-04-security-review.md)'s checklist that are code: the
security headers (row 18), the Content-Security-Policy (row 19), and
`npm audit` (row 8).

## What landed

- Four headers in `vercel.json`: `Strict-Transport-Security`
  (`max-age=63072000; includeSubDomains`), `X-Content-Type-Options: nosniff`,
  `Referrer-Policy: strict-origin-when-cross-origin`, and a strict
  Content-Security-Policy with `connect-src 'self'`.
- `scripts/serve.mjs` parses `vercel.json` and applies the same headers
  locally.
- Checked before deciding: Vite emits no inline script, and React's
  `style={{ … }}` does not break `style-src 'self'`, because it writes through
  the CSSOM.
- `e2e/features/response-headers.spec.ts`, three specs: the headers on a static
  file and on the API (equivalence partitioning), and a spec that opens every
  dialog, then injects an inline script and fails if it is not blocked.
- `npm audit`: 4 moderate, unchanged, recorded with the evidence from
  [5.2a](p5-02a-better-auth.md).
- 365 unit tests, 201 end-to-end tests.
- Production at `36b27e5`: all four headers on `/`, `/index.html`, `/nope` and
  a hashed asset.

## Decisions

- The headers and the policy: [security-auth.md](../../.claude/context/security-auth.md),
  [deployment.md](../../.claude/context/deployment.md).

## Defects and lessons

- [Lesson 34](lessons-learned.md): 40 seconds after the deploy, `/` showed only
  an HSTS with `; preload`, from the edge cache of the previous deployment.
  Read `x-vercel-cache`.
- [Lesson 35](lessons-learned.md): `connect-src 'self'` was right here and
  broke when [5.5](p5-05-switch-to-neon-auth.md) moved auth to Neon.
- A devtools `eval` was not governed by the page's policy, so a first probe
  proved nothing; the spec proves its own violation collector.

## TDD log

**Not recorded** (the batch is older than the TDD rule of batch T.3).
