# Batch 8.2 — Limits for prices, currencies and repeated dates

Phase 8 · [Plan home](README.md) · [The whole plan](../superpowers/plans/2026-12-17-lesson-tracking.md)
· Prev: [8.1](p8-01-week-schedule.md) · Next: [8.3](p8-03-tables-and-conversion.md)
· Issue: [#120](https://github.com/denysLystopadskyy/lesson-planner/issues/120) (closed)

**Merged** on 2026-12-18 in [#150](https://github.com/denysLystopadskyy/lesson-planner/pull/150)
(`641569e`, pull request head `1212591`). Shortened on 2026-12-18; the full page
is `641569e:docs/plan/p8-02-limits-for-stored-values.md`.

## Goal

The app and the server refuse values that the coming tables for groups and
lessons cannot hold. A value that is already stored never blocks a save.

## What landed

- **The limits** (`shared/limits.ts`, used by the app and the server): a group
  price and a month price from 0 to 1,000,000 with at most two decimals; a
  currency and the default currency of three capital letters; no date twice in
  a group or in one month. A save must add no new break: a stored bad value is
  kept as sent and never blocks a save (design risk R15).
- **Where they apply:** the group form and the calendar editor (`checkPrice` in
  `app/src/limits.ts`), the import of a CSV or backup file (refused whole when
  it adds a break), and `PUT` on the server (`400`, names the group and the
  value, writes nothing). The server compares with the stored document and
  the version before it (ruling 1).
- **Two defects fixed:** DEF-044 (the form refused 19.99 on Enter) and DEF-045
  (a currency such as `zł` made the page fail). A bad stored currency is shown
  as text, and its group gets no payment message. A local test route
  (`scripts/test-seed.mjs`) writes a document straight into the in-memory
  database; it answers `403` when `DATABASE_URL` is set.
- **Existing solutions:** no library; the price rule is a range and a round
  trip (`toFixed(2)` read back is exact for every price 0.00 to 1,000,000.00 in
  steps of 0.01, checked 2026-12-18). Browser number field: DEF-044 (MDN,
  facebook/react#7359); the form uses `noValidate`.
- **Tests:** C1 to C13 (boundary values, partitions, decision tables, a
  scenario spec). At `653c1e7`: unit 919 passed; end-to-end 282 passed, 5
  skipped; no pixel baseline changed. CI on the pull request head `1212591`:
  `checks` and `tdd-evidence` passed (`gh pr checks 150`). CI on `main` for
  `641569e` passed (run 50354526277). Ten seeded faults were each caught.
- **Review** (stronger model, no high finding): two findings fixed (the CSV
  round trip, two weaknesses of the count query); two kept as costs of rulings
  1 and 3.
- **Records:** [data-modeling.md](../../.claude/context/data-modeling.md) DM-31,
  [storage-data-contract.md](../../.claude/context/storage-data-contract.md),
  [backend.md](../../.claude/context/backend.md),
  [testing.md](../../.claude/context/testing.md) (R15, §2.9).
- **DEF ids:** DEF-044 and DEF-045, fixed in 8.2
  ([def-registry.md](def-registry.md)). No lesson number.
- **Release-day count** (planning session, on production just before the merge,
  read only, `db/runbooks/count-limit-breaks.sql`): six rows, every count 0
  (group price, month price, currency, default currency, repeated date, a date
  that does not exist). Production held two `data` documents with groups. No
  value was read out. The same count is a comment on #120.
- **On production around the merge** (reported by the planning session, not
  read again here): seven addresses answered the same just before and just
  after, among them `/api/documents` `401` with no token and with a made-up
  token, and `/__test/documents` `404`.

## Rulings

Choices the plan and the design do not make. Cost of the two that matter most:

- **Ruling 1: the server compares with the stored document and the version before it.**
  Undo after an import sends the planner from before the import. _Cost if
  wrong:_ an Undo after a later edit, or "Keep this screen" over a much older
  copy, is refused. The message names the value. Until she corrects it, the
  settings and the template are not sent either, because the save stops at the
  refused document.
- **Ruling 3: a file that holds only breaks already on screen is loaded**, so a backup
  of her own planner can be loaded again. _Cost if wrong:_ a file with a stored
  bad value is accepted. After "Clear all", an account erase or on a new
  planner there is nothing to compare with, so her own backup with such a value
  is refused whole.

Others, each with a small cost: 2 the default currency is limited too; 4
`checkPrice` refuses `1e3` and `0x10`; 5 a lower-case `pln` is refused, not
corrected; 6 an empty price is still 0; 7 a date that does not exist, such as
2026-02-30, is not refused (the move of batch 8.3 fails for that planner and
changes nothing); 8 a date a CSV lists twice is merged, as before; 9 a group
whose currency cannot be formatted gets no payment message, and she is told why.

## TDD log

| Step  | Commit    | Command                                  | Result                                               |
| ----- | --------- | ---------------------------------------- | ---------------------------------------------------- |
| Red   | `0ef1280` | `npx vitest run app/src/limits.test.ts`  | fails with: `Error: not implemented`                 |
| Red   | `0ef1280` | `npx vitest run api/documents.test.ts`   | fails with: `AssertionError: expected 200 to be 400` |
| Red   | `1b0229c` | `npx vitest run app/src/limits.test.ts`  | fails with: `Error: not implemented`                 |
| Green | `a36c4bf` | `npm run test:unit`                      | passes                                               |
| Red   | `4153d78` | `npx vitest run app/src/limits.test.ts`  | fails with: `Error: not implemented`                 |
| Red   | `4153d78` | `npx vitest run api/limit-count.test.ts` | fails with: `date field value out of range`          |
| Green | `4dc79ce` | `npm run test:unit`                      | passes                                               |
| Red   | `bb3c25f` | `npx vitest run app/src/limits.test.ts`  | fails with: `Error: not implemented`                 |
| Green | `653c1e7` | `npm run test:unit`                      | passes                                               |

The second Red commit adds the currency check of the group form, found while
writing the Green code. The third holds two findings of the branch review. The fourth: the message
guard of this batch refused `pln`, which got a correct message before.

## Still open

- **For batch 8.3:** the limits do not look for one date in two month rows of
  a group, or a date outside its month row. The app writes neither. The count
  query reads `documents` only; the version before a document can still hold a
  break that Undo brings back, so 8.3 counts again when it moves the data.
- Risk R15 is proposed high in the design and not rated by the owner.
