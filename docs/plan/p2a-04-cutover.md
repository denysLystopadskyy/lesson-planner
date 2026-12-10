# Batch 2a.4 — Cutover

Phase 2a · [Plan home](README.md) · Prev: [2a.3f](p2a-03f-layout-fix-visual-checks.md) · Next: [2b.1](p2b-01-logic-modules-adrs.md)

**Merged** on 2026-09-06 in #25 (`a5ba83e`). Shortened on 2026-12-09; the
full page is `39106ad:docs/plan/p2a-04-cutover.md`.

## Goal

The live URL served the React build, the legacy `index.html` was gone, and one
revert could restore everything.

## What landed

- The workflow builds with `--base=/lesson-planner/` and no storage prefix, and
  publishes the React build at `/`. The prefix was dropped here on purpose.
  `/next/` is no longer published and returns 404.
- `index.html` deleted, and its entry removed from `.prettierignore`.
- The two-project suite retired: one project, `app`, at `localhost:4173`;
  `@ported` and `@portedonly` removed; `APP_BASE_PATH` and
  `APP_STORAGE_PREFIX`; `ported-shell.spec.ts` became
  `storage-contract.spec.ts` and `ported-groups.spec.ts` became
  `group-regressions.spec.ts`; five pinned tests deleted; baselines renamed to
  `-app-`.
- Against the production build, with `--repeat-each=3`: 276 passed, 27 skipped
  (nine pins). All typechecks, lint and Prettier clean.
- Against the deployed `/` on 2026-09-06: 100 passed, 9 skipped, pixel
  baselines included. #27 (`f7fbc10`) let `storage-contract.spec.ts` take its
  origin from `PW_BASE_URL`. A temporary `playwright.deployed.config.ts`
  spread the real config and dropped the `webServer`; it was deleted after the
  run.
- Her data: the owner checked the template editor before the merge (the
  `paymentTemplate` key exists), then opened the app and reported it works.

## Decisions

- The rollback guarantee is one squashed commit, not a three-file pull request
  (PR), so one `git revert` restores everything.

## Defects and lessons

- Closed by deleting `index.html`: DEF-001, DEF-003, DEF-008, DEF-009,
  DEF-014, DEF-018 and DEF-019 (the React app never had them), and DEF-015 in
  the working tree only. Where still useful, the pin became a plain assertion.
- Lessons 8 and 20 in [lessons learned](lessons-learned.md).

## TDD log

**Not recorded** (the batch is older than the TDD rule of batch T.3).

## Open after the merge

- **Owner:** DEF-015 — the owner's real bank and tax identifiers are still in
  git history. Cleaning it needs a history rewrite and a force push, which is
  the owner's separate decision.
