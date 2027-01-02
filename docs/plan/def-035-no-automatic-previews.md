# Batch DEF-035b — No automatic preview for a pull request

DEF follow-up · [Plan home](README.md) · Defect: [DEF-035](def-registry.md) ·
Prev: [DEF-035a](def-035-skip-docs-previews.md) · Issues:
[#102](https://github.com/denysLystopadskyy/lesson-planner/issues/102),
[#106](https://github.com/denysLystopadskyy/lesson-planner/issues/106),
[#144](https://github.com/denysLystopadskyy/lesson-planner/issues/144)

**Status: merged and live.** Merged on 2027-01-01 at 18:47:52 UTC in
[#195](https://github.com/denysLystopadskyy/lesson-planner/pull/195) as squash commit `05d94b9`; the live site showed it at
18:49:30 UTC with `db: ok` (the record is on
[#102](https://github.com/denysLystopadskyy/lesson-planner/issues/102)). **Owed:** the owner's console steps below. On
2027-01-02 Neon held the production branch only, and the pull requests #194, #197 and #198 had made no Neon branch.

## Goal

A push to a pull request branch makes no Vercel deployment. So Neon gets no
signal to copy production, and no copy of the teacher's data has to be deleted
after a merge. A merge to `main` still deploys.

## Test basis

- **DEF-035** ([def-registry.md](def-registry.md)) and the issues #102, #106 and
  #144. Every preview made Neon copy production, also when the Ignored Build
  Step skipped the build.
- **The owner's answers on a question card, 2027-01-01,** word for word (each is
  the label of an option):
  - How to stop the copies: "No automatic previews (Recommended)".
  - How to remove a copy when its pull request closes: "Two settings, no key".
  - The old Neon key in GitHub: "Remove it (Recommended)".
  - On a second card, about other branch names: "Also revert-… (Recommended)".
- **What a preview gave us** (read in the records, 2027-01-01): nobody can sign
  in on a preview ([security-auth.md](../../.claude/context/security-auth.md),
  "A preview cannot check Google sign-in"). So a preview showed that Vercel can
  build the app and that the API answers.
- **The names of our branches:** all 143 pull requests so far came from a branch
  named `claude/…` (read on 2027-01-01).

## Existing solutions

Read on 2027-01-01, before the design:

- **Which integration we have.** Neon has two for Vercel. Ours is the
  **Neon-Managed** one: Neon says that the organization is managed by `console`,
  and Vercel says that the installation type is `external`. The issues #106 and
  #144 said "Vercel-managed". That was wrong, and the clean-up rules they took
  from it do not apply here (lesson 47).
- **[Neon-Managed integration](https://neon.com/docs/guides/neon-managed-vercel-integration):**
  Vercel's signal about a deployment makes Neon create `preview/<git branch>`,
  always from the project's **default** branch. The setting "Automatically
  delete obsolete Neon branches" removes a copy after its git branch is merged
  or deleted. It runs only when the next preview deployment is made.
- **[Managing preview branch cleanup](https://neon.com/docs/guides/vercel-branch-cleanup)**
  and [the guide for previews and agents](https://neon.com/guides/clean-up-preview-branches-vercel-agents):
  a GitHub Action with a Neon key. Neon's narrowest key is for one project
  ([API keys](https://neon.com/docs/manage/api-keys)); there is no key that can
  only delete a branch.
- **[Schema-only branches](https://neon.com/docs/guides/branching-schema-only)**
  (beta): tables without rows.
- **[`git.deploymentEnabled`](https://vercel.com/docs/project-configuration/git-configuration)**
  in `vercel.json`: turns automatic deployments off for the branches that a
  pattern names. A `*` does not cross a `/`, so GitHub's
  `revert-193-claude/…` needs `revert-*/**`, not only `revert-*`.

**Chosen:** `git.deploymentEnabled`. It needs no key and no console step, and a
revert takes it back. **Not chosen:**

- _Previews from an empty base._ Production would stop being Neon's default
  branch. The rehearsal script finds production as "the default branch", and
  every migration would have to reach two branches.
- _One fixed preview database._ It needs the integration disconnected. Neon does
  not say whether the Production variables stay.
- _A GitHub Action with a key._ The key could read the connection string of
  production, and a workflow file on any pushed branch could read the key.

## UI research, demo and approval

No UI change.

## Product risks

| Risk                                                    | Likelihood | Impact | Risk level | Effect on testing                                         |
| ------------------------------------------------------- | ---------- | ------ | ---------- | --------------------------------------------------------- |
| R6 — another account reads her data                     | medium     | high   | high       | C1, and C3 on the real systems                            |
| New: the pattern also matches `main`, no release at all | low        | high   | high       | C2 and a seeded fault; `/api/health` after the merge (C4) |
| New: a fault that only Vercel shows reaches production  | low        | high   | medium     | Accepted by the owner on the card. See "What this costs"  |
| New: Vercel reads the setting in another way than we do | low        | high   | medium     | C3: this pull request is the test, before the merge       |

**What this costs.** Vercel no longer builds a pull request before its merge. So
the first build of a change on Vercel is the production deployment, and the
3-minute check after each merge is the only test of that build. In
September two faults showed only on Vercel (lessons 26 and 31).
`api/deployed-entry.test.ts` guards both known causes in CI. A fault of a new
kind would be found after the merge, by the read of `/api/health`.

## Entry criteria

- [x] DEF-035a is merged (#98).
- [x] The test basis above is written down.
- [x] This batch can pass its own exit criteria with only what it ships. C4 can
      be read only after the merge, and it is not an exit criterion.

## Test conditions

| ID  | Test condition                                                             | Test level                 | Test type             | Technique                | Coverage items                                                               | File                                    |
| --- | -------------------------------------------------------------------------- | -------------------------- | --------------------- | ------------------------ | ---------------------------------------------------------------------------- | --------------------------------------- |
| C1  | A push to a pull request branch makes no deployment                        | component testing          | functional, black-box | equivalence partitioning | 4: `claude/…` with one and two name parts, `revert-…` with and without a `/` | `scripts/preview-deployments.test.mjs`  |
| C2  | `main` deploys, and a branch with another name gets a preview              | component testing          | functional, black-box | equivalence partitioning | 2: `main`, another name                                                      | `scripts/preview-deployments.test.mjs`  |
| C3  | The push of this branch makes no deployment and no Neon branch             | system integration testing | functional, black-box | scenario-based testing   | 2: the Vercel list, the Neon list                                            | by hand, Results                        |
| C4  | The merge of this batch deploys                                            | system integration testing | functional, black-box | scenario-based testing   | 1: `/api/health` shows the merge commit in 3 minutes                         | by hand, after the merge                |
| C5  | A change to the script that Vercel's build runs builds a requested preview | component testing          | functional, black-box | equivalence partitioning | 2: `scripts/build-api.mjs`, its test file                                    | `scripts/should-build-preview.test.mjs` |

The test in C1 and C2 applies the rule that Vercel documents. It does not ask
Vercel. C3 does.

## Tasks

- [x] Research, and the owner's answers on one card.
- [x] The failing test (Red), then the setting in `vercel.json` (Green).
- [x] Seed faults.
- [x] Push once, with Red and Green together: a push that ends at the Red commit
      would copy her data. Read both lists (C3).
- [x] Records: [deployment.md](../../.claude/context/deployment.md),
      [security-auth.md](../../.claude/context/security-auth.md),
      [backend.md](../../.claude/context/backend.md), `CLAUDE.md`, the DEF-035
      row, lesson 47.
- [ ] The owner's steps below.

## Steps for the owner

Each step stands on its own. None of them has to wait for the merge.

| ID  | Do this                                                                                                                                                                                                            | Expected result                                                                                                                                                                                                                           |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| O1  | Neon console, project Lesson Planner: **Integrations**, **Manage** next to Vercel, tab **Branches**, **Automation workflows**: turn on "Automatically delete obsolete Neon branches"                               | The setting is on. It may be on already; nobody has read it                                                                                                                                                                               |
| O2  | GitHub, the repository: **Settings**, **General**, **Pull Requests**: turn on "Automatically delete head branches"                                                                                                 | The next merged pull request loses its branch on GitHub. Its commits stay under `refs/pull/<n>/head`                                                                                                                                      |
| O3  | Neon console, project Lesson Planner: **Integrations**, **Manage** next to **GitHub**, **Disconnect**. Only the GitHub link: never disconnect the **Vercel** link, which gives the live site its database settings | In GitHub, **Settings**, **Secrets and variables**, **Actions**: `NEON_API_KEY` and `NEON_PROJECT_ID` are gone. If Neon shows no GitHub link: revoke the key "GitHub repo …" under **API keys**, then delete both names in GitHub by hand |
| O4  | Optional. Vercel, project lesson-planner: **Settings**, **Git**: turn off the consolidated commit status                                                                                                           | A new commit of a pull request shows no pending "Vercel Deployments" line. The exact name of the switch was not read                                                                                                                      |

## TDD log

| Step  | Commit    | Command                                                      | Result                                                  |
| ----- | --------- | ------------------------------------------------------------ | ------------------------------------------------------- |
| Red   | `68e6a17` | `npm run test:unit -- scripts/preview-deployments.test.mjs`  | fails with: `AssertionError: expected true to be false` |
| Green | `e34d12e` | `npm run test:unit -- scripts/preview-deployments.test.mjs`  | passes, 4 tests                                         |
| Red   | `905fed8` | `npm run test:unit -- scripts/preview-deployments.test.mjs`  | fails with: `AssertionError: expected true to be false` |
| Green | `6314b50` | `npm run test:unit -- scripts/preview-deployments.test.mjs`  | passes, 6 tests                                         |
| Red   | `4112c2e` | `npm run test:unit -- scripts/should-build-preview.test.mjs` | fails with: `AssertionError: expected false to be true` |
| Green | `3026eb9` | `npm run test:unit -- scripts/should-build-preview.test.mjs` | passes, 40 tests                                        |

At the first red commit the two `claude/…` cases of C1 fail, and at the second the
two `revert-…` cases. The two cases of C2 pass from the
start, because without the setting every branch deploys. F1 below shows that
they can fail.

## Acceptance criteria

- [x] **Given** a pull request branch `claude/…` **When** it is pushed **Then**
      Vercel makes no deployment and Neon makes no branch.
- [x] **Given** this batch is merged **When** Vercel handles the push to `main`
      **Then** the live site serves the merge commit.
- [ ] **Given** a branch with another name **When** it is pushed **Then** it gets
      a preview. _Not tried on Vercel, because it would copy her data._

## Exit criteria

- [x] `format:check`, `lint`, `typecheck`, `typecheck:app`, `typecheck:api`,
      `check:pii`, `test:unit`, `test:e2e` exit 0 in CI (the run below; the last
      head is read before the merge).
- [x] Coverage: C1 4 / 4, C2 2 / 2, C3 2 / 2, C5 2 / 2. C4 was read after the merge (the status above).
- [x] The TDD log is complete.
- [x] Every new anomaly has a DEF row or an explanation on this page.
- [x] Counts, CI run 53176589114 on `9218170`: `test:unit` 3,224 passed and 12
      skipped, `test:e2e` 545 passed and 11 skipped. The second red-green pair
      came after that run and adds 2 unit tests, and the third adds 2 more.

## Confirmation and regression testing

The change is one key in `vercel.json`. The headers, the rewrites and the region
are unchanged, and the tests that read them run in `test:unit` and `test:e2e`.
Confirmation testing of DEF-035 is C3.

**The preview guard changed** (`scripts/should-build-preview.mjs`, fix round 1).
It stays, because it still decides for a preview made on request, and it always
builds production. The review found that it answered "skip" for a change to
`scripts/build-api.mjs`, although Vercel's build command runs that script. A
requested preview would then have copied her data and built nothing. The guard
counts that file now. The code was fixed, and not only the recipe, because the
packaging of the API is the main reason to ask for a preview.

## Fault seeding

F1 to F4 ran on the first pair (4 tests), F5 on the second (6 tests). F1 ran
again on the second pair: 2 of 6 fail, the same two.

| Defect put in on purpose               | Result                                                           |
| -------------------------------------- | ---------------------------------------------------------------- |
| F1: `**` instead of `claude/**`        | 2 of 4 fail: `main` and the branch with another name             |
| F2: `claude/*` instead of `claude/**`  | 1 of 4 fails: the name with two parts                            |
| F3: `true` instead of `false`          | 2 of 4 fail: both cases of C1                                    |
| F4: `deploymentEnabled: false` for all | 2 of 4 fail: both cases of C1 (the test expects patterns)        |
| F5: `revert-*` without `revert-*/**`   | 1 of 6 fails: `revert-193-claude/…`                              |
| F6: the guard's entry without `.mjs`   | 1 of 40 fails: "scripts/build-api.mjs can change the deployment" |

## Results

- **C3, 2027-01-01.** The branch was pushed at 17:50 UTC (`e34d12e`). Two
  minutes later Vercel's list had no deployment for it, and Neon's list had no
  `preview/…` branch for it. For comparison, on
  #194: Vercel made the first deployment at 17:31:55 UTC, and Neon made the copy
  at 17:31:56.
- **The same after the second push and after the pull request was opened**
  (read at about 17:57 UTC): no deployment, no Neon branch.
- **A side effect: one Vercel status stays "pending".** Vercel still puts the
  status "Vercel Deployments – Lesson Planner" on each commit, with "Required and
  affected projects deploying". On the first commit it was still pending seven
  minutes after the push (17:57 UTC), and there is no deployment that could end
  it. It is Vercel's consolidated commit status. Vercel's
  [documents](https://vercel.com/docs/git/vercel-for-github) say that it is for
  repositories with several projects and that it is set in the Git settings of
  the project. It is not a required check on `main`; only `checks` is. Step O4
  turns it off.
- **Branches that do not have this change** still make copies, until they take
  `main` in. Two were open on 2027-01-01. The copy of #193 is deleted after its
  merge, as before. **#194 was closed without a merge at 18:27 UTC,** and its git
  branch and its copy were still there afterwards. Step O2 does not help there:
  GitHub deletes a branch only after a merge. So its copy needs a delete by hand.

### Still open

- **A branch with any other name still gets a preview and a copy,** for example
  `patch-1` from an edit on GitHub's website. Dependabot makes no branches here:
  there is no `dependabot.yml`, and its security updates are off (read on
  2027-01-01). The strict form, every branch except `main`, was on the card and
  not chosen.

- **A preview made on request** still copies production, carries production's
  database password and accepts production's sign-ins. So DEF-035 stays open for
  that case.
- **Three Vercel variables of batch 6.6** for the branch
  `claude/p6-06-security-closeout` are still there (`NEON_AUTH_BASE_URL`,
  `VITE_NEON_AUTH_URL`, `ALLOWED_EMAILS`). Their own note says "delete after
  PR #97 merges". Not touched here.
- **The Neon MCP tool for migrations** makes a short copy of production too
  (`mcp-migration-…`). `complete_database_migration` removes it.
- **The manual Neon snapshot** is a copy of production as well. One exists, made
  on 2026-12-31 before batch 8.7 (read on 2027-01-01). It is a backup, and it
  stays until somebody deletes it.

## Release step

The orchestrating session does this right after the merge (C4).

1. **Read `/api/health` on the live site.** Expected, within about 3 minutes: the
   merge commit, and `db: ok`.
2. **If it does not show the merge commit:** the old version keeps running, and
   no app code changed. Stop and tell the owner. There are two ways on:
   - _Without a Vercel write:_ merge a pull request that reverts #195. It needs a
     green `checks`. Its branch lacks the setting, so it should deploy and make
     one copy (an inference).
   - _With the owner's yes for a Vercel write:_ make a production deployment from
     `main`. Never redeploy the last deployment: that builds the old commit again.

## Merge order and dependencies

Depends on nothing open. Deployable: yes, the pattern does not match `main`, and
the app and the API do not change. After the merge, read `/api/health` (C4).
