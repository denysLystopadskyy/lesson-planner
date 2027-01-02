# RP-20 — Apple's guidelines for apps and sites, in depth

Research of **2027-01-02**. The result is a set of numbered rules, `UI-1` to `UI-38`, in [ui-design.md](../../../.claude/context/ui-design.md#the-numbered-rules-2027-01-02), and the project skill [applying-ui-rules](../../../.claude/skills/applying-ui-rules/SKILL.md).

The owner asked for it on 2027-01-02, word for word: "In subsessions lean and summarize Apple guidluines and requirements for Applications and sites, update rules in repo". The same day the owner reported from a phone that **Copy & Close** does not close the payment message, and that there is no easy way out of a dialog ([DEF-102](../../plan/def-102-copy-and-close.md)).

## Short answer

1. **The direction stays.** The approved design already follows most of what Apple asks.
2. **The biggest gap is the way out of a dialog.** Apple asks for an obvious one, always. We read that as: in view, also after a scroll. In our dialogs it was the last thing of a part that scrolls, and on an iPhone the keyboard can cover it. The owner decided on 2027-01-02: a close icon at the top right of every dialog. The payment message has it.
3. **The keyboard of an iPhone does not make the page smaller.** It covers it. No tool of CSS alone reaches every iPhone. So the way out must not depend on the free height.
4. **Safari has limits of its own** that no guideline names: a copy must start inside the tap and can still be refused, the picker of a date ignores its limits, and a light page can be made dark since December 2026.
5. **Apple and WCAG do not always agree.** We take the stricter one.

## The areas

| Page | Area | Rules |
| --- | --- | --- |
| [Dialogs](dialogs.md) | Sheets, alerts, action sheets, popovers, the way out | UI-1 to UI-7 |
| [The keyboard and Safari](keyboard-safari.md) | What the keyboard covers, focus, zoom, the edges of the screen, `<dialog>` | UI-8 to UI-12 |
| [Layout and navigation](layout-navigation.md) | Sizes, space, lists, the bar of places | UI-13 to UI-18 |
| [Feedback and words](feedback-words.md) | Undo, errors, waiting, words | UI-19 to UI-25 |
| [Accessibility](accessibility.md) | Names, focus, messages, larger text, where Apple and WCAG differ | UI-26 to UI-30 |
| [Entering data](entering-data.md) | Fields, dates, times, Apple's Calendar, dragging | UI-31 to UI-34 |
| [Sites](sites.md) | The clipboard, dark colours, storage, the Home Screen, Back | UI-35 to UI-38 |
| [The App Store](app-store.md) | Only if we ever ship an app | none |
| [How the skill was tested](skill-tests.md) | The results without and with the skill | – |

## What was there before, and what this adds

- **[The Apple page of RP-15](../rp15-app-redesign/apple-guidelines.md)** (2026-12-31) chose what the redesign takes from Apple: three places, Undo in place of questions, buttons that say what they do, 44 pixels. It stays valid. RP-20 does not repeat it.
- **[RP-08](../rp08-ux-a11y-audit/rp08-ux-a11y-audit.md)** (2026-08-20) checked the old app against WCAG. The screens have changed since.
- **New in RP-20:** how a dialog is left, the keyboard, Safari's own limits, the numbers of Apple beside those of WCAG, Apple's Calendar, and the App Store. RP-15 said of its own gaps that the Calendar app was not studied.

## How it was done

- Apple's Human Interface Guidelines: all 172 entries of the index were downloaded through the data files behind the pages. The pages about our subjects were read. Each link goes to the public page.
- The web side: four research agents, one for each group of areas, fetched pages of WebKit, Apple, W3C and MDN. The session checked the facts with the most weight in the source itself: the keyboard and the viewport, `interactive-widget`, the clipboard, the two repairs of Safari 27.2 and 27.3, the seven days, the numbers of the App Store, and the states of nine bug reports.
- A second reader compared about 220 statements with their sources and found 16 to correct. They are corrected. That reader did not open several pages of W3C, MDN and the standards, nor the third-party pages.
- **98 sources, every one opened on 2027-01-02.** A question without a source is listed as "Not found" on its page.
- A bug report is the word of its author. The pages say "open report".

## Checked again on 2027-01-02, in the evening

The owner asked whether these are Apple's latest pages. The session of the audit ([RP-21](../rp21-ui-rules-audit/rp21-ui-rules-audit.md)) fetched all 172 pages of the Human Interface Guidelines again and read the change log of each one.

- **The newest change on Apple's side is of 28 October 2026,** before this research was written. So nothing has changed since.
- **The pages that our rules lean on, with their last change:** Layout 9 September 2026, Sheets 24 March 2026, Buttons 16 December 2025, Accessibility and Virtual keyboards 9 June 2025, Alerts 2 February 2024, Modality 5 December 2023. Apple still says: 44 × 44 points for a button; Cancel at the start and Done at the end of the top of a sheet; the button that people are most likely to choose at the end of a row or at the top of a stack; three buttons at most in an alert; and no alert that scrolls, if it can be avoided.
- **The newest released Safari in Apple's release notes is 27.3,** with 27.4 as a beta, as on the page [Sites](sites.md).
- **Two additions of autumn 2026 were not named in this research:**
  - **[Designing for iPhone Duo](https://developer.apple.com/design/human-interface-guidelines/designing-for-iphone-duo)** (new, 9 September 2026): two displays and a fold, so no fixed width and the same functions at each size. That is our UI-15. The app was measured at its two sizes, upright and sideways (466 × 678 and 669 × 951, from the simulator of Xcode, with about 120 to 140 pixels less for the bars of Safari, which is an estimate), in the WebKit of Playwright: 284 pictures, nothing scrolls sideways, and no control stays covered. Only the deletion dialog has a button out of view, which is DEF-103. The fold itself was not tried.
  - **Touch on a Mac** ([Gestures](https://developer.apple.com/design/human-interface-guidelines/gestures), 28 October 2026): the size of the controls stays the same when a Mac has a touch display, because touch is the second way there. So UI-13 stays as it is: 24 and 32 pixels with a mouse. Our styles ask for the main way to point (`pointer: coarse`), not for any touch.

## Not verified

- **Nothing was tried on a real iPhone or iPad,** and not with VoiceOver.
- The rules were not tried with the teacher. Which phone she has is not recorded.
- Apple writes for native apps. Where a rule is moved to a web page, the page says so.
