# Batch 4.4 — Retire GitHub Pages

Phase 4 · [Plan home](README.md) · Prev: [4.3](p4-03-cutover-to-vercel.md) · Next: —

**Done on 2026-12-10.** Rewritten from the plan of 2026-11-16 (full text at
`39106ad:docs/plan/p4-04-retire-github-pages.md`). Two planned tasks changed
by the owner's decisions of 2026-12-09, below.

## Goal

The old GitHub Pages site is off, and nothing in the repository builds,
deploys or tests it any more. No check that the retired workflow ran is lost.

## Test basis

- The teacher moved on 2026-12-09 and confirmed her data in her account
  ([4.3](p4-03-cutover-to-vercel.md); owner, in chat).
- **Owner decisions, in chat, 2026-12-09:** disable Pages (no redirect page);
  remove the Pages code in this batch; **drop** the "Remove my data from this
  old site" button. It could only run on the old site, which is off; her old
  copy stays in her own browser under the `github.io` origin.
- **Owner request, in chat, 2026-12-10:** disable Pages and delete its
  repository variables with `gh`.
- The code inventory of 2026-12-09: everything that exists only for Pages.

## Product risks

| Risk                                             | Likelihood | Impact | Risk level | Effect on testing                                                      |
| ------------------------------------------------ | ---------- | ------ | ---------- | ---------------------------------------------------------------------- |
| A check that only `deploy.yml` ran is lost       | low        | medium | low        | Compare `verify` with `ci.yml` step by step (C2).                      |
| Start rule R1 loses its only end-to-end coverage | medium     | low    | low        | The `/moved/` bundle was the only build without an auth URL. Check C3. |
| A deletion breaks the build or another spec      | low        | high   | medium     | Full suite, unit tests and the three typechecks (C4).                  |

## Entry criteria

- [x] [4.3](p4-03-cutover-to-vercel.md) is closed: she moved on 2026-12-09.
- [x] The test basis above is written down.
- [x] This batch can meet its own exit criteria with only what it ships.

## Test conditions

| ID  | Test condition                                      | Test level       | Test type              | Technique              | Coverage items     | File                         |
| --- | --------------------------------------------------- | ---------------- | ---------------------- | ---------------------- | ------------------ | ---------------------------- |
| C1  | Nothing reads the deleted banner code               | static analysis  | white-box              | search (grep)          | 4 names            | Results                      |
| C2  | Every check of `deploy.yml`'s `verify` job is in CI | static (review)  | black-box              | checklist-based        | each `verify` step | Results                      |
| C3  | Start rule R1 is still covered                      | component        | functional             | decision table testing | 8 R1 rows of 16    | `app/src/start-mode.test.ts` |
| C4  | The app, the API and every other spec still work    | system           | functional, regression | regression testing     | the full suites    | CI                           |
| C5  | The old URL no longer serves the app                | system (by hand) | black-box              | one scenario           | 1 URL              | Results                      |

## Tasks

- [x] Owner's choice: (b) disable Pages. Done on 2026-12-10 with
      `gh api -X DELETE repos/<owner>/lesson-planner/pages`.
- [x] Remove the `PAGES_ACTIONS` variable (deleted 2026-12-10). `MOVED_TO`
      was never created.
- [x] Delete `.github/workflows/deploy.yml`.
- [x] Delete `app/src/MovedBanner.tsx` and its use in `App.tsx`,
      `VITE_MOVED_TO` in `vite-env.d.ts`, `e2e/features/moved-banner.spec.ts`
      (5 tests), and the `build:app:moved` script and its step in `serve`.
      The `basePath` fixture stays: `routing.spec.ts` uses it.
- [x] Remove every note about `--base=/lesson-planner/` and every "GitHub
      Pages" reason in code comments (`vite.config.ts`, `route.ts`,
      `routing.spec.ts`, `RemoteGate.tsx`, `start-mode.ts`, three local-mode
      spec headers, `storage-contract.spec.ts`, `ci.yml`, `baselines.yml`).
      Hash routing stays, because her bookmarks use it.
- [x] Keep `VITE_STORAGE_PREFIX`: the e2e fixtures still use it
      (storage-data-contract.md already says so).
- [x] Records: deployment.md (a dated section; the Pages era becomes history;
      two TBDs close), storage-data-contract.md (the origin rule names the
      Vercel origin), react-migration.md, state-management.md, testing.md,
      backend.md, `README.md`, `CLAUDE.md`, the hub, and DEF-029 and DEF-030.
- [x] Lesson 22 (a change to a `workflow_dispatch` trigger needs two pull
      requests) does not apply: `baselines.yml` changes only a comment and an
      `echo` line, not its trigger.
- **Dropped:** the "Remove my data from this old site" button (owner,
  2026-12-09, see Test basis).

## TDD log

**Exception: dead-code deletion.** After `deploy.yml` is deleted, nothing sets
`VITE_MOVED_TO`, so `MovedBanner` can never render. The evidence is C1: a
search of `app`, `api`, `e2e`, `scripts`, `.github`, `package.json`,
`playwright.config.ts` and `vercel.json` for `VITE_MOVED_TO`, `movedTo`,
`MovedBanner`, `build:app:moved` and `dist/moved` finds **0** lines after the
change. The rest of the change is comments and records.

## Acceptance criteria

- [x] **Given** the old address, **When** anyone opens it, **Then** GitHub
      answers 404 and no app is served.
- [x] **Given** the repository, **When** CI runs, **Then** no workflow builds
      or publishes a GitHub Pages site.
- [x] **Given** the Vercel site, **When** she uses it, **Then** nothing she
      sees has changed.

## Exit criteria

- [ ] `format:check`, `lint`, `typecheck`, `typecheck:app`, `typecheck:api`,
      `check:pii`, `test:unit`, `test:e2e` exit 0 in CI.
- [x] Coverage: C1 4 / 4 names, C2 all steps, C3 8 / 8 rows, C5 1 / 1.
- [x] The TDD log names its exception.
- [x] Every new anomaly has a DEF row or an explanation on this page.
- [ ] Counts: from the CI run.

## Confirmation and regression testing

Impact analysis: the banner rendered only when `VITE_MOVED_TO` was set, which
only `deploy.yml` did, so the Vercel app does not change. The `serve` script
loses one build step, so the suite starts faster. Regression testing is the
full unit and e2e suites (C4).

## Fault seeding

None. This batch adds no test and no logic.

## Results

- **C1 (2026-12-10):** 0 readers, as in the TDD log.
- **C2:** the `verify` job (read at `39106ad`) ran `npm ci`, `format:check`,
  `lint`, `typecheck`, `typecheck:app`, `test:unit` and `npx playwright test`,
  in the same pinned Playwright image (same digest). All of them run in
  `ci.yml`'s `checks` job, which also runs `typecheck:api` and `check:pii`.
- **C3:** `start-mode.test.ts` holds all 16 input combinations; the 8 R1 rows
  expect `local`. R1 keeps its component-level coverage; its end-to-end run
  went with the `/moved/` bundle.
- **C4, local run on the maintainer's Mac (2026-12-10):** all three typechecks,
  `lint`, `format:check` and `check:pii` pass. `test:unit` 876 pass and 3 fail:
  the scratch-repository tests in `check-tdd-evidence.git.test.mjs`, which fail
  on this machine only (npm 11.19 refuses `npm ci` there, `EALLOWSCRIPTS`).
  `test:e2e` 286 pass and 8 fail: the 7 known `visual-layout` pixel failures on
  macOS and the `a11y` contrast case (DEF-032). The same failures were recorded
  locally on 6.6. CI is the judge.
- **C5 (2026-12-10):** the GitHub API reports no Pages site (404), and
  `https://denyslystopadskyy.github.io/lesson-planner/` answers 404.

## Merge order and dependencies

Depends on [4.3](p4-03-cutover-to-vercel.md). Closes the batches of Phase 4;
two Phase 4 gate items stay open (the hub's Open items). Deployable: yes — the
Vercel app does not change. This is a code pull request, so it gets a preview
with a copy of production; delete its preview Neon branch after the merge
(deployment.md, 2026-12-10).
