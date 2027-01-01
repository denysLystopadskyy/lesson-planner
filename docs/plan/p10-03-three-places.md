# Batch 10.3 — Three places and the Groups page

Phase 10 · [Plan home](README.md) · Prev: 10.2
([#177](https://github.com/denysLystopadskyy/lesson-planner/issues/177)) · Next: 10.4
([#179](https://github.com/denysLystopadskyy/lesson-planner/issues/179)) · Issue:
[#178](https://github.com/denysLystopadskyy/lesson-planner/issues/178)

**This page is written in two parts.** Part A is a rule with no screen. Part B is the screens, and it waits until
batch 10.2 is on `main`. What waits is marked **Part B**.

## Goal

The app has three places: Calendar, Groups and Account. She copies a payment message from a row of Groups. A group is a
page and no dialog. Nothing that she typed is lost when she goes to another place.

## Test basis

- Issue #178, "Done when".
- [The planner around a calendar](../superpowers/specs/2026-12-31-app-redesign-design.md), Parts 1 and 3, without the
  counts.
- The [plan](../superpowers/plans/2026-12-17-lesson-tracking.md), section 10.3, and proposals A and E.
- The approved demo, its moves and its ten calls, below.
- The [group editor](../superpowers/specs/2026-12-31-group-editor-design.md): its fields, its rules and its round do not
  change.
- Call 8 of batch [10.1](p10-01-new-look.md): an amount on a screen starts with the three-letter code.
- The code that exists: `App.tsx`, `GroupModal.tsx`, `GroupSetup.tsx`, `group-steps.ts`, `route.ts`, `useHashRoute.ts`.

## Existing solutions

- **Guides and studies:** [RP-17](../research/rp17-three-places.md).
- **Reused from this repository:** `daysInMonth`, `monthOf`, `isoDate` and `isSupportedYear` (`schedule.ts`),
  `groupsToSetUp` and `nextToSetUp` (`times-draft.ts`), the steps of `group-steps.ts`, the hash routes. Part B takes the numbers
  of a row from the source that the message uses, so that the two cannot differ.
- **No library.** A router would bring little: the app has about ten addresses and a small hook of its own.

## UI research, demo and approval

- **Research:** [RP-17](../research/rp17-three-places.md) and [RP-15](../research/rp15-app-redesign/rp15-app-redesign.md).
- **Demo:** [Three places and Groups](https://claude.ai/artifact/8xec6KFXcG13T2EJfiaiRw) in Claude design. Private to the
  owner, invented data only.
- **The question,** on a question card on 2027-01-01, began: "Do you approve the demo for batch 10.3, Three places and the
  Groups page (https://claude.ai/artifact/8xec6KFXcG13T2EJfiaiRw), with the moves below and the ten calls listed under
  "Approve as shown"?" The whole text, with every move, is in the
  [comment on #178](https://github.com/denysLystopadskyy/lesson-planner/issues/178#issuecomment-8279278693).
- **The options:** "Approve as shown" and "Change something".
- **The owner's answer, word for word:** "Approve as shown"
- **The second question on the card,** word for word: "Has the teacher seen the mock-ups "Lesson Planner redesign flows"
  (https://claude.ai/artifact/PMiGjxzZr22yTcyTSkd27s)? Batch 10.3 moves Copy message to the page Groups, and nobody has
  checked yet that she finds it there."
- **The owner's answer, word for word:** "Yes, she has seen them". The answer has no note about what she said.

**The moves that the card named, on a phone of 375 × 667.** "In the demo" is measured on the demo. "Before" is corrected:
see "Where the card was not exact" below.

| What                                  | Before                                                                           | In the demo                                                                   |
| ------------------------------------- | -------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| The groups and the start card         | On the main page                                                                 | On Groups. Calendar shows only the week list                                  |
| The bar at the bottom                 | None                                                                             | 58 pixels high, from 609                                                      |
| The header                            | About 160 pixels, read from a picture of batch 10.1                              | 81: the title and the saved line                                              |
| The first group                       | 360, with the start card 430 ([10.1](p10-01-new-look.md), "After the phone fix") | 206, with the start card 280                                                  |
| The end of its **Copy message**       | In the dialog of the group                                                       | 326; with the card 400; after an import 416; a refused save 496               |
| Groups in view without a scroll       | Not recorded                                                                     | 3, with the start card 2                                                      |
| A day in the calendar of lesson dates | 34 pixels high, from the styles                                                  | 44                                                                            |
| **Done** in that calendar             | Not measured at 667. At 375 × 812 it needs a scroll                              | At 667 it ends 96 pixels below the top of the bar. At 375 × 812 it is in view |
| Taps for the first and the next group | 3 and 4                                                                          | 3 and 2, if the page opens on the month that she wants                        |

**Where the card was not exact** (found after the answer, 2027-01-01; told to the owner, and a comment on #178):

- "Today, on the main page: 363 (434)". These are the limits of the phone test. The groups stand at 360 (430).
- "**Done** still needs a scroll of about 96 pixels; today it is 208 below the edge". The 208 is from a phone of 375 × 812,
  and it is how much of the whole dialog is below the edge. The 96 is for 375 × 667. The two cannot be compared.

**In the demo, and not named on the card.** They go on the card that compares the real screens with the demo:

- With no groups, Calendar and Groups say "No groups yet" and have the button **Add your first group**.
- The page of a group has no lines Group Name and Currency: the name is the title, and the price has the code.
- **Enter details** opens the people and the times of that one group, and **Save** leads back to Groups.
- `#/setup` opens Groups when no group needs details (only in RP-17).
- On a laptop too, **+ Add Group** leaves the header for Groups. The words of the three places there are 40 pixels high.

The demo cannot show the browser's Back or an old link, so the owner approved call 8 in words only.

**The ten approved calls.** The batch session proposed them, because the design note is silent there.

1. "Last ten days" starts on day 19, 20, 21 or 22 (months of 28 to 31 days).
2. A month with no lessons shows **Edit Schedule** in place of **Copy message**.
3. The message step names the group and the month.
4. "Copy Payment Message" becomes "Copy message". "Monthly Overrides & Schedule" becomes "Months", newest first.
5. Edit, dates, Add Group and the round are pages. **Save**, **Done** and **Cancel** lead back to where she started.
6. Leaving with something not saved asks first. **Keep editing** keeps it all.
7. **Delete Group** asks in the app, not in the browser's box.
8. A link to a deleted group opens Groups. Other old links keep working.
9. The bar is paper, with a sign for each place and a green line over the current one.
10. The phone test will hold the first group on Groups at 206 (280 with the card) and its **Copy message** above the bar.

## Product risks

| Risk                                                                      | Likelihood | Impact | Risk level | Effect on testing                                                        |
| ------------------------------------------------------------------------- | ---------- | ------ | ---------- | ------------------------------------------------------------------------ |
| The payment message changes                                               | 1          | 3      | 3 medium   | The golden messages stay as they are, now copied from a row (C9)         |
| She copies the message of the wrong month or group                        | 2          | 3      | 6 high     | 3-value boundaries of every month length (C1); the step names both (C10) |
| What she typed is lost on the way to another place                        | 2          | 3      | 6 high     | Every editor × every way out, with the browser's Back (C7)               |
| A load from another device replaces an open editor, now that it is a page | 2          | 3      | 6 high     | The guard `setEditing` for each page that edits (C8)                     |
| She does not find **Copy message**                                        | 2          | 2      | 4 medium   | The teacher saw the mock-ups; the owner's release steps                  |
| The bar hides a control on a phone                                        | 2          | 2      | 4 medium   | Measurements at 375 × 667 (C13), focus with the keyboard (C14)           |

The numbers are the builder's; the owner has not rated them.

## Entry criteria

- [x] Part A: the owner approved the demo. The test basis is written down.
- [x] Part B: the owner approved the demo before any screen code.
- [x] Part B: the teacher has seen the redesign mock-ups (the owner, 2027-01-01).
- [ ] Part B: batch 10.2 (#177) is merged.
- [x] This batch can pass its own exit criteria with only what it ships.

## Test conditions

The pages that edit are: the editor of a group, its lesson dates, the steps of Add Group, and the round.

| ID  | Test condition                                                                   | Test level        | Test type                      | Technique                                          | Coverage items                                                                                                                                                                                      | File                                       |
| --- | -------------------------------------------------------------------------------- | ----------------- | ------------------------------ | -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| C1  | The month that Groups opens on                                                   | Component testing | Functional, black-box          | Boundary value analysis, 3-value                   | 21: for 28, 29, 30 and 31 days the day before, on and after the boundary and the last day (16); the first of a month (2); December into January (3)                                                 | `app/src/message-month.test.ts`            |
| C2  | The arrows beside the month                                                      | Component testing | Functional, black-box          | Boundary value analysis, 2-value                   | 8: inside a year (2); over the end of a year (2); the first and last month of the years 2000 to 2100 and their neighbours (4)                                                                       | `app/src/message-month.test.ts`            |
| C3  | The small words under the month                                                  | Component testing | Functional, black-box          | Equivalence partitioning                           | 8: this, next, last, next and last over a year, two months away on both sides, the same month of another year                                                                                       | `app/src/message-month.test.ts`            |
| C4  | **Part B.** What an address means                                                | Component testing | Functional, black-box          | Equivalence partitioning                           | 13: each address of the table in RP-17, a number in place of an id, and nonsense                                                                                                                    | `app/src/route.test.ts`                    |
| C5  | **Part B.** The three places, with a tap and with Back                           | System testing    | Functional, black-box          | State transition testing, 0-switch and round trips | 9: the 6 ways between two places; a second tap on Groups from the page of a group; Back to the place before; Back from a group to its row                                                           | `e2e/features/places.spec.ts`              |
| C6  | **Part B.** Old links as the first page of a visit                               | System testing    | Functional, black-box          | Equivalence partitioning                           | 7: a week, a group, a group that is gone, a number, the round, the round with nothing to do, Account. Each with its way back                                                                        | `e2e/features/places.spec.ts`              |
| C7  | **Part B.** What she typed is not lost                                           | System testing    | Functional, black-box          | Decision table testing                             | 20: 4 pages that edit × (another place, Back) × (**Keep editing**, **Discard**) = 16; nothing typed on each page: no question = 4                                                                   | `e2e/features/places.spec.ts`              |
| C8  | **Part B.** No load replaces a page that edits                                   | System testing    | Functional, black-box          | State transition testing                           | 5: a load during each of the 4 pages that edit waits; a load on the page of a group with no editor is drawn                                                                                         | `e2e/features/places.spec.ts`              |
| C9  | **Part B.** **Copy message** from Groups; the message stays byte for byte        | System testing    | Functional, black-box          | Scenario-based testing                             | 5: 3 taps for the first and 2 for the next; the golden messages; the other month; **Cancel**; a copy that fails                                                                                     | `e2e/features/groups-page.spec.ts`         |
| C10 | **Part B.** What a row shows                                                     | System testing    | Functional, black-box          | Decision table testing                             | 8: details complete or missing × lessons or none in the month (4); a price set for the month; a third currency with the code first; the step names group and month; order of the list               | `e2e/features/groups-page.spec.ts`         |
| C11 | **Part B.** The start card, **Enter details** and the round on Groups            | System testing    | Functional, black-box          | State transition testing                           | 6: **Start**; **Save and next**; **Skip**; the last one leads to Groups; **Enter details** and back; the card goes at 0                                                                             | `e2e/features/group-setup.spec.ts`         |
| C12 | **Part B.** The save status, the conflict dialog and the undo on every page      | System testing    | Functional, black-box          | Combinatorial testing, every pair                  | 20: 5 states (saved, refused, sign in, conflict, undo after an import) × 4 pages (Calendar, Groups, a group, Account)                                                                               | `e2e/features/places.spec.ts`              |
| C13 | **Part B.** On a phone the first row and its **Copy message** are in view        | System testing    | Non-functional (visual layout) | Boundary value analysis                            | 4 at 375 × 667: the first row at 206 or higher; with the start card at 280 or higher; **Copy message** above the bar after an import; after a refused save                                          | `e2e/features/look-of-controls.spec.ts`    |
| C14 | **Part B.** Sizes, names and focus on every new page                             | System testing    | Non-functional (accessibility) | Checklist-based testing                            | The checklists of `look-of-controls.spec.ts` and `a11y.spec.ts` for Groups, a group, its editor, its dates, the round and Add Group; the days of the calendar at 44; the bar never covers the focus | `look-of-controls.spec.ts`, `a11y.spec.ts` |
| C15 | **Part B.** No groups yet, on Calendar and on Groups; a long name; twelve groups | System testing    | Functional, black-box          | Equivalence partitioning                           | 5: 2 empty pages with **Add your first group**; a long name in a row and on its page; twelve groups                                                                                                 | `e2e/features/groups-page.spec.ts`         |
| C16 | **Part B.** **Delete Group** asks in the app                                     | System testing    | Functional, black-box          | State transition testing                           | 3: **Keep the group**, **Delete group**, Escape                                                                                                                                                     | `e2e/features/groups-page.spec.ts`         |

Part A has 37 coverage items. The counts of Part B are checked again when its tests are written.

**C13 replaces a test of batch 10.1.** That test holds the first group on the main page at 363, and at 434 with the start
card. The groups leave that page, so it has no test object any more. The owner approved the new limits with call 10.

## Tasks

- [x] Research, demo, approval, and the word that the teacher has seen the mock-ups.
- [x] Part A. Red and Green: the month of Groups.
- [ ] Part B, after 10.2: take `main` in with a merge. The addresses (C4). The bar. Groups. The page of a group. The pages
      that edit. The questions.
- [ ] Part B: compare each screen with the demo at 375 × 667, 375 × 812 and 1280 × 720. A difference goes to the owner on a
      card.
- [ ] Part B: the pictures for macOS, and for Linux after the owner's yes.
- [ ] Part B: the records: `ui-design.md`, `state-management.md`, `testing.md`, the research index, the hub, the plan block.

## TDD log

| Step  | Commit    | Command                                        | Result                                    |
| ----- | --------- | ---------------------------------------------- | ----------------------------------------- |
| Red   | `36d91ed` | `npx vitest run app/src/message-month.test.ts` | fails with: `not implemented` (37 failed) |
| Green | `6ca3fc0` | `npx vitest run app/src/message-month.test.ts` | passes (37)                               |

**Do not rebase this branch.** Take `main` in with a merge, or the commit names above change.

## Acceptance criteria

- [ ] **Given** the app is open on Calendar **When** she taps Groups, **Copy message** and **Copy & Close** **Then** the
      message of the first group is copied, and the next one needs two taps. (C9)
- [ ] **Given** it is the 21st of June **When** she opens Groups **Then** it shows July and says "next month". (C1, C3)
- [ ] **Given** she changed a group and did not save **When** she taps Calendar **Then** the app asks, and **Keep editing**
      shows everything that she typed. (C7)
- [ ] **Given** a saved link to a group **When** she opens it **Then** the page of that group opens, and **All groups** leads
      to Groups. (C6)
- [ ] **Given** a save was refused **When** she goes to any place **Then** the page says that it is not saved. (C12)
- [ ] **Given** a phone of 375 × 667 **When** she opens Groups **Then** the first **Copy message** is in view. (C13)

## Exit criteria

- [ ] `format:check`, `lint`, `typecheck`, `typecheck:app`, `typecheck:api`, `check:pii`, `test:unit`, `test:e2e` exit 0
      in CI.
- [ ] Coverage: _with Part B_.
- [ ] The TDD log is complete.
- [ ] Every new anomaly has a DEF row or an explanation on this page.
- [ ] Each real screen was compared with the demo at the three sizes.
- [ ] Counts: `test:unit` _with Part B_, `test:e2e` _with Part B_.

## Confirmation and regression testing

**Part A** changes no file that exists. **Part B** changes the way to almost every screen, so the page objects and the tasks
of the whole `e2e` suite change with it: each test that opens a group goes through Groups. The assertions about stored data
and about the payment message must stay as they are. A changed assertion is named here with its reason.

## Fault seeding

| Defect put in on purpose                  | Result       |
| ----------------------------------------- | ------------ |
| The last nine days in place of ten        | 5 tests fail |
| The last eleven days                      | 5 tests fail |
| Day 21 in every month                     | 5 tests fail |
| No limit at the years 2000 and 2100       | 2 tests fail |
| "last month" compares with the next month | 2 tests fail |

## Results

**Part A, 2027-01-01:** `npx vitest run app/src/message-month.test.ts`, 37 passed.

**The demo, 2027-01-01:** its source was clicked through by a script at 375 × 667 and 1280 × 720, with no failure: the first
message in 3 taps and the next in 2, the round, both questions, a new group, the undo on every place. These were local
renders of the files of the demo. Nobody looked at the canvas itself: the browser of the session was not signed in.

## Merge order and dependencies

Depends on 10.2. Deployable: _with Part B_.

The pull request description has the line `Closes #178`.
