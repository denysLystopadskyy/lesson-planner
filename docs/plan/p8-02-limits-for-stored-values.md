# Batch 8.2 — Limits for prices, currencies and repeated dates

Phase 8 · [Plan home](README.md) · Prev: [8.1](p8-01-week-schedule.md) ·
Next: 8.3 (not written yet)
· Issue: [#120](https://github.com/denysLystopadskyy/lesson-planner/issues/120)

## Goal

The app and the server refuse values that the coming tables for groups and
lessons cannot hold. A value that is already stored never blocks a save.

## Test basis

- The [plan](../superpowers/plans/2026-12-17-lesson-tracking.md), section 8.2
  and "Global Constraints".
- The [design](../superpowers/specs/2026-12-17-lessons-and-week-view-design.md),
  "Prices": 0 to 1,000,000 with at most two decimals; a currency of three
  capital letters; no date twice in one group; a stored value never blocks her;
  risk R15.
- The pinned behaviour of `group-price-boundaries.spec.ts` and
  `pricing-bulk-scope.spec.ts` (-5 and 999999999 are accepted today).
- The server check in `server/documents/validate.ts` (batch 7.4).
- Two defects found while this page was written:
  [DEF-044 and DEF-045](def-registry.md).

## Existing solutions

- **Money typed as text.** The typed text is checked with a pattern (our own
  choice; the search found no source worth citing). The tables of batch 8.3 store
  minor units. This batch keeps numbers, so the old document does not change.
- **At most two decimals.** `price * 100` being whole refuses 19.99 (the result
  is 1998.9999999999998). Rounding with `toFixed(2)` and reading the text back
  gives the same number exactly when the price has at most two decimals.
  Checked on 2026-12-18: every price from 0.00 to 1,000,000.00 in steps of 0.01
  passes this round trip, 0 failures.
- **The browser number field.** An `<input type="number">` without `step` only
  accepts whole steps
  ([MDN](https://developer.mozilla.org/en-US/docs/Web/HTML/Element/input/number)).
  React updates its `value` attribute only on blur
  ([facebook/react#7359](https://github.com/facebook/react/pull/7359)). So the
  browser's own check refused 19.99 on Enter (DEF-044). Its message also cannot
  name the group. The form turns the browser check off with `noValidate` and
  checks the price itself.
- **Libraries** (`decimal.js`, `currency.js`, `dinero.js`, a schema library):
  not needed. The rule is a range and a round trip. No new dependency.
- **The project's own code.** The CSV reader already refuses a price it cannot
  read, and names the row (DEF-020). It does not round or correct.

## Design

### Where the rules live

- `shared/limits.ts` holds the limits and finds every value that breaks one.
  It imports nothing. The app and the server use it, so there is one definition.
- `app/src/limits.ts` (the plan's file) holds what only the app needs:
  `checkPrice(text)` and the refusal messages of the forms and imports.
- `csv.ts` and `backup.ts` do not change. A parser does not know the planner on
  screen. The check runs in `App.tsx` before the confirm dialog of an import.

### The limits

| Value                                               | Rule                                                                |
| --------------------------------------------------- | ------------------------------------------------------------------- |
| Group price and month price                         | A number from 0 to 1,000,000 with at most two decimals              |
| Group currency (may be absent) and default currency | Three capital letters, `A` to `Z`                                   |
| Dates                                               | No date twice in the dates of a group, or in the dates of one month |

### A stored value never blocks a save

A save must add no new break. A break is one value that breaks a limit. Two
breaks are the same when they have the same kind, month and value. The group
name is not part of this, so renaming or reordering a group blocks nothing.

- **Group form.** A price that she does not change is not checked. A changed
  price must pass `checkPrice`.
- **Calendar editor.** Done is refused when the saved month prices would hold a
  new break. A month price that she does not touch is not checked.
- **Import of a CSV or backup file.** The file is refused whole when it holds a
  new break, compared with the planner on screen. So a backup of her own
  planner can be loaded again.
- **Server.** `PUT` accepts a document when it adds no break to the stored
  document, or none to the version before it. The second case lets Undo after
  an import save. Otherwise it answers `400`, names the group and the value,
  and writes nothing.
- **What the server does with an unchanged bad value.** It accepts the document
  and stores the value as sent. It never corrects or removes it.

Every document that the app accepts, the server accepts too, with one
exception (ruling 1). The server is wider in one way: it does not match by
group, so a request made by hand could move a bad value to another group. The
app refuses that.

### Messages

With made-up names:

- `“Kunze”: the price -5 is not allowed. Prices are from 0 to 1,000,000 with at most two decimals.`
- `“Kunze”, June 2026: the price 19.999 is not allowed. …`
- `“Kunze”: the currency "zł" is not allowed. A currency is three capital letters, for example UAH.`
- `“Kunze”: the date 2026-06-01 is listed twice. A date can be in a group once.`

### Related changes

- A stored currency that the browser cannot format is shown on screen as text
  (`zł 250.00`) instead of crashing the page (DEF-045). No payment message is
  written for such a group: she is told why. A code that can be formatted,
  such as a stored `pln`, still gets its message.
- The currency list of the group form also shows the stored code when it is not
  `UAH` or `PLN`, so she can change it.
- A CSV file has no default currency of its own: the app takes the first
  group's. A code that is not three capital letters is not copied into the
  default currency. The group keeps it, and is checked like any other.
- A local test server gets one route that writes a document straight into its
  in-memory database (`scripts/test-seed.mjs`). Only a test needs it: the API
  now refuses to store the bad value that the test starts from. The route
  answers 403 when `DATABASE_URL` is set. Nothing deployed imports it.

## Rulings

Choices that the plan and the design do not make.

| #   | Ruling                                                                                  | Why                                                                                                                                 | Cost if wrong                                                                                                                                                                                                                               |
| --- | --------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | The server compares with the stored document and the one version before it              | Undo after an import sends the planner from before the import                                                                       | An Undo after a later edit, or "Keep this screen" over a much older copy, is refused. The message names the value. Until she corrects it, the settings and the template are not sent either, because the save stops at the refused document |
| 2   | The default currency is limited too                                                     | A group without a currency takes it when the data moves to tables                                                                   | One extra refusal                                                                                                                                                                                                                           |
| 3   | A file that holds only breaks already on screen is loaded                               | A stored value must not block restoring her own backup                                                                              | A file with a stored bad value is accepted. After "Clear all", an account erase or on a new planner there is nothing to compare with, so her own backup with such a value is refused whole                                                  |
| 4   | `checkPrice` refuses `1e3` and `0x10`. The CSV reader keeps reading them as numbers     | A person does not type a price like this. A CSV value in range is valid                                                             | A rare refusal in the form                                                                                                                                                                                                                  |
| 5   | A lower-case currency such as `pln` is refused, not corrected                           | The design says that nothing is rounded silently                                                                                    | She must edit the file                                                                                                                                                                                                                      |
| 6   | An empty price is still 0                                                               | Today's pinned behaviour; the design does not name it                                                                               | An empty field saves a free lesson                                                                                                                                                                                                          |
| 7   | A date that does not exist, such as 2026-02-30, is not refused                          | It is not one of the listed limits                                                                                                  | The move of batch 8.3 fails for that planner and changes nothing. The query below counts such dates                                                                                                                                         |
| 8   | A date that a CSV file lists twice is merged, as before                                 | It never reaches the stored document                                                                                                | None                                                                                                                                                                                                                                        |
| 9   | A group whose currency cannot be formatted gets no payment message, and she is told why | Three tests already pin that the message throws on such a code. A code that can be formatted, such as `pln`, still gets its message | She chooses a currency first                                                                                                                                                                                                                |

## Product risks

| Risk                                           | Likelihood | Impact | Risk level                                                 | Effect on testing                                                                    |
| ---------------------------------------------- | ---------- | ------ | ---------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| R15 (design): a stored value blocks every save | TBD        | TBD    | proposed high in the design; not rated by the owner        | Decision table on stored and new values; one full path in the browser; fault seeding |
| R3: an import loses or corrupts her data       | 2–3        | 3      | high ([testing.md](../../.claude/context/testing.md) §1.8) | A refused file changes nothing; fault seeding                                        |
| R1: the payment message shows a wrong total    | TBD        | TBD    | TBD, treated as medium                                     | The golden message stays green                                                       |

## Entry criteria

- [x] Batch 7.5 is merged (#148), and 7.4 (#149).
- [x] The test basis above is written down.
- [x] This batch can pass its own exit criteria with only what it ships.

## Test conditions

| ID  | Test condition                                                     | Test level                    | Test type             | Technique                       | Coverage items                                                                                                                                                     | File                                          |
| --- | ------------------------------------------------------------------ | ----------------------------- | --------------------- | ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------- |
| C1  | Which numbers are a price                                          | Component testing             | Functional, black-box | 3-value boundary value analysis | -0.01, 0, 0.01, 999,999.99, 1,000,000, 1,000,000.01, 19.99, 19.999, not a number (9)                                                                               | `app/src/limits.test.ts`                      |
| C2  | Which typed texts are a price                                      | Component testing             | Functional, black-box | Equivalence partitioning        | plain, trailing zero, spaces around, no whole part, empty, comma, exponent, hexadecimal, plus sign, letters (10)                                                   | `app/src/limits.test.ts`                      |
| C3  | Currency codes and repeated dates                                  | Component testing             | Functional, black-box | Equivalence partitioning        | `UAH`, `pln`, `US`, `UAHX`, `zł`, empty, absent; no repeat, repeat in the group list, repeat in a month, same date in two groups (11)                              | `app/src/limits.test.ts`                      |
| C4  | A break counts only when it is new                                 | Component testing             | Functional, black-box | Decision table                  | valid; stored and unchanged; stored and group renamed; new; stored once and now twice; changed to another bad value (6)                                            | `app/src/limits.test.ts`                      |
| C5  | What `PUT` accepts                                                 | Component integration testing | Functional, black-box | Decision table                  | first save; unchanged stored break; renamed group; changed bad value; three kinds of new break; default currency; version before; older than that; stale base (11) | `api/documents.test.ts`                       |
| C6  | The app and the server agree                                       | Component integration testing | Functional, black-box | 3-value boundary value analysis | the eight prices of C1 through both (8)                                                                                                                            | `api/documents.test.ts`                       |
| C7  | The release-day count finds each kind of break                     | Component integration testing | Functional, black-box | Equivalence partitioning        | group price, month price, currency, default currency, repeated date, impossible date; nothing to count; text that is not a date (8)                                | `api/limit-count.test.ts`                     |
| C8  | A bad currency code on screen                                      | Component testing             | Functional, black-box | Equivalence partitioning        | valid code, bad codes, the text shown (3)                                                                                                                          | `app/src/format.test.ts`                      |
| C9  | The test route writes a document, and only without a real database | Component testing             | Functional, black-box | Equivalence partitioning        | PGlite, `DATABASE_URL` set (2)                                                                                                                                     | `scripts/test-seed.test.mjs`                  |
| C10 | The group form                                                     | System testing                | Functional, black-box | 3-value boundary value analysis | the eight prices of C1, Enter key, unreadable text (10)                                                                                                            | `e2e/features/group-price-boundaries.spec.ts` |
| C11 | The calendar editor                                                | System testing                | Functional, black-box | Boundary value analysis         | 1,000,000, 1,000,000.01, 19.999, -5, unreadable text, empty (6)                                                                                                    | `e2e/features/pricing-bulk-scope.spec.ts`     |
| C12 | A stored break never blocks her                                    | System testing                | Functional, black-box | Scenario-based testing          | save another group; rename the bad group; change the bad price; a new month from a bad price; a bad currency; a message for a bad currency; a repeated date (7)    | `e2e/features/stored-limit-values.spec.ts`    |
| C13 | Import of a CSV file and of a backup file                          | System testing                | Functional, black-box | Equivalence partitioning        | CSV with a break, backup with a break, file with only stored breaks, her own CSV with a stored bad currency first (4)                                              | `e2e/features/import-limits.spec.ts`          |

## Tasks

- [x] Red: tests C1 to C13, the stubs `shared/limits.ts` and
      `app/src/limits.ts`, and the new pins that replace -5, -100 and 999999999.
- [x] Green: the rules, the forms, the imports, the server check, the test
      route and the rebuilt `api/[...all].js`.
- [x] Records: `data-modeling.md`, `storage-data-contract.md`, `backend.md`,
      `testing.md`, the DEF registry and the plan hub.
- [x] Fault seeding and results.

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

## Acceptance criteria

- [x] **Given** the group form, **when** she types -5 and saves, **then** the
      form stays open and names the group and -5.
- [x] **Given** the group form, **when** she types 19.99 and presses Enter,
      **then** the price is saved.
- [x] **Given** a stored price that breaks a limit, **when** she changes another
      group, **then** the change is saved and the stored price stays.
- [x] **Given** the same group, **when** she changes its price to another bad
      value, **then** the form refuses it.
- [x] **Given** a CSV or backup file with a new bad value, **when** she loads
      it, **then** nothing changes and the message names the group and the value.
- [x] **Given** a request with a new bad value, **when** the server receives it,
      **then** it answers `400` with the group and the value, and writes nothing.

## Exit criteria

- [ ] `format:check`, `lint`, `typecheck`, `typecheck:app`, `typecheck:api`,
      `check:pii`, `test:unit`, `test:e2e` exit 0 in CI.
- [x] Coverage: every coverage item of C1 to C13 has a passing test.
- [x] The TDD log is complete.
- [x] Every new anomaly has a DEF row or an explanation on this page.
- [ ] Before the merge, the release-day count below shows no break.

## Confirmation and regression testing

- Confirmation testing: DEF-044 and DEF-045 get tests in C10, C12 and C13.
- Regression testing: the whole unit and end-to-end suite. The golden payment
  message, the frozen testid contract and the pixel tests must stay green.
- Impact: every save of the planner passes the new server check. Every other
  suite that saves a group covers it.

## Fault seeding

Run on 2026-12-18. Each fault was put in, the tests ran, and the file was
restored.

| Defect put in on purpose                                            | Tests that failed                                                               |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| A limit off by one (`<= 1,000,000` becomes `<`)                     | C1 "1000000 is a price"; C7                                                     |
| The decimals check removed                                          | C1 "19.999", C2, C3, C5 "a new bad month price", C7                             |
| The server compares with nothing, so a stored break blocks any save | C5 "another group changed", "group renamed", default currency, "version before" |
| The server check removed                                            | C5: six refusal cases                                                           |
| Breaks matched by group name only                                   | C4 rule 3; C5 "group renamed"                                                   |
| The version before is not read                                      | C5 "version before"                                                             |
| The import check removed from the app                               | C13: the three refused files                                                    |
| The form checks a price she did not change                          | C12 "the group itself can be renamed"                                           |
| A CSV copies a bad code into the default currency again             | C13 "her own CSV loads"                                                         |
| The server refuses only after it wrote the version                  | C5: the three refused updates, and "version before"                             |

## Release-day count

The planning session runs
[`db/runbooks/count-limit-breaks.sql`](../../db/runbooks/count-limit-breaks.sql)
on production, read only, before the merge. It returns one count per kind of
break and prints no value. Every count must be 0. The last row counts dates that
do not exist, or that are not dates; it is not a limit of this batch, and batch
8.3 needs it (ruling 7).

The query reads `documents` only. The version before a document can still hold a
break that Undo brings back, so batch 8.3 counts again when it moves the data.

For batch 8.3: the limits do not look for one date in two month rows of a group,
or a date outside its month row. The app writes neither.

## Results

On 2026-12-18, on macOS:

- At `0ef1280`, the new end-to-end tests failed because the refusals did not
  exist, the seed route answered 404, and Enter on 19.99 saved nothing
  (DEF-044).
- At `653c1e7`: `test:unit` 919 passed; `test:e2e` 282 passed and
  5 skipped; `format:check`, `lint`, the three typechecks and `check:pii`
  passed. No pixel baseline changed.
- `api/[...all].js` was rebuilt with `npm run build:api`.

The branch was reviewed once on a stronger model. No finding of high severity.
Two findings are fixed (the CSV round trip, and two weaknesses of the count
query), and the refusal tests now check that nothing is written. Those checks
describe behaviour that already held, so they are in the Green commit and are
proven by the last seeded fault. Two findings are recorded as costs of rulings
1 and 3.

Changes to the Red tests in the first Green commit:

- C8 tested `formatCurrency`. Three existing tests pin that it throws on a bad
  code, and that is right for the payment message. So the screen uses a new
  `showCurrency`, and C8 tests it. The C8 tests failed with `not implemented`
  before `showCurrency` was written.
- C12 gained the "message for a bad currency" case, which failed before the
  code.
- `documents-scope.test.ts` counts 9 queries instead of 8: the read of the
  version before. It names `user_id`.
- The price spec is split into accepted and refused loops, because the linter
  does not allow a condition in a test.

## Merge order and dependencies

Depends on 7.4 and 7.5. Deployable: yes. No migration, and no change to what is
stored for a valid value. The server refuses only values that add a break.

The pull request description ends with `Closes #120`.
