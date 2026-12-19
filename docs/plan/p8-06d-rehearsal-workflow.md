# Batch 8.6d — The rehearsal of the move and the snapshot run as one workflow

Phase 8 · [Plan home](README.md) · Prev: [8.6a](p8-06a-server-ready-for-the-move.md)
· Next: 8.6b (pull request #159, not merged)
· Issue: [#161](https://github.com/denysLystopadskyy/lesson-planner/issues/161)

## Goal

Release-day steps 4 and 5 of batch 8.6b become one run in GitHub Actions. The
owner starts it and approves it. The run makes a Neon branch of production,
rehearses the move on it, runs the two return runbooks once more on one
account, deletes the branch whatever happened and, if asked, takes one
snapshot of production.

## Test basis

- The owner's question, relayed by the planning session on 2026-12-19: why are
  steps 4 and 5 of the release-day list manual? Answer: only because they need
  a database credential, and a session never sees a secret.
- The release-day list of batch 8.6b, steps 4 and 5
  (`docs/plan/p8-06b-the-switch.md` on branch
  `claude/p8-06b-the-switch-3daf34`, commit `2f6814c`). This batch does not
  edit that page; the proposed new wording is below.
- `scripts/rehearse-move.mts` and `scripts/rehearsal-guard.mts`: what the
  rehearsal prints (an `Endpoint:` line, `Accounts to move: N`, one block per
  account with hashes, a `Result:` line) and what its guard refuses. The
  output shape is the same on `main` (8.6a) and on #159.
- `db/runbooks/return-to-documents.sql` and `db/runbooks/reopen-after-return.sql`.
- The rule in [security-auth.md](../../.claude/context/security-auth.md):
  "GitHub Actions holds no secret by default. If a workflow ever needs one,
  it is named here first."
- Constraints from the planning session: never `pull_request_target`; every
  Neon write needs the owner's yes; the log is public.

## Existing solutions

Looked at on 2026-12-19, before writing the helper.

| Looked at                                                                                                                                                                                                                                    | What it does                                                                                                                                                                   | Used?                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`neondatabase/create-branch-action`](https://github.com/neondatabase/create-branch-action) 6.3.1 (commit `fb620d43d4c565abaf088b848a4e28e5c4ea4d9c`), its `action.yml` and `src/main.ts`                                                    | Makes a branch, returns `db_url`, `db_url_pooled`, `db_host`, `password`, `branch_id`. Supports `expires_at`.                                                                  | **No.** `src/main.ts` sets these outputs with `core.setOutput` and never calls `core.setSecret`. A later step can read an output only through `env:` or `with:`, and the runner prints both in the step's log header before the step can mask anything. GitHub's own pattern, ["Masking a generated output within a single job"](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-commands), says that the step that generates the value must mask it. If a branch of the same name exists, the action returns it and goes on (it logs "already exists, reusing"). |
| [`neondatabase/delete-branch-action`](https://github.com/neondatabase/delete-branch-action) v3.2.1 (commit `4468d825d5a88ef4012f1705a82f02ec3072f776`), its `action.yaml`                                                                    | A composite action: `npm i -g neonctl@v2`, then `neonctl branches delete`.                                                                                                     | **No.** It installs `neonctl@v2` unpinned at run time with the key in its environment, so pinning the action's SHA pins nothing. Our delete is one API call.                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Reset branch and schema diff actions ([Neon's guide](https://neon.com/docs/guides/branching-github-actions))                                                                                                                                 | Not needed here.                                                                                                                                                               | No.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Neon API: [create a branch with `expires_at`](https://neon.com/docs/guides/branch-expiration) (up to 30 days; not on protected, default or parent branches; no plan limit named), operations, `GET /connection_uri`, `DELETE /branches/{id}` | What the helper calls.                                                                                                                                                         | **Yes**, through `fetch` (Node 24), no new dependency.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Neon API: [create snapshot](https://neon.com/docs/guides/backup-restore) `POST /projects/{id}/branches/{id}/snapshot?name=…`, list snapshots                                                                                                 | "The Snapshots feature is available to all users. Manual snapshot limits: 1 on the Free plan." Manual snapshots on root branches only; production is the root, default branch. | **Yes.** The API can take the snapshot on the Free plan. The Neon CLI (`neon snapshots create`) can too, but it would be one more tool installed at run time.                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| [GitHub environments](https://docs.github.com/actions/deployment/targeting-different-environments/using-environments-for-deployment) with required reviewers                                                                                 | "Environments, environment secrets, and deployment protection rules are available in public repositories for all current GitHub plans." The repository is public.              | **Yes:** the approval of a run is the owner's yes for its Neon writes.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| [Secure use reference](https://docs.github.com/en/actions/reference/security/secure-use)                                                                                                                                                     | A value generated from a secret is registered as a secret (masked).                                                                                                            | Followed: the helper masks every value it reads.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |

**Chosen:** one helper, `scripts/rehearsal-workflow.mjs`, does every Neon call
in one process and masks each value before anything could print it. The
workflow pins `actions/checkout` v7.0.1 and `actions/setup-node` v7.2.0 to
commit SHAs. No new dependency.

## Fix round 1 — the design (written before its Red commit)

An independent security review of head `9fd808d` (relayed by the planning
session on 2026-12-19) found two high findings. This section records the
design chosen for them, before any code of the round.

### HIGH 1: the key and the chosen code on one machine

At `9fd808d`, `npm ci` of the chosen branch, `tsx`, the rehearsal script and
psql ran on the runner itself, as the same user as the helper that holds the
key. Code of the branch or of any package in its lockfile could put a program
first on the path, write the runner's command files (`$GITHUB_ENV`,
`$GITHUB_PATH`), read the helper's environment from `/proc`, or change the
helper's file. "The chosen code never gets the key" was not true.

Two designs were weighed:

|                                             | (a) Three jobs on three machines                                                                                                                                                                                        | (b) One job; the chosen code only in containers the helper starts                                                                                                                                                                                                                                                                                     |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| How                                         | Job 1 (key, trusted code): branch, new password, hand-over. Job 2 (no key): install and rehearse. Job 3 (key, always): delete, snapshot.                                                                                | Every piece of chosen code (`npm ci`, the rehearsal, psql on the runbooks, even reading the runbook files) runs in a `docker run` that the helper issues: one mount (the checkout), no Docker socket, a non-root user, `--cap-drop ALL`, `no-new-privileges`, and an environment passed by name. The host never opens or runs a file of the checkout. |
| Hand-over of the branch's connection string | Needed. GitHub drops masked values from job outputs, and artifacts of a public repository can be downloaded by anyone, so the string must travel encrypted: one more secret shared by jobs 1 and 2.                     | Not needed: one process.                                                                                                                                                                                                                                                                                                                              |
| Approvals                                   | Each job that names an environment with a required reviewer waits for its own approval, so job 3 (the delete) would wait for a person a second time; or job 3 needs the key in a second environment without a reviewer. | One approval per run, as before.                                                                                                                                                                                                                                                                                                                      |
| Owner's setup                               | Two environments, three secrets, and a 32-byte key made by the owner.                                                                                                                                                   | As before: one environment, two secrets (plus one tick, below).                                                                                                                                                                                                                                                                                       |
| The key and the chosen code                 | **Never on one machine.**                                                                                                                                                                                               | **On one machine, in separate containers, with a shared kernel.** The boundary is the container: a kernel or Docker escape, or a defect in the pinned images, would cross it. Step order protects nothing: a secret named in a job is in the runner's memory from the job's start.                                                                    |
| Threats left                                | The hand-over key, if it leaked, opens only short-lived branches with their own passwords.                                                                                                                              | A container escape.                                                                                                                                                                                                                                                                                                                                   |

**Chosen: (b).** It removes every path the review found (the command files,
the path, `/proc`, the helper's file, the tool cache) with no new secret and
no second approval. A run is one approval, and the delete never waits for a
person. The price is that the boundary is a container and not a machine;
this page says so, and (a) stays the way to a machine boundary if the owner
wants it.

What makes (b) hold, each with a test:

- **No GitHub `container:`, `services:` or `uses: docker://`.** GitHub mounts
  the Docker socket, `_temp` (the command files) and the tool cache into such
  containers (read in the log of CI run `50540424721` of this pull request,
  job `checks`). The helper issues `docker run` itself.
- **The host never opens a path of the checkout and never runs code from it.**
  The runbook files are read with `cat` inside a container, so a committed
  symlink resolves inside the container only. The rehearsal's `tsx` runs inside
  the container. The only host-side use of the checkout is `git rev-parse
HEAD` for the commit check, before anything of the branch has run.
- **Every `run:` step of the workflow calls the helper and nothing else.**
- **The Docker command line holds no secret:** values are passed with
  `-e NAME`, and the Docker command gets PATH, HOME and those values only.
- **Images pinned by digest:** `node:24-bookworm-slim` and `postgres:18`.
- **Containers are named** for the run, and the clean-up step removes them.

**True in every design, said plainly:** the chosen code holds a connection to
a copy of her data and has network access, so it can always send that copy
away. The container protects the key and production. Only the rule "run
`main` or a reviewed branch of this repository" protects the copy.

### HIGH 2: the branch's connection string carried production's password

Neon's documentation (Protected branches, read 2026-12-19): "By default,
Postgres roles on the child branch will have the same passwords as on the
parent branch", unless the parent is protected, and protected branches are a
paid feature. This project is on the Free plan. So the branch's connection
string, next to production's endpoint id, opened production, and deleting the
branch did not end that.

**Fix:** before it reads the connection string, the helper checks the branch
as the delete does (not the default branch, named `rehearsal/run-<id>-<attempt>`,
not production's id), calls `POST /projects/{id}/branches/{branch}/roles/neondb_owner/reset_password`,
masks the returned password at once, waits for the reset's operations (the
old password works until they finish), reads the connection string, and stops
unless it carries exactly the new password. Neon's "Manage roles" page says:
"Resets are branch-scoped". That the reset leaves production's password alone
is documented, not run; the first real run is followed by a check that
`/api/health` still says `db: ok`.

**The same is true of every preview branch today:** each Vercel preview's Neon
branch holds production's password. It belongs to DEF-035 (#102); the
planning session notes it there.

### The medium and low findings

- **M1:** a `sha` input. The workflow checks out the branch by name, then
  compares its head with `sha` and stops if they differ; the log and the
  summary print the branch and the commit. A re-run therefore fails if the
  branch moved. A checkout by SHA alone is not used: GitHub serves a fork's
  commit by SHA too.
- **M2:** GitHub runs a hand-started workflow only if the file **exists** on
  the default branch; a run can then be started on any branch and uses that
  branch's file. So the environment's "Selected branches: main" rule is what
  keeps an edited workflow away from the key, and the owner's setup unticks
  "Allow administrators to bypass configured protection rules".
- **M3:** the clean-up step finds the branch by its name
  (`rehearsal/run-<id>-<attempt>`), not by a value passed between steps. The
  helper deletes the branch on SIGINT and SIGTERM (a cancel or a time-out).
  The delete tries again once after a `423`. The rehearse step has its own
  time-out, shorter than the job's. What code cannot fix stays in words: a
  kill with no signal (or a second `423`) leaves the branch until its expiry,
  at most two hours.
- **L1:** psql gets the password in `PGPASSWORD`, by name, and a connection
  string without it.
- **L2:** the allowlist holds the rehearsal's own check names, refusal lines,
  error kinds and result lines as fixed lists, from both versions of the
  script (`main` and #159). Every user id of the branch is masked before the
  rehearsal starts.
- **L3:** `runProcess` handles an error of the child's input.
- **L4:** the branch name and the commit are checked as whole strings, by the
  helper.
- **L5:** `security-auth.md` no longer says the key cannot delete
  production; "not production" is not a limit of the key.

## Product risks

| Risk                                                                                           | Likelihood | Impact | Risk level | Effect on testing                                                                         |
| ---------------------------------------------------------------------------------------------- | ---------- | ------ | ---------- | ----------------------------------------------------------------------------------------- |
| A secret or her data reaches the public log (connection string, endpoint id, user id, a group) | Medium     | High   | **High**   | C4 and C8; fault seeding F3, F4, F12                                                      |
| The rehearsal runs against production, so her account moves before the switch                  | Low        | High   | **High**   | C1, C3 (endpoint ids from the API, refusal when equal); the script's own guard still runs |
| A branch with a copy of her data is left behind                                                | Medium     | Medium | **High**   | C2 (deleted in every path), the clean-up step, a two-hour expiry; fault seeding F1        |
| The helper deletes the wrong branch (production or a preview)                                  | Low        | High   | **High**   | C6; fault seeding F5                                                                      |
| The snapshot is taken when not asked, or replaces the only one                                 | Low        | Medium | Medium     | C7; fault seeding F6                                                                      |
| The run passes although an account differs or the runbooks leave a wrong state                 | Low        | High   | **High**   | C4 (decision table), C5; fault seeding F7, F10, F11                                       |
| The code of the chosen branch reads the key                                                    | Low        | High   | Medium     | C3 (the child gets PATH and HOME only); the rest is a rule, see "Limits"                  |

## Entry criteria

- [x] Batch 8.6a is merged (`main` at `c2eb144`): the rehearsal script and the runbooks exist.
- [x] The test basis above is written down.
- [x] This batch can pass its own exit criteria with only what it ships. A real
      run cannot be part of them: it needs the owner's secret and the file on
      `main`. It is a release-day step instead.

## Test conditions

| ID  | Test condition                                                                                                  | Test level | Test type             | Technique                                                        | Coverage items                                                                                                                                                                                 | File                                  |
| --- | --------------------------------------------------------------------------------------------------------------- | ---------- | --------------------- | ---------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| C1  | Production is the default branch and its read-write endpoint, read from the API                                 | Component  | Functional, black-box | Equivalence partitioning                                         | 3 partitions: one default branch with a read-write endpoint; no default branch; an endpoint id of the wrong shape                                                                              | `scripts/rehearsal-workflow.test.mjs` |
| C2  | The branch of the run is deleted in every path                                                                  | Component  | Functional, black-box | State transition testing                                         | 7 paths: pass; NOT EQUAL; process cannot start; operation fails; connection string unreadable; id exported before the wait; production unreadable (no branch made)                             | same                                  |
| C3  | The rehearsal process gets PATH, HOME and the three REHEARSAL_ values only, with both endpoint ids from the API | Component  | Functional, black-box | Equivalence partitioning                                         | 5 items: `childEnv`; the env passed by `rehearse`; equal endpoints refused; valid run ids (2 values); invalid run ids (4 values)                                                               | same                                  |
| C4  | The rehearsal's output is read by an allowlist                                                                  | Component  | Functional, black-box | Decision table testing                                           | 10 items: rules R1 to R8, and the two stderr partitions (a safe line, any other line)                                                                                                          | same                                  |
| C5  | The two return runbooks on one moved account, with `moved_at` and `locked` read back                            | Component  | Functional, black-box | State transition testing                                         | 4 items: return then reopen; not locked after return; return refused; no moved account                                                                                                         | same                                  |
| C6  | The delete touches only this run's branch                                                                       | Component  | Functional, black-box | Equivalence partitioning                                         | 5 partitions: a rehearsal branch; a branch already gone; the default branch; a preview branch; a default branch named `rehearsal/…`                                                            | same                                  |
| C7  | The snapshot is taken only when asked, and never when one exists                                                | Component  | Functional, black-box | Decision table testing                                           | 3 rules: not asked (4 values); asked and none exists; asked and one exists                                                                                                                     | same                                  |
| C8  | No printed line or summary holds a secret value                                                                 | Component  | Functional, black-box | Error guessing                                                   | 7 items: 4 runs (pass, failing rehearsal, failing return, API error), each checked for 11 values; the masks before the rehearsal; the user id masked; an API error prints step and status only | same                                  |
| C9  | The workflow file: trigger, permissions, pinned actions, environment, order of steps, branch-name check         | Component  | Static testing        | Review, and the checks under "How the workflow file was checked" | 6 properties                                                                                                                                                                                   | `.github/workflows/rehearse-move.yml` |

## Tasks

- [x] Research: the Neon actions, the snapshot API on the Free plan, GitHub environments.
- [x] Red: the tests C1 to C8 with a stub helper.
- [x] Green: the helper.
- [x] The workflow file.
- [x] Fault seeding; one test added for F5.
- [x] Records: this page, the issue, `deployment.md`, `security-auth.md`. Not the plan hub (see "Results").
- [x] A local check of the helper on Postgres 18, with the real script, runbooks and psql.

## TDD log

| Step     | Commit    | Command                                              | Result                               |
| -------- | --------- | ---------------------------------------------------- | ------------------------------------ |
| Red      | `cfb8178` | `npx vitest run scripts/rehearsal-workflow.test.mjs` | fails with: `Error: not implemented` |
| Green    | `9aac905` | `npx vitest run scripts/rehearsal-workflow.test.mjs` | passes: 51 tests                     |
| Refactor | `c8216f9` | `npx vitest run scripts/rehearsal-workflow.test.mjs` | passes: 52 tests                     |

The refactor exports `runProcess` and `psqlArgs` for the local check below.
One later change has no test: the wording of the message that `main()` prints
when the key or the project id is missing.

The C6 test for a default branch named `rehearsal/…` is a characterization
test (testing.md §1.5): it is in the `Test:` commit `d615353`, and its seeded
fault is F5 below.

**The workflow file is configuration** (testing.md §1.5, "configuration only").
No test can run it: it needs the owner's secret, and `workflow_dispatch` runs a
workflow only from a file on the default branch. It was checked as below
instead, and one real run is a release-day step, not an exit criterion of this
batch.

### How the workflow file was checked

- **It parses**, read with Ruby's YAML parser on 2026-12-19: the trigger is
  `workflow_dispatch` only, `permissions` is `contents: read`, and the steps
  are in the order below. `prettier --check` passes.
- **Every `uses:` is a 40-character commit SHA**, read from the release tags
  on 2026-12-19: `actions/checkout` v7.0.1 `3d3c42e5aac5ba805825da76410c181273ba90b1`,
  `actions/setup-node` v7.2.0 `8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce`.
- **The branch-name check**, run in bash with the step's own two `grep`
  lines: `main` and `claude/p8-06b-the-switch-3daf34` pass; `refs/pull/1/head`,
  `a..b`, `x/`, `-x`, `a b`, `a$(id)`, an empty name and `a.lock` are refused.
- **The real rehearsal script through the helper's pieces:** `childEnv` and
  `readRehearsal` with `scripts/rehearse-move.mts` of `main`, spawned with
  only PATH, HOME and the three values. With the same endpoint named twice,
  the log gets "Refused: the branch named is production's endpoint. …"; with
  a connection string for another endpoint, "Refused: the connection string is
  not for the branch named in REHEARSAL_BRANCH_ENDPOINT." Nothing else.
- **The helper against a real Postgres 18** (2026-12-19, a local Docker
  container of the cached image `postgres:18`, two made-up accounts, stopped
  afterwards). `rehearse` ran with a fake Neon API, the real
  `scripts/rehearse-move.mts` of `main` spawned by the helper's own
  `runProcess` (the guard got `localhost` as the branch, the one change from a
  real run), and the real runbooks through real psql with the helper's own
  `psqlArgs`. The script's real output had exactly the shape of the test
  fixture. The helper printed "Rehearsal: 2 of 2 accounts equal.",
  "return-to-documents.sql on one moved account: moved_at is empty: yes;
  locked: yes.", "reopen-after-return.sql on that account: moved_at is empty:
  yes; locked: no." and "The Neon branch of this run was deleted.", and
  returned 0. `return-to-documents.sql` run on an account that had not moved
  gave psql exit 3 and the stderr `ERROR:  P0001` only, which the helper's
  pattern reads.
- **Never run:** the helper's `main()` with the real Neon API (it needs the
  key), and the workflow on GitHub (it needs the file on `main`). GitHub does
  not run or report a `workflow_dispatch`-only file on another branch, so the
  push of this branch shows nothing about it.
- **Not done:** actionlint and zizmor were not run. Neither is installed here,
  and installing a tool was not part of this task.

## Acceptance criteria

- [ ] **Given** the owner's setup is done and this batch is merged, **when** the
      owner runs "Rehearse the move" with the ref `main` or the branch of #159
      and approves it, **then** the log ends with "Rehearsal: N of N accounts
      equal.", both runbook lines, and "The Neon branch of this run was
      deleted.", and the job is green.
- [ ] **Given** an account differs, **when** the run ends, **then** the job is
      red, the log names the failed check without a hash, and the branch is
      deleted.
- [ ] **Given** the owner chose `snapshot: yes` and the run passed, **then**
      production has one snapshot named `before-the-switch-<date>`.
- [ ] **Given** any run, **then** its public log holds no connection string, no
      endpoint, branch or user id and no planner data.

These are checked by the first real run (release-day step), not by this batch.

## Exit criteria

- [ ] `format:check`, `lint`, `typecheck`, `typecheck:app`, `typecheck:api`,
      `check:pii`, `test:unit`, `test:e2e` exit 0 in CI.
- [x] Coverage: 44 of 44 coverage items of C1 to C8 have a test (C9 by review).
- [x] The TDD log is complete.
- [x] Every new anomaly has a DEF row or an explanation on this page: none.
- [x] Counts, local: `test:unit` 1717 passed and 12 skipped; `test:e2e` in CI only.

## What the log shows

| Step                            | The log shows                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The ref is a branch name        | Nothing, or "Give a branch name, such as main."                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Check out, set up Node, install | The usual lines of these actions and of `npm ci`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Rehearse the move               | "A Neon branch of production was made for this run. …", then "Rehearsal: N of N accounts equal." On a failure: each failed check as "Account k: <check>: NOT EQUAL", the result line, the exit code, the count of withheld lines, the script's own refusal lines. Then the two runbook lines ("moved_at is empty: yes; locked: yes/no") and "The Neon branch of this run was deleted." A Neon API error is "Stopped: <step>: the Neon API answered <status>." A psql error is "<file> failed (psql exit N, SQLSTATE XXXXX)." |
| Delete the Neon branch          | "The Neon branch of this run was already deleted." (or "deleted", if the step above could not)                                                                                                                                                                                                                                                                                                                                                                                                                               |
| One snapshot                    | "A snapshot of production was taken: before-the-switch-<date>." or why none was taken                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| The job summary                 | The lines of the rehearse step, as a list.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |

**Never in the log:** the connection string, the password, the host, an
endpoint id, a branch id, a user id, a hash of her messages, a group, a price.
The helper registers each of these values with `::add-mask::` before anything
could print it, and prints none of them itself.

**The project id is a secret too.** The runner prints a step's `env:` values
in its log header and masks only secrets, so `NEON_PROJECT_ID` is a secret of
the environment, not a variable. The brief asked for a variable and for the
value never to be echoed; both cannot hold, so the second won. The number of
accounts (2 on 2026-12-19) is in the log: it is already in `CLAUDE.md`.

## The owner's setup before the first run

Two steps, in GitHub's web interface, repository **Settings → Environments**:

1. **New environment** `neon-rehearsal`. Tick **Required reviewers** and add
   yourself. Leave **Prevent self-review** unticked, or you cannot approve your
   own run. Under **Deployment branches and tags**, choose **Selected branches
   and tags** and add `main`. Make it before the first run: a workflow that
   names an environment that does not exist makes it with no rules, and the
   run would not wait for anyone.
2. In that environment, **Add environment secret** twice:
   - `NEON_API_KEY`: a new Neon API key, the narrowest the Neon console offers.
     A project-scoped key of the organization has Editor access to this
     project only and cannot delete the project
     ([Neon: Manage API keys](https://neon.com/docs/manage/api-keys)).
   - `NEON_PROJECT_ID`: the project id from the Neon console's Settings page.

   Not as repository secrets or variables: an environment secret reaches only
   jobs of this environment, after the approval, and a secret is masked in the
   log.

Issue #144 asks for `NEON_API_KEY` as a **repository** secret and
`NEON_PROJECT_ID` as a repository variable, for its own workflow. If #144 is
built, it needs its own decision: a repository secret reaches every workflow
on every branch, without an approval.

## Proposed wording of release-day steps 4 and 5 (for #159)

This batch does not edit `docs/plan/p8-06b-the-switch.md`. The planning
session or the owner may take this wording into it.

> 4. **The rehearsal, by the workflow "Rehearse the move"** (batch 8.6d; owner's
>    approval of the run). Actions → Rehearse the move → Run workflow, from
>    `main`, with **ref** = the branch of this pull request and **snapshot** =
>    `no`. Approve the run when GitHub asks. The run makes a Neon branch of
>    production, runs `scripts/rehearse-move.mts --on-a-branch` on it (the
>    endpoint ids of production and of the branch read from the Neon API),
>    then runs `return-to-documents.sql` and `reopen-after-return.sql` through
>    psql on one account the rehearsal moved and reads back `moved_at` and
>    `locked` after each, and deletes the branch, also when a step failed.
>    **It passes only when** the log says "Rehearsal: N of N accounts equal."
>    (N = the accounts of step 6), the first runbook line says "moved_at is
>    empty: yes; locked: yes", the second "moved_at is empty: yes; locked:
>    no", and "The Neon branch of this run was deleted." Afterwards the Neon
>    branch list holds no `rehearsal/…` branch.
>    **The owner decides** whether this replaces the run of the two files in
>    the Neon SQL editor. The workflow runs them whole, as text, through psql;
>    it does not show that they run in the editor that step 11 would use. If
>    that matters, keep the by-hand editor run on a branch of production as
>    before.
> 5. **One Neon snapshot of production** (owner's approval of the run): run the
>    workflow again with **snapshot** = `yes`, or choose `yes` in step 4. The
>    snapshot is taken only after a passing run, and only when the project has
>    no manual snapshot yet (the Free plan allows one). The log says "A
>    snapshot of production was taken: before-the-switch-<date>."

Running step 4 with `snapshot: yes` makes one approval cover both steps. A
second run makes a second rehearsal branch: Neon's Free plan allows 10
branches per project, and the project had 6 on 2026-12-19.

## Limits

- **The first real run comes after the merge.** GitHub runs a
  `workflow_dispatch` workflow only from a file on the default branch, and the
  environment allows `main` only.
- **The code of the chosen branch runs in the job that holds the key.** The
  helper gives the rehearsal process PATH, HOME and the three REHEARSAL_ values
  only, so the key is not in its environment, and nothing the helper prints
  holds it. But code in the same job, as the same user, could still read the
  helper's environment from `/proc`. So run only a branch of this repository
  whose code the owner trusts: `main` or the branch of a pull request that was
  reviewed. The branch-name check refuses `refs/pull/…`.
- **The approval does not tell the owner from a session.** Sessions use the
  owner's GitHub login, and GitHub's API can approve a pending run. The rule
  (in `security-auth.md`) is that a session never starts or approves this
  workflow.
- **A busy project.** The delete is one call with no retry. If Neon answers
  `423` (another operation runs), the main step is red; the clean-up step
  tries once more, and the two-hour expiry is the last line.
- **The value that crosses steps.** `REHEARSAL_BRANCH_ID` goes through
  `$GITHUB_ENV` after the helper masked it. GitHub's documentation says a
  masked value cannot be set as an output; it does not say the same of
  `$GITHUB_ENV`. If the clean-up step finds the variable empty, it does
  nothing, the main step has deleted the branch already, and the two-hour
  expiry is the last line. The first real run shows which it is.

## Confirmation and regression testing

- Impact analysis: the batch adds two files under `scripts/`, one workflow and
  records. Nothing in `app/`, `api/`, `server/`, `shared/` or `db/` changed, so
  the deployed app cannot change. `scripts/rehearse-move.mts` and the runbooks
  are read, not changed.
- Regression testing: the full `test:unit` and `test:e2e` suites in CI.

## Fault seeding

Each fault was put into `scripts/rehearsal-workflow.mjs` on its own, the file
ran, and then the fault was removed.

| Defect put in on purpose                                | Result                                                                                                               |
| ------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| F1 no delete in the `finally` block                     | 9 of 51 tests fail (C2, C3, C5, C8)                                                                                  |
| F2 the child gets the whole parent environment          | 2 fail (C3)                                                                                                          |
| F3 every stderr line printed                            | 2 fail (C4, C8)                                                                                                      |
| F4 the password not masked                              | 1 fails (C8)                                                                                                         |
| F5 the delete does not check the default flag           | **all 51 passed**: the name check alone refuses production. A test was added (`d615353`); with F5 it fails (1 of 52) |
| F6 the snapshot ignores the answer                      | 4 fail (C7)                                                                                                          |
| F7 the exit code ignored                                | 1 fails (C4)                                                                                                         |
| F9 production's endpoint not compared with the branch's | 1 fails (C3)                                                                                                         |
| F10 the runbooks run although the rehearsal failed      | 1 fails (C2)                                                                                                         |
| F11 `locked` not checked after the return               | 1 fails (C5)                                                                                                         |
| F12 the `Endpoint:` line passes through                 | 7 fail (C2, C4, C5, C8)                                                                                              |
| F13 the status of an API error lost                     | 1 fails (C6)                                                                                                         |

## Results

Local, 2026-12-19, at the head of the branch:

- `npx vitest run scripts/rehearsal-workflow.test.mjs`: 52 passed.
- `npm run test:unit`: 54 files, 1717 passed and 12 skipped.
- `format:check`, `lint`, `typecheck`, `typecheck:app`, `typecheck:api` and
  `check:pii` exit 0.
- `BASE_SHA=c2eb144 node scripts/check-tdd-evidence.mjs`: the Red row fails at
  `cfb8178` with the stated message and passes at the head; exit 0.
- `test:e2e` was not run locally: no file it covers changed. CI runs it on the
  pull request.
- The local check on Postgres 18 is under "How the workflow file was checked".

**Not in the plan hub's table.** Pull request #159 rewrites the rows around
8.6a and 8.6b, so a row here would conflict with it. The row is added when the
planning session next updates the hub.

## Merge order and dependencies

Depends on 8.6a (merged). Independent of 8.6b and 8.6c: it changes no file of
theirs. Its edits of `deployment.md` and `security-auth.md` are far from the
lines #159 changes, and it leaves the plan hub alone. Deployable: yes. Nothing under `app/`,
`api/`, `server/`, `shared/` or `db/` changed, and the workflow runs only when
the owner starts it.

Closes #161 when merged; the release-day run is then a step of #124.
