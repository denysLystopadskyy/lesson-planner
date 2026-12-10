# Batch 3.1 — Storage guards (fixes DEF-021, DEF-022)

Phase 3 · [Plan home](README.md) · Prev: [2b.10](p2b-10-state-store.md) · Next: [3.2](p3-02-input-import-sanitation.md)

**Merged** on 2026-09-11 in #44 (`ec6aa86`). Shortened on 2026-12-09; the
full page is `39106ad:docs/plan/p3-01-storage-guards.md`.

## Goal

Stored data that is unreadable, has the wrong shape or cannot be written no
longer ends in silence or in a dead page.

## What landed

- **DEF-021:** the shape is checked after parsing, not only the syntax. A
  stored override with a price and no `dates` array now opens the group dialog,
  keeps the group's lessons and says what was repaired. This test fails on the
  pre-batch code with "element(s) not found".
- **DEF-022:** `saveGroups`, `saveSettings` and `saveTemplate` return a
  `WriteResult` instead of throwing. The persistence subscriber reads it, and
  the screen says when a change is shown but not stored.
- An unreadable value is copied to `<key>.corrupt.backup` before the app goes
  on, and the original value is left untouched.
- `navigator.storage.persist()` is called once at startup.
- `.storage-error` got a CSS (Cascading Style Sheets) rule. It had none since
  the cutover.
- `npm run typecheck:app`, `npm run lint`, `npm run test:unit` and
  `npm run test:e2e` all exit 0.

## Decisions

- The shape check mends rather than refuses: never drop what the user can still
  use. A missing list becomes an empty list, a bad field is dropped alone, and
  a group is dropped only when it has no name. Every repair is reported on
  screen. Only text that is not a list is refused.
- The page was rewritten before the batch. Its old title named DEF-001, which
  closed with the cutover in [2a.4](p2a-04-cutover.md), and it did not name
  DEF-021 or DEF-022.
- TypeScript does not make a caller read a returned result, so the criteria say
  "the user is told", and the batch added e2e (end-to-end) tests.

## Defects and lessons

- DEF-021 and DEF-022 fixed and closed in the [registry](def-registry.md).
- No lesson cites this batch.

## TDD log

**Not recorded** (the batch is older than the TDD rule of batch T.3).
