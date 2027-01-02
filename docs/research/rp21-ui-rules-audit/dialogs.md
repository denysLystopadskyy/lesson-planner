# RP-21 — The dialogs

[RP-21](rp21-ui-rules-audit.md) · [The numbered rules](../../../.claude/context/ui-design.md#the-numbered-rules-2027-01-02) · [DEF registry](../../plan/def-registry.md)

Ticket: [#212](https://github.com/denysLystopadskyy/lesson-planner/issues/212), one change for all dialogs except the payment message.

## F-1. Back leaves the question about the deletion open over another page

- **Kind:** defect, [DEF-110](../../plan/def-registry.md)
- **Basis:** no rule names it. The other questions of Account close with Back, and a question that stands over another page asks about something that she left
- **Where:** Account > **Delete my account and data**, at 375 × 667 and 1280 × 800
- **Steps:** 1. Open Calendar, then Account. 2. Press **Delete my account and data**. 3. Press the browser's Back.
- **Measured:** the page below changes to Calendar, and the question stays on top of it, with all its buttons
- **Expected:** Back closes the question
- **Evidence:** measured in Chromium and WebKit; invented data
- **Severity (proposed):** low: nothing is lost, and each answer still does what it says
- **Priority (proposed):** low: this dialog is opened rarely
- **Known as:** new; searched "Back", "deletion", "erase". DEF-091 is the other half: Back closes the question **and** goes to the page before. That is so for the four other questions of Account too

## F-2. The deletion loses the keyboard

- **Kind:** defect, [DEF-111](../../plan/def-registry.md)
- **Basis:** UI-27; WCAG 2.2 AA 2.1.1 and 2.4.3; the [design system](../../superpowers/specs/2026-12-31-design-system.md) (approved 2026-12-31): "returns to the button that opened it", and a busy button "keeps its focus"
- **Where:** the same dialog, every size
- **Steps:** 1. Open the dialog with the keyboard. 2. Press **Cancel**. Or press **Yes, delete my account and data** with a slow or a refusing server.
- **Measured:** after **Cancel** the focus is on the page body. While the deletion runs all three buttons are `disabled`: the focus is on the body, and Tab reaches nothing in the dialog. After a refusal the focus is on the body too, and the next Tab reaches **Cancel**. At 375 × 667 the panel can scroll then, and axe reports `scrollable-region-focusable` (serious)
- **Expected:** the focus goes back to the button, and stays in the dialog while it works
- **Evidence:** measured in Chromium and WebKit; axe in Chromium; invented data
- **Severity (proposed):** medium: two WCAG criteria fail, the data is safe
- **Priority (proposed):** low: this dialog is opened rarely
- **Known as:** new; searched "focus", "deletion". DEF-023 was about other dialogs and is fixed

## F-3. On a small phone the deletion does not fit

- **Kind:** defect, [DEF-103](../../plan/def-registry.md)
- **Basis:** UI-1, UI-7, and the basis that its row names
- **Where:** the same dialog, at 375 × 667 and 320 × 568
- **Steps:** 1. Open the dialog. 2. Let the server refuse the deletion.
- **Measured:** at 375 × 667 the content is 676 high in a panel of 629, and 13 of the 44 pixels of **Cancel** show. New: at 320 × 568 (772 in 530) the dialog opens scrolled by 242, so the title and the first warning are above the window. After a refusal at 375 × 667 no button is whole in view (766 in 629)
- **Expected:** a question does not scroll, and a way out is whole in view at each moment
- **Evidence:** measured in Chromium and WebKit; invented data
- **Severity (proposed):** low, as in its row
- **Priority (proposed):** low, as in its row
- **Known as:** **known: DEF-103**. Its row says that 320 × 568 shows **Cancel** in full, which is right; the title is what is lost there

## F-4. Three dialogs have narrow buttons on a phone

- **Kind:** defect, [DEF-112](../../plan/def-registry.md)
- **Basis:** the [design system](../../superpowers/specs/2026-12-31-design-system.md) (approved 2026-12-31): "On a phone: 16 px from the sides, buttons full width, main button first"
- **Where:** Time zone, "Changed on another device" and the deletion, at 375 × 667
- **Steps:** 1. Open each dialog.
- **Measured:** the space is 311 wide. **Save** of the time zone is 67 and **Cancel** 80; **Keep this screen** 146, **Use the saved version** 183, **Reload** 82; the buttons of the deletion 200, 253 and 80. The six questions have 311
- **Expected:** full width, as in the questions
- **Evidence:** measured in Chromium and WebKit; invented data
- **Severity (proposed):** low: cosmetic, each button is 44 high
- **Priority (proposed):** low
- **Known as:** new; searched "full width", "button"

## F-5. In Safari the focus is lost after a dialog that was opened with a press

- **Kind:** defect, [DEF-114](../../plan/def-registry.md)
- **Basis:** UI-27; the [design system](../../superpowers/specs/2026-12-31-design-system.md) (approved 2026-12-31): "returns to the button that opened it"
- **Where:** every dialog, in WebKit
- **Steps:** 1. Press a button that opens a dialog with the mouse or a finger. 2. Close it.
- **Measured:** the focus is on the page body. Safari does not focus a button on a press, and `Dialog.tsx` gives the focus back only to what had it. Opened with the keyboard it works
- **Expected:** the focus goes to the button that opened the dialog
- **Evidence:** measured in WebKit 26.6 of Playwright. The pin makes Chromium behave in the same way, because the suite has no WebKit; invented data
- **Severity (proposed):** low: with a finger nothing is lost that can be seen
- **Priority (proposed):** low
- **Known as:** new; searched "focus", "Safari"

## F-6. A chosen time zone is dropped without a question

- **Kind:** improvement
- **Basis:** UI-3
- **Where:** Account > **Change time zone**
- **Steps:** 1. Choose another zone. 2. Press **Cancel**, Escape, beside the dialog, or Back.
- **Measured:** the dialog closes at once in each of the four ways
- **Expected:** "Discard what you typed?", as on every other form, or a decision that one choice is not worth a question
- **Evidence:** measured in Chromium; invented data
- **Severity (proposed):** none
- **Priority (proposed):** low: one choice, quickly made again
- **Known as:** new; searched "time zone". DEF-098 is about Escape

## F-7. In a low window the time zone shows no way out

- **Kind:** improvement
- **Basis:** UI-1, UI-8
- **Where:** Time zone, at 375 × 300
- **Steps:** 1. Open it.
- **Measured:** the field is in view, and **Cancel** and **Save** start at 317 of 300. They need a scroll of 77 pixels
- **Expected:** a way out whole in view. The close icon at the top right brings it
- **Evidence:** measured in Chromium and WebKit. An iPhone shows a wheel and not a keyboard for this field, so a real phone can be better; invented data
- **Severity (proposed):** none
- **Priority (proposed):** low: the close icon is decided
- **Known as:** the change is decided, see "A close icon in every dialog" in ui-design.md

## F-8. The title of "Delete group" can have three lines

- **Kind:** improvement
- **Basis:** UI-5
- **Where:** the page of a group > **Delete**, at 375 × 667, a name of 40 letters
- **Steps:** 1. Open the question.
- **Measured:** 3 lines
- **Expected:** 2 lines at most
- **Evidence:** measured in Chromium; invented data
- **Severity (proposed):** none
- **Priority (proposed):** low
- **Known as:** new; searched "title"
