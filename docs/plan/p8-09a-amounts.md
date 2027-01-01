# Batch 8.9a — The amounts of any period: rules, no screen

Phase 8 · [Plan home](README.md) · Prev: [8.8a](p8-08a-lesson-rules.md) · Next: 10.4
([#179](https://github.com/denysLystopadskyy/lesson-planner/issues/179)), the first screen that
shows an amount; "Given" is shown from 8.9b
([#180](https://github.com/denysLystopadskyy/lesson-planner/issues/180)) · Issue:
[#127](https://github.com/denysLystopadskyy/lesson-planner/issues/127)

## Goal

Pure rules give the money of a day, a week or a month, for each currency: "Given" and "If every
lesson is given". The teacher sees no difference, because nothing calls the rules yet.

## Test basis

- Issue #127, "Done when".
- **The redesign:** [The planner around a calendar](../superpowers/specs/2026-12-31-app-redesign-design.md),
  Part 2, "The money": the two figures, the two lines under them, and the days of another month.
- **The rules of each lesson:** [Lessons and week view](../superpowers/specs/2026-12-17-lessons-and-week-view-design.md),
  "The amounts" and "The life of a lesson". The redesign keeps them ("The rules for each lesson stay").
- The [plan](../superpowers/plans/2026-12-17-lesson-tracking.md): section 8.9a and Review Focus 5.
- [data-modeling.md](../../.claude/context/data-modeling.md): DM-4, DM-5, DM-13, DM-14, DM-15, DM-30 and
  DM-35.

The specs answer every question of this batch, so the owner was not asked.

## Existing solutions

- **Money as whole minor units in a plain `number`.** [Dinero.js](https://www.dinerojs.com/core-concepts/amount)
  does the same, and advises `bigint` only for numbers
  [beyond the limit of `number`](https://www.dinerojs.com/guides/precision-and-large-numbers). That limit is
  [9,007,199,254,740,991](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Number/MAX_SAFE_INTEGER).
  The dearest lesson is 100,000,000 × 500 = 50,000,000,000 minor units, so a sum is exact up to about 180,000 such
  lessons. No library and no `bigint` is needed.
- **Reused from this repository:** `monthPriceMinor` (`shared/planner/lesson-life.ts`) for the price of a month, and
  `todayIn` (`shared/planner/clock.ts`) for the date of the account.
- **Not reused: `isCharged`** (`app/src/message.ts`). It answers another question. A postponed lesson is charged in
  the payment message, but it counts 0 in both figures. Also, `shared/` cannot import from the app.
- **Written again: the Monday of a week.** `mondayOf` and `addDays` are in `app/src/week.ts`, which this batch must not
  change. A test compares both for every day of two years. Batch 10.4 replaces the week list and can remove the old ones.

## Design

`shared/planner/amounts.ts`:

```ts
type PeriodKind = "day" | "week" | "month";
type Period = { first: DateKey; last: DateKey }; // both days belong to it
type Amounts = {
  givenMinor: number; // "Given"
  givenNotHeldMinor: number; // the part of "Given" from lessons that did not take place
  ifAllGivenMinor: number; // "If every lesson is given"; "Given" is in it
};
type PeriodAmounts = {
  byCurrency: Record<string, Amounts>;
  groupsWithoutNumber: Id[];
};
const periodOf: (kind: PeriodKind, on: DateKey) => Period;
const amountsOf: (
  planner: { groups; lessons },
  period: Period,
) => PeriodAmounts;
```

**The caller brings the time zone.** `amounts.ts` never gets one. For the period of today, the caller writes
`periodOf(kind, todayIn(now, planner.timeZone))`. So "in the time zone of the account" holds only when the screen does
that. C7 tests the two functions together.

| Rule                                                                                                                                       | Source                                                                                                                                    |
| ------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------- |
| "Given" is every completed lesson, and every one that the participants cancelled late                                                      | The redesign, Part 2, the table of the two figures                                                                                        |
| "If every lesson is given" is "Given" plus every planned lesson of the period, past or future                                              | The same table                                                                                                                            |
| A lesson cancelled in time, postponed or moved counts 0. The new lesson of a move counts on its own date                                   | Design of 2026-12-17, "The amounts": the row "Not counted", and the line on a moved lesson                                                |
| A given lesson is worth what was saved on it: price × people, in the saved currency                                                        | The same table ("saved at that time"), DM-5. `close` in `lesson-life.ts` saves it for both steps                                          |
| A planned lesson is worth the price × the people of the group **now**, in the currency of the group now                                    | The same table, the row "To confirm"                                                                                                      |
| Its price is the price of the month it is **charged** in, not of the month of its date                                                     | The same section: "The price is the price of the month the lesson is charged in". DM-35                                                   |
| A group with no number of people gives no amount for its planned lessons, and is reported                                                  | The same section: "never read as 1". The redesign: the two lines "stay when they apply"                                                   |
| A lesson belongs to a period by its own stored date. Nothing is converted                                                                  | The redesign: "A lesson belongs to the period by its own date", "A lesson is drawn at its own stored date and time; nothing is converted" |
| The time zone of the account says which day is today, and so which period she sees first                                                   | The redesign: "All dates follow the time zone of the account"                                                                             |
| Days of another month that the month view draws do not count                                                                               | The redesign, Part 2                                                                                                                      |
| Amounts of two currencies are never added. After a change of currency the given lessons keep the old one, and the period shows both totals | DM-14; Review Focus 5 of the plan                                                                                                         |

**What `earned` holds** (read in `lesson-life.ts`, `close`): after **It was given** and after a late cancellation the
same three values, the price of the charged month, the people and the currency. A group with no number of people gets
neither step (`no-participants`), so its lessons stay planned. The server and the database refuse a closed lesson without
`earned` (`lessonRuleProblem` in `changes.ts`), and `earned` on any other lesson. So the rules read `earned` itself.

### "End passed" changes no amount

The plan lists the factor "end passed". It comes from the three amounts of 2026-12-17, where it parted "To confirm" from
"Still planned". The redesign counts planned lessons "past or future". So `amountsOf` takes no moment at all. The factor
stays in the decision table C1, with the clock of the machine one minute before and one minute after the end of the
lesson. Two more tests put the clock a week before and a week after it. A rule that reads the clock fails there.

"Has this lesson ended?" is still needed for the line "1 lesson to confirm". That line has no amount, counts lessons
outside the period too, and belongs to 8.8b.

### The builder's calls

The owner can change each of them.

1. **`groupsWithoutNumber` names a group only when one of its planned lessons is in the period.** Only then is the figure
   on screen too low. The specs say "when they apply" and no more. The screen can find every group with no number in
   `groups`.
2. **Only the lessons of the groups that are passed count.** So 10.4 hides a group by leaving it out of `groups`, and its
   given lessons go too.
3. **A currency is there when a lesson in it counts, also at price 0.** A period with no counted lesson has no currency.
   The order of the currencies is not promised; the screen sorts them.
4. **The names end in `Minor`,** as `priceMinor` does, because a screen must divide by 100.

## UI research, demo and approval

No UI change.

## Product risks

| Risk                                                                                  | Likelihood | Impact | Risk level | Effect on testing                                                                           |
| ------------------------------------------------------------------------------------- | ---------- | ------ | ---------- | ------------------------------------------------------------------------------------------- |
| R9 of the design of 2026-12-17: a total is wrong, or is not complete and says nothing | 2          | 3      | 6 high     | The full decision table, 3-value boundary values, fault seeding                             |
| R12 of the same design: a lesson counts in the wrong period                           | 2          | 3      | 6 high     | Both ends of a day, a week and a month; the turn of the year; both clock changes; far zones |
| R1: the payment message changes                                                       | 1          | 3      | 3 medium   | Nothing calls the new module; the golden messages stay as they are                          |

The design proposes R9 and R12 as high. The numbers are the builder's; the owner has not rated them.

## Entry criteria

- [x] Batch 8.8a is merged (`efc6240`, #183).
- [x] The test basis above is written down.
- [x] This batch can pass its own exit criteria with only what it ships.

## Test conditions

| ID  | Test condition                                           | Test level        | Test type             | Technique                                    | Coverage items                                                                                                         | File                      |
| --- | -------------------------------------------------------- | ----------------- | --------------------- | -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| C1  | Which lesson counts, and how                             | Component testing | Functional, black-box | Decision table testing                       | 50: 6 states × end passed × in the period × number of people known; the clock a week before and a week after           | `app/src/amounts.test.ts` |
| C2  | The value of one lesson                                  | Component testing | Functional, black-box | Decision table testing                       | 7: 4 × 500 is 2,000; saved values; values of now; the charged month; price 0; cents of a given and of a planned lesson | `app/src/amounts.test.ts` |
| C3  | Currencies are never added                               | Component testing | Functional, black-box | Decision table testing                       | 4: two groups, one currency; two currencies, planned and given; one group that changed its currency (Review Focus 5)   | `app/src/amounts.test.ts` |
| C4  | Groups with no number of people are reported, never as 1 | Component testing | Functional, black-box | Equivalence partitioning                     | 4: once; in the order of the groups; not when nothing is missing; beside a given lesson                                | `app/src/amounts.test.ts` |
| C5  | Only the lessons of the groups that are passed           | Component testing | Functional, black-box | Equivalence partitioning                     | 1                                                                                                                      | `app/src/amounts.test.ts` |
| C6  | The ends of a day, a week and a month                    | Component testing | Functional, black-box | Boundary value analysis, 3-value             | 32: 16 periods, 15 lessons at the ends, and the same weeks as `week.ts`                                                | `app/src/amounts.test.ts` |
| C7  | The period of today in the time zone of the account      | Component testing | Functional, black-box | Boundary value analysis                      | 18: 14 moments in Warsaw, Los Angeles and Kiritimati; 3 device zones; a lesson made in another zone                    | `app/src/amounts.test.ts` |
| C8  | The sums                                                 | Component testing | Functional, black-box | Boundary value analysis, metamorphic testing | 2: above 2.1 billion minor units; the days of a month give the same total as the month                                 | `app/src/amounts.test.ts` |

118 coverage items. "Currency" is a factor of its own in C3, and not a fifth factor of C1, because it does not decide
whether a lesson counts.

## Tasks

- [x] Red: the stub and the tests.
- [x] Green: the rules.
- [x] Fault seeding.
- [x] Records: the plan block, the hub, data-modeling.md.

## TDD log

| Step  | Commit    | Command                                  | Result                                                                                                                                     |
| ----- | --------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Red   | `1c29ac0` | `npx vitest run app/src/amounts.test.ts` | fails with: `not implemented` (113 failed; the one that passes counts the cells of the table)                                              |
| Green | `d9d5262` | `npx vitest run app/src/amounts.test.ts` | passes (114)                                                                                                                               |
| Test  | `95a219b` | `npx vitest run app/src/amounts.test.ts` | Fix round 1, characterization of rules that were right already. Passes at once (119); each new test kills its own mutant ("Fault seeding") |

## Acceptance criteria

The four lines of issue #127. No screen shows them yet, so they are met here at component level.

- [x] **Given** a group of four people at 500 **When** one lesson is completed **Then** "Given" is 2,000. (C2)
- [x] **Given** a group with no number of people **When** it has a planned lesson in the period **Then** the group is
      reported, and the lesson is in no amount. (C1, C4)
- [x] **Given** a lesson that the participants cancelled late **When** the period is added up **Then** it is in "Given",
      and in the part that did not take place. (C1)
- [x] **Given** lessons at both ends of a day, a week and a month **When** the period is added up **Then** only those
      whose own date is in it count, in the time zone of the account. (C6, C7)
- [x] **Given** lessons in two currencies **When** the period is added up **Then** each currency has its own amounts. (C3)

## Exit criteria

- [x] `format:check`, `lint`, `typecheck`, `typecheck:app`, `typecheck:api`, `check:pii`, `test:unit`, `test:e2e` exit 0
      in CI.
- [x] Coverage: 118 / 118 coverage items.
- [x] The TDD log is complete.
- [x] Every new anomaly has a DEF row or an explanation on this page. None was found.
- [x] The whole suite passes with no other change, and the payment message stays the same byte for byte: nothing imports
      the new module.
- [x] Counts: `test:unit` 2506 passed, 12 skipped (119 new). `test:e2e` 398 passed, 12 skipped, as before.

## Confirmation and regression testing

No defect is fixed here. **Impact analysis:** only the test imports `shared/planner/amounts.ts`, so the app and the
built API entry are the same as before. The full suites run as regression testing, with the golden payment messages.

## Fault seeding

29 faults, each put in alone. All were caught.

| Defects put in on purpose                                                                                                                                                                                                                                                                                   | Caught by    |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| **The period, 9 faults:** the first day left out; the last day left out; the charged month decides; the week starts on Sunday; the week has six days; every month has 31 days; the dates in the zone of the device; the weekday in the zone of the device; given lessons of a group that is not there count | C2, C5 to C7 |
| **The value, 7 faults:** the price of the month of the date; the price of the group and not of the month; a given lesson at the price and people of now; a given lesson in the currency of now; one total for all currencies; 32 bits for given and for planned lessons                                     | C2, C3, C8   |
| **Which lesson counts, 9 faults:** late cancelled not in "Given"; completed counted as not held; the late part not named; "Given" missing in the second figure; postponed, moved or cancelled in time counted as planned; only planned lessons that have ended; only those that have not                    | C1           |
| **No number of people, 4 faults:** counted as 1; not reported; every such group reported; the order of the lessons                                                                                                                                                                                          | C1, C4       |

**Fix round 1.** The independent review ran 47 mutants: 42 were killed and 5 survived. After the new tests, each of the five was
put in again, alone, and all are **killed**, each by the one test that was written for it:

| Survivor of the review                                            | Killed by                                                     |
| ----------------------------------------------------------------- | ------------------------------------------------------------- |
| All given money goes under the currency of the first given lesson | C3 "keeps given lessons in two currencies apart"              |
| The given currency is always UAH                                  | the same test                                                 |
| A given lesson at a price rounded to whole currency units         | C2 "keeps the cents of a given lesson"                        |
| A planned lesson at a price rounded to whole currency units       | C2 "keeps the cents of a planned lesson"                      |
| Planned lessons on days before today are dropped                  | C1 "counts a planned lesson the same a week after the lesson" |

Before this round the fault "one total for all currencies" was caught for planned lessons, and for given beside planned
ones, but no test had given lessons in two currencies.

## Results

- `checks` and `tdd-evidence` passed on head `4410285` (run 53062841284, 2027-01-01).
- **Review** of `4410285`, by an independent reader who ran the code: no blocker; every rule is right against its source.
  Fix round 1 changed tests and records only. `shared/planner/amounts.ts` is the file that was reviewed.
- **Not verified:** nobody has seen these figures on a screen. That comes with 10.4 and 8.9b. Node ran the tests; no
  browser has run the module.

## What later batches must know

- **This module trusts the check of a closed lesson.** A completed lesson with `earned: null` would be worth 0, and
  nothing would report it. `lessonRuleProblem` (`changes.ts`) and the database check refuse such a lesson.
- **Nothing here gives the value of one lesson.** The lesson panel of 10.4 and 8.8b shows price × people. The batch that
  first needs it must export it from `amounts.ts` and make `amountsOf` use it, so that the choice of DM-38 has one copy.
- **`Period.last` belongs to the period.** A calendar library may give a range whose end does not. So 10.4 takes its
  periods from `periodOf`, never from the range of the library.

## Still open

- **10.4:** find the period of today with `todayIn(now, planner.timeZone)`, never with the date of the device, and test
  that on the screen. Leave a hidden group out of `groups`. Remove `mondayOf` and `addDays` from `app/src/week.ts` when the week
  list goes, with the test that compares them.
- **8.8b:** "Has this lesson ended?" for the line "1 lesson to confirm".
- **Three comments name the old batch.** `shared/planner/types.ts` (`OpenRequest`) and `db/schema.ts` say that 8.9 sets
  the start of confirming, and `app/src/lesson-times.ts` says that 8.9 asks whether a lesson has ended. Both moved to
  8.8b, which can correct them.

## Merge order and dependencies

Depends on 8.8a. Deployable: yes. The live app does not load the new module. **The way back:** `git revert`; nothing is
stored.
