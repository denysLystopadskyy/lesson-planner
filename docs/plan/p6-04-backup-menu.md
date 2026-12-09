# Batch 6.4 — The Backup menu

Phase 6 · [Plan home](README.md) · Prev: [6.0](p6-00-record-server-first.md) · Next: [6.2](p6-02-remote-store.md) (runs in parallel with [6.1](p6-01-documents-api.md))

**Merged** on 2026-11-16 in #89 (`bec9b2d`). Shortened on 2026-12-09; the
full page is `39106ad:docs/plan/p6-04-backup-menu.md`.

## Goal

The four backup buttons (Save CSV, Load CSV, Save Backup, Load Backup) sit under
one **Backup** menu on the toolbar. Their ids and labels do not change, so the
teacher's steps and the specs keep working.

## What landed

- `app/src/Toolbar.tsx`: a disclosure button **Backup ▾** (`#backupMenuBtn`,
  `aria-expanded`, `aria-controls`). The four buttons are rendered only while
  it is open. Esc, an outside click and Tab-out close it. `#backupMenuBtn` is
  an id, not a `data-testid`, so the frozen contract is unchanged.
- `e2e/ui/pages/PlannerPage.ts`: `saveCsv`, `loadCsv`, `saveBackup` and
  `loadBackup` open the menu first; the two loads click the real button.
- `e2e/features/backup-menu.spec.ts` (9 tests) and an axe scan of the open menu
  in `a11y.spec.ts`. Changed specs: `group-card-keyboard.spec.ts`,
  `smoke.spec.ts` and `visual-layout.spec.ts`.
- The toolbar is narrower, so the main screen has one banner row. The geometry
  check now says the sign-in button reaches the right margin.
- The seven Linux pixel baselines were re-rendered by `baselines.yml` (run 43829008272) and are in `bec9b2d`.
- Counts: `test:unit` 454; `test:e2e` 214 (204 pass; the 10 known local
  failures). Coverage: C1 6 of 6 transitions, C2 3 of 3 checklist items and
  the axe scan.
- Test conditions: C1 menu states, C2 accessibility, C3 regression through the
  page objects.

## Decisions

- Owner, 2026-11-15: keep both CSV and JSON, under one **Backup** menu
  ([storage-data-contract.md](../../.claude/context/storage-data-contract.md)).
- Owner, 2026-11-16: the one-row layout is accepted, and the Backup menu ships
  to both builds, GitHub Pages included. No context file records these two;
  this page did.

## Defects and lessons

None.

## TDD log

| Step     | Commit    | Command                                                                                                                                              | Result                                                                                                                                                    |
| -------- | --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Red      | `e15f049` | `npx playwright test e2e/features/backup-menu.spec.ts`                                                                                               | 9 of 9 fail: `locator.evaluate`/`click` times out (30000ms) waiting for `#backupMenuBtn`, which does not exist yet (paraphrased, not copied from the log) |
| Green    | `9aafd6d` | `npx playwright test e2e/features/backup-menu.spec.ts e2e/features/a11y.spec.ts e2e/features/smoke.spec.ts e2e/features/group-card-keyboard.spec.ts` | 33 passed                                                                                                                                                 |
| Refactor |           |                                                                                                                                                      | _optional; passes_                                                                                                                                        |

## Open after the merge

- The macOS pixel baselines were not re-rendered in this batch, and no later
  commit changes them. Who: not named.
