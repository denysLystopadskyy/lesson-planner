# Batch DEF-031 — The TDD evidence check skips merged batch pages

Phase T (follow-up) · [Plan home](README.md) · Prev: [T.3](pt-03-tdd-evidence-check.md) · Next: none

**Merged** on 2026-11-29 in #92 (`7cc465b`). Shortened on 2026-12-09; the
full page is `39106ad:docs/plan/def-031-tdd-evidence-merged-pages.md`.

## Goal

A pull request can edit the page of a merged batch without the `tdd-evidence`
job failing. The job runs only the Red rows of the pull request's own commits
and reports the Red rows of merged batches as skipped. It still fails a pull
request that changes production code and brings no Red row of its own.

## What landed

- `scripts/check-tdd-evidence.mjs`: `findBatchPages` also accepts
  `docs/plan/def-<number>-<name>.md` (not `def-registry.md`); a new pure
  function `placeRedRow` gives each Red row a place, branch, base or neither
  (rules P1 to P4); `decide` reads the places (rules R7 to R10) and returns a
  `skipped` list; `main()` reads each changed page at the base and at the head.
- Review fixes (2026-11-29): `scripts/check-tdd-evidence.git.test.mjs`, 13
  tests of the git layer on scratch repositories; `placeRows` compares full
  SHAs from `git rev-parse`. A name git does not know is compared as written.
- Counts: `test:unit` 584; `scripts/check-tdd-evidence.test.mjs` has 108.
  Coverage 35 / 35.
- Test conditions: C1 defect pages are batch pages, C2 where a Red commit
  stands, C3 matching with the page on the base, C4 the decision rules, C5 the
  git layer, C6 the job on this pull request.
- Fault seeding: 11 component seeds (S1 to S11) and 3 git-layer seeds (G1 to
  G3), all caught. Scratch-repository seeds W1 to W6 ran against the new
  script and the old one (`bec9b2d`) as a control.
- CI on `3acf924` (2026-11-29): `checks` and `tdd-evidence` succeeded. The
  job skipped the two T.3 Red rows and ran Red `3a6ab0e` and Red `d005ad1`.

## Decisions

- **Owner, 2026-11-16: the check skips merged pages**
  ([testing.md §1.5](../../.claude/context/testing.md#15-how-we-develop-tdd-and-bdd)).
- **Decided here: "already on the base" includes "the page on the base records
  this Red row".** Every pull request is squash-merged, so a merged batch's Red
  commit is never an ancestor of `main`. The owner may reject this reading;
  then the second condition in `placeRedRow` is the one line to remove.
- **Decided here: a defect batch page is a batch page.**
- The check does not run a merged batch's evidence again; the merge review owns
  it.

## Defects and lessons

- DEF-031 is closed by this batch (fixed in #92). It had no `test.fixme` pin;
  the Red tests and the live run on this pull request were the confirmation
  tests.
- No lesson cites this batch.

## TDD log

| Step  | Commit    | Command                                                                                            | Result                                        |
| ----- | --------- | -------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| Red   | `3a6ab0e` | `npm run test:unit -- scripts/check-tdd-evidence.test.mjs`                                         | fails with: `Error: not implemented`          |
| Green | `0d3a822` | `npm run test:unit -- scripts/check-tdd-evidence.test.mjs`                                         | passes, 108 tests                             |
| Red   | `d005ad1` | `npm run test:unit -- scripts/check-tdd-evidence.test.mjs scripts/check-tdd-evidence.git.test.mjs` | fails with: `expected 'base' to be 'neither'` |
| Green | `f1c8424` | `npm run test:unit -- scripts/check-tdd-evidence.test.mjs scripts/check-tdd-evidence.git.test.mjs` | passes, 121 tests                             |

Commit `12a8e0e` (prefix `Test:`) has no Red row: it names the exception
**characterization tests** (testing.md §1.5, owner decision of 2026-11-29), and
its seeded faults are G1, G2 and G3.
