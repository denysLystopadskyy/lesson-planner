# Batch 8.6e — The first check of the rehearsal workflow also asks for "main only" and no administrator bypass

Phase 8 · [Plan home](README.md) · Prev: [8.6d](p8-06d-rehearsal-workflow.md)
· Next: [8.6b](p8-06b-the-switch.md)
· Issue: [#163](https://github.com/denysLystopadskyy/lesson-planner/issues/163)

**Merged** on 2026-12-21 in
[#164](https://github.com/denysLystopadskyy/lesson-planner/pull/164). **Closed**;
shortened on 2026-12-31. Full text: `d5f2e2d` (see the end of this page).

## Goal

After this batch the first step of the workflow "Rehearse the move",
`check-environment`, refuses a run unless the environment `neon-rehearsal` has
all three: a required reviewer, no bypass for administrators, and the branch
`main` as its only deployment branch. Before it looked only for the reviewer.
The workflow file and its permissions do not change.

## What landed

`checkEnvironment` in `scripts/rehearsal-workflow.mjs` refuses a run unless the
environment has a required reviewer, no bypass for administrators and `main` as
its only deployment branch. It fails closed. The second trial run
(50854536989, 2026-12-21) passed with it on the real setup: the job's token read
`can_admins_bypass` and the list of branch policies. Decisions:
[security-auth.md](../../.claude/context/security-auth.md) ("Decided in batch
8.6d" and after), [deployment.md](../../.claude/context/deployment.md). DEF-063 is
fixed.

## TDD log

| Step  | Commit    | Command                                                                                      | Result                                                           |
| ----- | --------- | -------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| Red   | `0036c62` | `npx vitest run scripts/rehearsal-workflow.test.mjs`                                         | fails with: `expected [ Array(1) ] to deeply equal [ Array(1) ]` |
| Green | `897677f` | `npx vitest run scripts/rehearsal-workflow.test.mjs scripts/rehearse-move-workflow.test.mjs` | passes: 229 tests                                                |
| Red   | `a3176ef` | `npx vitest run scripts/rehearsal-workflow.test.mjs`                                         | fails with: `expected [ Array(1) ] to deeply equal [ Array(1) ]` |
| Green | `6f8d9a0` | `npx vitest run scripts/rehearsal-workflow.test.mjs scripts/rehearse-move-workflow.test.mjs` | passes: 234 tests                                                |

Red `0036c62` has 49 failing tests of 215. For R1 the check printed "The
environment neon-rehearsal asks a reviewer to approve each run." where the test
wants the new three-part line. The 166 that passed are the tests of the other
conditions and the cases that already refused (such as 403 and 404 answers).

**Characterization test** (testing.md §1.5): commit `5339b60` adds R42 and R43,
because fault K17 (no object check on the one list entry) survived the Red
tests. They pass on the Green code and fail with the fault. Both test files
then hold 231 tests.

**Fix round 1 (review of `dfa9e20`), finding 5.** `asksReviewer` counted any
entry of a reviewer rule's list, so `reviewers: [null]` passed the reviewer
check. GitHub does not send that shape, but the check must not trust it. Red
`a3176ef` adds R44 (the only entry is null) and R45 (the only entry is text):
2 of 220 fail, with the message above. R46 (a null entry beside a real
reviewer still passes) passes at Red; it keeps the Green code from asking that
every entry is an object. Green `6f8d9a0` counts a rule when at least one entry
is an object. Fault seeding of the round: `every(isRecord)` instead of
`some(isRecord)`, and the old `length > 0`, each make 2 tests fail. Both test
files hold 234 tests.

**Tests changed in Red.** The old C18 tests assumed one read and no `can_admins_bypass`
field, so a good environment now needs the new fields. A body of `null` or of
text used to count as "no reviewer"; it is now "could not be read", because it
is not an answer about the rules. The refusal line for "no reviewer" did not
change.

## Still open

- The workflow step is still named "The environment asks a reviewer", although it
  checks more. A new name is a later change.
- **Not verified:** that `can_admins_bypass` stays in GitHub's answer (it is not
  documented; without it a correct setup is refused); a list of more than 30
  policies.

## Where the full text is

`d5f2e2d:docs/plan/p8-06e-environment-branch-rule.md`, on `main`. The second trial run is newer than that text, and is on this page. Its
sections: "Goal", "Test basis", "Existing solutions", "Product risks", "Entry criteria", "Test conditions", "Tasks", "TDD log", "Acceptance criteria", "Exit criteria", "Confirmation and regression testing", "Fault seeding", "Results", "Not verified by anyone", "Limits", "Merge order and dependencies".
