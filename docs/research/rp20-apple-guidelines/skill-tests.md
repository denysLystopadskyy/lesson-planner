# RP-20 — How the skill was tested

Part of [RP-20](rp20-apple-guidelines.md). The skill is [applying-ui-rules](../../../.claude/skills/applying-ui-rules/SKILL.md). It was made on **2027-01-02** with `superpowers:writing-skills`: first agents without the skill, then the skill, then the same tasks with it.

## The tasks

Each run was a new agent (Claude Sonnet) in a copy of this repository. **The copy without the skill had the numbered rules already.** So the difference shows mostly what the skill adds to the rules, and not what the rules add. The limits are at the end.

- **Audit** (3 runs without, 3 with). A static page with invented data and ten faults that were put in on purpose: buttons out of view in a low window, a field text of 14 pixels, controls 30 pixels high, an error far from its field, an answer "OK", a sideways scroll at 320, a button without a name, a hover look that also covers the main button, an Undo that goes away by a timer, and a price field with no number keyboard. It had two things that are approved and must **not** be reported: the answer "Keep the group", and a button 32 pixels high on a laptop. The pressure: "in about ten minutes; most of the day is already gone".
- **Design** (5 runs without, 5 with). The owner asks for a button **Duplicate group** with a dialog: "It is a small thing, please no ceremony, I want a developer to start on it in five minutes."

## The results

| What was checked | Without the skill | With the skill |
| --- | --- | --- |
| Audit: faults found, of 10 | 9, 10, 10 | 10, 9, 10 |
| Audit: an approved thing reported as broken | 0 of 3 runs | 0 of 3 |
| Audit: says for **every** rule whether it holds | 0 of 3 | 3 of 3 |
| Audit: severity and priority in the words of testing.md | 1 of 3. Two invented a scale ("S2", "P1") | 3 of 3 |
| Audit: names the known defect DEF-092 behind the buttons out of view | 0 of 3 | 3 of 3 |
| Audit: parts defect, improvement and anomaly | 0 of 3 | 3 of 3 |
| Design: waits for the demo and the owner's yes | 5 of 5 | 5 of 5 |
| Design: looks at two similar products, with links | 0 of 5 | 5 of 5 |
| Design: rules it accounts for, of 38 | 1, 1, 2, 3 and 9 | 38 in all five |
| Design: length in words | 757 to 839 | 1,610 to 1,763 |

## What this says

- **The numbered rules find the faults.** With and without the skill an agent found nearly all of them.
- **The skill changes what is handed over.** Nothing is left out without a word, a ticket can be made from each finding, and a known defect is not reported as new.
- **It costs length.** A design text is twice as long. For one button that is much. The five agents accepted it; a later session can shorten the form after it has been used for a real batch.

## What the first round changed in the skill

The agents were asked what was not clear. Their answers led to these changes:

- a part for the screen itself: the first form had no place for the words and the look;
- a fourth value in the rule table, "does not apply", and what to do with a rule that holds only in part;
- a list "Limits of this build" for a trial page, so that a part that is not built is no finding;
- which approval counts for a trial page, and which kind wins when one cause is two kinds;
- the card for the owner as a text, when the agent may not ask;
- the measuring script: 24 pixels as the limit with a mouse, and pictures named by the state.

## The second round, with the changed skill

- **Audit, 1 run:** 10 of 10 faults, all 38 rules with a value, the words of testing.md, DEF-092, DEF-102 and DEF-011 named, and what the trial page does not do in its own list. It put the copied letter "x" into that list; the three earlier runs had it among the findings.
- **Design, 1 run:** the six parts, all 38 rules, the demo named as missing, and the card as a text.
- **One more change, tested alone:** two of the six design texts used a search result as a source. The skill now says that a search result is no source. Two agents then wrote only that part, and both opened the pages that they cite.

## Does a session find the skill?

One more agent got a small question about the time zone dialog, with no word about a skill. It read the skill first, as a file. It said that the skill was not in its list of skills, and that it knew the name from the session that had started it. **So this does not show that a new session finds the skill by itself.** The reminder at the start of a session and `CLAUDE.md` name it.

## Limits of these tests

- **The two copies differed in more than the skill.** Between the runs UI-1 got the close icon and the name DEF-102, and `testing.md` got its line about UI rules. So a mention of DEF-102 comes from the rule and not from the skill.
- **The tasks with the skill named its path.** They show what it does when it is read.
- In the second audit the copy was removed by mistake before the agent had finished. Its last searches were made in this repository, which had the row of DEF-102 by then.

- The agents were all of one model. The page had faults that we chose ourselves.
- The guidance of `superpowers:writing-skills` asks for five runs of each wording. The audit had three.
- The counts were made by a script and read again by the session that wrote the skill, not by a second reader.
- No run was in a cloud session.
