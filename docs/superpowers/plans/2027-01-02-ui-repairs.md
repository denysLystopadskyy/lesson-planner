# UI Repairs After the Audit — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** nobody is stuck in a dialog, and no refusal or failure is silent: the ten defects and the approved improvements of the audit are repaired.

**Architecture:** three batches, one pull request each. 10.5 repairs behaviour and moves nothing. 10.6 gives every dialog one shared head with a close icon and one shared foot that stays in view. 10.7 changes the forms, Lesson dates and Account.

**Tech Stack:** React 19, TypeScript, CSS modules and `styles.css`, native `<dialog>`, Playwright.

**Spec:** [UI repairs after the audit](../specs/2027-01-02-ui-repairs-design.md). The findings `F-n` are in [RP-21](../../research/rp21-ui-rules-audit/rp21-ui-rules-audit.md).

## Global Constraints

- **Batch 10.4 is merged first.** The names below are those of its branch on 2027-01-02. Read the file again before you change it.
- Each batch starts with its page from [batch-template.md](../../plan/batch-template.md), its test conditions table, and the skills that CLAUDE.md names. `applying-ui-rules` too.
- `Red:` commit, then `Green:`, with both SHAs and the failure in the TDD log. **Taking `test.fixme` from a pin is the red commit.** A pin may move to the spec of its screen.
- The technique stands in the `describe` title. Specs use the Screenplay layer, and no test waits for a time.
- Join class names with `cx()`. Use only tokens of `styles.css`.
- Copy word for word from the spec. Ids of buttons do not change.
- The owner sees the real screens of 10.6 and 10.7, with every visible move in words and numbers, before the merge. 10.5 moves nothing: its pixel pictures stay the same.
- No saved data, no API and no database change. No new dependency.
- Invented data only.

## Review Focus

1. **She opens a dialog with the keyboard after an earlier press with the mouse.** The focus goes back to the button of the keyboard, not to the one of the mouse. → Task 2
2. **The double tap on a button under the new icon.** The icon takes no press in the first half second, as the buttons. → Task 7
3. **She leaves the page with Back while the deletion runs.** The dialog stays and tells how it ended. → Task 1
4. **The year field is cleared and left empty.** It is refused in words too, and the arrows still work from the month on show. → Task 12
5. **A save is refused, and she saves again and it works.** The line at the button goes back to "Text saved". → Task 14

---

# Batch 10.5 — Repairs with no new look ([#217](https://github.com/denysLystopadskyy/lesson-planner/issues/217))

Closes DEF-110, 111, 114 (of #212), DEF-115, 117 (of #213), DEF-116 (of #214), DEF-118 (of #215), F-11 and F-20.

### Task 1: The deletion can be left, and keeps the keyboard (DEF-110, DEF-111)

**Files:** Modify `app/src/App.tsx`, `app/src/EraseAccountDialog.tsx`. Test: `e2e/features/account-erasure.spec.ts` (move the three pins here).

**Interfaces:** Produces: in `App`, `erasing: "no" | "asking" | "running"`. `EraseAccountDialog` keeps its props.

- [ ] **Step 1:** Move the three pins (DEF-110, two of DEF-111) without `fixme`, and add:
  - `"Back while the deletion runs keeps the dialog, and it says how it ended"`: hold the `DELETE`, press **Yes, delete…**, `page.goBack()`; the dialog is visible; release the answer with 500; the dialog contains `"Nothing was deleted."`. And `"Back does not close the result of the deletion"`: after a finished deletion, `page.goBack()`; "Your account and data are deleted" is visible.
  - `"After a refusal the safe answer has the focus"`: `DELETE` answers 500; **Download a backup first** is focused.
  - `"While it runs a second press sends nothing"`: hold the `DELETE`, press **Yes, delete…** twice; one request.
- [ ] **Step 2:** `npx playwright test account-erasure`. Expected: FAIL with "Received: visible", "Received: inactive" and "Received: 0". The second-press test may pass already; then it is a `Test:` commit with a seeded fault.
- [ ] **Step 3:** In `App`, close it where a question of Account closes with its page (`if (!showAccount && asksAboutAccount)`), only while it is `"asking"`. `onErase` sets `"running"`, and a refusal sets `"asking"`.
- [ ] **Step 4:** In the dialog, give the safe button its focus in an effect that follows the phase, as `QuestionDialog` does, and take `autoFocus` away. Busy buttons have `aria-disabled="true"` and ignore the press; no `disabled`. `styles.css`: the look of `button:disabled` counts for `[aria-disabled="true"]` too.
- [ ] **Step 5:** Run the file again, and `a11y.spec.ts`. Expected: PASS. Commit.

### Task 2: A dialog gives the focus back in Safari too (DEF-114)

**Files:** Create `app/src/pressed-button.ts`. Modify `app/src/main.tsx`, `app/src/Dialog.tsx`. Test: `e2e/features/ui-rules-audit.spec.ts`.

**Interfaces:** Produces: `watchPresses(page: Document): void`, called once in `main.tsx`; `pressedButton(): HTMLElement | null`, the last `button` or `a` that took a press of a pointer, or `null` after a key press **or after a press on anything else**. Without the last part a tap on a free place of the calendar would bring the focus to an older button, in every browser (found by the review of the calendar code, 2027-01-02).

- [ ] **Step 1:** Take `fixme` from the DEF-114 test. Add `"Opened with the keyboard after a press elsewhere, the focus goes back to the button of the keyboard"`: click **Save defaults**, Tab to **Change time zone**, Enter, Escape; **Change time zone** is focused. And `"Opened with a tap beside every button, the focus does not go to an older button"`, at 375 × 667 in the day view: **Next day**, a tap on a free place of the grid, close **Add lesson**; **+ Add lesson** is focused, as today.
- [ ] **Step 2:** Run it. Expected: the first FAILS with "Received: inactive"; the other two should pass today (the calendar one was only read in the code) and guard the change.
- [ ] **Step 3:** In `Dialog`, the opener is `document.activeElement` when that is not the body, else `pressedButton()`.
- [ ] **Step 4:** Run `ui-rules-audit`, `question-second-press`, `account-page` and `places`. Expected: PASS. Commit.

### Task 3: A refused price takes the focus and is marked at its field (DEF-115, DEF-116)

**Files:** Modify `app/src/GroupEditor.tsx`, `app/src/CalendarEditor.tsx`, `app/src/GroupDatesPage.tsx`. Test: `e2e/features/ui-rules-audit.spec.ts`.

**Interfaces:** `CalendarEditorHandle` gets `focusPrice: () => void`.

- [ ] **Step 1:** Take `fixme` from the two tests. In the second, also expect the price field to be focused. Add `"At 320 × 568 the reason for a refused price is in the window"`: after **Save**, `#groupPriceError` is `toBeInViewport({ ratio: 1 })`.
- [ ] **Step 2:** Run. Expected: FAIL with "Received: inactive", `aria-invalid` missing, and "viewport ratio 0".
- [ ] **Step 3:** `GroupEditor.save`: a refused price focuses `priceInput`; a refused currency focuses its select. Lesson dates: `aria-invalid` and `aria-describedby="scheduleError"` on `#selectedDatesPriceInput` while `refusal` is not null; `GroupDatesPage.save` calls `focusPrice()` after a refusal.
- [ ] **Step 4:** A refusal can be about another month than the one on show (`scheduleRefusal` names it). Then the field on screen is not the wrong one: do not mark it, and do not move the focus. Test: `"A refused price of another month does not mark the month on show"`.
- [ ] **Step 5:** Run with `group-price-boundaries` and `schedule-editing`. Expected: PASS. Commit.

### Task 4: The keyboard that fits (DEF-117)

**Files:** Modify `app/src/GroupEditor.tsx`, `app/src/GroupTimesFields.tsx`, `app/src/CalendarEditor.tsx`.

- [ ] **Step 1:** Take `fixme` from the DEF-117 test. Run. Expected: FAIL, five times `null`.
- [ ] **Step 2:** `inputMode="decimal"` on the two prices; `"numeric"` on people, usual length and year. `type` stays `number`; the design system has the exception already.
- [ ] **Step 3:** Run. Expected: PASS. Commit.

### Task 5: No offer to undo while nothing was replaced (DEF-118)

**Files:** Modify `app/src/App.tsx` (the condition of `ImportUndo`). Test: `e2e/features/remote-import.spec.ts` (move the pin here).

- [ ] **Step 1:** Take `fixme` away. Run. Expected: FAIL with "Received: visible".
- [ ] **Step 2:** Draw `ImportUndo` only while `sync.conflict === null`.
- [ ] **Step 3:** Run `remote-import` and `two-tabs`. Expected: PASS. Commit.

### Task 6: An empty name, a look only for a mouse, the phone tries, and the records (F-11, F-20, F-13, F-14)

**Files:** Modify `app/src/group-draft.ts`, `app/src/GroupEditor.tsx`, `app/src/CalendarEditor.module.css`, `app/src/GroupRows.module.css`. Test: `e2e/features/group-management.spec.ts`. Records: the batch page and the DEF rows.

- [ ] **Step 1:** Tests: `"Add Group starts with an empty name, and typing is the whole name"` (after **+ Add Group**, `page.keyboard.type("B2 Adults")`; the value is `"B2 Adults"`), and `"An empty name shows an example"` (placeholder `"For example B2 Adults"`). Run. Expected: FAIL with `"Untitled GroupB2 Adults"`.
- [ ] **Step 2:** `emptyDraft().name` is `""`; the placeholder stands on the name of a new group only. `group-name-partitions.spec.ts` still passes: saved empty it is "Untitled Group".
- [ ] **Step 3:** Put the two hover rules into `@media (hover: hover)`. This is a style rule with no test that can fail first: record it as characterization on the page, or check it in `look-of-controls.spec.ts` with a touch context.
- [ ] **Step 4:** On the batch page, write three test cases for the owner's phone: a price with a comma ("250,50" in **Edit**, then **Save**: is it 250.50?), F-13 (open **Edit** of a group, tap the name, how far is **Save**?) and F-14 (a day with no time: does the field look empty?).
- [ ] **Step 5:** The DEF rows are closed. Run all checks and the whole suite. The pixel pictures did not change, but the one of **Add Group** if there is one. Commit.

---

# Batch 10.6 — Every dialog: a close icon and a way out in view ([#218](https://github.com/denysLystopadskyy/lesson-planner/issues/218))

Closes DEF-112, DEF-103 and #212. **Merged before 8.8b.**

### Task 7: The shared head, and the questions (UI-1)

**Files:** Create `app/src/DialogHead.tsx`, `app/src/DialogHead.module.css`. Modify `app/src/QuestionDialog.tsx`, `app/src/ReviewModal.tsx`, `app/src/Panel.tsx`, `app/src/styles.css` (`.review-head` goes). Test: create `e2e/features/dialog-ways-out.spec.ts`.

**Interfaces:** Produces: `DialogHead({ title: ReactNode, onClose?: () => void })`, the `h3` and, with `onClose`, a button with the name "Close", 44 × 44, at the right end.

- [ ] **Step 1:** One test for each row of a decision table, at 375 × 667: the seven questions ("Clear all data?", both files, "Sign out…", "Delete …?", both discards). `"The close icon of <question> does what <safe answer> does"`: the icon is 44 × 44, its right edge is within 16 of the panel's edge, in the viewport; after it the question is gone and the server holds the same data; for a discard, what she typed is still in the field. And `"A question opens with the focus on its safe answer, not on the icon"`. And for the early press: a double click on **Sign out** at the place of the icon leaves the question open.
- [ ] **Step 2:** Run. Expected: FAIL, no button "Close".
- [ ] **Step 3:** Build `DialogHead` with the sizes of `.review-head`, and use it in the questions and in `ReviewModal`. The pictures of the payment message do not change.
- [ ] **Step 4:** The panel and the sheet: the icon takes the place of the word "Close". It counts for all five: a lesson, a day, **Add lesson**, **Payment messages** and **Show groups** (the last one opens on a phone from "Show: all"; the owner's card did not name it, so the card of Task 11 does). Their head stays sticky. The tests of 10.4 find the button by its name "Close", so they still pass.
- [ ] **Step 5:** Run with `question-second-press`, `template-review-dialogs`, `calendar-lesson`, `look-of-controls`. Expected: PASS. Commit.

### Task 8: The time zone and "Changed on another device" (DEF-112, F-7)

**Files:** Modify `app/src/TimeZoneDialog.tsx`, `app/src/ConflictDialog.tsx`, `app/src/styles.css`. Test: `dialog-ways-out.spec.ts`.

**Interfaces:** Produces: the class `dialog-answers` beside `dialog-actions`: under 40rem a column with the main answer on top, each as wide as the panel's text. `QuestionDialog` uses it in place of its own `answers` and `lastOnTop`.

- [ ] **Step 1:** Move the DEF-112 pin here, split by dialog, and add the conflict dialog: each button is 311 wide at 375. Tests: `"The time zone closes without a question, and keeps the stored zone"` for the icon; `"Changed on another device has no close icon"`, for its three kinds; `"On a laptop the main answer is last"` for the conflict, "Clear all data?" and the deletion, with the whole order of the spec (compare the left edges at 1280 × 800).
- [ ] **Step 2:** Run. Expected: FAIL with 67, 200 and 146, and with the order.
- [ ] **Step 3:** Build it. In both dialogs the order in the page is the order of the laptop, and the phone turns it round, as `QuestionDialog` does.
- [ ] **Step 4:** Run with `account-time-zone`, `two-tabs`, `remote-save`. Expected: PASS. Commit.

### Task 9: The deletion fits (DEF-103, DEF-112)

**Files:** Modify `app/src/EraseAccountDialog.tsx`, `app/src/backup.ts` only if its words are used nowhere else. Test: `account-erasure.spec.ts`.

- [ ] **Step 1:** Change the test of the words: the list has `"your planner: 2 groups, 3 lessons, your message text"`, `"every earlier saved version"`, `"your sign-in record"`; the dialog has `"You cannot undo this."`, `"First close this planner in other tabs: they can save it again."` and `"A planner that an old version of this app kept in this browser stays there."`. New: `"At 375 × 667 the whole question is in view"` (the panel does not scroll; the title and the three buttons are in the viewport), the same after a refusal for the three buttons, `"While it works there is no close icon"`, and `"The close icon of the last screen does what Close does"` (the page loads again).
- [ ] **Step 2:** Run. Expected: FAIL on the words and on **Cancel**.
- [ ] **Step 3:** Write the text of the spec. The button is "Save a backup first". An account with no message text says `"your planner: 2 groups, 3 lessons"`.
- [ ] **Step 4:** Run with `question-second-press`. Expected: PASS. Commit.

### Task 10: The buttons stay in view (UI-1, UI-8)

**Files:** Modify `app/src/styles.css`. Test: `dialog-ways-out.spec.ts`.

- [ ] **Step 1:** For the deletion, a file question and the time zone at 320 × 568 and at 375 × 300: `"One way out is whole in the window, before and after a scroll to the end"`. For the time zone also: the focused field is whole in the window and not under the buttons.
- [ ] **Step 2:** Run. Expected: FAIL for the deletion at 320 × 568 after the scroll to the top, and for the time zone at 375 × 300.
- [ ] **Step 3:** Make the sticky foot of `#reviewModal` the style of the two classes `dialog-answers` and `dialog-actions`, in whatever scrolls around them, and not of `.modal` only. Where nothing scrolls, nothing moves. **The panel of the calendar does not change here:** its buttons have the class `actions` of `Panel.module.css`. Batch 8.8b is the first that puts a long list with a main button there, so it uses `dialog-answers` in the sheet and in the side panel, with its own test (#173).
- [ ] **Step 4:** Run the whole suite. New pixel pictures: only those of dialogs. Commit.

### Task 11: Pictures, the owner's card, and the records of 10.6

- [ ] **Step 1:** Linux pictures with `baselines.yml`; look at each.
- [ ] **Step 2:** The card for the owner: each visible move with its numbers at 375, also what a review found after the demo, and the icon in **Show groups**.
- [ ] **Step 3:** `ui-design.md`: the section "A close icon in every dialog" says that it is built, and so does UI-1; the rows of DEF-103 and DEF-112 are closed.

---

# Batch 10.7 — Forms and pages ([#219](https://github.com/denysLystopadskyy/lesson-planner/issues/219))

After 8.8b. Closes DEF-113, #213, #214 and #215.

### Task 12: Lesson dates (F-16, F-17, F-18, F-19)

**Files:** Modify `app/src/CalendarEditor.tsx`, `app/src/CalendarEditor.module.css`. Test: `e2e/features/calendar-navigation-boundaries.spec.ts`, `look-of-controls.spec.ts`.

- [ ] **Step 1:** Tests, 2-value boundary values for the year: 1999 and 2101 are refused with `"Choose a year from 2000 to 2100."`, the field keeps the text, has `aria-invalid="true"` and the text as its description; 2000 and 2100 are taken; an empty field is refused. `"The refusal goes when the month changes with an arrow"`: the field shows the year on show again. `"Done saves while the year is refused"`.
- [ ] **Step 2:** Tests of sizes: at 375 **Today** and **Clear Month** start and end with the grid, and no two controls of the toolbar are nearer than 8; at 768 with touch each day and heading is 44 high; at 1280 with a mouse the sizes of today; with the root text at 200 % at 375 `scrollWidth` is not larger than `clientWidth`.
- [ ] **Step 3:** Run. Expected: FAIL. Build: `onBlur` keeps a refused draft and sets the refusal; the media query of the days is `(width < 40rem), (pointer: coarse)`.
- [ ] **Step 4:** Run with `calendar-keyboard` and `schedule-editing`. Expected: PASS. Commit.

### Task 13: The round has a way back (F-12)

**Files:** Modify `app/src/GroupSetup.tsx`, `app/src/GroupFormPage.tsx`, `app/src/App.tsx`. Test: `e2e/features/group-setup.spec.ts`.

**Interfaces:** `GroupFormPage` gets `onAllGroups?: () => void`; with it the button **All groups** of `GroupPage` stands at the top.

- [ ] **Step 1:** Tests: `"All groups leaves the round, and the saved groups stay"`; `"All groups asks when something is typed"` ("Keep editing" stays at the group, "Discard it" shows Groups).
- [ ] **Step 2:** Run. Expected: FAIL, no button. Build it with `leave`, as the places do.
- [ ] **Step 3:** Run. Expected: PASS. Commit.

### Task 14: Account and the messages (DEF-113, F-21, F-23, the refused save, F-18 for the places)

**Files:** Modify `app/src/App.tsx`, `app/src/AccountView.tsx`, `app/src/StorageError.tsx`, `app/src/SyncIndicator.tsx`, `app/src/styles.css`, `app/src/PlacesBar.module.css`. Test: `account-page.spec.ts`, `remote-save.spec.ts`, `sign-in.spec.ts`, `look-of-controls.spec.ts`.

**Interfaces:** `AccountView` gets `signingOut: boolean`. `SyncIndicator.tsx` exports `hasNotice(sync: SyncState): boolean`, true for the three problems that `SyncNotice` draws.

- [ ] **Step 1:** Tests: the DEF-113 pin without `fixme`; the link of the sign-in message has a touch area of 44. `"Sign out says that it works, and takes one press"`: hold `/sign-out`; the button says `"Signing out…"`; a second press; one request. `"A sign-out that fails gives the button back"`. `"A refused save is told at the button"`: `changes` answers 400; beside **Save text** stands `"Not saved. See the message at the top."`; then it answers as normal, she saves again, and it says `"Text saved"`. The same words for `401` and `503`. `"A save that is tried again says so"`, with no network: `"Not saved — retrying"`. At 768 with touch each place is 44 high.
- [ ] **Step 2:** Run. Expected: FAIL. Build it: `savedWords` in `App` asks `hasNotice(sync)` first.
- [ ] **Step 3:** Run the whole suite. Expected: PASS. Commit.

### Task 15: Pictures, the owner's card, and the records of 10.7

- [ ] As Task 11. Also: the results of the two tries on the phone (F-13, F-14); a DEF row for each that is a defect.
