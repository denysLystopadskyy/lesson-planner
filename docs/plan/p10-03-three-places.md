# Batch 10.3 — Three places and the Groups page

Phase 10 · [Plan home](README.md) · Prev: 10.2
([#177](https://github.com/denysLystopadskyy/lesson-planner/issues/177)) · Next: 10.4
([#179](https://github.com/denysLystopadskyy/lesson-planner/issues/179)) · Issue:
[#178](https://github.com/denysLystopadskyy/lesson-planner/issues/178)

**Status: merged and live, not closed.** Merged on 2027-01-02 at 09:24:21 UTC in
[#193](https://github.com/denysLystopadskyy/lesson-planner/pull/193) as squash commit `a52ba4c`, at head `cc68291`; the
live site showed it at 09:25:58 UTC. **Owed:** the owner's release steps R1 to R7 are not done. The merge closed
[#178](https://github.com/denysLystopadskyy/lesson-planner/issues/178) itself (`Closes #178`), so the state of the issue
does not show that they are owed. Found and not fixed by the last check: DEF-095 to DEF-098
([below](#the-check-of-fix-round-2-and-the-merge)).

**Part A** is a rule with no screen, and was written before batch 10.2 was on `main`. **Part B** is the screens.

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
- The code that existed: `App.tsx`, `GroupModal.tsx`, `GroupSetup.tsx`, `group-steps.ts`, `route.ts`, `useHashRoute.ts`.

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

### How the app works where the demo says nothing

Decided by the batch session while it built the screens. The card with the real screens named them, except the last
two.

- **Each page that edits has an address of its own:** `#/group/<id>/edit`, `/details`, `/dates`, `/dates/<month>`. So the
  browser's Back leads from the form of a group to the page of the group.
- **Adding the first group from Calendar leads back to Calendar** (call 5, "back to where she started"). The demo always
  led to Groups.
- **Cancel asks too,** when something was typed (call 6). Until now it dropped the text with no question.
- **A group opens with its name only.** A tap beside the name did open the card before; a row now has up to three buttons.
- **The month that she chose stays** while she looks at a group, and while she edits the text of a message. From another
  place Groups opens on the month of the day again.
- **Groups starts at the row that she left,** with the focus on it. Every other page starts at its top.
- **A payment message under review holds a load back.** This closes DEF-067.
- **A screen always shows the three letters of a currency** (call 8 of 10.1): also EUR, which was "€". The message does not
  change.
- **Enter details** is only for the groups that the start card counts. An old group says what is missing, in grey, and has no
  button (the owner, 2026-12-31: "Ignore old groups").
- The page asks the browser for the whole screen (`viewport-fit=cover`) and keeps the bar above the line at the foot of a
  phone. Nobody tried it on a real phone.

**A known state, the same as on `main`:** a lesson in a month that has no price row shows "No lessons yet", and there is no
message for it. **Done** always writes that row, so the app itself does not make such a month. The screens of 8.8b end it:
they make the message from the lessons.

**The first known point of batch 10.2 still holds** (DEF-086). When another device deletes the group of a message while she
edits the text, **Back to the message** stays. It now leads to Groups, and no message opens.

### The real screens, approved

On 2027-01-01 the owner got seven pictures, the demo beside the real app, phones at full size, and one question card.

- **The question** began: "Batch 10.3, Three places and Groups: the real screens are built. Seven pictures, demo beside real
  app, are in this chat (files 1 to 7). Do you approve the real screens, with the numbers and differences below and the
  behaviours listed under "Approve the real screens"?" It named the numbers and the differences of "Results" below, the four
  points "In the demo, and not named on the card", and nine behaviours: those above about Back, the first group, **Cancel**, the
  name, the month, the row, an open message and EUR, and the link of the setup.
- **The options:** "Approve the real screens" and "Change something".
- **The owner's answer, word for word:** "Approve the real screens"
- **The second question** began: "May I push the branch of batch 10.3 and start the GitHub workflow "Baselines" for it?" **The
  owner's answer, word for word:** "Yes, run it"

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
- [x] Part B: batch 10.2 (#177) is merged (`fd944b4`).
- [x] This batch can pass its own exit criteria with only what it ships.

## Test conditions

The five pages that edit are: the form of a group, its lesson dates, its details, Add Group, and the round. C4 to C19 are Part B.

| ID  | Test condition                                                                            | Test level        | Test type                      | Technique                                                        | Coverage items                                                                                                                                                                                                                                                                                                                                                                        | File                                                            |
| --- | ----------------------------------------------------------------------------------------- | ----------------- | ------------------------------ | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| C1  | The month that Groups opens on                                                            | Component testing | Functional, black-box          | Boundary value analysis, 3-value                                 | 21: for 28, 29, 30 and 31 days the day before, on and after the boundary and the last day (16); the first of a month (2); December into January (3)                                                                                                                                                                                                                                   | `app/src/message-month.test.ts`                                 |
| C2  | The arrows beside the month                                                               | Component testing | Functional, black-box          | Boundary value analysis, 2-value                                 | 8: inside a year (2); over the end of a year (2); the first and last month of the years 2000 to 2100 and their neighbours (4)                                                                                                                                                                                                                                                         | `app/src/message-month.test.ts`                                 |
| C3  | The small words under the month                                                           | Component testing | Functional, black-box          | Equivalence partitioning                                         | 8: this, next, last, next and last over a year, two months away on both sides, the same month of another year                                                                                                                                                                                                                                                                         | `app/src/message-month.test.ts`                                 |
| C4  | What an address means                                                                     | Component testing | Functional, black-box          | Equivalence partitioning; boundary value analysis for the month  | Every address of the table in RP-17 and the seven new ones, there and back; an id that is missing; a number in place of an id; nonsense. The month of an address: 00, 01, 12, 13 and the years 1999 to 2101                                                                                                                                                                           | `app/src/route.test.ts`, `places.test.ts`                       |
| C5  | The three places, with a tap and with Back                                                | System testing    | Functional, black-box          | State transition testing, 0-switch and round trips               | 12: the 6 ways between two places with Back; a tap on Groups from the page of a group; a second tap on the same place; from a group to its row, with Back and with **All groups**; the week that she looked at; the scroll of a long list                                                                                                                                             | `e2e/features/places.spec.ts`, `app/src/places.test.ts`         |
| C6  | Old links as the first page of a visit                                                    | System testing    | Functional, black-box          | Equivalence partitioning                                         | 12: a week, a group, its form, its dates, its details, Groups, three addresses of a group that is gone, a number, the round with and without something to do, Account                                                                                                                                                                                                                 | `e2e/features/places.spec.ts`, `app/src/places.test.ts`         |
| C7  | What she typed is not lost                                                                | System testing    | Functional, black-box          | Decision table testing                                           | 42: 5 pages that edit × (another place, Back, **Cancel**) × (**Keep editing**, **Discard**), and each with nothing typed; Back then Forward (6); Back while a button asks (6); a price alone; Back twice; a time typed only in part; after **Save**; Account                                                                                                                          | `e2e/features/places.spec.ts`, `app/src/places.test.ts`         |
| C8  | No load replaces a page that edits                                                        | System testing    | Functional, black-box          | State transition testing                                         | 14: a load during each of the 5 pages that edit waits; the page of a group draws it; a load that deletes the group; a message under review; the undo of an import on each of the 5 pages, and after them                                                                                                                                                                              | `e2e/features/places.spec.ts`, `app/src/places.test.ts`         |
| C9  | **Copy message** from Groups; the message stays byte for byte                             | System testing    | Functional, black-box          | Scenario-based testing                                           | 7: 3 taps and 2; the golden message, byte for byte; another month; **Cancel**; a copy that fails; **Edit the text** and back; the month stays or starts again                                                                                                                                                                                                                         | `e2e/features/groups-page.spec.ts`, `app/src/places.test.ts`    |
| C10 | What a row shows                                                                          | System testing    | Functional, black-box          | Decision table testing                                           | Details complete, or one or both missing × lessons or none; the price of the month; a third currency; one lesson and one person; the order of the list; what the page of a group says                                                                                                                                                                                                 | `app/src/group-row.test.ts`, `e2e/features/groups-page.spec.ts` |
| C11 | The start card, **Enter details** and the round on Groups                                 | System testing    | Functional, black-box          | State transition testing                                         | **Enter details** and back, the card counts one less; the round of batch 8.7, now on a page                                                                                                                                                                                                                                                                                           | `e2e/features/groups-page.spec.ts`, `group-setup.spec.ts`       |
| C12 | The save status, the conflict dialog and the undo on every page                           | System testing    | Functional, black-box          | Combinatorial testing, every pair                                | 8 cases with 5 states (saved, refused, sign in, conflict, undo after an import), each seen on Calendar, Groups, a group and Account                                                                                                                                                                                                                                                   | `e2e/features/places.spec.ts`                                   |
| C13 | On a phone the first row and its **Copy message** are in view; from 640 on nothing breaks | System testing    | Non-functional (visual layout) | Boundary value analysis                                          | 5 at 375 × 667: the first row at 206 or higher; with the start card at 280 or higher, also with 12 groups to set up; **Copy message** above the bar after an import; after a refused save. Between a phone and a laptop: whole words and the amount in its column at 640, 700, 768, 800, 863 and 864; the header 72 high, one line, at 9 widths from 640 to 1280, saved and not saved | `e2e/features/look-of-controls.spec.ts`                         |
| C14 | Sizes, names and focus on every new page                                                  | System testing    | Non-functional (accessibility) | Checklist-based testing; boundary value analysis; error guessing | Sizes and names of every new page; the bar at 320, 375, 639, 640 and 1280 pixels; the bar keeps its place when a save fails; the bar never covers the focus (3 pages); a day is 44 pixels high; **Done** in view at 375 × 812 and at 1366 × 650; a tapped place does not stay marked; **Copy & Close** in full view at 320 × 568, 360 × 740, 375 × 667 and 375 × 812                  | `look-of-controls.spec.ts`, `a11y.spec.ts`                      |
| C15 | No groups yet, on Calendar and on Groups; a long name; twelve groups                      | System testing    | Functional, black-box          | Equivalence partitioning                                         | 5: 2 empty pages with **Add your first group**; a long name at 320, 375 and 1280 pixels. Twelve groups are in C5 and C14                                                                                                                                                                                                                                                              | `e2e/features/groups-page.spec.ts`                              |
| C16 | **Delete Group** asks in the app                                                          | System testing    | Functional, black-box          | State transition testing; boundary value analysis                | 4: **Keep the group**, **Delete group**, Escape; a press 499 ms after the question answers nothing                                                                                                                                                                                                                                                                                    | `groups-page.spec.ts`, `question-second-press.spec.ts`          |
| C17 | Leaving a payment message                                                                 | System testing    | Functional, black-box          | Decision table testing; error guessing                           | 8: **Cancel**, Escape and a tap beside × the text changed or not; a double tap beside; **Copy & Close**, and Escape right after it                                                                                                                                                                                                                                                    | `e2e/features/template-review-dialogs.spec.ts`                  |
| C18 | Escape many times in a row in a dialog that refuses it                                    | System testing    | Functional, black-box          | State transition testing; error guessing                         | 5: 13 presses with the focus in the text and on nothing; the press that the browser does not let a page refuse is the one that opens the question; the key held down; 8 presses in the conflict dialog                                                                                                                                                                                | `template-review-dialogs.spec.ts`, `account-page.spec.ts`       |
| C19 | One payment message after another                                                         | System testing    | Functional, black-box          | State transition testing; error guessing                         | 6: another group's message over a changed one; "Copied!" for one second; a copy and then the next message within the second; a copy that ends after its message was closed; **Cancel** and **Edit the text**, each asked and then the browser's Back                                                                                                                                  | `template-review-dialogs.spec.ts`                               |

Part A has 37 coverage items. In Part B the numbers are test cases of the browser suite; the file has each one by name.

**C13 replaces a test of batch 10.1.** That test held the first group on the main page at 363, and at 434 with the start
card; since batch 10.2 at 311 and 382. The groups leave that page, so it has no test object any more. The owner approved the new limits with call 10.

## Tasks

- [x] Research, demo, approval, and the word that the teacher has seen the mock-ups.
- [x] Part A. Red and Green: the month of Groups.
- [x] Part B, after 10.2: take `main` in with a merge. The addresses (C4). The bar. Groups. The page of a group. The pages
      that edit. The questions.
- [x] Part B: compare each screen with the demo at 375 × 667, 375 × 812 and 1280 × 720. A difference goes to the owner on a
      card.
- [x] Part B: the pictures for macOS, and for Linux after the owner's yes.
- [x] Part B: the records: `ui-design.md`, `state-management.md`, `testing.md`, the research index, the hub, the plan block.

## TDD log

| Step  | Commit    | Command                                                                                 | Result                                                    |
| ----- | --------- | --------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| Red   | `36d91ed` | `npx vitest run app/src/message-month.test.ts`                                          | fails with: `not implemented` (37 failed)                 |
| Green | `6ca3fc0` | `npx vitest run app/src/message-month.test.ts`                                          | passes (37)                                               |
| Red   | `6ede531` | `npx vitest run app/src/places.test.ts app/src/group-row.test.ts app/src/route.test.ts` | fails with: `not implemented` (89 failed, 27 passed)      |
| Green | `c09e685` | `npx vitest run app/src/places.test.ts app/src/group-row.test.ts app/src/route.test.ts` | passes (116)                                              |
| Red   | `be3c5cc` | `npx playwright test e2e/features/groups-page.spec.ts --grep golden`                    | fails with: `getByRole('navigation', { name: 'Places' })` |
| Red   | `be3c5cc` | `npx playwright test e2e/features/places.spec.ts --grep twice`                          | fails with: `getByRole('navigation', { name: 'Places' })` |
| Green | `66b5912` | `npx playwright test e2e/features/groups-page.spec.ts e2e/features/places.spec.ts`      | passes (92)                                               |
| Red   | `416eb0c` | `npx playwright test e2e/features/look-of-controls.spec.ts --grep chosen`               | fails with: `rgb(236, 228, 208)`                          |
| Green | `0a3296a` | `npx playwright test e2e/features/look-of-controls.spec.ts --grep chosen`               | passes (1)                                                |
| Red   | `baf6d2a` | `npx playwright test e2e/features/look-of-controls.spec.ts --grep twelve`               | fails with: `Expected: <= 280`                            |
| Green | `4d0fe26` | `npx playwright test e2e/features/look-of-controls.spec.ts --grep twelve`               | passes (1)                                                |
| Red   | `d08b556` | `npx playwright test e2e/features/places.spec.ts --grep newer`                          | fails with: `locator('#undoImportBtn')`                   |
| Green | `450992c` | `npx playwright test e2e/features/places.spec.ts --grep newer`                          | passes (1)                                                |
| Red   | `d08b556` | `npx playwright test e2e/features/places.spec.ts --grep Forward`                        | fails with: `locator('#calendar-container')`              |
| Green | `4318361` | `npx playwright test e2e/features/places.spec.ts --grep Forward`                        | passes (6)                                                |
| Red   | `b9546c1` | `npx playwright test e2e/features/groups-page.spec.ts --grep pressed`                   | fails with: `toBeFocused`                                 |
| Green | `1a389e5` | `npx playwright test e2e/features/groups-page.spec.ts --grep pressed`                   | passes (1)                                                |
| Red   | `a705f4a` | `npx playwright test e2e/features/look-of-controls.spec.ts --grep breaks`               | fails with: `Conversation`                                |
| Red   | `a705f4a` | `npx playwright test e2e/features/look-of-controls.spec.ts --grep high`                 | fails with: `two lines`                                   |
| Green | `27b3208` | `npx playwright test e2e/features/look-of-controls.spec.ts --grep "between a phone"`    | passes (7)                                                |
| Red   | `d17a5fa` | `npx playwright test e2e/features/template-review-dialogs.spec.ts --grep leaving`       | fails with: `toHaveAccessibleName`                        |
| Green | `46d2a9b` | `npx playwright test e2e/features/template-review-dialogs.spec.ts --grep leaving`       | passes (8)                                                |
| Red   | `cce743e` | `npx playwright test e2e/features/look-of-controls.spec.ts --grep step`                 | fails with: `viewport ratio`                              |
| Green | `0da2b07` | `npx playwright test e2e/features/look-of-controls.spec.ts --grep step`                 | passes (4)                                                |
| Red   | `164696d` | `npx playwright test e2e/features/template-review-dialogs.spec.ts --grep C18`           | fails with: `#reviewModal:modal`                          |
| Red   | `164696d` | `npx playwright test e2e/features/account-page.spec.ts --grep modal`                    | fails with: `#conflictModal:modal`                        |
| Green | `feaa0da` | `npx playwright test e2e/features/template-review-dialogs.spec.ts --grep C18`           | passes (3)                                                |
| Green | `feaa0da` | `npx playwright test e2e/features/account-page.spec.ts --grep modal`                    | passes (1)                                                |
| Red   | `8f333a5` | `npx playwright test e2e/features/template-review-dialogs.spec.ts --grep opened`        | fails with: `For Alpha only`                              |
| Red   | `8f333a5` | `npx playwright test e2e/features/template-review-dialogs.spec.ts --grep itself`        | fails with: `element(s) not found`                        |
| Red   | `8f333a5` | `npx playwright test e2e/features/template-review-dialogs.spec.ts --grep enough`        | fails with: `Received: 2`                                 |
| Green | `ceef2b6` | `npx playwright test e2e/features/template-review-dialogs.spec.ts --grep C19`           | passes (5)                                                |
| Test  | `261b8d8` | `npx playwright test e2e/features/template-review-dialogs.spec.ts account-page.spec.ts` | four pins of DEF-095 to DEF-098, skipped; see below       |

**The `Test:` commit `261b8d8`** came after the merge, with the records. It changes no code of the app and has no Red: it
pins four known defects with `test.fixme` (testing.md §1.7 and §2.8). Each case states the right behaviour, and the defect is
the fault that makes it fail. Without the flag, on 2027-01-02, each failed in 10 of 10 runs on this machine:

| Pin     | Failure without `fixme`                                                                      |
| ------- | -------------------------------------------------------------------------------------------- |
| DEF-095 | `expect(fades).toBe(0)`: `Expected: 0`, `Received: 4`                                        |
| DEF-096 | `expect(await caret()).toBe(15)`: `Expected: 15`, `Received: 0`                              |
| DEF-097 | `toHaveCount(0)` on `getByRole('alertdialog')`: `Expected: 0`, `Received: 1`                 |
| DEF-098 | `toHaveURL(/#\/account$/)`: `Expected pattern: /#\/account$/`, `Received string: …/#/groups` |

The case of DEF-095 was also run with the transition of the backdrop taken out of `Dialog.module.css` for a trial: it passed
5 of 5, so it fails for the fade and not for another reason. The style was put back.

At `be3c5cc` 91 of the 92 cases failed. The log names two, because the CI job runs each Red again.

**Found after the first Green:** a phone keeps the hover look on what a finger touched last. After a tap on Groups and Back,
Groups still had the ground of a chosen place. Its first Red and Green were `77664d0` and `e719daa`. In CI that Red passed without the fix
(run 53171333526): the test waited until the button was not pressed, and on a slow machine that is true before the tap
begins. Now it waits for the finger gone and `:hover` still there. `416eb0c` has the stronger test and takes the fix out, and
`0a3296a` puts the same fix back, so the log has a Red that fails everywhere.

**Found in the first Linux pictures:** the line of the start card had 0.4 pixels to spare on the Mac. On Linux **Start** went to a
second line, and the first group stood 32 pixels lower than the approved 280. Two digits ("12 to go") broke the line on the Mac
too. Now the space after the title gives way first; the button stands where it stood, and the count 2 pixels to the right.
`baf6d2a` and `4d0fe26` are its Red and Green.

**Do not rebase this branch.** Take `main` in with a merge, or the commit names above change.

## Acceptance criteria

- [x] **Given** the app is open on Calendar **When** she taps Groups, **Copy message** and **Copy & Close** **Then** the
      message of the first group is copied, and the next one needs two taps. (C9)
- [x] **Given** it is the 21st of June **When** she opens Groups **Then** it shows July and says "next month". (C1, C3)
- [x] **Given** she changed a group and did not save **When** she taps Calendar **Then** the app asks, and **Keep editing**
      shows everything that she typed. (C7)
- [x] **Given** a saved link to a group **When** she opens it **Then** the page of that group opens, and **All groups** leads
      to Groups. (C6)
- [x] **Given** a save was refused **When** she goes to any place **Then** the page says that it is not saved. (C12)
- [x] **Given** a phone of 375 × 667 **When** she opens Groups **Then** the first **Copy message** is in view. (C13)

## Exit criteria

- [x] `format:check`, `lint`, `typecheck`, `typecheck:app`, `typecheck:api`, `check:pii`, `test:unit`, `test:e2e` exit 0
      in CI (`checks` and `tdd-evidence` passed on `cc68291`).
- [x] Coverage: every coverage item of C1 to C19 has a test. Every seeded fault with an effect that she can see fails at least
      one test; three faults have none (Fix round 2).
- [x] The TDD log is complete.
- [x] Every new anomaly has a DEF row or an explanation on this page.
- [x] Each real screen was compared with the demo at the three sizes.
- [x] Counts: `test:unit` 3351, `test:e2e` 702, on this machine, after fix round 2.

## Confirmation and regression testing

**Part A** changes no file that existed. **Part B** changes the way to almost every screen, so the page objects and the tasks
of the whole browser suite changed with it: each test that opens a group goes through Groups (`52454f5`). No assertion about
stored data or about the payment message changed.

**Confirmation testing:** DEF-067 (C8, the message under review), DEF-072 (C7, the browser's Back),
DEF-073 (`group-setup.spec.ts`, which was `test.fixme`), DEF-083 and DEF-084 (C14). DEF-074 and DEF-085 have no test object
any more: there is no group dialog, and no group on the main page.

**DEF-088, a flaky test.** The cause was proven by a separate investigation of the planning session (`main` at `5bf7c9d`, 277
runs). The case began to wait for the next save while the save of the setup round was not sent yet, took the answer to the round,
and read too early. It now asks the account until it has the values.

- **No Red first.** Exception of testing.md §1.5: tests for existing behaviour. A flaky case does not fail on demand. In place of a
  Red, the investigation forced the answer of the round before "Old" is edited: the single read was wrong in 80 of 80 runs, and the
  poll right in 80 of 80.
- **The same pattern in the other 27 uses of `nextSaveAnswer`:** two cases had it, and both are changed. "In two Dones the new
  lesson has the usual time, and the time set by hand is lost" (`lesson-times.spec.ts`) and "A past day ticked before the usual time
  was typed has no time; one added after it has" (`group-setup.spec.ts`). With the order forced, the single read failed in 10 of 10
  runs of each, and the poll passed in 10 of 10.
- **Looked at and left:** in the other uses no earlier edit is unsent: it is the first edit of the case, the answer before it was
  awaited, or the case holds the request itself. "Undo after an import" (`places.spec.ts`) starts to wait after the import, but it
  reads only what the import and its undo have in common, and since this fix it also waits for "Saved".
- **Found on the way:** "… asks too, and nothing is saved" (C7) read the account at once, and a wrong save leaves a second
  later. With a save put into **Discard** on purpose, all 5 cases passed. They now wait for "Saved" first, and all 5 fail.

**Assertions that changed, and why:**

| What changed                                                                                                                          | Why                                                                                |
| ------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| "0 planned lessons" is "No lessons yet" and "in June"; "(4 lessons)" is "each person, 4 lessons"                                      | The row speaks of one month (call 2), and the total is what each person pays       |
| A month with no lessons: no **Copy message**, in place of a disabled one                                                              | Call 2                                                                             |
| The structure of a month, a row, the page of a group and Account (five accessibility snapshots)                                       | The new screens                                                                    |
| **Delete Group**: a question of the app that names the group, in place of the browser's box                                           | Call 7                                                                             |
| **Cancel** in the form and in the dates: "Discard it" or "Discard them" first                                                         | Call 6                                                                             |
| "UAH 100.00" has a space that does not break                                                                                          | `showCurrency` shows the code of every currency                                    |
| "Use the saved version" closes the form or the calendar and shows the page of the group, in place of no dialog                        | The group is a page. The old copy still goes in the same step                      |
| A conflict after another device's save: the **form** must be open, not only the group                                                 | The page of a group holds no copy, so it takes the load                            |
| The sign that the planner is shown: the bar, in place of **+ Add Group**                                                              | The button is on Groups only. Its absence would have proved nothing                |
| `expectAccountKeeps` opens Groups before it reads the names                                                                           | The same: Calendar has no rows, so the check would have passed with nothing tested |
| Three taps for the first message: Groups, **Copy message**, **Copy & Close**                                                          | The approved way                                                                   |
| The first group on the main page at 311 and 382: replaced by C13                                                                      | Call 10                                                                            |
| The double press on "Delete my account and data": the place where both lie, above the bar                                             | What lies under the bar cannot be pressed                                          |
| "After the form is closed the waiting load runs" and "A load waits until the setup is closed": the names behind the form are not read | No list stands behind a page. The count of the loads is the evidence               |
| The stops of the keyboard on the page of a group: at least 4                                                                          | The focus starts on the title                                                      |
| "A message under review: the load waits" answers **Discard it** after **Cancel**                                                      | Fix round 1: **Cancel** asks when the text is changed                              |
| The places at 640: on the middle line of the title, in place of not higher than its top                                               | The title is smaller there than the buttons beside it                              |

## Fault seeding

| Defect put in on purpose                  | Result       |
| ----------------------------------------- | ------------ |
| The last nine days in place of ten        | 5 tests fail |
| The last eleven days                      | 5 tests fail |
| Day 21 in every month                     | 5 tests fail |
| No limit at the years 2000 and 2100       | 2 tests fail |
| "last month" compares with the next month | 2 tests fail |

**Part B.** Each fault was put in alone. The unit tests of the app and six browser specs ran against it.

| Defect put in on purpose                                     | Unit tests that fail | Browser tests that fail           |
| ------------------------------------------------------------ | -------------------- | --------------------------------- |
| The browser's Back does not hold a page with something typed | 0                    | 7                                 |
| A tap on a place does not ask                                | 0                    | 15                                |
| A load can replace the lesson dates                          | 1                    | 2                                 |
| **A load can change an open message**                        | 0                    | **0 at first**, 1 after `f591d28` |
| A load that is on its way is drawn under a form              | not run              | 1, after `f591d28`                |
| A row takes the price of the group, not of the month         | 1                    | 1                                 |
| A row copies the message of the month of today               | 0                    | 3                                 |
| A group that is gone shows Calendar                          | 5                    | 4                                 |
| The chosen month is forgotten on the page of a group         | 1                    | 2                                 |
| Groups starts at its top when she comes back                 | 0                    | 1                                 |
| The page has no room for the bar                             | 0                    | 1                                 |
| **Delete Group** deletes with no question                    | 0                    | 4                                 |

**What the seeding found:** the test of the open message looked at the field, and the field keeps its own text whatever is drawn
behind it. It now counts the loads that the page asks for. The same check had gone from "After the form is closed the waiting
load runs" (`two-tabs.spec.ts`) in `52454f5`; the count is there too.

## Results

**Part A, 2027-01-01:** `npx vitest run app/src/message-month.test.ts`, 37 passed.

**The demo, 2027-01-01:** its source was clicked through by a script at 375 × 667 and 1280 × 720, with no failure: the first
message in 3 taps and the next in 2, the round, both questions, a new group, the undo on every place. These were local
renders of the files of the demo. Nobody looked at the canvas itself: the browser of the session was not signed in.

**Part B, 2027-01-01, on this machine at `c82416c`:** `format:check`, `lint`, the three typechecks and `check:pii` exit 0;
`test:unit` 3124 passed, 12 skipped; `test:e2e` 647 passed, 8 skipped. After `main` with the rules of 10.4 came in
(`868b19f`): 3338 and 647. Before this batch, on the merged `main`: 545 passed, 11
skipped.

**The real screens beside the demo,** with the same invented groups, at 375 × 667, 375 × 812 and 1280 × 720:

- **Groups on a phone:** the first row starts at 206, and its **Copy message** ends at 326; with the start card 280 and 400;
  after an import 296 and 416 (a backup file in which every group has its details); after a refused save 380 and 500 (the demo: 376 and 496). The bar starts at 609, and at 754 on
  the longer phone. So the first message needs no scroll in any of these states.
- **Taps:** 3 for the first message and 2 for each next one.
- **Done** in the lesson dates ends at 705, as in the demo: 96 pixels below the top of the bar at 375 × 667, and in view at
  375 × 812.
- **Nothing is wider than the screen** at 320, 375, 639, 640 and 1280 pixels.
- **Small differences:** in Add Group the buttons stand 8 pixels lower; the message step is 4 pixels taller above and below;
  the two questions differ by 2; the week list is the one of today's app, and the demo had drawn it up to 10 pixels lower; the
  sign in the header and the small arrows are the app's; the header of a laptop is 1 pixel taller.

**The pictures:** the Linux ones are from run 53170419351 of the workflow Baselines. Each was looked at beside the macOS one.

**Fingerprints,** to see in a fix round what changed (`git diff <merge-base> <head> -- <paths> | git patch-id --stable`, with the
merge base `9bcabc1`): `321eed54…` for `app server shared api db ':!*.test.ts'`, and `b66ffc26…` for the pictures, with
`--binary`.

**Not verified:** Safari, Firefox, a real phone (the safe area, and the bar above its keyboard), a screen reader, a text size of
200 percent, and the teacher with the real screens.

## Release steps for the owner

After the merge, on production, with the owner's account. Scenario-based testing; R4 and R5 are state transitions.

| Step | Do                                                                                                                 | Expected                                                                                 |
| ---- | ------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------- |
| R1   | Open the app on a phone                                                                                            | Calendar with this week, and a bar with Calendar, Groups and Account at the foot         |
| R2   | Tap **Groups**                                                                                                     | The month of the day (the next one in its last ten days), and every group with its total |
| R3   | Tap **Copy message** in the first row, then **Copy & Close**; paste it somewhere                                   | The group and the month stand over the text; the text is as it always was                |
| R4   | Tap the name of a group, then the browser's Back                                                                   | The page of the group, then the same row of Groups                                       |
| R5   | Tap a name, **Edit**, change the name, tap **Calendar**, then **Keep editing**, then **Cancel** and **Discard it** | It asks both times; the typed name is there after **Keep editing**; nothing is saved     |
| R6   | Open an old link of a group, if there is one                                                                       | The page of that group                                                                   |
| R7   | The same on a laptop                                                                                               | The three places are in the header, and Groups is a table                                |

## Fix round 1

Two independent reviews of `8178a2d`, 2027-01-01: one read the rules, the routes and the tests, and one used Chromium on the
built app beside a build of `main`. No blocker. Part A has the points that need no answer of the owner, and Part B the owner's three answers.

### Part A

**Fixed, each seen in the browser before the fix:**

- **"Undo the import" over a page that edits.** The offer is drawn on every page. With the lesson dates open, Undo brought a
  lesson back and **Done** deleted it again, with no question and no conflict. During the round, after a CSV file, Undo left an
  empty page, and what she had typed was gone. The offer is now hidden while one of the five pages that edit is open, and it is
  back when she leaves the page. In the time of one lesson and in the time zone it is behind the dialog, where nobody can press it,
  so it stays drawn there.
- **A page stayed held after Back and Forward.** Back holds the page with something typed, and Forward leads to it again; only an
  answer ended the hold. So a tap on a place asked twice, **Next** in Add Group led to a form whose buttons did nothing, and "Use
  the saved version" left the old copy open. Now the hold ends when the address is the page again.
- **A question of a button, then Back, then the answer.** "Discard it" went one page too far. Two more effects were found while the
  cases were written: **Skip** in the round asked again with the next group, and **Keep editing** had to be pressed twice.
- **Enter details, then Cancel:** the focus is on **Enter details** of that row, and not on **Copy message**.

**Not done as proposed:** `go` and `replace` do not clear the hold. Once Forward ends it, a page is held only while the question is
open over it, and every answer ends the hold itself, so no such call can meet one.

**Tests made stronger (`Test:`, no Red, §1.5: tests for existing behaviour).** Three cases of the setup pressed Groups before
they checked that Groups was shown, so Calendar passed too. New cases: a price alone in the lesson dates is asked about; two
addresses with something behind them show Calendar, like every address that the app does not know; "0 lessons"; Calendar ends the
month of Groups, also with a message remembered. Seven faults were
put in, one for each case, and each was found.

**Known defects, each pinned:** DEF-089 (a double tap on **Copy message** of the third row copies at once), DEF-090 (the button of
a row that moved is under the bar after Back), DEF-091 (Back with a message open leads to the page before). DEF-068 names one more
place, **All groups**.

### Part B: the owner's three answers (2027-01-01)

Given on one card at about 19:46 UTC, and recorded on
[issue 178](https://github.com/denysLystopadskyy/lesson-planner/issues/178#issuecomment-8289472323).

**1. Widths 640 to about 780: "Fix it, with a picture (Recommended)".** The review found that a group name broke inside a word
there, and that the title of the app took two lines. The sizes of this batch had no width between 640 and 1280. The cause: every row kept 148 + 156 pixels
for two buttons, also with no **Enter details** in the list, so a name had 56 to 128 pixels, and "Conversation" needs 117.

- From 640 to 863 pixels **Enter details** stands above the main button, in one column. A name has 134 pixels or more, and the
  amount fits its column. The list of months did not change.
- The title is on one line from 640 pixels on, and the header is 72 high, also with "Not saved — retrying". The title is 22 pixels
  to 719, 28 to 799, and 34 from 800, as before. Where the room ends, the saved line takes two lines.
- **The range ends at 863 and not at 780,** because the same words broke up to about 825, and the header with "Not saved —
  retrying" had two lines up to 850. The card said "640 to about 780", so this is wider than its words. The planning session ruled
  to keep it (2027-01-01), and the owner sees it on a card before the merge.
- **What moves, measured in the old and the new styles at 20 widths:** nothing below 640, and nothing from 864 on, with one
  exception: with "Changed on another device" the header had two lines up to 889, and has one now. On the page of a group
  only the header and what stands under it move, and only to 799.
- **The height of the rows at 768.** With two buttons a row is 112 high. It was 96 with a short name, and 101 to 128 with the long
  names of the picture. With one button it is 60, and was 80. At 768 × 1024, 6 whole groups are in view while every group needs
  details (7 before), and 13 when none does (9 before).
- **"Changed on another device",** measured at every width from 636 to 910. The line has three lines at 640 to 653 and at 800 to
  816, and the header is then 91 high. It was 152 at 640 and 112 at 800, where the line had two lines. At every other width from
  640 on the header is 72. So from 864 to 890, outside the range above, it went from 112 to 72, and everything under it stands 40
  pixels higher.
- **One long word still breaks,** or the page would scroll sideways. "Internationalization", 20 letters, breaks at 640 to 750 and at
  864 to 1006; before, from 640 to 1006. The widths depend on the letters: the second reader had a word that breaks up to about 1040.
- **On phones, as before:** "Conversation" breaks inside the word up to 341 wide, and "Intermediate" up to 337, beside **Enter
  details**.

**2. The message step: "Fix both (Recommended)".**

- **Cancel**, Escape and a tap beside the dialog dropped a changed text with no question. They now ask "Discard what you typed?",
  like every form, with the focus on **Keep editing**, and a press in the first half second answers nothing. With the text of the
  app they close at once. **Copy & Close** never asks, and a way out in the second after the copy does not ask either.
- At 320 × 568 **Copy & Close** ended at 558 in a dialog that ends at 552. The field is 32 pixels lower there, and with her own
  text and a group name on one line the button ends at 531, in full view. With another text or a long name it does not: see Fix
  round 2, F4. The rule is for every screen narrower than 360 pixels **and** lower than 600, not only for 320 × 568. At 375 wide
  the button did not move.

**3. Details that no card had named: "Accept them (Recommended)".** The owner accepted these eight:

1. Lesson days that share a time are written together: "Mon, Thu 18:30".
2. On the page of a group only the name of the month opens its lesson dates. Before, the whole row did.
3. From about day 21 the rows show the next month. If it has no dates yet, every row shows **Edit Schedule**, the message for
   the current month takes 4 taps, and the month goes forward again after a visit to Calendar.
4. At 320 × 568 the first **Copy message** is under the bar in three rare states: after a refused save, with "Sign in to save",
   and after a CSV import with the start card. At 375 wide it is above the bar in every state.
5. While a form or the lesson dates are open, "Undo the import" is hidden. It is back when she leaves that page.
6. Known, not fixed: DEF-089.
7. Known, not fixed: DEF-091.
8. Known, not fixed: DEF-090.

**More measurements of the review** (top of the first group, end of its **Copy message**):

| Screen    | State                                  | First group | Copy message ends  | The bar |
| --------- | -------------------------------------- | ----------- | ------------------ | ------- |
| 375 × 667 | "Sign in to save"                      | 404         | 524                | 609     |
| 375 × 667 | "Sign in to save", start card          | 478         | 598                | 609     |
| 375 × 667 | A refused save, start card             | 454         | 574                | 609     |
| 375 × 667 | After a CSV import, start card         | 394         | 514                | 609     |
| 320 × 568 | Start card: **Start** on a second line | 312         | 462                | 510     |
| 320 × 568 | A refused save                         |             | 534, under the bar | 510     |
| 320 × 568 | "Sign in to save"                      |             | 558, under the bar | 510     |
| 320 × 568 | After a CSV import, start card         |             | 576, under the bar | 510     |

**Copy & Close** stands 18 pixels lower than on `main` at 375 wide. At 320 it stood 29 lower, and since Part B it is
2 lower.

**Known, and not a defect of this batch:** a reload, or Back out of the app from a direct link to a form, drops typed text with no
question, as on `main`.

**Faults put in for Part B:** a question after the copy; the question takes an early press; the lower field on every phone; the
saved line does not give way; two columns of buttons again from 768. The first and the fourth passed at first. The message closes
by itself after a second and took the wrong question with it, so time stands still in that case now; and the header case now also
asks if the page is too wide. All five are found.

**Nothing approved moved.** The script of the real screens ran again at 375 × 667, 375 × 812 and 1280 × 720 over 19 states. All
57 lines of measurements are the same as the approved ones. In the pictures only the time in the saved line differs, and the start card on a
phone, which changed in `4d0fe26`, before this round.

**Checks on this machine, 2027-01-01:** `format:check`, `lint`, the three typechecks and `check:pii` exit 0; `test:unit` 3351
passed, 12 skipped; `test:e2e` 689 passed, 11 skipped. The fingerprint of the code is `aa469c8a…`, with the merge base `05d94b9`.

**The sizes of this batch now include 768.** `groups-tablet.png` is the new picture. The Linux one is from run
53195022602 of the workflow Baselines, and was looked at beside the macOS one.

## Fix round 2

A second reader tested round 1 at `f818425` beside a build of `8178a2d`, 2027-01-01. No blocker. This is the last round.

**F1. Escape many times took the message out of its modal state. Fixed.** Chromium lets a page refuse Escape only for a while
without a click or a typed key. After that the `cancel` event cannot be refused, and the browser closes the `<dialog>` itself,
while React still draws it: no dark ground, and the page behind in reach. Measured: the message at the fifth press, also with
0.7 seconds between two presses. So it is the count and not the speed.

- `Dialog` closes and opens itself again inside that event. The close of the browser is for the opening before, so nothing happens
  to the new one. The focus and the text stay. It is not done on the later `close` event, because a question can be open by then,
  and the message would cover it.
- `<ReviewModal>` has a `key` of group and month, so another group never shows an old text.
- **An older defect that this closes:** the conflict dialog and "Delete my account and data", while it works, have the same fault on
  `main` (`05d94b9`). Both lost the modal state at the third press. No DEF row: it is fixed here. The conflict dialog has a test. The
  other one has none of its own, because the fix is in the shell that both use; a script pressed Escape five times, and it stayed modal.
- **Existing solutions:** [MDN on `cancel`](https://developer.mozilla.org/en-US/docs/Web/API/HTMLDialogElement/cancel_event) and the
  [Chromium announcement of close requests](https://groups.google.com/a/chromium.org/g/blink-dev/c/jM5au7yYzHM/m/5SWuXPMdAgAJ),
  which says that a page cannot hold a user in a dialog. `closedby="none"` would also refuse a phone's back gesture, which then
  would leave the page. Refusing the key alone misses that gesture, and a key pressed with the focus on nothing. Both were read and not tried.
- Seen in Chromium and in Chrome. The back gesture of a real Android phone is not verified.

**F2. Two questions, one over the other. Fixed.** **Cancel** or **Edit the text** asks, and then the browser's Back asked a second
time. Now the question of the page takes the place of the one of the message, and one answer is enough.

**F3. Skip on the last group** of the round, then Back, then "Discard it": the code was right, and no case had it. Now one does.

**F4. The message step at two sizes.** Where **Copy & Close** ends, and how far the panel scrolls. The text of the app has one more
line, the warning that the payment details are missing. The long name has 64 letters.

| Screen    | Text, group name    | `main` (`05d94b9`) | `8178a2d`       | Now             |
| --------- | ------------------- | ------------------ | --------------- | --------------- |
| 320 × 568 | Her own, short name | 529, no scroll     | 558, scrolls 22 | 531, no scroll  |
| 320 × 568 | Her own, long name  | 529, no scroll     | 606, scrolls 70 | 574, scrolls 38 |
| 320 × 568 | The app's, short    | 684, scrolls 148   | 720, 184        | 688, 152        |
| 375 × 667 | Her own, short name | 562, no scroll     | 580, no scroll  | 580, no scroll  |
| 375 × 667 | The app's, short    | 631, no scroll     | 662, scrolls 27 | 662, scrolls 27 |
| 375 × 667 | The app's, long     | 631, no scroll     | 686, scrolls 51 | 686, scrolls 51 |

At 320 × 568 the scroll with the text of the app is old. **At 375 × 667 it is new in this batch:** the line with the group and the
month is the cause. At 360 × 740 and 375 × 812 nothing scrolls in any of these cases.

The owner was asked on a card, and answered on 2027-01-01 at about 22:20 UTC: **"Leave it, record it (Recommended)"**. No code
changes. 33 of the 44 pixels of the button show, and it can be tapped. A user who has written her own text on Account does not meet
it. It is DEF-092.

**F5. The timer of a copy closed the next message. Fixed.** It is older than this batch. **Copy & Close**, Escape, and the next
message within a second: the timer of the first one closed it, and a typed text was gone with no question. The timer now ends with
its message. The same holds for a copy that ends only after its message was closed.

**Also:** `flex: none` on the places had no effect and is gone. Every place has the same position and width with and without it, from
320 to 1400 pixels, in three states of the header. The gap of the months between 640 and 863 has a test now.

**Faults put in:** no `key`; the timer not ended; the own question only hidden; no second in which "Copied!" shows; the focus not
given back; Skip that always goes on; no gap rule for the months. Each fails a test now. The
last four had none at first. Opening again at **every** Escape fails no test, because nothing changes that she can see. Of the
reader's 29 faults two more are of that kind.

**Nothing approved moved.** The script of the real screens ran again over 19 states at three sizes. All 57 lines of measurements are
the same as the approved ones, and in the pictures only the minutes of the saved line differ.

**Checks on this machine, 2027-01-01:** `format:check`, `lint`, the three typechecks and `check:pii` exit 0; `test:unit` 3351
passed, 12 skipped; `test:e2e` 702 passed, 11 skipped, and since then one more is skipped, for DEF-092. Then `main` with the
design of the cancel rule came in (`978921f`, documents only). The fingerprint of the code is `724f631c…`, and the one of
the pictures is still `e43330c9…`.

## The check of fix round 2, and the merge

**The merge card** (2027-01-01 23:09 UTC): **"Merge 193 (Recommended)"**, for the moment when the check of fix round 2 is back
with no blocker and CI is green on `cc68291`. The card named the visible moves that no earlier card had named; they are on
[issue 178](https://github.com/denysLystopadskyy/lesson-planner/issues/178#issuecomment-8293234197).

**The check.** A second reader, on a screen, against a build of round 1 (`f818425`). **No blocker.** F1 (Escape pressed many
times), F2 (two discard questions) and F5 (the copy timer) hold. Eight faults were seeded: six turned the right test red, and
two passed.

**What it found,** on 2027-01-01 (its report came at about 23:50 UTC). The owner got it on a card, asked on 2027-01-01 and answered on 2027-01-02: **"Merge, record them
(Recommended)"**. The four are known, not fixed and of low priority, for a later batch that has no number yet. Each has a row
in the [DEF registry](def-registry.md) and a case marked `test.fixme`:

- **DEF-095:** when a dialog that refuses Escape is opened again, the dark background behind it blinks. The sentence of fix
  round 2, that opening again at every Escape changes nothing that she can see, is therefore too wide.
- **DEF-096:** after **Keep editing** chosen with the mouse, the caret is at the start of the text.
- **DEF-097:** Back within about a second after **Copy & Close** on a changed message asks "Discard what you typed?".
- **DEF-098:** Escape many times with no pause on the time zone dialog can go back too far. The trial below shows how far.

**How far DEF-098 goes back.** Tried on 2027-01-02 in the test browser only (the Chromium 153 of Playwright), not on a
phone and not in another browser. The way in each time: Groups, Account, the time zone dialog. The right end is Account.

| Escape                                                  | Tries | Where the browser ended                        |
| ------------------------------------------------------- | ----- | ---------------------------------------------- |
| Held down: 10 repeats, about 30 ms apart, then released | 10    | Account 10                                     |
| Held down: 40 repeats, about 30 ms apart, then released | 10    | Account 10                                     |
| Eight presses at once                                   | 10    | Outside the app (`about:blank`) 10             |
| Eight presses in turn, with no wait between them        | 10    | Groups 6, Calendar (further back) 3, Account 1 |
| Two presses at once (the case of the pin)               | 10    | Groups 10                                      |

So it was **not reproduced with a held key** (20 tries), and no second case was added. An earlier single try of eight presses
at once also ended outside the app. The related defect is [DEF-068](def-registry.md): a second Back can take her out of the
app, and its row names two Escapes before the first Back lands. Severity and priority of DEF-098 did not change with this
trial.

**A test gap, with no DEF number.** No case notices if `openAgain` ran at every `cancel`. A check that a refusable Escape sends
no `close` event would catch it. The other fault that passed is `escapeCloses` without `!isAskedByPage`; no visible effect of
it is known.

**Seen while the pin of DEF-096 was written, and not analysed:** when a tap beside the dialog opened the question, **Keep
editing** leaves the caret's place, but the focus is on the dialog and not in the text. No row: nobody has decided whether it
is wrong.

**After the merge,** on the live site: `db: ok`, `/` answers 200, and `/api/documents` answers 401 when signed out. On a
signed-in account the app opens with Calendar, Groups and Account, Groups shows its rows and **Copy message**, and the console
has no error. No payment text was read. The Neon copy of the pull request is deleted, on the owner's word ("Delete it after the
merge"). This check is not the release steps above.

**Not verified:** Safari, Firefox, a real phone, the Android back gesture, a screen reader.

## Merge order and dependencies

Depends on 10.2. Deployable: yes, alone. It changes no stored data and no route of the server, so the way back is
a revert of the merge.

The pull request description has the line `Closes #178`.
