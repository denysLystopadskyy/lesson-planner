# Batch 2b.10 — State store (built-in reducer + context)

Phase 2b · [Plan home](README.md) · Prev: [2b.9](p2b-09-hash-routing.md) · Next: [3.1](p3-01-storage-guards.md)

**Merged** on 2026-09-07 in #40 (`d9429dc`). Shortened on 2026-12-09; the
full page is `39106ad:docs/plan/p2b-10-state-store.md`.

## Goal

The app state is in one store built on `useReducer` and React Context. The
three storage keys stay byte-compatible, and no state library was added.

## What landed

- `app/src/store.ts`: `PlannerState`, four actions, three reducers (`groups`,
  `settings`, `template`) composed into `plannerReducer`, and `initialState`.
  No React and no `localStorage` in the file.
- `app/src/StoreProvider.tsx`: the provider, the persistence effect, and the
  hooks `useGroups`, `useSettings`, `useTemplate`, `useLoadError` and
  `usePlannerDispatch`.
- `useLocalGroups.ts` is gone, and so is a dead `templateDraft` state.
- Persistence is a directive: `pending` is `write`, `clear` or `none`, and it
  starts at `none`. Nothing is written on mount, so a corrupt stored value is
  not replaced by an empty planner. A new assertion covers this.
- A golden-shape test reads all three keys and compares them with the seeded
  fixture plus the one edit it made.
- **231 unit tests** (13 new) and the full Playwright suite at
  `--repeat-each=3`. The five storage-contract describes are unchanged; two
  were added. `package.json` gains no runtime dependency.

## Decisions

- The template is in the main reducer, not in its own context. Recorded in
  [state-management.md](../../.claude/context/state-management.md), with the
  triggers for moving to Redux Toolkit.
- Clearing kept `state.template`, because `clearStoredData` kept the key
  (DEF-013). [3.4b](p3-04b-csv-clipboard-defects.md) changed both together.
  `loadError` survives every action.

## Defects and lessons

- DEF-026 found by the golden-shape test: saving a group's details sets the
  app-wide default currency to that group's currency. Asserted as current
  behaviour, fixed in [3.4a](p3-04a-interaction-defects.md).
- Lesson "A field-by-field assertion cannot see a field that should not exist"
  in [lessons-learned.md](lessons-learned.md) (no number).

## TDD log

**Not recorded** (the batch is older than the TDD rule of batch T.3).
