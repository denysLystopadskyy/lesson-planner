# Batch 5.1 — Neon project and database plumbing

Phase 5 · [Plan home](README.md) · Prev: [4.4](p4-04-retire-github-pages.md) · Next: [5.2](p5-02-better-auth-google-allowlist.md)

**Replaced** — done as [5.0](p5-00-neon-project-link.md),
[5.1a](p5-01a-database-plumbing.md) and [5.1b](p5-01b-inline-the-seam.md); see
the hub. Shortened on 2026-12-09; the full page is
`39106ad:docs/plan/p5-01-neon-database-plumbing.md`.

## Goal

The function reaches a Postgres database in Frankfurt, migrations are one
command, tests run against Postgres with no infrastructure, and no connection
string can reach the browser.

## What landed

- 5.0 linked the Neon project. 5.1a shipped `db/`, the driver seam, PGlite,
  `db:generate` / `db:migrate` and the `db` field on `GET /api/health`. 5.1b
  moved the seam into the entry.
- `db: "ok"` on production, met 2026-09-17:
  `{"ok":true,"region":"fra1","db":"ok","dbQueryMs":3}` at commit `6154f9b`.
  So `DATABASE_URL` is set in Vercel's production environment.
- `db: "ok"` on a preview, met 2026-10-17 with no secret: the Vercel MCP's
  `web_fetch_vercel_url` read batch [4.3b](p4-03b-deployment-probe.md)'s
  preview (commit `6e2d4c7`), `dbQueryMs: 60`, `auth: "ready"`. From a terminal
  the same check is `npm run probe:deployment -- <preview URL>`, once the owner
  has created the bypass secret.
- The database wake is measured: 1197 ms cold, 35 ms warm
  ([backend.md](../../.claude/context/backend.md)).

## Decisions

- Migrations are additive only; the rule is in
  [backend.md](../../.claude/context/backend.md).
- The build-command conflict is decided: no migration runs in the build
  (backend.md). One preview branch per preview, made by the integration
  (resolved 2026-11-15, backend.md).

## Defects and lessons

- [Lesson 30](lessons-learned.md) and [lesson 31](lessons-learned.md) come
  from 5.1a and 5.1b.

## TDD log

**Not recorded** (the batch is older than the TDD rule of batch T.3).

## Open after the merge

- **The function cold start on production** (first request after five idle
  minutes). `TBD` in backend.md. Maintainer.
- The Sensitive flags and the date the owner read the DPAs (data processing
  agreements) are rows 1 and 21 of [5.4](p5-04-security-review.md). Owner.
