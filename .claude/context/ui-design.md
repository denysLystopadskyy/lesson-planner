# UI design — how UI work starts

Decisions about the look and the flow of the app. Referenced from
[CLAUDE.md](../../CLAUDE.md). UI means user interface, and UX means user
experience.

## Research and a demo before code (decided 2026-12-31)

The owner's words, word for word:

> "Do update of rules, that UI elements upgrade or adding should start from
> reseraching best practices of UI/UX in general and in similar projects and demo
> with claude design"

**Why.** In batch 8.7 the screens were built from the design, and the owner found
them too complex. They were built twice
([lesson 42](../../docs/plan/lessons-learned.md)).

**What a batch does before it adds or changes a UI element:**

1. **Research** UI/UX practice in general **and** how similar products solve the
   same thing. Give the sources. Record it in
   [docs/research/](../../docs/research/README.md) or on the batch page.
2. **Show a demo** in Claude design
   ([agentic-setup.md](agentic-setup.md#claude-design-decided-2026-12-31)), with
   invented data only.
3. **Get the owner's approval** of the demo before any screen code is written.
   The batch page records the approval word for word.

**Outside this rule:** a defect fix that changes no look and no flow. The batch
page says so by name.

## The redesign of the whole app (decided 2026-12-31)

The owner's direction, word for word:

> "Main page have only calendar and money for period active on calendar - day,
> week, mont, etc."

> "Set up of all defaults should go under user aacount - default price, text,
> lesson duration, etc."

**The design note is [The planner around a calendar](../../docs/superpowers/specs/2026-12-31-app-redesign-design.md).**
The owner approved it on 2026-12-31, on a question card, word for word: "Approve
as written". Two additions were made after that: one line in Part 5, about the
owner's trial, and a dated line in the status, about the approved batch plan.
The research is [RP-15](../../docs/research/rp15-app-redesign/rp15-app-redesign.md).
What was chosen:

- **Three places:** Calendar (the main page), Groups, and Account. All defaults
  are under Account.
- **The main page** is a calendar of our own, with day, week and month, and two
  amounts for the period on screen: given, and if every lesson is given.
- **She edits only in the planner.** The lessons stay in the app's database.
- **Google Calendar is for the students:** the app can make one public Google
  calendar for each group. Nothing is read back from Google.

**What this means for a batch.** A new screen is built for the pages of the note,
not for the main page as it was before. The note has boxes and flow only, so
**the three steps above still apply**: each batch that builds a screen of the note
does its research, shows its demo and gets the owner's approval first. Rules and
data work with no screen do not wait for that (owner, 2026-12-31: "Rules now,
screens later (Recommended)", on batch 8.8).

## Apple's guidelines are the reference (decided 2026-12-31)

The owner's words, word for word:

> "Analyze Apple UI UX rules / advice / instruction s and us enin project"

**What it means here.** Apple's Human Interface Guidelines are the reference for
**flow, words and sizes**. They are **not** the reference for the look, the icons or
the fonts: the planner is a web page, not an Apple app.
[Apple's guidelines, applied](../../docs/research/rp15-app-redesign/apple-guidelines.md)
is what the redesign took from them.

On 2027-01-02 the owner asked for more: "update rules in repo". So they are numbered
rules now. The research is
[RP-20](../../docs/research/rp20-apple-guidelines/rp20-apple-guidelines.md).

## The numbered rules (2027-01-02)

- **This is the one place of the rules.** RP-20 has the reasons and the sources. The project skill
  [applying-ui-rules](../skills/applying-ui-rules/SKILL.md) has the steps: how to design with the
  rules, and how to audit a screen. Neither repeats a rule.
- **A number is for life.** A new rule gets the next free one. A rule that goes keeps its number, with
  the word "withdrawn" and the reason.
- **Who decided them.** The rules come from Apple, WCAG and Safari, and a session wrote them. The owner was
  asked about the points that differ from something approved, not about each rule.
- **What the owner approved is stronger than a rule.** Where the two differ, ask the owner. The
  differences known today are [below](#rules-that-we-do-not-follow-and-why).
- **The five sizes** of a check: 320 × 568, 375 × 667, 375 × 812, 768 × 1024, 1280 × 800.
  **The low window** is 375 × 300. It stands for a phone with its keyboard open. It is **not** a real
  keyboard: the window makes the layout smaller, and the keyboard only covers it. So it can find a
  defect, and it cannot prove that there is none.
- **Pixels** are CSS pixels. "Phone" is a window under 640 pixels.

### Dialogs

"Dialog" means every layer over the page: a dialog, a sheet, a panel, a question. Why:
[RP-20, dialogs](../../docs/research/rp20-apple-guidelines/dialogs.md).

| Id       | Rule                                                                                                                                                                                                              | Where                                                                                                                                                                                                                                                                                                                                  | How to check                                                                                                                                                              |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **UI-1** | **A way out is always in view:** the close icon, or a button that leaves. And every dialog has a close icon at its top right corner (the owner, 2027-01-02: "Every dialog", "Top right everywhere (Recommended)") | Every dialog. Not "Changed on another device", because she must choose there. The payment message has both since [DEF-102](../../docs/plan/def-102-copy-and-close.md): its buttons stay in view, and its icon scrolls with the title. The others are a change of their own ([below](#a-close-icon-in-every-dialog-decided-2027-01-02)) | Open it at 375 × 300 and at the five sizes, and scroll to the end. At each moment one way out is whole in the window, 44 × 44. The icon is there at the top of the dialog |
| **UI-2** | The word says what happens to the work: **Cancel** keeps nothing, **Close** has nothing to lose, **Back** goes one step back. A main button never stands alone                                                    | Every dialog with a main button                                                                                                                                                                                                                                                                                                        | Count: 1 way out beside each main button. Press it, and compare the data before and after: no change                                                                      |
| **UI-3** | What she typed is never lost without a question, whichever way she leaves. One choice in one list, such as the time zone, may go without a question (the owner, 2027-01-02)                                       | Dialogs and pages with a field                                                                                                                                                                                                                                                                                                         | Type one letter, then leave in each way: the button, a tap beside, Escape, the browser's Back. Each way asks. With nothing typed, none asks                               |
| **UI-4** | One dialog at a time. Only a question may stand on top of it                                                                                                                                                      | Everywhere                                                                                                                                                                                                                                                                                                                             | Count the open dialogs in each state: 2 at most, and the second one is a question                                                                                         |
| **UI-5** | A question has a title that says what happens, at most three answers, and a verb in each answer. Never only "OK", "Yes" or "No"                                                                                   | `QuestionDialog`, and any new question                                                                                                                                                                                                                                                                                                 | Read the answers without the title: each still makes sense. The title has 2 lines at most at 375. A long name in it may make it longer                                    |
| **UI-6** | The main answer is at the end of a row, and on top of a stack. The safe answer has the focus                                                                                                                      | Questions                                                                                                                                                                                                                                                                                                                              | Look at 375 and at 1280. Press Enter at once: nothing is lost                                                                                                             |
| **UI-7** | The kind fits the task. A question or one small task is a dialog. Several steps or long forms are a page. A question does not scroll                                                                              | Every new layer                                                                                                                                                                                                                                                                                                                        | A question at 375 × 667: the height of its content is not larger than its panel                                                                                           |

### The keyboard and the edges of a phone

Why: [RP-20, the keyboard and Safari](../../docs/research/rp20-apple-guidelines/keyboard-safari.md).

| Id        | Rule                                                                                                                              | Where                                  | How to check                                                                                          |
| --------- | --------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| **UI-8**  | With the keyboard open, she sees the field she types in and the way out. The main button is in view or one scroll away            | Every dialog and page with a field     | At 375 × 300 with the focus in the field: measure the three. Then once on a real phone, by hand       |
| **UI-9**  | No layout depends on one tool alone. `dvh` does not follow the keyboard, and `interactive-widget` works in Safari only since 27.3 | Fixed layers, bars at the foot         | Read the style: what happens on an iPhone with an older Safari? Write the answer on the batch page    |
| **UI-10** | The text in a field is 16 pixels or larger. The page never forbids zoom                                                           | Every `input`, `textarea` and `select` | Computed `font-size` is 16 or more. The viewport tag has no `maximum-scale` and no `user-scalable`    |
| **UI-11** | A field asks for the keyboard that fits: `inputmode="decimal"` for a price, `numeric` for a whole number                          | Every field that is not plain text     | List the fields with `type`, `inputmode` and `autocomplete`                                           |
| **UI-12** | Nothing stands under the round corners or the home line: a bar or a page at an edge adds `env(safe-area-inset-*)`                 | Fixed bars, full pages                 | Each rule with `position: fixed` at an edge has the inset. Once on a real phone, upright and sideways |

### Layout and sizes

Why: [RP-20, layout and navigation](../../docs/research/rp20-apple-guidelines/layout-navigation.md).

| Id        | Rule                                                                                                                                                                  | Where                                                                                                                                                                                         | How to check                                                                                                        |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| **UI-13** | On a touch screen every control is 44 × 44 pixels, also on a tablet. With a mouse at least 24, and 32 in a toolbar of the calendar                                    | Every control. A link in a sentence counts with its touch area. A mark in the month on a phone is not a control: the day is. At 320 the seven days share the width, so a day is about 41 wide | Measure each box at 375, and at 768 with a coarse pointer. Number of controls under 44: 0                           |
| **UI-14** | Two controls beside each other have at least 8 pixels between them                                                                                                    | Rows of buttons                                                                                                                                                                               | The gap between the two boxes is 8 or more. Parts of one switch may touch                                           |
| **UI-15** | The width decides the layout, not the device. Every function is there at every size. Nothing scrolls sideways                                                         | Every page                                                                                                                                                                                    | `scrollWidth` is not larger than `clientWidth` at the five sizes. The list of controls is the same                  |
| **UI-16** | The bar of the three places leads to places, holds no action, and is always there. Only a dialog covers it                                                            | Every page                                                                                                                                                                                    | On each page: 3 places, 1 of them with `aria-current`. No control ends under the bar                                |
| **UI-17** | The most important thing is at the top. A view has one main button. Two buttons beside each other have the same height, and the style shows which one is the main one | Every view                                                                                                                                                                                    | Count the buttons with the look `primary`: 1, or 0                                                                  |
| **UI-18** | Text grows with her setting. Nothing is smaller than 13 pixels. A long name wraps and is not cut                                                                      | All text. The two letters on a badge may have 12                                                                                                                                              | Set the page to 200 percent at 1280 × 800: no text is lost and no control is out of reach. Try a name of 40 letters |

### Feedback and words

Why: [RP-20, feedback and words](../../docs/research/rp20-apple-guidelines/feedback-words.md).

| Id        | Rule                                                                                                                                        | Where                          | How to check                                                                                                                         |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| **UI-19** | Undo in place of a question. A question is right only before a loss that cannot be undone, or when the app needs an answer                  | Every action that changes data | List the questions. For each: can it be undone? If yes, the approval of the question is named                                        |
| **UI-20** | Undo names what it takes back, shows the result, and does not go away by a timer                                                            | The bar with Undo              | Do the action and wait 60 seconds: the bar is there. Undo brings the thing into view                                                 |
| **UI-21** | A failure is always told, in view, near the button that she pressed. A success is quiet                                                     | Saving, copying, loading       | Make it fail, at 375 × 667 and at 375 × 300. The message is in the window without a scroll                                           |
| **UI-22** | Every press gets an answer that she can see: a pressed look, and a new word when it takes time. A second press does not do the action twice | Every button                   | Slow the network down. Something changes at the button. Press twice: one request. "Copied!" on the payment message goes after 500 ms |
| **UI-23** | A button starts with a verb and says what happens. One thing has one name everywhere. No "click"                                            | All words                      | Write down every button of the flow. Look for two names of one thing                                                                 |
| **UI-24** | An error stands at its field, blames nobody, and says how to correct it                                                                     | Every field                    | The text names a value that works. The line belongs to the field (`aria-describedby`) and is in view                                 |
| **UI-25** | An empty page says what is missing and has one button for the next step. The app opens where she left it                                    | Lists, the calendar            | Open it with no data: 1 sentence, 1 button. Reload: the same place                                                                   |

### Accessibility

Apple and WCAG (Web Content Accessibility Guidelines) 2.2, level AA. We take the stricter one. Why:
[RP-20, accessibility](../../docs/research/rp20-apple-guidelines/accessibility.md).

| Id        | Rule                                                                                                           | Where                           | How to check                                                                                 |
| --------- | -------------------------------------------------------------------------------------------------------------- | ------------------------------- | -------------------------------------------------------------------------------------------- |
| **UI-26** | Every control has a name, and the name begins with the words on it                                             | Every control, each icon button | Read the accessibility tree: 0 controls without a name                                       |
| **UI-27** | The focus is always visible and never under a bar. It goes into a dialog and back to the button that opened it | Everything that takes the focus | Go through with Tab, never with a script. In Safari on a Mac, write down the setting for Tab |
| **UI-28** | A message that appears is announced and does not take the focus: `status` for news, `alert` for a problem      | Messages, the saved line        | Look for the role in the page at the moment of the message                                   |
| **UI-29** | Text has a contrast of 4.5 : 1, and large text and edges 3 : 1. Colour is never the only sign                  | Everything                      | `contrast.test.ts` has the pair. Look at the screen in grey: is the meaning still there?     |
| **UI-30** | Every gesture has a button that does the same. With "reduce motion" nothing moves                              | Swipe, drag, hold               | For each gesture, name the button. Switch `prefers-reduced-motion` on and do it again        |

### Entering data and the calendar

Why: [RP-20, entering data](../../docs/research/rp20-apple-guidelines/entering-data.md).

| Id        | Rule                                                                                                                       | Where                   | How to check                                                                                                                          |
| --------- | -------------------------------------------------------------------------------------------------------------------------- | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| **UI-31** | Do not ask for what the app knows. Fill in a default, and offer a choice before typing                                     | Forms, **+ Add lesson** | Count the fields that she must fill for the usual case. Each one has a reason                                                         |
| **UI-32** | The app checks a limit itself and says it in words. The picker of an iPhone ignores `min`, `max` and `step`                | Dates, times            | Give a value outside of the limit by typing. The app refuses it with the limit in the text                                            |
| **UI-33** | The calendar behaves like the one on her phone: a tap opens the details, a plus adds, a day of the month shows its lessons | Calendar                | Do the five tasks: add, open, change, move, go to today. Each starts where Apple's Calendar starts it, or the batch page says why not |
| **UI-34** | While she drags, only a day that can take the lesson is marked. A wrong drop goes back, and a drop can be undone           | Batch 8.8c              | Drop on a wrong day: nothing changed. Drop on a right one: Undo is there                                                              |

### Safari and the Home Screen

Why: [RP-20, sites](../../docs/research/rp20-apple-guidelines/sites.md).

| Id        | Rule                                                                                                                                                           | Where                        | How to check                                                                                                                                                                |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **UI-35** | A copy starts inside the tap, with nothing to wait for before it. The app says "Copied" only when it is true. After a refusal the text can be selected by hand | **Copy & Close**, every copy | Make the clipboard refuse: the reason is in view (UI-21), and the text is still there                                                                                       |
| **UI-36** | Every page has its own way back. No gesture of ours begins at the left or right edge of the screen                                                             | Pages below the three places | Use the page without the browser's own Back: 1 way back on each page                                                                                                        |
| **UI-37** | Nothing that she needs is only on the device. Safari can delete it after seven days without a visit                                                            | `localStorage`               | Empty the storage and reload: only comfort is lost, for example the last view                                                                                               |
| **UI-38** | A look for the mouse is only for a mouse, and nothing appears only under the mouse                                                                             | Hover                        | `@media (hover: hover)` around it. On a touch screen every control is visible. Known exception: the general `button:hover` ([below](#the-design-system-decided-2026-12-31)) |

### Rules that we do not follow, and why

The four of [RP-15](../../docs/research/rp15-app-redesign/apple-guidelines.md#rules-that-we-do-not-follow-and-why) stay. **No audit
reports a line of this list as broken.** The seven new ones were on a question card on 2027-01-02: "May these
seven approved things stay, although Apple's guidelines say something else?" The owner's answer, word for
word: **"Keep all seven (Recommended)"**.

| Apple                                                     | What we do                                                                         | Why                                                                                                                                          |
| --------------------------------------------------------- | ---------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| A button that cancels is always called "Cancel"           | The safe answer of a question says what stays: "Keep the group", "Keep editing"    | Approved in the design system and with the demo of batch 10.2. It is clearer than "Cancel" beside "Delete"                                   |
| Cancel is not the default button                          | The safe answer has the focus (UI-6)                                               | Approved with batch 10.2. An Enter pressed too early loses nothing                                                                           |
| The warning style only for a loss that she did not choose | The answer that deletes is dark red, also when she pressed **Delete**              | Approved in the design system                                                                                                                |
| On a phone, Cancel and Done stand in the bar at the top   | The close icon is at the top right. The buttons with words stay at the foot (UI-1) | The foot is approved in the design system. The icon and its place are the owner's own choice of 2027-01-02: Apple has Cancel at the top left |
| Text of 17 points, 12 points between controls             | Text of 16 pixels, 8 pixels between controls                                       | Approved in the design system. 16 is above Apple's smallest text, 11, and the controls have an edge                                          |
| A swipe down closes a sheet                               | A button closes it                                                                 | The browser gives no such gesture to a page, and our own one would meet the scroll. The button is there (UI-1, UI-30)                        |
| Light and dark                                            | Light only                                                                         | Approved in the design system. See "Not decided yet" for Safari's own dark mode                                                              |

Three more differ from a numbered rule and stay as they are. The owner decided on 2027-01-02, on a card about five
such things: **"Change 2 and 5 (Recommended)"**. The other two of the five are work of the repair batches, below.

| Rule  | What stays                                                                                                                                                                    |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| UI-2  | "Changed on another device" can have one button only, **Reload**, with no way out beside it                                                                                   |
| UI-17 | Account has two main buttons, **Save defaults** and **Save text**, one for each card. Groups has two while the card "Set up your groups" shows: **Start** and **+ Add Group** |
| UI-19 | "Sign out of this planner?" asks, although she can sign in again                                                                                                              |

### Found after the card: decided 2027-01-02

Five things in screens that the owner approved differed from a rule, and the card about the seven differences did not
name them. The owner has now decided all five: three stay (the table above), and two change:

- **UI-6:** on a laptop the main answer goes last in "Clear all data?" and "Changed on another device": batch 10.6
  ([#218](https://github.com/denysLystopadskyy/lesson-planner/issues/218)).
- **UI-21:** a refused save is also told at the button: batch 10.7
  ([#219](https://github.com/denysLystopadskyy/lesson-planner/issues/219)). The message at the top stays.

Until those batches are merged, an audit does not report the two as new.

## The repairs after the audit (decided 2027-01-02)

[RP-21](../../docs/research/rp21-ui-rules-audit/rp21-ui-rules-audit.md) compared every screen with the numbered rules.
The [design of the repairs](../../docs/superpowers/specs/2027-01-02-ui-repairs-design.md) is approved, word for word:
"Approve the design (Recommended)". Its [plan](../../docs/superpowers/plans/2027-01-02-ui-repairs.md) has three batches:
10.5 (no new look) and 10.6 (every dialog) before batch 8.8b, and 10.7 (forms and pages) after it.

## A close icon in every dialog (decided 2027-01-02)

The owner could not see how to close the payment message on a phone
([DEF-102](../../docs/plan/def-102-copy-and-close.md)). The owner's answers on cards:

- **Where the close icon should be: "Every dialog".** It stands at the top right
  corner. Done for the payment message only. The others are a change of their own,
  with their own pictures and approval. The card said that "Changed on another
  device" cannot have one, because she must choose there.
- **For the payment message only:** the buttons stay in view while the message
  scrolls ("Approve as shown"), and "Copied!" stays for half a second.

**Decided on 2027-01-02 for the other dialogs** ("Approve as shown (Recommended)", and "Yes, all three (Recommended)"
for three corrections), built in batch 10.6: the buttons stay in view in every dialog that can scroll; the icon does what
**Cancel** or the safe answer does, also the question before typed text is lost; "Delete my account" shows no icon while
it works; and the panel of a lesson, a day, **Add lesson** and **Payment messages** get the icon in the place of the word
"Close".

**The place was corrected the same day.** The owner first said "top left corner", and after trying it on an
iPhone: "I misplcaed - right top corner. In general everything works". Then, on the question where the icon should
be in the other dialogs: "Top right everywhere (Recommended)". It is the owner's own choice. Apple puts Cancel at
the top left and Done at the top right.

**The panel of a lesson** (the owner, 2027-01-02). The approved panel of batch 10.4 has the word "Close" at the top
right. On a question card the owner was asked: "What should the panel of a lesson have?" The answer, word for
word: **"Icon later, with others (Recommended)"**. So batch 10.4 goes out as approved, and the panel gets the icon
in the same change as the other dialogs, with pictures for the owner's yes. The card still named the top left as
the place of the icon. With the correction the panel closes at the right place already, and only the word becomes
the icon.

UI-1 holds the icon as decided here. That one way out is always in view is our reading
of Apple ("obvious") and of W3C ("visible"). How each of the other dialogs does it is in the design of the repairs.

## The design system (decided 2026-12-31)

The owner chose "Old money notebook", then "D1. Bottle green (Recommended)", and
approved the full system on a question card: "Approve it as shown".

- **The tokens, the rules, the parts and the sources:**
  [the design system](../../docs/superpowers/specs/2026-12-31-design-system.md).
  Every part in every state: [in Claude design](https://claude.ai/artifact/DzEVewJjMuavPAPH9Qfw8Q)
  (private to the owner).
- **In the app since batch [10.1](../../docs/plan/p10-01-new-look.md):** the tokens in
  `app/src/styles.css`, the two fonts, and the shared controls: buttons, fields,
  checkbox, radio, dialogs, cards, messages and the saved line. The parts that need a
  new screen come with that screen.
- **What a new screen uses:** a token, never a colour of its own (a test checks it);
  `button` with `primary`, `quiet`, `danger` or `danger-solid`; `.field` with
  `.field-error`; `.choice` for a checkbox or a radio; `.storage-notice`,
  `.storage-error` and `.info-notice` for messages.
- **Three things that the system does not say, decided with the pictures of 10.1**
  (owner, 2027-01-01, "Approve as shown"): a main button on the green header has a light
  edge; a problem in the saved line stands on the ground of a warning message there;
  the title of the page is 28 pixels on a phone and 34 from 640 pixels on. Since fix
  round 1 of batch 10.3 the title in the header is 22 pixels from 640, 28 from 720 and 34
  from 800, so that it stays on one line.
- **Parts that batch [10.2](../../docs/plan/p10-02-account.md) added,** from its approved
  demo: a question of the app (`QuestionDialog`: its buttons say what they do, and the
  safe one has the focus; on a phone each has a line of its own, the main one on top);
  the reason of a refused value in the place of the help line (`.field-help`,
  `.field-error`); "saved" beside the button that saved (`.saved-line`); and a button
  that looks like a link inside a sentence (`button.link`, 44 pixels high to the touch).
- **Parts that batch [10.3](../../docs/plan/p10-03-three-places.md) added,** from its approved
  demo: the bar of the three places (58 pixels high at the foot of a phone, paper, with a
  green line over the current place; in the header from 640 pixels on); a row with one main
  action at its end (`GroupRows.module.css`); a page with a title, its actions beside it and a
  quiet way back; "Nothing here yet" with the first step as its button (`NoGroups`).
- **Parts that batch [10.4](../../docs/plan/p10-04-calendar.md) added,** from its approved
  demo: the sign of a group (`GroupBadge`: its colour and its letters, 13 pixels, never read
  aloud beside the name); a lesson (`LessonBlock`: a frame in the colour of its group, also in a
  list); a switch of views (one of three, the chosen one in ink); the groups as filters with a tick;
  what opens from the calendar (`Panel`: 324 pixels at the right from 1024 pixels on, beside the
  toolbar, else a sheet from below; its title and its cross stay while it scrolls); and the bar with
  **Undo** (`UndoBar`: an ink strip over the whole width at the bottom, on a phone on the three
  places, with no timer).
- **The bar with Undo can lie over lessons, but never over the one of the step** (owner, 2027-01-02,
  "Keep, show the lesson (Recommended)"). The page scrolls that lesson into view.
- **Compare a build with its approved demo, picture beside picture, before it is called built.** The
  first build of 10.4 passed its own tests and looked different in eleven places. And measure with the
  planner of the boards: with an easier one the first lesson stood at 336 and not at 376.
- **A sheet takes no press in its first half second,** because a second tap on the same place
  would hit what has just come up.
- **On a phone of 375 × 667 the first lesson of the week is at 339 pixels or higher,** a row is
  44 pixels, and **Payment messages** is above the bar (owner, 2027-01-01, "Approve as shown",
  call 13). `calendar-phone.spec.ts` holds it. Do not raise it without the owner.
- **The bar is for places and holds no action.** A new page gives it room
  (`--places-height`), and no control may end under it.
- **The hover look of the bar is only for a mouse** (`@media (hover: hover)`). A phone keeps
  `:hover` on what was tapped last, so the place she had left looked chosen (batch 10.3). The other
  buttons still have the general `button:hover`, so one that stays on the screen, the arrows of a
  month for example, keeps its darker ground until the next tap. That says nothing wrong.
- **Look at 768 pixels too,** not only at a phone and a laptop (batch 10.3, fix round 1). Between
  640 and 864 a row has one column of buttons. A name breaks only between words.
- **New UI uses it.** A demo in Claude design starts from these tokens and parts.
- **On a phone of 375 × 667 or larger the first group is in view without a scroll** (owner, 2027-01-01, "Fix the phone first",
  then "3. The fix (Recommended)"). Since batch 10.3 the groups are on the page Groups, and its
  **Copy message** is in view too. `look-of-controls.spec.ts` holds the first row at 206 pixels,
  and at 280 with the start card, and **Copy message** above the bar after an import and after a
  refused save (owner, 2027-01-01, "Approve as shown"; before, on the main page: 311 and 382).
  Under 640 pixels every control is 44 pixels high. Do not raise a limit without the owner.
- **An approval card names everything that moves, in words,** and the pictures of a phone are
  at full size. In batch 10.1 a small picture hid a move of 190 pixels from the owner.
- **Four rules to know before you draw:**
  1. Colour says which group. Shape and words say which state.
  2. An outline fills in when the lesson is given. A dashed edge means cancelled.
  3. The double line under an amount means a final total. Only
     "Earned" has it. The redesign calls that amount "Given", and the line goes under
     "Given".
  4. Bottle green and dark red belong to buttons, today and errors. They are never
     a group colour or a state.
- **Light theme only.** A dark theme is not decided; the tokens by meaning allow it.
- **Where it meets the redesign** (the names of the amounts, "To confirm"): a table in
  the design system says which one decides. It was added after the approval of the
  system. The owner approved it on 2026-12-31 with the
  [batch plan of the redesign](../../docs/superpowers/plans/2026-12-17-lesson-tracking.md#approved-by-the-owner-on-2026-12-31),
  as its proposal F: the redesign's two money figures replace the three in the
  samples, the double line goes under "Given", and "To confirm" is a label in ink (a
  dashed edge means cancelled, so the redesign's mock-ups change there). In the design
  system session, the same day, the owner answered "Go" to the question "Do you approve
  the table that joins the design system with the redesign?"

## Not decided yet

- **Safari's Adaptive Dark Mode** (since 27.3, December 2026) can make our light page dark, and our colours then are not the
  approved ones ([RP-20](../../docs/research/rp20-apple-guidelines/sites.md#dark-colours-that-the-app-does-not-choose)).
  Leave it to her, or say `light only`: `TBD`. Owner: owner. Raised 2027-01-02. No due date recorded.
- **The look of a lesson while she drags it.** `TBD`. Batch 8.8c builds it. (The bar
  with Undo and the panel of a lesson are decided: the demo of batch 10.4.) Owner: owner. Raised 2026-12-31. No due date recorded.
