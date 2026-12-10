# Batch 2a.2 — Deploy workflow + owner runbook

Phase 2a · [Plan home](README.md) · Prev: [2a.1](p2a-01-vite-scaffold.md) · Next: [2a.3a](p2a-03a-port-shell-storage.md)

**Merged** on 2026-09-06 in #18 (`1c4dd24`). Shortened on 2026-12-09; the
full page is `39106ad:docs/plan/p2a-02-deploy-workflow-runbook.md`.

## Goal

A GitHub Pages deploy workflow existed. It stayed inert until the owner
switched the publishing source, and this page held the runbook for that
switch.

## What landed

- `.github/workflows/deploy.yml`: three jobs, verify → build → deploy. `verify`
  runs the four continuous integration (CI) checks plus `typecheck:app`.
  `deploy` runs only when `vars.PAGES_ACTIONS == 'true'`.
- The artifact at that time: the legacy `index.html` at `/`, copied and not
  rebuilt, and the React build at `/next/` with
  `--base=/lesson-planner/next/` and `VITE_STORAGE_PREFIX=next:`.
- The assemble step was rehearsed locally: `diff -q index.html site/index.html`
  reported identical.
- #20 (`6fd7724`) recorded the runbook results below.

### Owner runbook

1. Settings → Pages → Build and deployment → Source: GitHub Actions.
2. Settings → Secrets and variables → Actions → Variables: `PAGES_ACTIONS` =
   `true`.
3. Actions tab → Deploy → Run workflow on `main`.
4. Verify: `curl -s https://denyslystopadskyy.github.io/lesson-planner/ | shasum -a 256`
   prints `0612db527a8b38395ecbffa126f71fdf2faf3c7e1d859c3329c2af7264822eb8`
   (the page as served before), `/next/` returns 200, and any key `/next/`
   writes begins `next:`.
5. Record the date of the switch in
   [deployment.md](../../.claude/context/deployment.md).

Rollback: set `PAGES_ACTIONS` to `false` and switch Pages back to branch `main`
/ root.

Results, 2026-09-06: the owner did steps 1 and 2, and the workflow ran with
`verify`, `build` and `deploy` all successful. Step 4 passed: root hash
identical, `/next/` HTTP 200, staging read only the prefixed key, the
production key was unchanged, and `docs/` and the raw `app/` sources now
return 404. The minified bundle builds the key at runtime, so grepping it for
`next:groupLessonPlannerData` finds nothing; the behaviour check is the one
that counts.

## Decisions

- Publishing is narrowed to the assembled artifact, on purpose. The staging
  prefix is the only thing that separates the React build from the teacher's
  data on the same origin; batch [1.13](p1-13-storage-contract.md) proves it.

## Defects and lessons

None.

## TDD log

**Not recorded** (the batch is older than the TDD rule of batch T.3).
