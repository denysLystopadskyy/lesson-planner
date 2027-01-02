# RP-21 — The app against the numbered UI rules

Audit of **2027-01-02**. The owner asked for it the same day: an audit of every screen and workflow against Apple's guidelines, a ticket for each thing found, and then a design of the solutions. The rules are `UI-1` to `UI-38` in [ui-design.md](../../../.claude/context/ui-design.md#the-numbered-rules-2027-01-02), and their reasons are in [RP-20](../rp20-apple-guidelines/rp20-apple-guidelines.md).

## Short answer

1. **No data is in danger.** Nothing found has the severity high.
2. **25 findings:** 10 defects, 13 improvements (change requests) and 2 anomalies. One defect was known ([DEF-103](../../plan/def-registry.md)); 9 are new, DEF-110 to DEF-118.
3. **The weakest screen is "Delete your account and data?".** Three findings are about it alone, and two more about it and other dialogs. She opens it rarely.
4. **The one to repair first is [F-9](group-forms.md):** on a small phone a refused price looks as if **Save** does nothing.
5. **The new calendar of batch 10.4 is the best part.** No defect, and five small points, in a [comment on #179](https://github.com/denysLystopadskyy/lesson-planner/issues/179#issuecomment-8312037213).
6. **A real phone is still needed** for the keyboard.

## The pages and the tickets

| Page | Findings | Ticket |
| --- | --- | --- |
| [The dialogs](dialogs.md) | F-1 to F-8 | [#212](https://github.com/denysLystopadskyy/lesson-planner/issues/212) |
| [The forms of a group](group-forms.md) | F-9 to F-14 | [#213](https://github.com/denysLystopadskyy/lesson-planner/issues/213) |
| [Lesson dates](lesson-dates.md) | F-15 to F-20 | [#214](https://github.com/denysLystopadskyy/lesson-planner/issues/214) |
| [Account and the messages](account-messages.md) | F-21 to F-25 | [#215](https://github.com/denysLystopadskyy/lesson-planner/issues/215), and comments on [#128](https://github.com/denysLystopadskyy/lesson-planner/issues/128) and [#166](https://github.com/denysLystopadskyy/lesson-planner/issues/166) |

**The defects**

| Finding | DEF | Severity (proposed) | Priority (proposed) |
| --- | --- | --- | --- |
| [F-1](dialogs.md) Back leaves the question about the deletion open over another page | DEF-110 | low | low |
| [F-2](dialogs.md) The deletion loses the keyboard | DEF-111 | medium | low |
| [F-3](dialogs.md) On a small phone the deletion does not fit | DEF-103 | low | low |
| [F-4](dialogs.md) Three dialogs have narrow buttons on a phone | DEF-112 | low | low |
| [F-5](dialogs.md) In Safari the focus is lost after a dialog that was opened with a press | DEF-114 | low | low |
| [F-9](group-forms.md) A refused price of a group leaves the focus on Save | DEF-115 | medium | medium |
| [F-10](group-forms.md) Five number fields do not ask for the number keyboard | DEF-117 | low | medium |
| [F-15](lesson-dates.md) A refused price in Lesson dates is not marked at its field | DEF-116 | low | low |
| [F-21](account-messages.md) Undo the import is 24 pixels high | DEF-113 | low | low |
| [F-22](account-messages.md) Two messages say the opposite | DEF-118 | low | low |

**The payment message** was changed on the same day ([DEF-102](../../plan/def-102-copy-and-close.md)), so its two points went to the session that changes it, and not into a ticket: **Edit the text** shows 21 of its 44 pixels at 375 × 667 while the payment details are not filled in, and at a text size of 200 % it lies under the row of buttons.

## The rule table

One row for each rule, for `main` at `9d2b141`. 11 hold, 23 are broken at least in part, 3 do not apply yet, and 1 is not checked. Five of the broken ones are broken only by a line that the records have already (UI-2, UI-6, UI-17, UI-19, UI-21).

| Rule | Result | What was measured |
| --- | --- | --- |
| UI-1 | broken | [F-3](dialogs.md), [F-7](dialogs.md). Holds: the payment message at all sizes; the questions at the three phone sizes. The close icon in the other dialogs is decided and not built |
| UI-2 | broken | 1 way out beside each main button. "Changed on another device" with **Reload** alone: known, nothing new: the line in ui-design.md, "Found after the card: not asked" |
| UI-3 | broken | [F-6](dialogs.md). Holds: 8 forms ask in each way out that was tried. The start time in the week does not ask either; batch 10.4 replaces it, and there it asks |
| UI-4 | holds | 2 open dialogs at most, and the second is a question |
| UI-5 | broken | [F-8](dialogs.md). Holds: 3 answers at most, and each has a verb |
| UI-6 | broken | the safe answer has the focus in each question. The order in two dialogs: known, nothing new: the line in ui-design.md, "Found after the card: not asked" |
| UI-7 | broken | [F-3](dialogs.md). Holds: no other question scrolls at 375 × 667 |
| UI-8 | broken | [F-7](dialogs.md), [F-13](group-forms.md). Holds: the payment message. It needs a real phone |
| UI-9 | holds | read in the styles: no `dvh` and no `interactive-widget`. The bar of the places is the only thing fixed at the foot; what an older iPhone does with it was not tried |
| UI-10 | holds | each field is 16 pixels; the viewport tag forbids no zoom |
| UI-11 | broken | [F-10](group-forms.md), 5 fields. Holds: the two default numbers on Account |
| UI-12 | not checked | needs a phone, upright and sideways. Read in the styles: the bar of the places adds `env(safe-area-inset-bottom)` |
| UI-13 | broken | [F-18](lesson-dates.md), [F-21](account-messages.md). The start time of the week is 32 high, approved in batch 10.1, and batch 10.4 replaces it. Holds: every other control at 375 is 44 or more |
| UI-14 | broken | [F-17](lesson-dates.md). Holds: 8 or more between the buttons of the other pages and dialogs |
| UI-15 | holds | 0 pixels sideways in 318 pictures, and the same controls at each size |
| UI-16 | holds | 3 places, 1 with `aria-current`. No control stays under the bar after a scroll |
| UI-17 | broken | 1 main button or 0. Account and Groups with the start card: known, nothing new: the line in ui-design.md, "Found after the card: not asked" |
| UI-18 | broken | [F-19](lesson-dates.md), with the text at 200 %. Holds: zoom of 200 % at 1280 × 800: nothing cut. A name of 40 letters wraps. The smallest text is 14 |
| UI-19 | broken | the questions are before a loss. "Sign out of this planner?": known, nothing new: the line in ui-design.md, "Found after the card: not asked" |
| UI-20 | does not apply | the bar with Undo comes with batch 10.4. There it holds: still there after 61 seconds |
| UI-21 | broken | a refused copy is in view at 375 × 667. A refused save at the top of the page: known, nothing new: the line in ui-design.md, "Found after the card: not asked". New number for it: 604 pixels above the window after **Save text** at 375 × 667 |
| UI-22 | broken | [F-23](account-messages.md), [F-24](account-messages.md). Holds: every save, **Try again**, and "Copied!" goes after 500 ms |
| UI-23 | broken | [F-25](account-messages.md). Holds: each button has a verb or is a place; no "click" |
| UI-24 | broken | [F-9](group-forms.md), [F-15](lesson-dates.md). Holds: people 0, 1000 and 2.5, and the default price |
| UI-25 | holds | with no data: 1 sentence and 1 button. After a reload Groups is still Groups |
| UI-26 | holds | 0 controls without a name in 318 pictures |
| UI-27 | broken | [F-2](dialogs.md), [F-5](dialogs.md). Holds in Chromium: each stop of Tab on 10 pages and dialogs shows a ring, none under the bar. Tab in WebKit was not checked, because it depends on a setting of the Mac |
| UI-28 | broken | [F-22](account-messages.md). A new week is not announced: known, DEF-039. Holds: errors are an `alert`, and the saved line a `status`. "Copied!" is only a new word on the button that has the focus; a screen reader was not tried |
| UI-29 | holds | axe: 0 problems with contrast in 59 states at 2 sizes. 12 states in grey: each meaning is still there in words or a sign |
| UI-30 | holds | no gesture on `main`. With "reduce motion" 0 moving parts on Account with a question, without it 3 |
| UI-31 | broken | [F-11](group-forms.md). Holds: price, currency and length are filled from the defaults |
| UI-32 | broken | [F-16](lesson-dates.md). Holds: the numbers of a group. An empty time in WebKit: [F-14](group-forms.md) |
| UI-33 | does not apply | batch 10.4 replaces the week. In its build add, open, change and "today" start where Apple starts them; move comes with batch 8.8b |
| UI-34 | does not apply | dragging is batch 8.8c |
| UI-35 | holds | a refused copy tells the reason in view, and the text is still there. On an iPhone not tried here; the owner tried it on 2027-01-02 |
| UI-36 | broken | [F-12](group-forms.md). Holds: the page of a group and its forms |
| UI-37 | holds | `localStorage` and `sessionStorage` are empty |
| UI-38 | broken | [F-20](lesson-dates.md). Holds: nothing appears only under the mouse |

## How it was done

- **Test object:** `main` at `9d2b141`, and for the calendar the branch of batch 10.4 at `7b282e5`. The built app on the local server, with invented data. Production and a real account were never opened.
- **Test basis:** the numbered rules, the approved design system, the batch pages of 10.1 to 10.3, and WCAG 2.2 AA.
- **Every state:** 60 states, each at 320 × 568, 375 × 667, 375 × 812, 768 × 1024 (touch) and 1280 × 800, and each state with a field also at 375 × 300: 318 pictures with their measurements in each engine.
- **Engines:** Chromium, and WebKit 26.6, both of Playwright. Every control has the same size in both.
- **Workflows:** 69 ways out of pages and dialogs, 41 workflows, and the checks of the rule table: a slow and a refusing server, a refused clipboard, limits typed by hand, text and zoom at 200 %, Tab, axe, grey, "reduce motion".
- **Techniques:** checklist-based testing with the 38 rules as the checklist, state transition testing for the ways out, equivalence partitioning for refused values, and error guessing.
- **Duplicates:** the registry and all issues were searched by words. The words stand in each finding.
- **Defect or improvement:** a finding is a defect when it breaks something that counted when the screen was built. When only a numbered rule asks for more, it is an improvement.

## The pins

Each new defect has a test of the desired behaviour in `e2e/features/ui-rules-audit.spec.ts`, marked `test.fixme`. Each was run without the mark first, and failed for the stated reason. Command: `npx playwright test ui-rules-audit`. There is no batch page, so the failures stand here.

| DEF | Test | It failed with |
| --- | --- | --- |
| DEF-110 | "Back closes the question about the deletion" | `locator('#eraseAccountModal')`, expected hidden, received visible |
| DEF-111 | "Cancel in the deletion gives the focus back to the button that opened it" | `Delete my account and data`, expected focused, received inactive |
| DEF-111 | "The keyboard stays in the deletion while it runs" | `:focus` in the dialog after Tab, expected 1, received 0 |
| DEF-112 | "The buttons of the time zone and of the deletion have the full width" | **Save** 67 and **Download a backup first** 200, expected 311. The conflict dialog is not in the test |
| DEF-113 | "Undo the import is as high as a button" | expected 44 or more, received 24. The link in the message of a refused save is not in the test |
| DEF-114 | "In a browser that gives a pressed button no focus, as Safari does, the focus still goes back to it" | **Change time zone**, expected focused, received inactive |
| DEF-115 | "A refused price of a group takes the focus" | `#groupPriceInput`, expected focused, received inactive |
| DEF-116 | "A refused price in the lesson dates is marked at its field" | `aria-invalid`, expected "true", received nothing |
| DEF-117 | "A price asks for the decimal keyboard, and a whole number for the numeric one" | five fields, each received `null` |
| DEF-118 | "The page does not say that the backup was loaded while the dialog says that nothing was replaced" | "everything here was replaced", expected hidden, received visible |

The causes named in the marks are still there in the branch of batch 10.4 (`7b282e5`), read in the code.

## Not checked, and limits

- **The low window is not a real keyboard: it can find a defect and cannot prove that there is none.**
- No real iPhone, Android phone or tablet, and no screen reader. Safari itself was not used: WebKit of Playwright is its engine, not the app.
- Firefox was not used.
- Tab in WebKit, and the picker of a date or a time on a phone.
- The sign-in page of Google.
- **The skill `applying-ui-rules` was not in the list of this session,** because the session began before the skill was merged. Its files were read and followed. A session that starts after the merge should list it; this was not tried.

## Outside the rules

Seen, and not counted: every page has the same title in the browser tab; the screens "could not be loaded" and "closed" have no main heading (axe, best practice); Account is 3.5 windows long on a phone; on the page of a group with many planned months the newest month is on top, not this one. Four messages about a refused file are still alerts of the browser, approved with batch 10.2.
