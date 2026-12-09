# Batch 2b.8 — Visual regression suite

Phase 2b · [Plan home](README.md) · Prev: [2b.7](p2b-07-styles-extraction.md) · Next: [2b.9](p2b-09-hash-routing.md)

**Merged** on 2026-09-06 in #28 (`13b1150`) and #29 (`bbad96f`); the lessons
were recorded in #30 (`a695df6`). Shortened on 2026-12-09; the full page is
`39106ad:docs/plan/p2b-08-visual-regression.md`.

## Goal

Pixel screenshots of the key views are compared in CI (continuous integration)
on every pull request, inside one pinned container image that renders the Linux
baselines.

## What landed

- The batch ran before [2b.6](p2b-06-svg-icons.md) and
  [2b.7](p2b-07-styles-extraction.md), at the owner's request (2026-09-06).
  [2a.3f](p2a-03f-layout-fix-visual-checks.md) had seven screenshot assertions
  that ran only when `process.platform === "darwin"`. Inside one pinned
  container image, emoji rendering does not change.
- Every job that runs the suite uses one Playwright image pinned by digest:
  `checks` in `ci.yml`, `verify` in `deploy.yml`, and the new `baselines.yml`.
- `baselines.yml` renders the Linux baselines, checks them in a second pass, and
  uploads them. It does not commit.
- `failOnFlakyTests`, so a screenshot that passes only on a retry fails the
  run.
- #29 removed the `darwin` gate and committed the seven `*-linux.png` files
  beside the macOS set.
- A 1px change (`button { padding: 6px 10px }` to `11px`) failed all seven
  screenshot tests through both CI retries
  ([run 34040334054](https://github.com/denysLystopadskyy/lesson-planner/actions/runs/34040334054)),
  and was reverted.
- The containerised `checks` job takes 1m20s, against 1m45s on a bare runner.

## Decisions

- Two pull requests in a fixed order: #28 (container, workflow,
  `failOnFlakyTests`, gate kept) before #29 (gate removed, Linux baselines),
  because `workflow_dispatch` reads its trigger from the default branch.
- The workflow uploads and does not commit: a person must look at the
  difference, and a push made with `GITHUB_TOKEN` starts no workflows. The
  update policy and the re-pin steps are in
  [testing.md](../../.claude/context/testing.md).

## Defects and lessons

- No defect found. `--update-snapshots=missing` writes the missing files and
  still reports failure, so the write step now accepts its own failure and the
  second pass is the gate.
- Lessons 21, 22 and 23 of [lessons-learned.md](lessons-learned.md) were
  recorded from this batch in #30. Lesson 6 also names it.

## TDD log

**Not recorded** (the batch is older than the TDD rule of batch T.3).
