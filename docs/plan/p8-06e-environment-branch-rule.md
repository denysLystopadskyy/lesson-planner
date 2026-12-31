# Batch 8.6e — The first check of the rehearsal workflow also asks for "main only" and no administrator bypass

Phase 8 · [Plan home](README.md) · Prev: [8.6d](p8-06d-rehearsal-workflow.md)
· Next: [8.6b](p8-06b-the-switch.md)
· Issue: [#163](https://github.com/denysLystopadskyy/lesson-planner/issues/163)

## Goal

After this batch the first step of the workflow "Rehearse the move",
`check-environment`, refuses a run unless the environment `neon-rehearsal` has
all three: a required reviewer, no bypass for administrators, and the branch
`main` as its only deployment branch. Before it looked only for the reviewer.
The workflow file and its permissions do not change.

## Test basis

- **The trial run of 2026-12-21** (run `50836724478`, evidence in
  [#124](https://github.com/denysLystopadskyy/lesson-planner/issues/124#issuecomment-7917921049)):
  the job was green, but a read afterwards showed that the environment had no
  "Selected branches: main" rule (`deployment_branch_policy` was `null`). The
  [8.6d page](p8-06d-rehearsal-workflow.md) ("Limits") says that this rule is
  what keeps an edited copy of the workflow file on another branch away from
  the key, and fix round 4 says that the first check "checks that a reviewer is
  required, not the administrators' bypass". This is
  [DEF-063](def-registry.md).
- The owner's setup in 8.6d: reviewer = owner, "Prevent self-review" off,
  administrators' bypass off, deployment branch `main` only.
- `.claude/context/security-auth.md` ("Decided in batch 8.6d") and
  `.claude/context/deployment.md` ("Why main only matters").

## Existing solutions

Read on 2026-12-21 (GitHub's REST documentation, and the live API with the
owner's login). The question was which fields to read and with which token
permission, so no library is involved.

| Looked at                                                                                                                                                                                                        | What it says                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Used?                                                                                                                                                                                                                       |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Get an environment](https://docs.github.com/en/rest/deployments/environments), `GET /repos/{owner}/{repo}/environments/{environment_name}`                                                                      | "Anyone with read access to the repository can use this endpoint." `deployment_branch_policy` is "object or null" with two required booleans, `protected_branches` and `custom_branch_policies`. The page for the change call says that `null` allows all branches, and that the two booleans must differ. **The page does not list `can_admins_bypass`**, in the response or anywhere else. It does not name a token permission.                                                                        | **Yes.** `null`, protected branches and custom branch policies are the three kinds. The live API does return `can_admins_bypass` (see below), so the field is read, and a missing or non-boolean value is a refusal.        |
| [List deployment branch policies](https://docs.github.com/en/rest/deployments/branch-policies), `GET …/environments/{environment_name}/deployment-branch-policies`                                               | "Anyone with read access to the repository can use this endpoint." Answer: `total_count` and `branch_policies[]`, each with `id`, `node_id`, `name` and `type` (`branch` or `tag`). Paged: `per_page` up to 100, default 30. "The `deployment_branch_policy.custom_branch_policies` property for the environment must be set to `true` to use these endpoints." No token permission is named on the page.                                                                                                | **Yes**, only when `custom_branch_policies` is `true`. The check wants `total_count` 1, one entry on the page, named `main`, type `branch`. A second page cannot hide another policy, because `total_count` would not be 1. |
| [Permissions required for fine-grained personal access tokens](https://docs.github.com/en/rest/authentication/permissions-required-for-fine-grained-personal-access-tokens)                                      | Both endpoints are listed under `Repository permissions for "Actions"`, access `read`, no additional permission.                                                                                                                                                                                                                                                                                                                                                                                         | **Yes: `actions: read`, which the workflow already has.** The workflow file does not change.                                                                                                                                |
| [Workflow syntax, `permissions`](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax) and [Use `GITHUB_TOKEN`](https://docs.github.com/en/actions/concepts/security/github_token) | The `permissions:` key has an `actions` scope with `read`, `write` and `none`. There is no `environments` or `administration` scope. The pages do not say that `actions: read` covers these two endpoints.                                                                                                                                                                                                                                                                                               | The mapping from the personal-token page to the job's token is an **inference**. The trial run showed it for the first endpoint; the second has never run with the job's token (see "Not verified by anyone").              |
| The live API, read on 2026-12-21 with the owner's login (names and flags only)                                                                                                                                   | `neon-rehearsal`: `can_admins_bypass` false, `deployment_branch_policy` `null`, one `required_reviewers` rule. The list endpoint answers `404 Not Found` for it, because it has no custom branch policies. `github-pages`: `can_admins_bypass` true, `custom_branch_policies` true, and the list answers 200 with `total_count` 1 and one policy `{ id, node_id, name: "main", type: "branch" }`. `Preview` and `Production`: bypass true, `null`. This login's read says nothing about the job's token. | The fixtures of the tests have these shapes. A `404` from the list is a refusal ("could not be read"), and the check does not ask for the list when `custom_branch_policies` is not `true`.                                 |

**Chosen:** no new dependency and no new permission. `checkEnvironment` in
`scripts/rehearsal-workflow.mjs` reads the environment, and the list of policies
when it is custom, with the job's own token. It returns every refusing line, so
the owner fixes all gaps in one visit. It fails closed: an answer it cannot read,
a field that is missing or of the wrong type, and a failed request are each a
refusal, and then nothing of the chosen branch runs and no key is used.

**The rules of the check:**

- the reviewer: a `required_reviewers` rule with at least one reviewer (as
  before);
- the bypass: `can_admins_bypass` is exactly `false`; `true` has its own line,
  and a missing or non-boolean value another ("does not say");
- the branch rule: `deployment_branch_policy` is an object with
  `custom_branch_policies` exactly `true`, and the list holds exactly one
  policy, named exactly `main`, of type `branch`. `null`, protected branches
  only or both flags false mean "not limited to main". A name such as `Main`,
  `main*` or `refs/heads/main`, and a tag named `main`, do not count.

**Why exactly one policy, and exactly `main`:** a second policy (for example
`release/*`) would let that branch's copy of the workflow file use the key. The
approval dialog may not show which file runs (not verified; see the 8.6d page).

## Product risks

| Risk                                                                                                               | Likelihood | Impact | Risk level | Effect on testing                                                                                                              |
| ------------------------------------------------------------------------------------------------------------------ | ---------- | ------ | ---------- | ------------------------------------------------------------------------------------------------------------------------------ |
| The first check passes although the environment is open to every branch (DEF-063), and a changed file gets the key | Medium     | High   | **High**   | C18 as a decision table over every condition; a property test that only one of 48 combinations passes; fault seeding K1 to K19 |
| The check refuses a good environment, because the job's token cannot read the policy list                          | Medium     | Low    | Medium     | R27 to R29 name the failed read; the owner needs one more trial run (see "Not verified by anyone")                             |
| The check passes on a field it misreads (text `"false"`, a second page of policies, a tag named `main`)            | Low        | High   | **High**   | R8, R13, R20, R23, R24, R26; K2, K5 to K9                                                                                      |
| A line printed by the check holds something of GitHub's answer                                                     | Low        | Medium | Medium     | One test with made-up names and a reviewer's login in the answer: none of them is printed                                      |

## Entry criteria

- [x] Batch 8.6d is merged (`main` at `583852f`): `checkEnvironment` and its tests exist.
- [x] The test basis above is written down.
- [x] This batch can pass its own exit criteria with only what it ships. A real
      run needs the owner's secret and approval, so it is the owner's trial run,
      not an exit criterion.

## Test conditions

C18 of batch 8.6d ("the run stops when its environment asks no reviewer", 14
tests) is replaced by the C18 below, 63 tests. The other conditions of 8.6d are
unchanged. The rule names R1 to R46 are in the test titles.

| ID  | Test condition                                                                                           | Test level | Test type             | Technique                                                                                    | Coverage items                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | File                                      |
| --- | -------------------------------------------------------------------------------------------------------- | ---------- | --------------------- | -------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| C18 | The run stops unless the environment asks a reviewer, lets no administrator bypass and takes only `main` | Component  | Functional, black-box | Decision table testing (conditions: reviewer, bypass, kind of branch rule, list of policies) | 63 items: R1 all good (2 reads, exit 0); R2 to R5 reviewer rule absent (4 forms); R6 to R9 bypass true, missing, text, null; R10 to R16 branch rule `null`, protected only, both flags false, custom as text, field missing, not an object, absent (the list is not read); R44 to R46 a reviewer entry that is not an object (R46: a real one beside it counts); R17 to R26 and R42, R43 list is not exactly `main` as a branch (17 forms); R27 to R37 list unreadable (11 forms); R38 to R41 several gaps named at once (4); a property test of 48 combinations, one passes; the environment unreadable (6); nothing of GitHub's answer is printed; 4 wrong repository names | `scripts/rehearsal-workflow.test.mjs`     |
| C16 | The workflow file, parsed (W1 to W14)                                                                    | Component  | Static testing        | Review of the parsed values and the text                                                     | 14 properties, **unchanged**: the workflow file is not edited in this batch                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | `scripts/rehearse-move-workflow.test.mjs` |

## Tasks

- [x] Research: GitHub's two endpoints, the token permission, the live shapes.
- [x] Red: the decision table (C18), with the old C18 tests changed to the new fields.
- [x] Green: `checkEnvironment` and the `check-environment` command.
- [x] Fault seeding K1 to K19; one test added for the survivor (K17).
- [x] Records: this page, the issue, DEF-063, the plan hub, `security-auth.md`, `deployment.md`, the 8.6d page.
- [x] Fix round 1 of the review: R44 to R46 (Red, Green), and the records of #101 made to agree.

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

## Acceptance criteria

- [ ] **Given** an environment with a required reviewer, no bypass for
      administrators and the single branch policy `main`, **When** the first
      check runs, **Then** it says so and the run goes on.
- [ ] **Given** an environment with no branch rule, **When** the first check
      runs, **Then** it says that the environment is not limited to `main`, and
      no later step of the run starts.
- [ ] **Given** an environment where administrators can bypass the rules,
      **When** the first check runs, **Then** it refuses and says which box to
      untick.
- [ ] **Given** an answer that GitHub does not give, or gives in another shape,
      **When** the first check runs, **Then** it refuses and says what it could
      not read.

## Exit criteria

- [x] `format:check`, `lint`, `typecheck`, `typecheck:app`, `typecheck:api`,
      `check:pii`, `test:unit` exit 0 locally (see "Results"); CI runs `test:e2e` too.
- [x] Coverage: identified coverage items of C18 (63) ÷ items covered by a
      passing test (63) = 63 / 63.
- [x] The TDD log is complete.
- [x] Every new anomaly has a DEF row: DEF-063.
- [x] Counts: see "Results".

## Confirmation and regression testing

- Confirmation testing of DEF-063: the Red tests R10 to R12 (the state the
  trial run found) failed at `0036c62` and pass at `897677f`.
- Impact analysis: the batch changes `checkEnvironment` and the one `check-environment`
  branch of `main()` in `scripts/rehearsal-workflow.mjs`. Nothing in `app/`,
  `api/`, `server/`, `shared/` or `db/` changed, and the workflow file is not
  edited, so the deployed app cannot change. The other commands of the helper
  are covered by C1 to C17 (unchanged and passing). C16 shows that the workflow
  file, its step names and its permissions are unchanged.
- Regression testing: the full `test:unit` and `test:e2e` suites in CI.

## Fault seeding

Each fault was put into `scripts/rehearsal-workflow.mjs` on its own, the
helper's test file ran, and the fault was removed. Result: the number of failing
tests.

| Defect put in on purpose                                       | Result                                        |
| -------------------------------------------------------------- | --------------------------------------------- |
| K1 the bypass is never checked                                 | 3 fail                                        |
| K2 any truthy bypass is refused, a missing one is not          | 4 fail                                        |
| K3 a `null` branch rule passes                                 | 3 fail                                        |
| K4 `custom_branch_policies: false` passes                      | 2 fail                                        |
| K5 one policy or more passes (`length >= 1`)                   | 6 fail                                        |
| K6 the total is not compared with 1                            | 1 fails (R23, a second page)                  |
| K7 the page length is not compared with 1                      | 1 fails (R24)                                 |
| K8 the policy type is not checked                              | 3 fail (a tag named `main`, a missing type)   |
| K9 any name passes                                             | 8 fail                                        |
| K10 the total is not checked for a number                      | 2 fail                                        |
| K11 a `null` environment answer is read as an object           | 1 fails                                       |
| K12 a failed request is read as an answer                      | 2 fail                                        |
| K13 the branch line is added only when nothing else is wrong   | 4 fail                                        |
| K15 the check does not stop at `custom_branch_policies: false` | 2 fail                                        |
| K16 the list is read from the wrong address                    | 38 fail                                       |
| K18 the list always passes                                     | 17 fail                                       |
| K19 a reviewer rule with nobody in it counts                   | 1 fails                                       |
| K17 the one list entry is not checked to be an object          | **survived**; R42 and R43 added, then 1 fails |

K14 (a change of a comment) was a no-op and is not counted.

## Results

- Red `0036c62`: 49 failed, 166 passed, in `scripts/rehearsal-workflow.test.mjs`.
- Green `897677f`: 229 passed in the two test files of the helper and the workflow file.
- With `5339b60`: 231 passed in those two files; with `6f8d9a0` (fix round 1): 234. Run locally on 2026-12-21:
  `format:check`, `lint`, `typecheck`, `typecheck:app`, `typecheck:api`,
  `check:pii` and `test:unit` exit 0; `test:unit` is 1899 passed, 12 skipped
  (1911), after fix round 1. `test:e2e` was not run here: nothing it covers changed, and CI runs it.
- **Never run on GitHub:** the list of policies read, and the check as a whole
  against GitHub's real answer, with the job's token. The tests use a fake of
  GitHub's API with the shapes read from the live API on 2026-12-21.

### The owner's steps, as test cases

These steps are the owner's. A session never starts, approves or re-runs the
workflow (`security-auth.md`).

| Step | Test case                                                                                                                                                               | Technique                                           | Expected result                                                                                                                                                                       |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| OT1  | Before the merge or after it: in Settings → Environments → `neon-rehearsal`, set **Deployment branches and tags** to **Selected branches and tags** and add `main` only | Setup (equivalence class: the one good state)       | The environment shows one branch rule, `main`. Reviewer on, administrators' bypass off, as before.                                                                                    |
| OT2  | One more trial run of "Rehearse the move" from `main`, `ref` = `main`, `sha` = the head of `main`, `snapshot` = `no`, then approve it                                   | Scenario-based testing, with the key set as in 8.6d | The first step says "The environment neon-rehearsal asks a reviewer to approve each run, lets no administrator bypass its rules and takes only the branch main." and the run goes on. |
| OT3  | Optional, before OT1: run the workflow with the branch rule still missing                                                                                               | Negative test (state found on 2026-12-21)           | The first step refuses with "…is not limited to the branch main…" and no key is used. The run stops, with no Neon branch made.                                                        |

If OT2 stops at "the branch rules … could not be read", the job's token cannot
read the list of policies. The workflow's permissions then need a decision of
the owner; this batch did not widen them.

## Not verified by anyone

- That the job's token (`actions: read`) can read `…/deployment-branch-policies`.
  The documentation lists it under the same permission as the first endpoint,
  and the trial run showed that the first endpoint works with the job's token,
  but the second has never run on GitHub. If it cannot, the run stops at the
  first check and no key is used.
- That `can_admins_bypass` is a documented field, and that the job's token
  gets it. The live API returns it for the owner's login today. GitHub's page
  "Get an environment" does not list it, and a reader found it nowhere in
  GitHub's OpenAPI description. If GitHub removes or renames it, or the job's
  token does not get it, a correct setup is **always** refused ("the answer
  does not say whether administrators can bypass"). That fails closed, and
  the owner's next trial run would show it.
- What GitHub answers for a list that has more than 30 policies (`per_page`
  default 30): the check does not page, and a total other than 1 is a refusal
  whatever the page holds.
- That a real environment with exactly one policy `main` answers with the shape
  the tests use. It does for `github-pages` on the owner's login, read once.
- That the owner's setup (OT1) is done: it was not done when this batch was
  written.

**Shown later (2026-12-21):** the second trial run
[50854536989](https://github.com/denysLystopadskyy/lesson-planner/actions/runs/50854536989)
was green with this check. The job's token read `can_admins_bypass` and the list
of branch policies, and the owner's setup (OT1) was done.

## Limits

- **The workflow step is still named "The environment asks a reviewer"**,
  although the check now also asks for no bypass and for `main` only. This batch
  does not change the workflow file, and the static test C16 pins the step
  names, so a new name is a change for a later batch.

## Merge order and dependencies

Depends on 8.6d (merged, #162). Deployable: yes. Only a script and records
change, so the live app cannot change. The owner's step OT1 is independent of
the merge.

The pull request description ends with `Closes #163`, so that the merge closes
the batch issue.
