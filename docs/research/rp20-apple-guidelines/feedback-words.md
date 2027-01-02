# RP-20, area 4 — Feedback, Undo, loading, and words

Part of [RP-20](rp20-apple-guidelines.md). Read on **2027-01-02**. Rules that come from this page: [UI-19 to UI-25](../../../.claude/context/ui-design.md#feedback-and-words).

**What we had before.** RP-15 has: Undo in place of a question, the bar that names the last action, no message that disappears by a timer, buttons that say what they do. New here: when to confirm a success, what to show while something takes time, and the rules for an error.

## Say what happened

- **The weight of the message follows the weight of the news.** A state is quiet and stands near its subject. A loss of data may interrupt ([Feedback](https://developer.apple.com/design/human-interface-guidelines/feedback)).
- **Say that it worked only when that matters.** People expect success. They must hear about a failure (same page).
- **Tell people when something cannot be done, and why** (same page).
- **Use more than one sign:** words and a shape, not only a colour (same page).
- **Avoid messages that disappear by a timer.** Prefer that people close them ([Accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility)).

## A question or Undo

- **No warning for a loss that the person wanted** and can take back. Apple's example is a deleted e-mail. A warning is right for a rare action that cannot be undone ([Alerts](https://developer.apple.com/design/human-interface-guidelines/alerts)).
- **Undo says what it will undo,** and shows the result, also when it is out of view ([Undo and redo](https://developer.apple.com/design/human-interface-guidelines/undo-and-redo)).
- A set of changes that belong together can go back in one step (same page).

## While something takes time

- **Every own button needs a pressed look** ([Buttons](https://developer.apple.com/design/human-interface-guidelines/buttons)).
- **The button itself can show that it works:** a busy mark, and a new word, for example "Saving" (same page).
- Show the page at once, and fill it. An empty screen looks broken ([Loading](https://developer.apple.com/design/human-interface-guidelines/loading)).
- A busy mark keeps moving, and always stands in the same place. If the work stops, say so and say what to do ([Progress indicators](https://developer.apple.com/design/human-interface-guidelines/progress-indicators)).
- **Not found:** a number of seconds. Apple writes "more than a moment or two".

## Words

From [Writing](https://developer.apple.com/design/human-interface-guidelines/writing):

- A button or a link starts with a verb. No "Click here".
- The same word for the same thing, on every step.
- "Tap" on a phone, not "click".
- No "we" in an error. Apple prefers "Unable to load content".
- **An error stands beside its field,** does not blame, and says how to correct it.
- An empty screen says what to do next and has a button for it, if possible. It holds nothing that she needs later, because it goes away.
- A setting says what it does when it is on.
- A label is always there. An example in the field may help, but it goes away when she types ([Text fields](https://developer.apple.com/design/human-interface-guidelines/text-fields)).

## Starting the app

- Open where the person left. Do not greet with an alert ([Launching](https://developer.apple.com/design/human-interface-guidelines/launching), [Alerts](https://developer.apple.com/design/human-interface-guidelines/alerts)).
- Ask for the sign-in as late as possible, and say what it is for ([Managing accounts](https://developer.apple.com/design/human-interface-guidelines/managing-accounts)). Our planner needs it first, because the data is in the account.
