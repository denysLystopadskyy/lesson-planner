# UI repairs after the audit — design

**Status:** **approved by the owner** on 2027-01-02, on a question card ("Approve the design (Recommended)"). The plan is [UI repairs after the audit](../plans/2027-01-02-ui-repairs.md), with the issues #217 (10.5), #218 (10.6) and #219 (10.7).
**Basis:** [RP-21](../../research/rp21-ui-rules-audit/rp21-ui-rules-audit.md), the audit against the numbered rules, with the tickets #212 to #215.
**Demo:** [Lesson Planner: ways out of a dialog, and small repairs](https://claude.ai/artifact/VG6N4TVVPVtttqeyNSZVTC), 16 boards with invented data, private to the owner.

**Words in this page:** "She" is the teacher. "F-n" is a finding of RP-21 and "UI-n" a [numbered rule](../../../.claude/context/ui-design.md#the-numbered-rules-2027-01-02). **(owner)** marks an answer of the owner. **(my call)** marks a choice of this design, with its reason. Sizes are CSS pixels; "a phone" is 375 × 667.

## Intent and why

The owner could not see how to close a message on a phone, and asked for an audit of every screen and a design of the solutions. Our reading, from that request and from the card: **nobody should be stuck, and nothing should fail in silence.** The owner has met three of the findings in real use: a dialog that is hard to leave, **Save** that seems to do nothing, and "Untitled Group" in the way.

## What the owner decided

On question cards on 2027-01-02. Each answer is the chosen option, word for word.

| About                         | The answer                                                              | What the option said                                                                                                                |
| ----------------------------- | ----------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| How to repair                 | "Three small batches (Recommended)"                                     | 1: repairs that change no look. 2: every dialog. 3: group forms, Lesson dates and Account. Pictures for 2 and 3                     |
| When                          | "1 and 2 before 8.8b (Recommended)"                                     | The new questions of 8.8b get the icon from the start. Batch 3 comes after 8.8b                                                     |
| Met in real use               | "Hard to leave a dialog, Save did nothing, "Untitled Group" in the way" | Three of three                                                                                                                      |
| The dialogs                   | "Approve as shown (Recommended)"                                        | The moves are in the table "What moves" of batch 10.6                                                                               |
| A chosen time zone            | "No question (Recommended)"                                             | One choice in one list is made again in a second. The exception is written into the rule                                            |
| Forms and pages               | "Approve as shown (Recommended)"                                        | The moves are in the table of batch 10.7                                                                                            |
| Five older differences        | "Change 2 and 5 (Recommended)"                                          | The main button goes last on a laptop; a refused save is also told at the button. The other three stay and are recorded as approved |
| Three corrections of the demo | "Yes, all three (Recommended)"                                          | The icon for the word "Close" in the panels of the calendar; the order on a laptop; **Keep the group** stays plain                  |
| This design                   | "Approve the design (Recommended)"                                      | With seven of my calls, named on the card                                                                                           |

## Goals, non-goals, anti-goals

- **Goals:** each of the ten defects is repaired and its test runs; every dialog can be left in an obvious way; every refusal is seen where she pressed.
- **Non-goals:** a new look; new functions; the names of things (batch 8.10, #128); the answer of **Reload** while it loads (#166); anything of the calendar (batch 10.4, #179).
- **Anti-goals:**
  - a press that was meant for the page closes or answers a dialog;
  - a shorter text hides what a deletion takes away;
  - a repair of one dialog moves another one that the owner has approved.

## Constraints

- **Batch 10.4 is merged first.** It changes `App.tsx`, `Dialog.tsx`, `styles.css` and the form of a group. The names below are those of its branch on 2027-01-02.
- The saved data, the API and the database do not change.
- The ids of buttons stay: the tests and the teacher's written steps use them.
- The first half second of a question takes no press (batch 10.2). That counts for the icon too.
- Red commit before green, and the owner sees the real screens of 10.6 and 10.7 before the merge.

## Approaches

1. **Three batches, sorted by what she sees (chosen).** Repairs with no new look need no demo and can go first. The dialogs are one change with one set of pictures. Trade-off: some files are opened in two batches.
2. **One batch for each ticket.** It follows the screens. But the repairs without a look would wait for the pictures of the same ticket.
3. **One batch for everything.** One approval. But one open question holds back all of it, and 8.8b would wait longer.

For the icon there were two ways: **a shared head that each dialog uses (chosen)**, or the icon drawn by `Dialog.tsx` itself. `Dialog.tsx` does not know the title, and "Changed on another device" must have no icon, so the head belongs to the content.

## Batch 10.5 — Repairs with no new look

Right after 10.4. No demo, because nothing moves (ui-design.md, "Outside this rule"); the one visible change, the empty name, is approved with the demo.

| What                                                 | How                                                                                                                                                                                                                                                                                                                                       |
| ---------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| DEF-110: Back closes the question about the deletion | The question closes when the page Account goes, as the others do. **Once the deletion has started, Back does not close it:** it stays over the other page, also with the result, until she answers. Else a failure, or the note about the sign-in record, would be hidden, and **Close** on the last screen would not load the page again |
| DEF-111: the keyboard in the deletion                | The safe button gets its focus in an effect, as in `QuestionDialog`, and not by `autoFocus`, so the dialog can remember the opener. While it works the buttons use `aria-disabled` and ignore a press, and keep the focus. After a refusal the focus is on the safe button                                                                |
| DEF-114: Safari                                      | A dialog remembers the button that was pressed, also when the browser did not focus it                                                                                                                                                                                                                                                    |
| DEF-115, F-9: a refused price                        | The price takes the focus, and the browser brings it into view                                                                                                                                                                                                                                                                            |
| DEF-116, F-15: a refused price in Lesson dates       | `aria-invalid`, `aria-describedby`, and the focus goes to the price. The red edge comes from the shared style                                                                                                                                                                                                                             |
| DEF-117, F-10: the keyboard                          | `inputMode` on the five fields. **They stay `type="number"` (my call):** a number field is meant to read "250,50" in the way of her phone, and a text field refuses the comma. This was not tried on a phone, so it is one of the tries below. The design system says "a text input", so it gets this exception in writing                |
| DEF-118, F-22: two messages                          | The offer to undo an import is not drawn while "Changed on another device" is open                                                                                                                                                                                                                                                        |
| F-11: "Untitled Group"                               | The name starts empty, with the example "For example B2 Adults". Saved empty, it is still "Untitled Group" **(owner)**. **In this batch and not in 10.7 (my call):** the owner has met it, and it is one line                                                                                                                             |
| F-20: a look for the mouse                           | The two rules get `@media (hover: hover)`                                                                                                                                                                                                                                                                                                 |

## Batch 10.6 — Every dialog: a close icon and a way out in view

After 10.5 and before 8.8b **(owner)**.

**What moves, on a phone:**

| Dialog                                                           | Today                                                             | New                                                     |
| ---------------------------------------------------------------- | ----------------------------------------------------------------- | ------------------------------------------------------- |
| Every dialog and question                                        | no icon; only the payment message has one                         | a close icon, 44 × 44, at the top right                 |
| A lesson, **Add lesson**, **Payment messages** (panel and sheet) | the word "Close" at the top right                                 | the close icon at the same place                        |
| Time zone                                                        | **Save** 67 and **Cancel** 80 wide, side by side                  | both 311 wide, **Save** on top; the dialog is 52 higher |
| Changed on another device                                        | buttons 146 and 183 wide                                          | both 311 wide. **No icon:** she must choose             |
| Delete your account                                              | three paragraphs; buttons 200, 253 and 80 wide; **Cancel** is cut | a list; three buttons of 311, all in view at 375 × 667  |
| Smallest phone                                                   | the last button can be out of view                                | only the text scrolls, the buttons stay                 |

**Rules:**

- **The icon does what the safe answer does:** **Cancel**, **Keep the group**, **Keep editing**, **Stay signed in**, **Keep my data**, **Keep my planner**. In "Your account and data are deleted" it does what **Close** does.
- **No icon while the account is being deleted,** and none in "Changed on another device" and "Replaced on another device".
- **The focus does not change:** the safe answer has it when a question opens, not the icon.
- **The buttons stay at the foot of a dialog that scrolls,** in the way of the payment message (`position: sticky`). That becomes the shared style, and the payment message uses it too, with no move.
- **On a laptop the main answer is last** in "Clear all data?" and "Changed on another device" **(owner)**. The order from the left: **Keep my data**, **Yes, clear all data**, **Save a backup first**; and **Use the saved version**, **Keep this screen**. The deletion follows: **Cancel**, **Yes, delete my account and data**, **Save a backup first** **(my call:** the two questions about deleting everything should look the same**)**. On a phone the main answer is on top, as today.
- **The look of a button does not change.** "Delete group" keeps its plain **Keep the group**. The first demo drew it green by mistake, and it is corrected.
- **What opens from the calendar gets the icon in the place of its word "Close":** a lesson, a day, **Add lesson**, **Payment messages** and **Show groups** (the fifth one, found later in the merged code; it was on no card), as a panel and as a sheet **(owner:** "Icon later, with others (Recommended)"**)**. The head stays in view while the rest scrolls, as batch 10.4 built it. The card of the demo said that the panel "keeps" its icon, because the build of that afternoon had one. That was wrong, so the card of this page asks about it again.

**The new text of the deletion:**

> **Delete your account and data?**
> This deletes for good:
>
> - your planner: 6 groups, 26 lessons, your message text
> - every earlier saved version
> - your sign-in record
>
> **You cannot undo this.**
> First close this planner in other tabs: they can save it again. A planner that an old version of this app kept in this browser stays there.
>
> **Save a backup first** · **Yes, delete my account and data** · **Cancel**

**What is left out, and where she still reads it:** that the sign-in service can refuse, and who then deletes the record. The last screen says it when it happens. The text on Account about the deletion stays.

**F-8 stays (my call):** a name of 40 letters can make the title of "Delete group" longer than two lines. The name in the title is worth more than a short title, and the dialog has room. The rule gets a line for it.

## Batch 10.7 — Forms and pages

After 8.8b **(owner)**.

| What                          | New                                                                                                                                                                                                                                                                                                                                                        |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F-12: the round               | **All groups** at the top, 44 high, as on the page of a group. The page moves down by 44. With something typed it asks, as **Skip** does                                                                                                                                                                                                                   |
| F-16: the year                | A year outside 2000 to 2100 stays in the field when she leaves it, with "Choose a year from 2000 to 2100." under it. The month on show does not change, and **Done** works: the year is only for looking                                                                                                                                                   |
| F-17: Clear Month             | **Today** at the start of its row and **Clear Month** at the end. 8 between the controls of a phone. The days keep 4, because seven of 44 need the width                                                                                                                                                                                                   |
| F-18: a tablet                | 44 for the days, the weekday headings and the three places, on every screen that is touched (`pointer: coarse`), at every width. A laptop with a mouse stays as it is                                                                                                                                                                                      |
| DEF-113, F-21: small controls | **Undo the import** is a normal button under its sentence, 44 high. **Open the planner in a new tab** is a link in a sentence and gets a touch area of 44                                                                                                                                                                                                  |
| F-23: signing out             | The button says "Signing out…" and takes no second press. When it fails, the button is back and she is told, as today                                                                                                                                                                                                                                      |
| The refused save **(owner)**  | Beside **Save defaults** and **Save text**: "Not saved. See the message at the top." It stands there whenever there is a message at the top: the server refused, she must sign in, or the planner is closed **(my call:** in all three she must read that message**)**. Without one, for example with no network, it says "Not saved — retrying", as today |
| F-19: large text              | With the text at 200 % **Lesson dates** does not scroll sideways at 375                                                                                                                                                                                                                                                                                    |

## For a real phone

F-13 (the main button with the keyboard open) and F-14 (an empty time in Safari) are not repaired before somebody has tried them. Batch 10.5 gives the owner these tries as test cases, and a third one: a price with a comma. If a try shows a defect, it gets a DEF row, and 10.7 takes it.

## Decisions that change a record

- **ui-design.md, UI-3:** one choice in one list, such as the time zone, may be dropped without a question **(owner)**.
- **ui-design.md, "Found after the card: not asked":** all five lines are decided. Three go to the list of approved differences; two become work of 10.6 and 10.7.
- **ui-design.md, "A close icon in every dialog":** what was only proposed is decided, and where it is built.
- **ui-design.md, UI-5:** a long name may make the title longer.
- **The design system:** a number field may keep `type="number"` when it has its `inputmode`.

## Left to the builder

The name and the file of the shared head; how a dialog remembers the pressed button; the exact space around the buttons at the foot, if the pictures stay as approved; how the tests are split.
