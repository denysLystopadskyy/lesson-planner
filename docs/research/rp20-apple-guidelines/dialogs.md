# RP-20, area 1 — Dialogs: sheets, alerts, action sheets, popovers

Part of [RP-20](rp20-apple-guidelines.md). Read on **2027-01-02**. Rules that come from this page: [UI-1 to UI-7](../../../.claude/context/ui-design.md#dialogs).

**What we had before.** The [Apple page of RP-15](../rp15-app-redesign/apple-guidelines.md) has: fewer questions and more Undo, no "OK" button, one sheet at a time, no popover on a small screen. New here: how a dialog is closed, where its buttons stand, and what happens to text that is not saved.

## Which kind is right

| Kind | When | In this app |
| --- | --- | --- |
| **Sheet** | One task close to what is on the screen | The panel of a lesson on a phone, the message to copy |
| **Full screen** | Long text, or several steps | A page of its own, for example the form of a group |
| **Alert** | A problem, or a warning that the person did not expect. It can need an answer | "This planner was changed on another device" |
| **Action sheet** | Choices about something the person has just started | "Discard what you typed?", the cancel question |
| **Popover** | A small choice on a **wide** screen only | None today |

Sources: [Modality](https://developer.apple.com/design/human-interface-guidelines/modality), [Sheets](https://developer.apple.com/design/human-interface-guidelines/sheets), [Alerts](https://developer.apple.com/design/human-interface-guidelines/alerts), [Action sheets](https://developer.apple.com/design/human-interface-guidelines/action-sheets), [Popovers](https://developer.apple.com/design/human-interface-guidelines/popovers).

## The way out

- **There is always an obvious way out.** On an iPhone people look for a button in the **top** bar, or swipe down. On a Mac they look in the content ([Modality](https://developer.apple.com/design/human-interface-guidelines/modality)).
- **Cancel or Close** leaves and keeps nothing. **Done** leaves when the task is finished or saved. **Back** goes one step back and does not close ([Sheets](https://developer.apple.com/design/human-interface-guidelines/sheets)).
- **Done never stands alone.** It needs Cancel or Back beside it. The three together are too many (same page).
- **The place on an iPhone, in a sheet with one view:** Cancel at the top, at the start of the line. Done at the top, at the end of the line. In a sheet with several steps the places can change. Apple changed this part on 2026-03-24 (same page).
- **A swipe down closes a sheet** (same page). A web page does not get this from the browser. See "What we do not follow" in the rules.
- **Every gesture has a button that does the same** ([Accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility)).

- **In our app,** the owner decided on 2027-01-02: a close icon at the top right of every dialog, and the buttons stay at the foot. The place is the owner's own choice: Apple has Cancel at the top left.

## Text that is not saved

- If closing can lose what a person wrote, say so and offer a way to solve it. This counts for a button **and** for a gesture ([Modality](https://developer.apple.com/design/human-interface-guidelines/modality)).
- A nonmodal popover that closes by a tap beside it always **saves** the work. Work is thrown away only by an explicit Cancel ([Popovers](https://developer.apple.com/design/human-interface-guidelines/popovers)).
- **Not found:** what a tap beside a **sheet** does. Apple's pages name the button and the swipe only. In our app the tap beside a dialog closes it. That is our own choice, so the question about unsaved text must come there too.

## One at a time

Close the first dialog before the next one opens. Only an alert may stand on top of something, and never two alerts ([Modality](https://developer.apple.com/design/human-interface-guidelines/modality)).

## The buttons of a question

| Subject | Apple | Page |
| --- | --- | --- |
| How many | Up to three in an alert | Alerts |
| In a row | The likely answer at the end of the line, Cancel at the start | Alerts |
| In a stack | The likely answer on top, Cancel at the bottom | Alerts |
| In an action sheet | The choice that destroys on top, Cancel at the bottom | Action sheets |
| The words | A verb that says the result. "OK" only when there is nothing to decide. Never "Yes" and "No" | Alerts |
| The button that cancels | Always called "Cancel" | Alerts |
| The default button | Not Cancel. If people should read first, no default at all | Alerts |
| The warning style | Only when the person did not choose the loss on purpose | Alerts |
| The strongest style | Never on a button that destroys something | [Buttons](https://developer.apple.com/design/human-interface-guidelines/buttons) |
| The title | What happened or what will happen, in two lines at most | Alerts |
| Scrolling | An alert or an action sheet should not scroll. An alert may, when the text is very large | Alerts, Action sheets |

Some of these differ from what the owner approved. The rules list them, with the owner's answer.

## Not verified

- The pages describe native apps. Nothing here was tried with the teacher.
