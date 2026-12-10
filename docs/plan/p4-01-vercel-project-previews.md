# Batch 4.1 — Vercel project and preview deployments (inert)

Phase 4 · [Plan home](README.md) · Prev: [3.7](p3-07-cleanup.md) · Next: [4.2](p4-02-api-skeleton-local-server.md)

**Merged** on 2026-09-15 in #53 (`0a33da3`); the results were recorded in #56,
#59 and #62. Shortened on 2026-12-09; the full page is
`39106ad:docs/plan/p4-01-vercel-project-previews.md`.

## Goal

Every push and every pull request builds and deploys on Vercel. GitHub Pages
stayed the live site, and the teacher noticed nothing.

## What landed

- `vercel.json` with `"regions": ["fra1"]` only. Hash routing needs no rewrite.
- `"engines": { "node": "24.x" }` in `package.json`, so Vercel, CI and the
  local machine agree on the Node major.
- The owner runbook, done on 2026-09-15: account `denys13` with MFA (multi-factor
  authentication); "Vercel for GitHub" on this repository only; project
  `lesson-planner`, production `https://lesson-planner-lac.vercel.app`; region
  `fra1`, confirmed from the running function (4.2's table).
- Deployment Protection: previews protected, production public. At first it
  covered production too, which would have locked the teacher out; corrected
  the same day.
- The project settings are recorded in
  [deployment.md](../../.claude/context/deployment.md) (#59).

## Decisions

- Batch 4.3 does not start on the Hobby plan without Vercel Support's answer on
  personal, non-commercial use. The fallbacks are Vercel Pro or Cloudflare
  Workers ([deployment.md](../../.claude/context/deployment.md)).
- No custom domain yet; batch [4.3](p4-03-cutover-to-vercel.md) decides it.

## Defects and lessons

- [Lesson 29](lessons-learned.md): three runs of the full suite against
  production on 2026-09-15 measured something other than the app (a piped exit
  code, a deleted config, a busy machine). The last one provoked Vercel's DDoS
  (distributed denial of service) mitigation against this IP.

## TDD log

**Not recorded** (the batch is older than the TDD rule of batch T.3).

## Open after the merge

- **Vercel Support's answer** on the Hobby plan. The "question sent" row has no
  date, and the answer is blank. Owner.
- **The full suite against production, once**, with `--workers=1` on an idle
  machine (lesson 29). Listed under [4.3](p4-03-cutover-to-vercel.md). Owner or
  maintainer.
