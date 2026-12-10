# Batch 4.3b — The bypass existed only on paper, and the 403 was a different wall

Phase 4 · [Plan home](README.md) · Prev: [4.3a](p4-03a-moved-banner.md) · Next: [4.3](p4-03-cutover-to-vercel.md)

**Merged** on 2026-10-17 in #80 (`e1afb71`). Shortened on 2026-12-09; the full
page is `39106ad:docs/plan/p4-03b-deployment-probe.md`.

## Goal

Read a deployment without being locked out, and know which wall answered when
one does.

## What landed

- Two walls, measured 2026-10-17: Vercel Authentication (302 to
  `vercel.com/sso-api`, on previews; the bypass secret gets past it) and the
  "Vercel Security Checkpoint" (403, `ANOMALY_SCORE_EXCEEDED`, for one IP after
  a burst; nothing gets past it on Hobby). IP Bypass answered 402: Pro and
  Enterprise only.
- `scripts/probe-deployment.mjs`, run as `npm run probe:deployment -- <url>`.
  Two requests, `/api/health` then `/`; it names the answer `sso`,
  `mitigation`, `wrong-shape`, `pass` or `unexpected`, and fails when the
  commit is not ours. It does not follow redirects. It sends the secret only to
  this project's preview hosts. It runs a self-test every time; five deliberate
  breaks were each caught. Never in CI.
- `VERCEL_AUTOMATION_BYPASS_SECRET` is named in
  [security-auth.md](../../.claude/context/security-auth.md) before it exists.
  Its one reader is the probe; it is not a deployment variable and not a
  GitHub Actions secret.
- Records corrected: deployment.md, backend.md, testing.md, the
  [5.1](p5-01-neon-database-plumbing.md) page and row 5 of
  [5.4](p5-04-security-review.md).
- The Vercel MCP's `web_fetch_vercel_url` read this pull request's preview
  (commit `6e2d4c7`): 200, `db: "ok"` in 60 ms, `auth: "ready"`. That met 5.1's
  preview gate.
- 374 unit tests passed; 198 end-to-end passed, and 6 macOS pixel comparisons
  failed the same way on untouched `main`.

## Decisions

- The secret, its one reader and its rotation:
  [security-auth.md](../../.claude/context/security-auth.md),
  [deployment.md](../../.claude/context/deployment.md).

## Defects and lessons

- Found, not fixed here: the missing hub row for 5.5 and the stale
  `.env.example` header (both fixed in [5.9](p5-09-review-and-records.md));
  `AUTH_TEST_MODE` in `scripts/serve.mjs` (DEF-028, fixed in
  [5.10](p5-10-dead-test-door.md)); the macOS pixel baselines (open, see 5.10).
- Uses [lesson 29](lessons-learned.md) and [lesson 34](lessons-learned.md).

## TDD log

**Not recorded** (the batch is older than the TDD rule of batch T.3).

## Open after the merge

- **The owner runbook is blank.** Owner: create the bypass secret in the
  dashboard, not designated as a deployment variable; then probe a preview
  without it (`sso`) and with it (`pass`), and record the three rows.
