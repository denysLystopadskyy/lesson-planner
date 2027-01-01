# Batch 8.9a — The amounts of any period: rules, no screen

Phase 8 · [Plan home](README.md) · Prev: [8.8a](p8-08a-lesson-rules.md) · Next: 10.4
([#179](https://github.com/denysLystopadskyy/lesson-planner/issues/179)), the first screen that
shows an amount; "Given" is shown from 8.9b
([#180](https://github.com/denysLystopadskyy/lesson-planner/issues/180)) · Issue:
[#127](https://github.com/denysLystopadskyy/lesson-planner/issues/127)

**Merged** on 2027-01-01 at 00:53 UTC in
[#186](https://github.com/denysLystopadskyy/lesson-planner/pull/186) as squash commit
`ae06422`. **Closed** the same day: live since 00:55 UTC. It has no release steps for the
owner, because no screen uses the module. Shortened on 2027-01-01. Full text:
`ae06422:docs/plan/p8-09a-amounts.md`.

## Goal

Pure rules give the money of a day, a week or a month, for each currency: "Given" and "If every
lesson is given". The teacher sees no difference, because nothing calls the rules yet.

## What landed

- `shared/planner/amounts.ts`: `periodOf(kind, on)` and `amountsOf({ groups, lessons }, period)`.
  Nothing in the app or the server imports it. The plan's block
  "Names that several batches share" holds the types.
- Data rules DM-37 to DM-39 in [data-modeling.md](../../.claude/context/data-modeling.md).
- **The caller brings the time zone.** For the period of today, the caller writes
  `periodOf(kind, todayIn(now, planner.timeZone))`.
- **"End passed" changes no amount.** The redesign counts planned lessons "past or future",
  so `amountsOf` takes no moment at all.

## The rules and their sources

From the [redesign](../superpowers/specs/2026-12-31-app-redesign-design.md) and the
[design of 2026-12-17](../superpowers/specs/2026-12-17-lessons-and-week-view-design.md).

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

## Test conditions

All in `app/src/amounts.test.ts`, component testing. 118 coverage items, all covered. The full
text holds the techniques.

| ID  | Test condition                                           | Items |
| --- | -------------------------------------------------------- | ----- |
| C1  | Which lesson counts, and how                             | 50    |
| C2  | The value of one lesson                                  | 7     |
| C3  | Currencies are never added                               | 4     |
| C4  | Groups with no number of people are reported, never as 1 | 4     |
| C5  | Only the lessons of the groups that are passed           | 1     |
| C6  | The ends of a day, a week and a month                    | 32    |
| C7  | The period of today in the time zone of the account      | 18    |
| C8  | The sums                                                 | 2     |

## Fault seeding

The builder put in 29 faults, each alone, and all were caught. An independent reviewer then
changed the rules by hand 47 times: the tests caught 42. The other 5 came from three gaps in
the tests (given lessons in two currencies, a price with a fraction, "past or future" across
days). New test cases close them (`95a219b`: 114 tests before, 119 after), and each of the five
is now killed. The module did not change after the review.

## Checks and reviews

- `checks` and `tdd-evidence` passed on head `4410285` (run 53062841284). The review of
  `4410285` found no blocker. CI was green on `10fcc24`, the head that was merged
  ([issue #127](https://github.com/denysLystopadskyy/lesson-planner/issues/127)).
- `test:unit` 2506 passed, 12 skipped; `test:e2e` 398 passed, 12 skipped.
- After the merge Vercel deployed the commit within two minutes.
- **Not verified:** nobody has seen these figures on a screen. That comes with 10.4 and 8.9b.
  Node ran the tests; no browser has run the module.

## What later batches must know

- **This module trusts the check of a closed lesson.** A completed lesson with `earned: null` would be worth 0, and
  nothing would report it. `lessonRuleProblem` (`changes.ts`) and the database check refuse such a lesson.
- **Nothing here gives the value of one lesson.** The lesson panel of 10.4 and 8.8b shows price × people. The batch that
  first needs it must export it from `amounts.ts` and make `amountsOf` use it, so that the choice of DM-38 has one copy.
- **`Period.last` belongs to the period.** A calendar library may give a range whose end does not. So 10.4 takes its
  periods from `periodOf`, never from the range of the library.

Both notes on the value of a lesson and the end of a period are also a comment on
[issue #179](https://github.com/denysLystopadskyy/lesson-planner/issues/179).

## Still open

- **10.4:** find the period of today with `todayIn(now, planner.timeZone)`, never with the date of the device, and test
  that on the screen. Leave a hidden group out of `groups`. Remove `mondayOf` and `addDays` from `app/src/week.ts` when the week
  list goes, with the test that compares them.
- **8.8b:** "Has this lesson ended?" for the line "1 lesson to confirm".
- **Three comments name the old batch.** `shared/planner/types.ts` (`OpenRequest`) and `db/schema.ts` say that 8.9 sets
  the start of confirming, and `app/src/lesson-times.ts` says that 8.9 asks whether a lesson has ended. Both moved to
  8.8b, which can correct them.

**The way back:** `git revert` of #186; nothing is stored.

## TDD log

| Step  | Commit    | Command                                  | Result                                                                                                                                     |
| ----- | --------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Red   | `1c29ac0` | `npx vitest run app/src/amounts.test.ts` | fails with: `not implemented` (113 failed; the one that passes counts the cells of the table)                                              |
| Green | `d9d5262` | `npx vitest run app/src/amounts.test.ts` | passes (114)                                                                                                                               |
| Test  | `95a219b` | `npx vitest run app/src/amounts.test.ts` | Fix round 1, characterization of rules that were right already. Passes at once (119); each new test kills its own mutant ("Fault seeding") |
