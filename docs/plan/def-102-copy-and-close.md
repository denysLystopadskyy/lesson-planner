# Batch DEF-102 — The payment message closes soon, and its way out is in view

Phase 10 · [Plan home](README.md) · Defects: [DEF-102 and DEF-092](def-registry.md) ·
Prev: [10.3](p10-03-three-places.md) · Next: [10.4](p10-04-calendar.md) · Issue: none

This page holds the cause, the owner's approval, the test conditions and the
test evidence.

## Goal

After **Copy & Close** the payment message closes before it looks stuck. On a
phone a way out of it is always in view.

## Test basis

- The owner's report of 2027-01-02, word for word: "Copy & close does not close
  modal and modals does not have close button - no way to close except clicking
  outside, which is hard on mobile".
- [DEF-092](def-registry.md): at 375 × 667 only 33 of the 44 pixels of **Copy &
  Close** show.
- `app/src/ReviewModal.tsx`, `app/src/Dialog.tsx`, `app/src/styles.css`.

## Cause

**There are two causes, and neither is a failed close.**

1. **The pause was too long.** After a good copy the button said "Copied!" and
   the message stood still for one second. The owner saw that, took it for
   "does not close", and tapped beside the message first. A tap there closes it
   too. So the timer never got its turn.
2. **The buttons were out of view.** They were the last row of a panel that
   scrolls, and nothing says that it scrolls. So **Cancel** was there and could
   not be seen.

**What shows cause 1.** The owner's answers on two cards, 2027-01-02:

| Question                                          | Answer, word for word                                                  |
| ------------------------------------------------- | ---------------------------------------------------------------------- |
| What did you see right after the tap?             | "\"Copied!\", stayed open"                                             |
| Was the message really copied?                    | "Yes, I could paste it"                                                |
| Which phone and browser?                          | "mac os chrome safari, iphone safari"                                  |
| Touch nothing and count to five. What happened?   | "yeah, it is closing, i did not wait till the end of the pause"        |
| What did you do after "Copied!"?                  | "Tapped outside soon"                                                  |
| What do you see at the bottom, without scrolling? | "not sure"                                                             |
| Where do you miss a close button?                 | "\"Cancel\" is enough" (the option goes on: "If it is always in view") |

**What was ruled out, with evidence.** The suite runs on a fake clock and with a
stand-in for the clipboard, so it had never tried the real ones. A probe did:
the built app, a real clock and the real clipboard, invented data.

| Try                                                                                                                                                                                      | Result                                           |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| Chromium 153 and Chrome 159                                                                                                                                                              | closed between 0.9 and 1.2 s                     |
| Seven ways in, in Chrome 159 and in WebKit (Playwright 1.58.2): changed text, two taps, a tap every 0.4 s, from the group page, back from Account, another tab at once, a second message | closed in all 14                                 |
| 40 groups; a processor 6 times slower; an API that answers after 3 s; offline                                                                                                            | closed in all 4                                  |
| The public files of the live site against this build                                                                                                                                     | the same, but for the address of the sign-in     |
| A browser that refuses the clipboard                                                                                                                                                     | the red line, and the message stays, as designed |
| The version of batch 10.2, in an old tab                                                                                                                                                 | the probe did not get to the message: no result  |

**What shows cause 2.** Pixels of **Cancel** and of the main button in view when
the dialog opens, of 44, on `main` at `8e9362d`. Chrome and WebKit gave the same.
The low sizes stand for a phone with its keyboard. They are **not** a real
keyboard.

| Dialog                              | Ways out beside Escape and a tap outside | 320 × 568 | 375 × 667 | 375 × 812 | 320 × 300 | 375 × 300 |
| ----------------------------------- | ---------------------------------------- | --------- | --------- | --------- | --------- | --------- |
| Payment message, the app's own text | Cancel, Copy & Close                     | **0**     | **33**    | 44        | **0**     | **0**     |
| Payment message, her own text       | Cancel, Copy & Close                     | 44        | 44        | 44        | not tried | **0**     |
| Time zone                           | Cancel, Save                             | 44        | 44        | 44        | **0**     | **0**     |
| Delete my account                   | Cancel, two more                         | 44        | **13**    | 44        | 44        | 44        |
| Discard what you typed?             | Keep editing, Discard it                 | 44        | 44        | 44        | 44        | 44        |
| Delete this group?                  | Keep the group, Delete group             | 44        | 44        | 44        | 44        | 44        |
| Sign out                            | Stay signed in, Sign out                 | 44        | 44        | 44        | 44        | 44        |

"Delete my account" scrolls to its focused button, so its **Cancel** is cut off at
375 × 667 only: [DEF-103](def-registry.md), with a skipped test. Four more were read in the code and
not measured: the time of a lesson (Cancel, Save), Clear all data (Keep my data),
the question before a file is loaded (Keep my planner), and "Changed on another
device", which has no way out on purpose.

## Existing solutions

- [Apple, Sheets](https://developer.apple.com/design/human-interface-guidelines/sheets):
  **Cancel** is paired with the button that completes the task, and a close or
  cancel button belongs on the leading edge at the top.
- `position: sticky`, in the browser, keeps the row at the foot of the panel. No
  library and no script.
- How long "Copied" stays in known components: 2 seconds in Carbon, 0.45 in an
  example of Symfony. Those keep their page open. Here the message waits for the
  word, so it is short.

## UI research, demo and approval

The demo was the live app with the new style put into the page by a script, in
pictures before and after at 320 × 568, 375 × 667, 375 × 812 and 768 × 1024, with
invented data. No app code was written before the answers. The owner answered on
2027-01-02, word for word:

- The pause: "0.5 second and close icon at the top left corner".
- The buttons that stay in view: "Approve as shown".
- One pull request for both: "One pull request (Recommended)".
- The icon: "Icon and short title (Recommended)".
- Where the icon should be: "Every dialog". The card said that this is a separate
  change with its own pictures. It is **not** in this batch. It is recorded in
  [ui-design.md](../../.claude/context/ui-design.md).

**Every visible move,** measured in the built app. All match the cards.

| Size                  | The app's own text                                                                                               | Her own text                                                       |
| --------------------- | ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Every size            | A close icon of 44 × 44 left of the title. The title is "Payment message" and starts 30 pixels more to the right | The same                                                           |
| 320 × 568             | The buttons move up 152, from 0 to 44 pixels in view. The title takes one line, and what is under it moves up 34 | The panel is 34 lower in height: the title down 17, the rest up 17 |
| 375 × 667             | The buttons move up 27, from 33 to 44 in view. "Edit the text" is half behind them until the panel scrolls 27    | Nothing else moves                                                 |
| 375 × 812, 768 × 1024 | Nothing else moves                                                                                               | Nothing else moves                                                 |
| 375 × 300             | The buttons move up 394, from 0 to 44 in view                                                                    | The buttons move up 256, from 0 to 44 in view                      |

**Not on a card:** the cross is the `CrossIcon` of the branch of batch 10.4, so that
the app has one cross. In the pictures it had slightly longer arms. The red line of a
refused copy scrolls into view.

## Product risks

| Risk                                                                                 | Likelihood | Impact | Risk level | Effect on testing                               |
| ------------------------------------------------------------------------------------ | ---------- | ------ | ---------- | ----------------------------------------------- |
| New: with the buttons in view, the red line of a refused copy is behind them, unseen | high       | high   | high       | C4, at two sizes, and a fault put in on purpose |
| New: the close icon loses typed text with no question                                | low        | medium | low        | C2 runs the decision table of 10.3 for the icon |
| The change moves the message on the sizes the owner approved before                  | medium     | low    | low        | The tests of 10.3 C14 stay as they were         |

## Entry criteria

- [x] Batch 10.3 is merged.
- [x] The test basis above is written down.
- [x] This batch can pass its own exit criteria with only what it ships.

## Test conditions

| ID  | Test condition                                                                                          | Test level     | Test type                 | Technique               | Coverage items                                  | File                              |
| --- | ------------------------------------------------------------------------------------------------------- | -------------- | ------------------------- | ----------------------- | ----------------------------------------------- | --------------------------------- |
| C1  | "Copied!" stays for half a second, and then the message closes                                          | System testing | Functional, black-box     | Boundary value analysis | 2: 499 ms, 500 ms                               | `template-review-dialogs.spec.ts` |
| C2  | The close icon is a way out like Cancel: it asks when the text was changed, and only then               | System testing | Functional, black-box     | Decision table testing  | 2 rules: changed, not changed                   | `template-review-dialogs.spec.ts` |
| C3  | The close icon, Cancel and Copy & Close are in full view, and the last two also at the end of the panel | System testing | Non-functional: usability | Boundary value analysis | 4: 320 × 568, 375 × 667, 375 × 300; the Tab key | `look-of-controls.spec.ts`        |
| C4  | The red line of a refused copy is in full view, above the buttons                                       | System testing | Functional, black-box     | Error guessing          | 2: 320 × 568, 375 × 667                         | `look-of-controls.spec.ts`        |

## Tasks

- [x] Ask the owner what the screen showed; try it with real time and a real clipboard.
- [x] Measure the ways out of every dialog in reach.
- [x] Pictures and the owner's answers.
- [x] C1, then C2 to C4, each test first.
- [x] The records.

## TDD log

| Step  | Commit    | Command                                                            | Result                                     |
| ----- | --------- | ------------------------------------------------------------------ | ------------------------------------------ |
| Red   | `ac70e06` | `npx playwright test e2e/features/template-review-dialogs.spec.ts` | fails with: `toHaveCount(expected) failed` |
| Green | `227060d` | `npx playwright test e2e/features/template-review-dialogs.spec.ts` | passes                                     |
| Red   | `e3e247e` | `npx playwright test e2e/features/look-of-controls.spec.ts`        | fails with: `viewport ratio 0`             |
| Green | `1eae90e` | `npx playwright test e2e/features/look-of-controls.spec.ts`        | passes                                     |

C4 at 320 × 568 passed in the second Red commit: there the test itself scrolled to
the button, as she had to. The fault F1 below shows that it can fail.

## Acceptance criteria

- [ ] **Given** a payment message on a phone **When** she taps **Copy & Close**
      **Then** the button says "Copied!" and the message is gone before she looks
      for another way out.
- [ ] **Given** a payment message on a phone **When** it opens **Then** she sees
      **Cancel**, **Copy & Close** and the close icon without scrolling.

Both wait for the owner's own phone after the merge.

## Exit criteria

- [ ] `format:check`, `lint`, `typecheck`, `typecheck:app`, `typecheck:api`,
      `check:pii`, `test:unit`, `test:e2e` exit 0 in CI.
- [x] Coverage: 10 of 10 coverage items.
- [x] The TDD log is complete.
- [x] Every new anomaly has a DEF row or an explanation on this page.
- [ ] Counts: `test:unit` 4,173 passed and 19 skipped; `test:e2e` 708 passed, 16 skipped (one is the new pin of DEF-103)
      and 2 failed, locally on port 4199, because port 4173 was in use. The two failed
      tests of `sign-in-screen.spec.ts` have port 4173 written in them. CI runs them on it

## Confirmation and regression testing

- **Confirmation testing of DEF-092:** its skipped test asked that the panel does
  not scroll at all. The owner approved another repair: the panel scrolls and the
  buttons stay. So the test is replaced by C3, which runs the same case (375 × 667,
  the text of the app), and no skip is left.
- **Regression testing:** the whole suite. The closest tests are 10.3 C14, C17, C18
  and C19. The picture `review-dialog.png` is new for macOS and Linux.

## Fault seeding

| Defect put in on purpose                                     | Result                                                |
| ------------------------------------------------------------ | ----------------------------------------------------- |
| F1: the red line does not scroll into view                   | C4 fails at both sizes                                |
| F2: the panel keeps no space for the buttons when it scrolls | C3 fails with the Tab key, and C4 fails at both sizes |

## Results

Measured on 2027-01-02 on macOS, Chrome 159 and WebKit (Playwright 1.58.2): the
positions are the same in both at the four approved sizes. **At 375 × 300 they
differ:** WebKit scrolls the field with the focus, so the title and the close icon
start out of view there. **Cancel** and **Copy & Close** stay in view.

**DEF-089 is a little wider** (a double tap on **Copy message** copies at once): the
button now stands where a row can be when the page is scrolled. Its row has the
numbers.

**Not verified:**

- A real iPhone or Android phone, and a real keyboard. An iPhone may lay its
  keyboard over the foot of the message. Then the close icon at the top is the way
  out.
- A screen reader. "Copied!" is now there for half a second.
- The time of a lesson, Clear all data, the question before a file is loaded, and
  "Changed on another device" were not measured.

## Merge order and dependencies

Depends on 10.3. Deployable: yes: one dialog changes, and no data. The branch of
batch 10.4 changes the same style sheet and adds the same `CrossIcon` to
`app/src/icons.tsx`: keep one.
