# Batch T.1 — The test strategy in ISTQB terms

Phase T · [Plan home](README.md) · Prev: [5.10](p5-10-dead-test-door.md) · Next: [T.2](pt-02-project-settings-hook.md)

**Merged** on 2026-10-17 in #84 (`da5a79d`). Shortened on 2026-12-09; the
full page is `39106ad:docs/plan/pt-01-test-strategy.md`.

## Goal

The project has a written test strategy in ISTQB (International Software
Testing Qualifications Board) terms, a batch page template that asks the ISTQB
questions, and an always-loaded rule that tells every session to use them.

## What landed

- **`.claude/context/testing.md` in two parts.** Part 1 is the test strategy:
  objectives, test levels and types, techniques, TDD (test-driven development)
  with the red commit rule and four named exceptions, BDD (behaviour-driven development), entry and exit
  criteria, defects with severity and priority, a product risk register, and a
  table from house words to ISTQB terms. Part 2 holds every earlier automation
  rule in B2 English. No rule moved to another file, because over 60 files
  point to testing.md.
- **`docs/plan/batch-template.md`**, the template for every new batch page.
- **`.claude/context/agentic-setup.md`**: the skills, plugins, MCP (Model Context Protocol) servers,
  the hook (from T.2) and memory.
- **CLAUDE.md** gained "How we test and build" and shrank from 16.1 KB to
  11.5 KB. A script checked that every removed fact is still recorded.
- **`def-registry.md`** gained Severity and Priority columns. The hub gained
  Phase T, and pages T.2 to T.10 were written as plans.
- **Checks:** a fact check found the 162 fact tokens of the old testing.md in
  the new one, except one false match (four real losses were put back first);
  a link check found no broken link. Both scripts stayed in the session's scratchpad.
- **Acceptance test:** a fresh session asked to "plan the tests for batch 6.1"
  loaded the two ISTQB skills and wrote 18 test conditions (84 coverage items).
  It found nine defects in the Phase 6 test basis, listed on
  [T.10](pt-10-phase-6-pages-and-lessons.md).
- Test conditions: C1 facts kept, C2 links resolve, C3 ISTQB terms, C4
  format and personal-data checks.

## Decisions

- The test strategy is [testing.md](../../.claude/context/testing.md) Part 1
  (2026-10-17, with the owner's choices in RP-11). The separate
  `test-automation.md` was dropped.
- A new module's first red commit may be a stub that throws `not implemented`
  ([testing.md §1.5](../../.claude/context/testing.md#15-how-we-develop-tdd-and-bdd)).
- Whether the fact check belongs in CI was left to T.3.

## Defects and lessons

- DEF-027 and DEF-028 were rated with the severity and priority scale.
- No lesson cites this batch.

## TDD log

**Exception: docs only.** No production code changed.

## Open after the merge

- The owner rates the product risks that are still `TBD`: R1, R2, R5 and R7
  ([testing.md §1.8](../../.claude/context/testing.md#18-product-risks)). Owner.
