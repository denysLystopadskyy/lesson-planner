---
name: applying-ui-rules
description: Use when adding or changing a screen, dialog, button, form, message or any other UI element of the Lesson Planner, when writing a demo or a text for a developer about one, and when checking, auditing or reviewing a screen or a workflow on a phone, a tablet or a laptop.
---

# Applying the UI rules

The rules are numbered, `UI-1` and up, in
[ui-design.md](../../context/ui-design.md#the-numbered-rules-2027-01-02). **Read that section now, every
time:** rules change, and this skill repeats none of them. The reasons and sources are in
[RP-20](../../../docs/research/rp20-apple-guidelines/rp20-apple-guidelines.md); open one of its pages only
when a reason matters.

What you hand over accounts for **every** rule, also the ones that hold. A reader who sees only the
problems cannot tell "checked and good" from "forgotten".

| You are going to                                                  | Mode              |
| ----------------------------------------------------------------- | ----------------- |
| add or change a UI element, draw a demo, or write for a developer | [Design](#design) |
| check, audit or review a screen or a workflow that exists         | [Audit](#audit)   |

## Design

Your text has these six parts, in this order. Each part is required; when one is empty, say why in a line.

1. **Basis.** The approved design or demo it builds on. The research: what two similar products do, each
   from a page that you opened, with its link, or the RP page that already has it. A search result is no source. The state of the demo and of the owner's approval, word for
   word. No approval yet: screen code waits, and this part says so and names the work with no screen that can
   start. "A small thing" or "no ceremony" is no approval.
2. **The screen.** Each element with its words, its look (a shared part by its name) and its place, on a phone
   and on a laptop. A shared part that a rule asks for and the code does not have yet is named as work.
3. **States.** What she sees when it is: new and empty, filled, busy, refused by the app, failed on the way
   to the server, done. Each with its words. A state that cannot happen gets its reason.
4. **Ways out.** A table: button, close icon, tap beside, Escape, the browser's Back. For each: nothing typed,
   something typed.
5. **Rules.** One row for each rule that applies: id, how this design meets it, the check with the number that
   the builder must find. Then one line with the ids that do not apply, grouped by reason. Every id of the
   section is in the table or in that line.
6. **For the owner.** Every difference from something approved, and every visible move on a phone, in words,
   as one card with your recommendation first. Ask it, or hand it over as a text when your task does not let
   you ask. "None" is an answer.

## Audit

1. **Scope.** Name the screen or the workflow, the build, and what counts as its basis: the approved design,
   its batch page, WCAG 2.2 AA, the numbered rules. A trial or a demo takes the approvals of the page that it
   stands for, and what it has simply not built goes into one list, "Limits of this build", not into findings.
   Use invented data and a local build, never production.
   [references/measuring.md](references/measuring.md) has how to start it and a script that measures.
2. **Look at every state at every size** that ui-design.md names, and in its low window. Write this sentence
   in the report: "The low window is not a real keyboard: it can find a defect and cannot prove that there
   is none."
3. **Rule table.** One row for each id of the section: **holds** (with the number you measured), **broken**
   (with the finding), **not checked** (with the reason, for example "needs a phone"), or **does not apply**
   (with the reason). A rule that holds only in part is broken, and the row says which part holds. A rule that
   you did not look at is "not checked".
4. **Look for each finding in the records** before you write it down:

   ```bash
   grep -n -i "<word>" docs/plan/def-registry.md | cut -c1-400
   gh issue list --state all --search "<words>"
   ```

   Use two or three words for the thing and for the symptom. A known one keeps its number: add what is new to
   it, and do not count it as new.

5. **Write each finding in the form below.** One cause is one finding, also when it breaks three rules.

### The form of a finding

Every line is required.

```markdown
### F-3. At 375 × 300 no button of the payment message is in view

- **Kind:** defect
- **Basis:** UI-1, UI-8; the approved dialog of batch 10.3
- **Where:** Groups > Copy message, at 375 × 300 and at 320 × 568
- **Steps:** 1. Open Groups. 2. Press **Copy message** of "Group A".
- **Measured:** the buttons start at 532 pixels, and the window ends at 300
- **Expected:** one way out is fully in the window, before and after a scroll
- **Evidence:** measured in Chromium; picture `f-3.png`, invented data
- **Severity (proposed):** medium: a feature does not work, the data is safe
- **Priority (proposed):** high: she meets it every month
- **Known as:** new; searched "Copy & Close", "scroll", "keyboard"
```

**Kind** is one of three, and the basis decides:

| Kind                                    | When                                                                                                                                                       |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **defect**                              | It breaks something that already counted when the screen was built: an approval, its batch page, an older decision, WCAG 2.2 AA. Or data or money is wrong |
| **improvement** (ISTQB: change request) | The screen does what was approved, and only a numbered rule asks for more. The numbered rules are from 2027-01-02                                          |
| **anomaly**                             | Something is odd and the cause is not clear, or only a real phone can tell. Say what would settle it                                                       |

**Severity and priority** use only the words of
[testing.md](../../context/testing.md#17-defect-management), section 1.7: **high, medium, low**, with its
meaning of each. No other scale. An improvement has "none" as its severity. One cause that is a defect at one
size and an improvement at another is a defect. Both values are proposals, and the owner decides. How often she uses the app is in section 1.8; it counts for the priority.

**You do not** take a DEF number, open an issue or change code during an audit, unless your task says so.

## Common mistakes

| Mistake                                                                          | In its place                                                          |
| -------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| A thing in the list "Rules that we do not follow, and why" is reported as broken | It was approved. Leave it out                                         |
| "S1" or "P2"                                                                     | high, medium, low                                                     |
| "Not seen in the issues" after reading only titles                               | Search the registry and the issues by words, and write the words down |
| A rule copied into this skill, a page or a ticket                                | The id and a link                                                     |
