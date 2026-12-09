# Batch 1.3 — Scaffold core: config, fixtures, smoke, testid contract

Phase 1 · [Plan home](README.md) · Prev: [1.2](p1-02-land-test-hooks.md) · Next: [1.4](p1-04-feature-specs-1.md)

**Merged** on 2026-09-05 in #5 (`e8d2151`). Shortened on 2026-12-09; the
full page is `39106ad:docs/plan/p1-03-scaffold-core.md`.

## Goal

The test support layers, one smoke spec and the testid-contract spec were in
the repository, and all were green.

## What landed

- `e2e/ui/`: fixtures (storage seed and reset), page objects, support helpers
  and the Screenplay layer (kept by user decision; see
  [testing.md](../../.claude/context/testing.md)). 31 files, adopted from the
  prior-art scaffold with the content unchanged. Prettier reformatted 37 of the
  38 scaffold files; formatting both sides and running `diff -r` shows no
  difference.
- `e2e/features/smoke.spec.ts`: three state transitions. It checks modal
  reachability through roles: only the five toolbar buttons are reachable.
- `e2e/features/testid-contract.spec.ts`: five tests for the 8 frozen testids
  and the 6 dataset hooks, plus a completeness check. Renaming
  `group-card-name` to `group-card-title` failed two tests (checked once, then
  reverted).
- `npx playwright test`: 8 passed; 24 passed under `--repeat-each=3`.

## Decisions

The amendment and the four working-copy docs:

- `playwright.config.ts` moved to batch [1.1](p1-01-toolchain-bootstrap.md).
- `functionality.md` adopted unchanged. `tech-details.md` adopted with two
  corrections: the CSV import claim now points at DEF-006, and its Test Hooks
  section became true with batch 1.2.
- `qa-coverage-investigation.md` dropped: scenario LP-010 is false, and its
  line references are off by 8–18 lines.
- `bdd-usage.md` deferred to batch 1.5, because the specs it describes did not
  exist yet. The 1.5 page does not mention it, and git shows the file was
  never added.

## Defects and lessons

- **DEF-017** (new): the inline month price input is rendered into
  `#monthlySection` by the handler that sets that section to `display: none`.
  In edit mode it is attached but has no client rects.
- Gap found: clock control was not in the fixtures. Recorded as `TBD` in
  testing.md; batch [1.5](p1-05-feature-specs-2.md) built it.
- Lessons 2, 5, 6 and 7 in [lessons learned](lessons-learned.md).

## TDD log

**Not recorded** (the batch is older than the TDD rule of batch T.3).
