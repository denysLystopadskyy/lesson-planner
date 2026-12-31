# Batch 8.6d — The rehearsal of the move and the snapshot run as one workflow

Phase 8 · [Plan home](README.md) · Prev: [8.6a](p8-06a-server-ready-for-the-move.md)
· Next: [8.6b](p8-06b-the-switch.md) (#159, merged 2026-12-31)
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

| Looked at                                                                                                                                                                                                                                    | What it does                                                                                                                                                                            | Used?                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`neondatabase/create-branch-action`](https://github.com/neondatabase/create-branch-action) 6.3.1 (commit `fb620d43d4c565abaf088b848a4e28e5c4ea4d9c`), its `action.yml` and `src/main.ts`                                                    | Makes a branch, returns `db_url`, `db_url_pooled`, `db_host`, `password`, `branch_id`. Supports `expires_at`.                                                                           | **No.** `src/main.ts` sets these outputs with `core.setOutput` and never calls `core.setSecret`. A later step can read an output only through `env:` or `with:`, and the runner prints both in the step's log header before the step can mask anything. GitHub's own pattern, ["Masking a generated output within a single job"](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-commands), says that the step that generates the value must mask it. If a branch of the same name exists, the action returns it and goes on (it logs "already exists, reusing"). |
| [`neondatabase/delete-branch-action`](https://github.com/neondatabase/delete-branch-action) v3.2.1 (commit `4468d825d5a88ef4012f1705a82f02ec3072f776`), its `action.yaml`                                                                    | A composite action: `npm i -g neonctl@v2`, then `neonctl branches delete`.                                                                                                              | **No.** It installs `neonctl@v2` unpinned at run time with the key in its environment, so pinning the action's SHA pins nothing. Our delete is one API call.                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Reset branch and schema diff actions ([Neon's guide](https://neon.com/docs/guides/branching-github-actions))                                                                                                                                 | Not needed here.                                                                                                                                                                        | No.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Neon API: [create a branch with `expires_at`](https://neon.com/docs/guides/branch-expiration) (up to 30 days; not on protected, default or parent branches; no plan limit named), operations, `GET /connection_uri`, `DELETE /branches/{id}` | What the helper calls.                                                                                                                                                                  | **Yes**, through `fetch` (Node 24), no new dependency.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Neon API: [create snapshot](https://neon.com/docs/guides/backup-restore) `POST /projects/{id}/branches/{id}/snapshot?name=…`, list snapshots                                                                                                 | "The Snapshots feature is available to all users. Manual snapshot limits: 1 on the Free plan." Manual snapshots on root branches only; production is the root, default branch.          | **Yes.** The API can take the snapshot on the Free plan. The Neon CLI (`neon snapshots create`) can too, but it would be one more tool installed at run time.                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| [GitHub environments](https://docs.github.com/actions/deployment/targeting-different-environments/using-environments-for-deployment) with required reviewers                                                                                 | "Environments, environment secrets, and deployment protection rules are available in public repositories for all current GitHub plans." The repository is public.                       | **Yes:** the approval of a run is the owner's yes for its Neon writes.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| [Secure use reference](https://docs.github.com/en/actions/reference/security/secure-use)                                                                                                                                                     | A value generated from a secret is registered as a secret (masked).                                                                                                                     | Followed: the helper masks every value it reads.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Fix round 1: Neon, [Protected branches](https://neon.com/docs/guides/protected-branches)                                                                                                                                                     | "By default, Postgres roles on the child branch will have the same passwords as on the parent branch", unless the parent is protected (a paid feature).                                 | Confirms HIGH 2.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Fix round 1: Neon API, [Reset role password](https://neon.com/docs/reference/api/branches/reset-project-branch-role-password), and [Manage roles](https://neon.com/docs/manage/roles)                                                        | `POST …/branches/{id}/roles/{role}/reset_password` returns the new password and operations; "The old password remains valid until last operation finishes"; "Resets are branch-scoped". | **Yes**, after the delete's guard, waited for.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Fix round 1: GitHub's `container:` jobs (the log of CI run `50540424721`)                                                                                                                                                                    | Mount `/var/run/docker.sock`, `_temp` (the command files) and the tool cache into the container.                                                                                        | **No**: the helper issues `docker run` itself.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Fix round 1: images `node:24-bookworm-slim` and `postgres:18` (Docker official images)                                                                                                                                                       | Read by digest with `docker buildx imagetools inspect`.                                                                                                                                 | **Yes**, pinned by index digest.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Fix round 1: a YAML parser for the workflow tests                                                                                                                                                                                            | Prettier's YAML plugin (`prettier/plugins/yaml`) exposes its parser; Prettier is already a dependency. A new package would change `package.json`, outside this batch's scope.           | **Yes**, for C16.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |

**Chosen:** one helper, `scripts/rehearsal-workflow.mjs`, does every Neon call
in one process and masks each value before anything could print it. The
workflow pins `actions/checkout` v7.0.1 and `actions/setup-node` v7.2.0 to
commit SHAs. No new dependency. Fix round 1 adds the two pinned images and
the password reset; its design is in the next section.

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

|                                             | (a) Three jobs on three machines                                                                                                                                                                                                                                                 | (b) One job; the chosen code only in containers the helper starts                                                                                                                                                                                                                                                                                                                                                                                         |
| ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| How                                         | Job 1 (key, trusted code): branch, new password, hand-over. Job 2 (no key): install and rehearse. Job 3 (key, always): delete, snapshot.                                                                                                                                         | Every piece of chosen code (`npm ci`, the rehearsal, psql on the runbooks, even reading the runbook files) runs in a `docker run` that the helper issues: no Docker socket, a user that is not the runner's (uid 65534 since fix round 2), `--cap-drop ALL`, `no-new-privileges`, an environment passed by name, and the checkout mounted read-only only (`npm ci` and the rehearsal run in a copy). The host never opens or runs a file of the checkout. |
| Hand-over of the branch's connection string | Needed. GitHub's documentation says a masked value cannot be set as an output; whether artifacts of a public repository can be downloaded by anyone was not checked. Either way the string must travel encrypted: one more secret shared by jobs 1 and 2.                        | Not needed: one process.                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Approvals                                   | Each job that names an environment with a required reviewer waits for its own approval (GitHub's documentation, "Deployments and environments"), so job 3 (the delete) would wait for a person a second time; or job 3 needs the key in a second environment without a reviewer. | One approval per run, as before.                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Owner's setup                               | Two environments, three secrets, and a 32-byte key made by the owner.                                                                                                                                                                                                            | As before: one environment, two secrets (plus one tick, below).                                                                                                                                                                                                                                                                                                                                                                                           |
| The key and the chosen code                 | **Never on one machine.**                                                                                                                                                                                                                                                        | **On one machine, in separate containers, with a shared kernel.** The boundary is the container: a kernel or Docker escape, or a defect in the pinned images, would cross it. Step order protects nothing: a secret named in a job is in the runner's memory from the job's start.                                                                                                                                                                        |
| Threats left                                | The hand-over key, if it leaked, opens only short-lived branches with their own passwords.                                                                                                                                                                                       | A container escape.                                                                                                                                                                                                                                                                                                                                                                                                                                       |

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
  the container. Two host-side uses of the checkout's git data remain: the
  commit check (`git rev-parse HEAD`, before anything of the branch has run)
  and `actions/checkout`'s own post step, which runs `git` in the checkout at
  the end of the job (read in its `src/git-source-provider.ts` at the pinned
  commit). **So no container ever writes the checkout** (second cycle of the
  round, after a review before the push): a container mounts it read-only and
  copies it into `$RUNNER_TEMP/rehearsal-work`, and `npm ci` and the rehearsal
  run in that copy. The runbooks are read from the checkout itself, read-only:
  they are the named commit's.
- **A cancel reaches the helper:** GitHub's "Workflow cancellation reference"
  says the runner sends SIGINT to a step's entry process, which is `bash` for
  a `run:` step, then SIGTERM after 7500 ms, then kills the process tree 2500 ms
  later. The rehearse step therefore runs `exec node …`, and on a signal a
  `423` is tried again at once instead of after five seconds.
- **Every `run:` step of the workflow calls the helper and nothing else.**
- **The Docker command line holds no secret:** values are passed with
  `-e NAME`, and the Docker command gets PATH, HOME and those values only.
- **Images pinned by digest:** `node:24-bookworm-slim` and `postgres:18`.
- **Containers are named** for the run, and the clean-up step removes them.

**True in every design, said plainly:** the chosen code holds a connection to a
copy of her data and has network access, so it can always send that copy away.
The container protects the key and production's database password. Whether the
copy itself can be used against production is under "Limits" (the auth tables).
Only the rule "run `main` or a reviewed branch of this repository" protects the
copy.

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
  helper tries to delete the branch on SIGINT and SIGTERM (a cancel or a
  time-out); if it cannot, the clean-up step does. The delete tries again once
  after a `423`. The rehearse step has its own time-out, shorter than the
  job's. What code cannot fix stays in words: a kill with no signal (or a
  second `423`) leaves the branch until its expiry (two hours; fix round 2 says
  why that is not certain).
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

## Fix round 2 — what changed and why

A second independent review, of head `e9cf07a` (relayed by the planning
session on 2026-12-21), said "yes, with named small changes". The design (b)
stays; its boundary is tighter and is now pinned by tests.

- **The containers' user is `65534:65534`** (nobody), a constant in the
  helper. Until this round it was the runner's own uid and gid. A way out of
  a container that gives file access on the host would then have been the
  runner itself, which can read the helper's environment and use `sudo`. Uid
  65534 is in no other group and should own nothing on the runner (not checked
  there, see "Not verified by anyone"). The work folder is
  therefore made new and writable for any user (`0777`), and the copy is
  `cp -R`: with `cp -a` this uid cannot set the times of a folder it does not
  own, and `cp` exits 1 although every file was copied (seen on a local
  container).
- **The boundary is tested as a whole.** The tests write out the full
  `docker run` line of every container and compare it exactly, so one more
  argument anywhere fails them. The checkout and the work folder must be
  absolute paths named `chosen` and `rehearsal-work`, so `/var/run` or
  `$RUNNER_TEMP` cannot be mounted. `main()` takes everything it needs from
  the process as arguments, so tests run it too. The workflow file is checked
  against the exact list of allowed keys: a workflow-level or job-level
  `env:`, a `continue-on-error`, another runner or a missing `concurrency`
  fails.
- **The log holds fixed texts only.** The helper used to print the script's
  own account numbers, statuses and counts, so the chosen code could write
  digits of its choice into the public log. It now counts the accounts
  itself, before the script runs, and prints a status or an exit code only
  when it is a known one.
- **User ids are read and masked before the chosen code runs, and none
  after.** Until this round the id for the runbooks was read afterwards: a
  planted id such as `equal` would have hidden that word in the whole log.
- **Limits:** every container has `--memory` and `--pids-limit`; the copy and
  the two `cat` containers have `--network none`; the helper stops a child that
  writes more than 4,194,304 characters to one stream (characters, not bytes).
  For a container that child is the `docker` client: the container itself runs
  on until it is removed by name, at the end of `rehearse` or in the clean-up
  step.
- **The delete is one shared step.** The old code marked the branch as deleted
  before the delete had succeeded. Now a second caller waits for the delete
  under way, a delete that failed is tried again, and `main()` ends only after
  a signal's clean-up. A run that got a signal never exits 0.
  **On a signal the helper itself may delete nothing.** A signal while Neon is
  making the branch meets no stop handler, because there is no branch id yet;
  and when the signal's fast delete failed twice, `exit(1)` can end the process
  before the `finally` block tries again (the test of that second try calls
  `rehearse` alone, where nothing exits). In both cases the clean-up step
  deletes the branch, by its name.
- **The expiry is not certain.** Neon's API reference calls `expires_at`
  "Early Access" (read 2026-12-21). The log says "It expires in two hours"
  only when Neon's answer holds the expiry; if not, it says to delete the
  branch by hand. The time is sent without milliseconds, as the reference asks.

## Fix round 3 — tests that pin what the page says

A third review, of head `8ba3f3f` (relayed by the planning session on
2026-12-21), found the code right: the boundary and the delete logic hold. It
found tests that did not yet pin what this page said they pin, and lines on
this page that claimed a little more than the code does.

- **The workflow file's steps are compared whole** (W13): each step's name,
  action, `with:`, `if:`, `env:` and command, and the list itself. A search
  for `secrets.` had missed `toJSON(secrets)` and `github.token`, and nothing
  saw one more variable, another repository or one more step.
- **A passing run whose last delete fails exits 1** (C2).
- **psql's own error text stays out of the log** also when a runbook sets
  `VERBOSITY` back (C5): the pattern for the SQLSTATE is then the only filter.
- **Two fixed lines instead of one** (C2), the only change to the helper in
  this round. "A Neon branch of production was made for this run." with Neon's
  answer about the expiry comes right after the branch is made; before, it
  came after the account ids were read, so a run that stopped earlier never
  said it. "The Neon branch has a password of its own." comes only after the
  reset's operations have finished. A run that stops between the two shows
  that the branch was made and that the reset was not confirmed.

## Fix round 4 — the secret's name was taken

The planning session read GitHub itself on 2026-12-21 (names and dates only;
read again here the same day):

- The repository has a **secret `NEON_API_KEY`** and a variable
  `NEON_PROJECT_ID`, both created on 2026-09-17 at 11:47:50 UTC. Neon's guide
  "The Neon GitHub integration" (read by the planning session) says that the integration creates exactly
  these two. `security-auth.md` already had the secret as an open finding of
  batch 5.4; nobody had connected it with this batch.
- The environment `neon-rehearsal` does not exist yet. The three that exist
  (`github-pages`, `Preview`, `Production`) all let administrators bypass the
  rules.

GitHub gives a job the repository's secret when its environment has none of
that name. So until this round a run started before the owner's setup, or
between two releases when the environment holds no key by design, would have
got the integration's key with nobody asked. Two changes:

- **The workflow reads two names that nothing else uses:**
  `NEON_REHEARSAL_API_KEY` and `NEON_REHEARSAL_PROJECT_ID`. No environment
  secret now means no key, and the helper stops with the names to set. W14
  refuses any other secret or variable name anywhere in the file.
- **The run stops first when its environment asks no reviewer** (C18). The new
  command `check-environment` reads the environment's rules from GitHub's API,
  before anything of the chosen branch is on the runner. GitHub's page ("Get
  an environment", read 2026-12-21) says: "Anyone with read access to the
  repository can use this endpoint." It needs no new secret: the job's own
  token does it. The page does not say which permission that token needs, so
  the workflow has `actions: read` beside `contents: read`; both are reads. An
  answer it cannot read stops the run too. It checked that a reviewer is
  required, not the administrators' bypass and not the branch rule. **Widened
  in [batch 8.6e](p8-06e-environment-branch-rule.md) (2026-12-21):** the
  trial run passed with no branch rule, so the check now also wants
  `can_admins_bypass` false and exactly one deployment branch policy, `main`.

**What this does not change:** the integration's own `NEON_API_KEY`. It is a
repository secret, so a workflow file on any pushed branch can read it with no
approval. What that key can do is not known here; the owner can read it in the
Neon console. It stays open finding (1) in `security-auth.md`.

## Product risks

| Risk                                                                                           | Likelihood                      | Impact | Risk level | Effect on testing                                                                                                                                                                       |
| ---------------------------------------------------------------------------------------------- | ------------------------------- | ------ | ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A secret or her data reaches the public log (connection string, endpoint id, user id, a group) | Medium                          | High   | **High**   | C4, C8 and C12; fault seeding F3, F4, F12, G33 to G38                                                                                                                                   |
| The rehearsal runs against production, so her account moves before the switch                  | Low                             | High   | **High**   | C1, C3 (endpoint ids from the API, refusal when equal); the script's own guard still runs                                                                                               |
| A branch with a copy of her data is left behind                                                | Medium                          | Medium | **High**   | C2 (deleted in every path), C17, the clean-up step, an expiry of two hours that Neon may not honour; fault seeding F1, G29 to G32                                                       |
| The helper deletes the wrong branch (production or a preview)                                  | Low                             | High   | **High**   | C6; fault seeding F5                                                                                                                                                                    |
| The snapshot is taken when not asked, or replaces the only one                                 | Low                             | Medium | Medium     | C7; fault seeding F6                                                                                                                                                                    |
| The run passes although an account differs or the runbooks leave a wrong state                 | Low                             | High   | **High**   | C4 (decision table), C5; fault seeding F7, F10, F11                                                                                                                                     |
| The code of the chosen branch or of its packages reads the key (fix round 1, HIGH 1)           | Medium                          | High   | **High**   | C14, C16, C17 (exact containers, every run step is the helper), C18 (a reviewer is asked); fault seeding S3, F17 to F19, G1 to G24; the remaining boundary is a container, see "Limits" |
| The branch's connection string opens production (fix round 1, HIGH 2)                          | High (Free plan: same password) | High   | **High**   | C10; fault seeding F14 to F16, F26                                                                                                                                                      |

## Entry criteria

- [x] Batch 8.6a is merged (`main` at `c2eb144`): the rehearsal script and the runbooks exist.
- [x] The test basis above is written down.
- [x] This batch can pass its own exit criteria with only what it ships. A real
      run cannot be part of them: it needs the owner's secret and the file on
      `main`. It is a release-day step instead.

## Test conditions

C1 to C8 are from the first round, C10 to C16 from fix round 1, C17 from fix
round 2, C18 from fix round 4. C9 (the workflow file by review) is replaced by C16 (the workflow
file, parsed). One test is one coverage item: 171 for C1 to C15, C17 and
C18, and 14 static checks for C16.

| ID  | Test condition                                                                                                                                | Test level | Test type             | Technique                                            | Coverage items                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | File                                      |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------- | ---------- | --------------------- | ---------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| C1  | Production is the default branch and its read-write endpoint, read from the API                                                               | Component  | Functional, black-box | Equivalence partitioning                             | 3 partitions: one default branch with a read-write endpoint; no default branch; an endpoint id of the wrong shape                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | `scripts/rehearsal-workflow.test.mjs`     |
| C2  | The branch of the run is deleted in every path                                                                                                | Component  | Functional, black-box | State transition testing                             | 16 paths: pass, with every printed line in order; the same with branch made and deleted; NOT EQUAL; process cannot start; operation fails; connection string unreadable; everything passed but the last delete failed; a signal during the rehearsal; a signal and a 423 (no five-second wait); a signal and then no pass; the signal's delete failed, tried again; the signal's delete under way, waited for; the lines of a run that stops before the password reset is finished (3: expiry confirmed, not confirmed, reset not finished); production unreadable (no branch made) | same                                      |
| C3  | The rehearsal process gets PATH, HOME and the three REHEARSAL_ values only, with both endpoint ids from the API and the branch's own password | Component  | Functional, black-box | Equivalence partitioning                             | 10 items: `childEnv`; the env passed by `rehearse`; never production's password; equal endpoints refused; valid run ids (2 values); invalid run ids (4 values)                                                                                                                                                                                                                                                                                                                                                                                                                      | same                                      |
| C4  | The rehearsal's output is read by fixed lists of its own lines                                                                                | Component  | Functional, black-box | Decision table testing                               | 21 items: rules R1 to R13 (R11 another number of accounts than the helper read, R12 digits of the script's choice, R13 repeated lines); stderr: three made-up lines withheld, four of the script's own lines printed (both versions), and the mixed case                                                                                                                                                                                                                                                                                                                            | same                                      |
| C5  | The two return runbooks on one moved account, with `moved_at` and `locked` read back                                                          | Component  | Functional, black-box | State transition testing                             | 7 items: return then reopen; not locked after return; return refused; no moved account; psql's text after the code, psql's text without a code, and an unknown exit code (3)                                                                                                                                                                                                                                                                                                                                                                                                        | same                                      |
| C6  | The delete touches only this run's branch, and tries once more after a 423                                                                    | Component  | Functional, black-box | Equivalence partitioning                             | 11 partitions: a rehearsal branch; one already gone; the default branch; a preview; a default branch named `rehearsal/…`; four names that only look like `rehearsal/run-<id>-<attempt>`; one 423; two 423s                                                                                                                                                                                                                                                                                                                                                                          | same                                      |
| C7  | The snapshot is taken only when asked, and never when one exists                                                                              | Component  | Functional, black-box | Decision table testing                               | 6 items, 3 rules: not asked (4 values); asked and none exists; asked and one exists                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | same                                      |
| C8  | No printed line or summary holds a secret value                                                                                               | Component  | Functional, black-box | Error guessing                                       | 9 items: 4 runs (pass, failing rehearsal, failing return, API error), each checked for 13 values; the masks before the rehearsal; the user id masked; an API error prints step and status only; the summary; the key goes to the Neon API only                                                                                                                                                                                                                                                                                                                                      | same                                      |
| C10 | The branch's role gets its own password before its connection string is read (HIGH 2)                                                         | Component  | Functional, black-box | State transition testing                             | 5 items: reset on the new branch, waited for, then read; password masked before the string; a string with another password refused; a branch not named `rehearsal/run-…` gets no reset; the reset fails                                                                                                                                                                                                                                                                                                                                                                             | same                                      |
| C11 | The clean-up step finds the branch by its name (M3)                                                                                           | Component  | Functional, black-box | Equivalence partitioning                             | 2 partitions: this run's branch is there (beside another attempt's); none is left                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | same                                      |
| C12 | Every user id of the branch is read and masked before the rehearsal starts, and none after (L2)                                               | Component  | Functional, black-box | Error guessing                                       | 8 items: both ids masked before; nothing masked after; the runbooks' account is one that was to move; the query on the real schema (PGlite, 5 kinds of account); 4 refusals (no account, none to move, an id or a line of the wrong shape)                                                                                                                                                                                                                                                                                                                                          | same                                      |
| C13 | The branch and the commit, as whole strings (M1, L4)                                                                                          | Component  | Functional, black-box | Equivalence partitioning                             | 20 items: 2 valid inputs; 15 invalid (with new lines, a short, upper-case or missing commit); `checkCommit` same and moved; the chosen line in the summary; refused inputs before any Neon call                                                                                                                                                                                                                                                                                                                                                                                     | same                                      |
| C14 | The chosen code runs only in containers the helper starts (HIGH 1, L1)                                                                        | Component  | Functional, black-box | Equivalence partitioning                             | 15 items: pinned images; the exact `docker run` line of install (two containers), the rehearsal, psql and a runbook; an unknown runbook; folders refused by `systemDeps`; names, mounts and values refused by `containerArgs`; named containers removed                                                                                                                                                                                                                                                                                                                             | same                                      |
| C15 | A child that does not read its input, or writes too much (L3)                                                                                 | Component  | Functional, black-box | Error guessing                                       | 3 items: 2 MB of input to a child that exits at once; a child that writes without end to stdout, and to stderr                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | same                                      |
| C16 | The workflow file, parsed as YAML: trigger, permissions, pins, steps, `if:` lines, where the secrets go                                       | Component  | Static testing        | Review of the parsed values and the text (W1 to W14) | 14 properties                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | `scripts/rehearse-move-workflow.test.mjs` |
| C17 | `main()`: the commands, wired to Docker, Neon and signals                                                                                     | Component  | Functional, black-box | Scenario-based testing                               | 21 scenarios: rehearse (every container, in order); a signal (branch deleted, containers removed, exit 1); the signal's clean-up waited for; install; install fails; clean-up by name; clean-up with the workflow step's own env (no `REHEARSAL_DIR`); the snapshot; 9 commands that end before any Neon call; the message that names the two secrets (3 commands); the work folder                                                                                                                                                                                                 | `scripts/rehearsal-workflow.test.mjs`     |
| C18 | The run stops when its environment asks no reviewer (replaced by C18 of [8.6e](p8-06e-environment-branch-rule.md))                            | Component  | Functional, black-box | Equivalence partitioning                             | 14 items: a reviewer is asked; 5 answers with no reviewer (no rule, other rules only, a rule with nobody in it, no rules field, an empty answer); 4 answers that cannot be read (403, 404, no JSON, no answer); 4 wrong repository names, no request                                                                                                                                                                                                                                                                                                                                | `scripts/rehearsal-workflow.test.mjs`     |

## Tasks

- [x] Research: the Neon actions, the snapshot API on the Free plan, GitHub environments.
- [x] Red: the tests C1 to C8 with a stub helper. Green: the helper. The workflow file.
- [x] Fault seeding; one test added for F5.
- [x] Records: this page, the issue, `deployment.md`, `security-auth.md`. Not the plan hub (see "Results").
- [x] A local check of the helper on Postgres 18, with the real script, runbooks and psql.
- [x] Fix round 1: the design on this page first (`e00fa2a`), Red, Green, fault seeding, two tests tightened, a local check with the helper's real Docker commands and #159's script, the records.
- [x] Fix round 2: Red, Green, 49 seeded faults, three tests added for the three that survived, a local check of `main()` with real containers as uid 65534, the records.
- [x] Fix round 3: exact steps, the last delete and the psql filters (Test),
      two fixed lines (Red, Green), 18 more seeded faults, the records.
- [x] Fix round 4: own secret names and the check of the environment (Red, Green), 12 more seeded faults, the records.

## TDD log

| Step     | Commit    | Command                                                                                      | Result                                                                                    |
| -------- | --------- | -------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Red      | `cfb8178` | `npx vitest run scripts/rehearsal-workflow.test.mjs`                                         | fails with: `Error: not implemented`                                                      |
| Green    | `9aac905` | `npx vitest run scripts/rehearsal-workflow.test.mjs`                                         | passes: 51 tests                                                                          |
| Refactor | `c8216f9` | `npx vitest run scripts/rehearsal-workflow.test.mjs`                                         | passes: 52 tests                                                                          |
| Red      | `592be8e` | `npx vitest run scripts/rehearsal-workflow.test.mjs`                                         | fails with: `Error: not implemented`                                                      |
| Red      | `592be8e` | `npx vitest run scripts/rehearse-move-workflow.test.mjs`                                     | fails with: `expected [ 'ref', 'snapshot' ] to deeply equal [ 'ref', 'sha', 'snapshot' ]` |
| Green    | `96007c0` | `npx vitest run scripts/rehearsal-workflow.test.mjs scripts/rehearse-move-workflow.test.mjs` | passes: 119 tests                                                                         |
| Red      | `2a17fbd` | `npx vitest run scripts/rehearsal-workflow.test.mjs`                                         | fails with: `to have a length of 2 but got 1`                                             |
| Red      | `2a17fbd` | `npx vitest run scripts/rehearse-move-workflow.test.mjs`                                     | fails with: `to be 'exec node trusted/scripts/rehearsal-w`                                |
| Green    | `e5da5be` | `npx vitest run scripts/rehearsal-workflow.test.mjs scripts/rehearse-move-workflow.test.mjs` | passes: 123 tests                                                                         |
| Red      | `73a6231` | `npx vitest run scripts/rehearsal-workflow.test.mjs`                                         | fails with: `the container's user must be a non-root uid:gid`                             |
| Green    | `3dd4e8e` | `npx vitest run scripts/rehearsal-workflow.test.mjs scripts/rehearse-move-workflow.test.mjs` | passes: 157 tests                                                                         |
| Red      | `b5dbf1c` | `npx vitest run scripts/rehearsal-workflow.test.mjs`                                         | fails with: `expected [ …(6) ] to deeply equal [ …(7) ]`                                  |
| Green    | `82d3f77` | `npx vitest run scripts/rehearsal-workflow.test.mjs scripts/rehearse-move-workflow.test.mjs` | passes: 167 tests                                                                         |
| Red      | `fa112a0` | `npx vitest run scripts/rehearse-move-workflow.test.mjs`                                     | fails with: `to be '${{ secrets.NEON_REHEARSAL_API_KEY }}'`                               |
| Red      | `fa112a0` | `npx vitest run scripts/rehearsal-workflow.test.mjs`                                         | fails with: `expected 2 to be 1`                                                          |
| Green    | `f6f8350` | `npx vitest run scripts/rehearsal-workflow.test.mjs scripts/rehearse-move-workflow.test.mjs` | passes: 185 tests                                                                         |

The first refactor exports `runProcess` and `psqlArgs` for the local check.

**Two test assertions of Red `592be8e` were wrong and are corrected in Green
`96007c0`:** the made-up commit id began with the 16 digits of the made-up
hash, so a line that names the commit looked like a hash; and the psql test
took psql's own `-v` flags for a mount. Neither changed what a test asks of
the code.

**One assertion of Red `2a17fbd` was wrong and is corrected in Green
`e5da5be`:** the 1000 ms sleeps it saw are the poll of the branch's creation;
the test now looks for the 5000 ms wait after a `423`.

**Three calls of Red `73a6231` were wrong and are corrected in Green
`3dd4e8e`:** R6, R9 and the withheld error lines called `readRehearsal`
without the number of accounts, so "not passed" was true for the wrong
reason. They pass the number now, and the planted line decides.

**Characterization tests** (testing.md §1.5, each with its seeded fault below):
`d615353` (C6, a default branch named `rehearsal/…`, F5), `70597eb` (C10, F16
and F26), `2cef5ab` (C17, G32; C12, the query on the real schema, G47),
`9a50f4a` (C17, G49), `5abf3f5` (C16's W13, H1 to H10; C2, H11; C5, H12 to
H14), and W11 and W12 of C16, which are in Red `73a6231` but passed there: the
workflow file was right already, and G15 to G20 show that they can fail.

**The workflow file is configuration** (testing.md §1.5, "configuration
only"): no test can run it before the merge. Since fix round 1, C16 parses it
and checks its values (W1 to W14); the rest is under "How the workflow file was
checked". One real run is a release-day step, not an exit criterion.

### How the workflow file was checked

- **C16 parses it** with the YAML parser of Prettier's YAML plugin (Prettier
  is already a dependency, so no package was added) and checks the parsed
  values: the trigger, the inputs, the permissions, the environment, no
  `container:` or `services:`, every `uses:` pinned to a 40-digit SHA, no
  checkout that keeps a token, every `run:` calling the helper, the secrets
  only in the rehearse, clean-up and snapshot steps, the order of the steps,
  the exact list of keys at workflow, job and step level (so no shared `env:`
  and no `continue-on-error`), the runner, the concurrency, `always()` on the
  clean-up, `success() && inputs.snapshot == 'yes'` on the
  snapshot, and the rehearse step's own time-out. Faults S4, S5 and G15
  to G20 below fail it.
- **The pins**, read from the release tags on 2026-12-19: `actions/checkout`
  v7.0.1 `3d3c42e5aac5ba805825da76410c181273ba90b1`, `actions/setup-node`
  v7.2.0 `8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce`; the images by their
  index digests, read with `docker buildx imagetools inspect` on 2026-12-19:
  `node:24-bookworm-slim` `sha256:57701ab7c5e907b8a28c043c4ae5dad66156fc2016bc05602f07d688cf2c0202`,
  `postgres:18` `sha256:5bf055c7e002b432aea71501b03b09c53097f68e4456a87529efb48637fae579`.
- **GitHub's own containers mount the runner's files:** in the log of CI run
  `50540424721` (job `checks`, which uses `container:`), the `docker create`
  line mounts `/var/run/docker.sock`, `/home/runner/work/_temp` and
  `/opt/hostedtoolcache`. So the workflow never runs chosen code that way.
- **The helper's real Docker commands on a local Postgres 18** (fix round 1,
  2026-12-19). A container of the pinned `postgres:18` digest (cached on this
  machine, so nothing was downloaded) held two made-up accounts. `rehearse` ran
  with a fake Neon API and the real `systemDeps`: psql ran in the pinned
  postgres image with the password in `PGPASSWORD` by name, a non-root user,
  `--cap-drop ALL` and `no-new-privileges`; the runbook files were read with
  `cat` in a container that mounted the checkout read-only. The checkout was
  #159's tree (`2f6814c`), and **#159's** `scripts/rehearse-move.mts` ran with
  `--on-a-local-container` on the host, the one part not in a container here.
  The helper printed "Chosen: claude/p8-06b-the-switch-3daf34 at 2f6814c…",
  "Rehearsal: 2 of 2 accounts equal.", both runbook lines (locked: yes, then
  no) and "The Neon branch of this run was deleted."; exit 0. Its real output
  passed the fixed lists. A refused return through the psql container gave
  exit 3 and stderr `ERROR:  P0001` only. No container was left afterwards.
- **The second cycle, again on a local Postgres 18** (2026-12-19): the real
  `install` ran its copy container (the checkout mounted `:ro` at `/src`, the
  work folder at `/work`); the work folder then held the same files as the
  checkout. Its `npm ci` call (node image) was answered "not pulled here" by the
  test's runner. The rest as above, with the same lines and exit 0. Every Docker
  call is listed in the run's output: no mount of the checkout without `:ro`.
  No container was left.
- **Fix round 2: the helper's `main()` with real containers** (2026-12-21,
  Docker on macOS, the pinned `postgres:18`, two made-up accounts, #159's tree
  at `2f6814c`). `install`, `rehearse` and `cleanup` ran through `main()` with
  a fake Neon API and exited 0, with "Rehearsal: 2 of 2 accounts equal." and
  both runbook lines. The copy, psql and `cat` containers ran as the helper
  starts them. The install container ran with its real arguments but the
  postgres image and a probe: uid, gid and groups 65534 only, no capability,
  `NoNewPrivs: 1`, 4 GiB and 512 processes, `/work` writable, no Docker socket.
  The rehearsal script itself ran on the host, as before. A separate probe:
  `--network none` has no route, and `docker ps --filter name=^…` finds this
  run's containers only. No container was left.
- **Fix round 2: the helper's real entry point** (2026-12-21), started as the
  workflow does, `node trusted/scripts/rehearsal-workflow.mjs …` from the
  parent folder, with only PATH, HOME and the values named here:
  `check-inputs` with `main` (exit 0) and with `refs/pull/1/head` (exit 1);
  `check-commit` on a clone at the commit (exit 0) and with another commit
  (exit 1); `rehearse` with no values and with no key (exit 2); `cleanup` with
  no key (exit 2); an unknown command (exit 2); `snapshot` with `SNAPSHOT=no`
  and a made-up key (exit 0, "none taken").
- **Fix round 4: `check-environment` against GitHub's real API** (2026-12-21),
  with no token: the environment does not exist, so "could not be read" and
  exit 1. The answer that lets a run pass was seen only from a fake: its shape
  (`type: required_reviewers` with a list `reviewers`) was read from another
  public repository's environments.
- **The helper's command line**, run for real (fix round 1): `check-inputs` with
  `claude/p8-06b-the-switch-3daf34` at `2f6814c…` (exit 0, "Chosen: …"), with a
  branch name holding a new line (exit 1) and with a commit `ABC` (exit 1);
  `check-commit` on a clone at `2f6814c` with that commit (exit 0) and with
  `c2eb144` (exit 1, "The branch is not at the commit named"); `rehearse`
  without `REHEARSAL_DIR` (exit 2).
- **The first round's local check** (`main`'s script, psql on the host) gave
  the same lines.
- **Not run:** the two lines that register SIGINT and SIGTERM on the real
  process (`rehearse` reaches them only on its way to the Neon API; tests call
  the handler directly); the node image (`npm ci` and the rehearsal in a container): it
  is not on this machine, and pulling it is a download nobody approved here.
  The helper's `main()` with the real Neon API (it needs the key), and the
  workflow on GitHub (it needs the file on `main`). actionlint and zizmor were
  not run.

## Acceptance criteria

- [ ] **Given** the owner's setup is done and this batch is merged, **when** the
      owner runs "Rehearse the move" with the branch of #159 (or `main`) and its
      commit and approves it, **then** the log ends with "Rehearsal: N of N
      accounts equal.", both runbook lines, and "The Neon branch of this run was
      deleted.", and the job is green.
- [ ] **Given** an account differs, **when** the run ends, **then** the job is
      red, the log names the failed check without a hash, and the branch is
      deleted.
- [ ] **Given** the branch moved after the run was asked for, **then** the run
      stops before anything of the branch runs.
- [ ] **Given** the owner chose `snapshot: yes` and the run passed, **then**
      production has one snapshot named `before-the-switch-<date>`.
- [ ] **Given** any run, **then** its public log holds no connection string, no
      endpoint, branch or user id and no planner data, and the live app still
      answers `/api/health` with `db: ok`.

These are checked by the first real run (release-day step), not by this batch.

## Exit criteria

- [ ] `format:check`, `lint`, `typecheck`, `typecheck:app`, `typecheck:api`,
      `check:pii`, `test:unit`, `test:e2e` exit 0 in CI.
- [x] Coverage: 171 of 171 coverage items of C1 to C8, C10 to C15, C17 and C18 have a
      test; C16's 14 properties are checked on the parsed file.
- [x] The TDD log is complete.
- [x] Every new anomaly has a DEF row or an explanation on this page: HIGH 2 is
      explained here and belongs to DEF-035 for the preview branches.
- [x] Counts, local: see "Results".

## What the log shows

| Step                                      | The log shows                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The environment asks a reviewer           | "The environment neon-rehearsal asks a reviewer to approve each run, lets no administrator bypass its rules and takes only the branch main." or one or more "Refused: …" lines (batch 8.6e), and then nothing of the chosen branch runs.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| The branch and the commit are well formed | "Chosen: <branch> at <commit>." or what is wrong with them.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| The branch is at the commit named         | "The branch is at the commit named: <commit>." or that it moved.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Install, in containers                    | "The checkout was copied and npm ci ran, in containers.", or that it failed. Their output is not shown: it is text the chosen code controls.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Rehearse the move                         | "Chosen: <branch> at <commit>.", "A Neon branch of production was made for this run." with the expiry Neon confirmed (or "Neon did not confirm an expiry: …"), "The Neon branch has a password of its own.", then "Rehearsal: N of N accounts equal." On a failure: each failed check as "Account k: <check>: NOT EQUAL", a move that answered 422, 503 or "another status", the result line, the exit code if it is 1 or 2, "Some of the rehearsal's output was withheld: …", and the script's own refusal lines. Then the two runbook lines ("moved_at is empty: yes; locked: yes/no") and "The Neon branch of this run was deleted." A Neon API error is "Stopped: <step>: the Neon API answered <status>." A psql error is "<file> failed (psql exit N, SQLSTATE XXXXX)." A signal: "Stopped by a signal: deleting the branch of this run." |
| Delete the Neon branch                    | "No Neon branch of this run is left." (or "deleted", if the step above could not)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| One snapshot                              | "A snapshot of production was taken: before-the-switch-<date>." or why none was taken                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| The job summary                           | The lines of the rehearse step, as a list, with the branch and the commit.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |

**Never in the log:** the connection string, a password, the host, an
endpoint id, a branch id, a user id, a hash of her messages, a group, a price.
The helper registers each of these values with `::add-mask::` before anything
could print it (every user id of the branch before the rehearsal starts), and
prints none of them itself. The branch name and the commit are printed: they
are not secret.

**The project id is a secret too.** The runner prints a step's `env:` values
in its log header and masks only secrets, so `NEON_REHEARSAL_PROJECT_ID` is a secret of
the environment, not a variable. The brief asked for a variable and for the
value never to be echoed; both cannot hold, so the second won. The number of
accounts (2 on 2026-12-19) is in the log: it is already in `CLAUDE.md`.

**What the chosen code can still choose in the log:** which of the fixed texts
appear, and so whether the run looks passed or failed; the exit code 0, 1 or 2;
and up to **two** SQLSTATEs of five characters (capital letters and digits)
each: one in the rehearsal's "stopped" line and one in a psql line. The second
is chosen by the runbook file itself, which is a file of the chosen branch, or
by what the chosen code left in the database. Beyond those ten characters it
cannot write a number or a word of its own. The accounts are counted by the
helper before that code runs.

**What stays a rule, not a check:** the fixed lists decide what words reach
the log, but the chosen code holds a copy of her data and has network access,
so it could send that copy elsewhere. Only "run `main` or a reviewed branch of
this repository" protects the copy.

## The owner's setup before the first run

In GitHub's web interface, repository **Settings → Environments**:

1. **New environment** `neon-rehearsal`. Tick **Required reviewers** and add
   yourself. Leave **Prevent self-review** unticked, or you cannot approve your
   own run. **Untick "Allow administrators to bypass configured protection
   rules"**: you are an administrator, and it is on by default. Under
   **Deployment branches and tags**, choose **Selected branches and tags** and
   add `main`. **Do this before the merge**, not only
   before the first run: merges here are unattended. That is still the cleaner order. Since fix round 4 a run that starts
   first gets no key at all: GitHub makes the environment with no rules and
   waits for nobody, but no secret of the workflow's names exists, and the
   first check stops the run because no reviewer is asked. In that case set
   all the rules above **before** adding any secret.
2. In that environment, **Add environment secret** `NEON_REHEARSAL_PROJECT_ID`: the
   project id from the Neon console's Settings page. This one stays.
3. **Never make a repository or organization secret** named
   `NEON_REHEARSAL_API_KEY` or `NEON_REHEARSAL_PROJECT_ID`. GitHub would give it
   to a job whose environment has none, without an approval.

**Before each run, and after it** (so the environment holds no key between
releases):

4. **Before:** in the Neon console, make a new API key, the narrowest it
   offers. A project-scoped key of the organization has Editor access to this
   project only and cannot delete the project
   ([Neon: Manage API keys](https://neon.com/docs/manage/api-keys)). Save it
   as the environment secret `NEON_REHEARSAL_API_KEY`.
5. **After:** first look at the branch list in the Neon console: no
   `rehearsal/…` branch may be left (delete one that is). Then revoke the key
   there, and delete the environment secret `NEON_REHEARSAL_API_KEY`. The cost is two
   clicks in the Neon console for each run (make, revoke), and the secret set
   again in GitHub.

Never as repository secrets or variables: an environment secret reaches only
jobs of this environment, after the approval, and a secret is masked in the
log.

Issue #144 asks for `NEON_API_KEY` as a repository secret and
`NEON_PROJECT_ID` as a repository variable, for its own workflow. Both exist
already (Neon's integration made them), and this workflow reads neither. If
#144 is built, it needs its own decision: a repository secret reaches every
workflow on every branch without an approval.

## Proposed wording of release-day steps 4 and 5 (for #159)

This batch does not edit `docs/plan/p8-06b-the-switch.md`. The planning
session or the owner may take this wording into it.

> **Before release day: one trial run of the workflow** "Rehearse the move"
> (batch 8.6d), because nobody has run it on GitHub yet. Make a new Neon key
> and save it as the environment secret `NEON_REHEARSAL_API_KEY` (8.6d, "The owner's
> setup", step 4). Run it from `main` with **ref** = `main`, **sha** = the head
> commit of `main`, **snapshot** = `no`, and approve it. **It passes only
> when** the job is green, the Neon branch list holds no `rehearsal/…` branch,
> and the live app's `/api/health` still says `db: ok`: that is the first proof
> that the password reset left production alone. Read the log for the expiry
> line. Check the Neon branch list, then revoke the
> key.
>
> 4. **The rehearsal, by the workflow "Rehearse the move"** (batch 8.6d; owner's
>    approval of the run). Actions → Rehearse the move → Run workflow, from
>    `main`, with **ref** = the branch of this pull request, **sha** = its head
>    commit (all 40 digits, from the pull request page) and **snapshot** = `no`.
>    Approve the run when GitHub asks. The run checks that the branch is at that
>    commit, makes a Neon branch of production with a password of its own, runs
>    `scripts/rehearse-move.mts --on-a-branch` on it in a container (the
>    endpoint ids of production and of the branch read from the Neon API), then
>    runs `return-to-documents.sql` and `reopen-after-return.sql` through psql
>    on one account the rehearsal moved and reads back `moved_at` and `locked`
>    after each, and deletes the branch, also when a step failed.
>    **It passes only when** the log says "Rehearsal: N of N accounts equal."
>    (N = the accounts of step 6), the first runbook line says "moved_at is
>    empty: yes; locked: yes", the second "moved_at is empty: yes; locked:
>    no", and "The Neon branch of this run was deleted." Afterwards the Neon
>    branch list holds no `rehearsal/…` branch, and the live app's
>    `/api/health` still says `db: ok` (the password reset touched the branch
>    only). Make a new Neon key before this step, and revoke it after the last
>    run of the day (step 5).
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
branches per project, and the project had 7 after this pull request's push.

## Limits

- **The first real run comes after the merge.** GitHub lets a hand-started
  workflow run only when the file **exists** on the default branch. A run can
  then be started on any branch and uses that branch's copy of the file, so
  the environment's "Selected branches: main" rule (with the administrators'
  bypass unticked) is what keeps an edited copy away from the key. Since
  [batch 8.6e](p8-06e-environment-branch-rule.md) the first check refuses a run
  when that rule is missing or the bypass is on.
- **The key and the chosen code share a machine** (HIGH 1, design (b)). They
  are in separate containers with a shared kernel, and the chosen code runs as
  uid 65534, not as the runner; a kernel or Docker escape,
  or a defect in the pinned images, would cross that boundary. Design (a)
  (three jobs on three machines) is the way to a machine boundary, at the cost
  of one more secret and a second approval.
- **The chosen code can always leak the copy of her data** it is given, through
  the network. Run only `main` or a reviewed branch of this repository.
- **The copy holds the sign-in tables too** (`neon_auth.session` and the
  others). Whether a session token from the copy could be used on production's
  Neon Auth is **not confirmed either way**. Better Auth signs its cookie with
  a secret that is not in the database, so probably not directly.
- **The work folder is writable for any user of the runner** (mode `0777`, no
  sticky bit, owned by the runner's user). The third review checked that no
  host step reads, runs or deletes anything in it, and that its parent is
  `0755` and the runner's. Files left there by uid 65534 may survive the
  runner's own clean-up. That matters only on a self-hosted runner, and W12
  forbids one.
- **What else the containers with a network can reach was not checked.** The
  install, rehearsal and psql containers are on Docker's default network. From
  there the runner's Docker host gateway and the cloud's metadata address
  (`169.254.169.254`) can be reached, and nobody looked at what answers there
  on a GitHub runner.
- **The approval does not tell the owner from a session.** Sessions use the
  owner's GitHub login, and GitHub's API can approve a pending run. The rule
  (in `security-auth.md`) is that a session never starts, approves or re-runs
  this workflow.
- **A branch can outlive its run:** after a kill with no signal (`SIGKILL`)
  and a clean-up step that did not run, or a second `423` in both places. The
  expiry should delete it after two hours, but Neon calls that feature Early
  Access and says the time is not exact, so it may be refused or ignored.
  **After a run that did not end normally, look at the branch list in the Neon
  console** and delete any `rehearsal/…` branch.

## Not verified by anyone

None of this could be shown without a real run. The first run was therefore a
**trial**: on `main`, with `snapshot: no` (see the proposed wording above).

**Updated on 2026-12-31** with what three real runs showed. The source is the
comments of [issue #124](https://github.com/denysLystopadskyy/lesson-planner/issues/124). The runs are
[50836724478](https://github.com/denysLystopadskyy/lesson-planner/actions/runs/50836724478) and
[50854536989](https://github.com/denysLystopadskyy/lesson-planner/actions/runs/50854536989) (both trials, 2026-12-21) and
[52834158829](https://github.com/denysLystopadskyy/lesson-planner/actions/runs/52834158829) (release day, 2026-12-30, the first with the
switch's own script).

**Shown, and taken out of the list below:**

- **Neon accepts `expires_at`** (50836724478: "It expires in two hours if no
  step deletes it."). That Neon **honours** it is not shown; see below.
- **The job's token reads the environment's rules** with `actions: read`
  (50836724478), **and the list of deployment branch policies** that batch
  8.6e added (50854536989: "… takes only the branch main.").
- **`reset_password` on the branch leaves production's password alone**
  (read after 50836724478 and 50854536989: production's only role kept its
  `updated_at` of 2026-09-17, and `/api/health` answered `db: ok`).
- **Both images are pulled on the runner, and the install and the rehearsal
  run in their containers** (50836724478). The helper runs those containers
  as uid 65534.
- **The snapshot step works** (50854536989 and 52834158829: "A snapshot of
  production was taken: …").

- The shapes of Neon's answers beyond its documentation: whether the delete
  and the snapshot answer with a JSON body, whether the branch list is paginated
  (the Free plan allows 10 branches), and whether the snapshot list holds only
  manual snapshots.
- **That Neon honours `expires_at`.** Its API reference says that access is
  "limited to participants in the Early Access Program". The branches of the
  two trial runs lived 34 and 30 seconds, and the release-day job took 72
  seconds, so no expiry was reached.
- **The runner's own uid and gid**, and that uid 65534 owns nothing on the
  runner image.
- **That uid 65534 can read the whole checkout, with `.git`, and that `cp -R`
  works under Linux ownership.** The local check ran in Docker on macOS, which
  maps owners itself and does not show this.
- **What the runner says about the work folder** when it cleans its temporary
  folder at the end: files of uid 65534 may give warnings.
- **That `docker ps --filter name=^…` finds this run's containers on the
  runner.** It did on this machine.
- **That the two image digests are the right images on the runner.** They were
  read from the registry on 2026-12-19. The runs pulled and ran them.
- That `npm ci` and `tsx` run as uid 65534 in the node image: it was not
  pulled here. (Steps 8 and 9 were green in run 50836724478.)
- Whether GitHub's approval dialog shows the run's inputs (the branch and the
  commit).
- That a cancel or a time-out on GitHub reaches the helper and the branch is
  deleted in time, by the helper or by the clean-up step (7500 ms to SIGTERM,
  2500 ms more to the kill): the documentation says how the runner signals, and
  `exec` makes node the step's process, but no run has shown it. The clean-up
  step (by name) and the expiry stay behind it.
- What GitHub does with a step that is killed with no signal: the clean-up
  step finds the branch by name, so it no longer depends on files a killed
  step wrote.
- Whether artifacts of a public repository can be downloaded by anyone (the
  design table of HIGH 1; it matters only for design (a)).

## Confirmation and regression testing

- Impact analysis: the batch adds two files under `scripts/`, a test file,
  one workflow and records. Nothing in `app/`, `api/`, `server/`, `shared/` or
  `db/` changed, so the deployed app cannot change. `scripts/rehearse-move.mts`
  and the runbooks are read, not changed.
- Confirmation testing of fix round 1: the review's five surviving faults
  (S1 to S5 below) now fail tests.
- Confirmation testing of fix round 2: every fault that the second review
  found passing (G1 to G8, G10, G13 and G15 to G19) now fails tests.
- Regression testing: the full `test:unit` and `test:e2e` suites in CI.

## Fault seeding

Each fault was put into `scripts/rehearsal-workflow.mjs` (or, for S4 and S5,
the workflow file) on its own, both test files ran, and then the fault was
removed.

**First round** (51 or 52 tests):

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

**Fix round 1** (119 tests). S1 to S5 are the faults the review found that
all 52 tests let pass.

| Defect put in on purpose                                           | Result                                                                                                      |
| ------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------- |
| S1 the "Refused:" line allowed whatever follows it                 | 1 fails (C4)                                                                                                |
| S2 the delete accepts any name that holds "rehearsal"              | 4 fail (C6)                                                                                                 |
| S3 Docker gets the helper's whole environment (the key)            | 5 fail (C14)                                                                                                |
| S4 `always()` removed from the clean-up step                       | 1 fails (C16)                                                                                               |
| S5 the snapshot's `success()` changed to `always()`                | 1 fails (C16)                                                                                               |
| F8 a Neon API error prints the path                                | 4 fail (C6, C8)                                                                                             |
| F14 no password reset                                              | 14 fail (C2, C3, C5, C8, C10, C12)                                                                          |
| F15 no guard before the reset                                      | 1 fails (C10)                                                                                               |
| F16 the connection string's password not compared with the reset's | **passed**: the fake database refused the string first. Test tightened (`70597eb`); with F16, 1 fails (C10) |
| F17 the password on psql's command line                            | 1 fails (C14)                                                                                               |
| F18 capabilities kept                                              | 1 fails (C14)                                                                                               |
| F19 root allowed as the container's user                           | 1 fails (C14)                                                                                               |
| F20 no signal handler registered                                   | 1 fails (C2)                                                                                                |
| F21 the clean-up takes any rehearsal branch                        | 1 fails (C11)                                                                                               |
| F22 the inputs checked line by line                                | 2 fail (C13)                                                                                                |
| F23 the user ids not masked                                        | 2 fail (C8, C12)                                                                                            |
| F24 no handler for the child's input                               | no assertion fails, but the run fails: an unhandled `EPIPE`, exit code 1                                    |
| F25 no second try after a 423                                      | 1 fails (C6)                                                                                                |
| F26 the new password not masked when the reset returns it          | **passed**: the string's mask covered it later. Test tightened (`70597eb`); with F26, 1 fails (C10)         |
| F27 (second cycle) no fast retry on a signal                       | 1 fails (C2)                                                                                                |
| F28 (second cycle) `npm ci` runs in the checkout itself            | 2 fail (C14)                                                                                                |
| F29 (second cycle) the copy mounts the checkout writable           | 2 fail (C14)                                                                                                |

**Fix round 2** (157 tests; G32 and G47 again with 159, G49 with 160). G1 to G8, G10, G13 and
G15 to G19 are the faults the second review found that all 123 tests let pass.

| Defect put in on purpose                                                     | Result                                                                                              |
| ---------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| G1 `--network host` added                                                    | 6 fail (C14, C17)                                                                                   |
| G2 `--cap-add SYS_ADMIN` after `--cap-drop ALL`                              | 6 fail (C14, C17)                                                                                   |
| G3 `--security-opt seccomp=unconfined` added                                 | 6 fail (C14, C17)                                                                                   |
| G4 `--group-add 0` added                                                     | 6 fail (C14, C17)                                                                                   |
| G5 `--ipc=host` added                                                        | 6 fail (C14, C17)                                                                                   |
| G6 the host's `/var/run` mounted writable in the psql container              | 2 fail (C14, C17)                                                                                   |
| G7 `$RUNNER_TEMP` mounted in the rehearsal container                         | 2 fail (C14, C17)                                                                                   |
| G8 the clean-up's name filter with a wrong prefix                            | 1 fails (C17)                                                                                       |
| G9 the filter without its `^`                                                | 1 fails (C17)                                                                                       |
| G10 the user `0:0`                                                           | 6 fail (C14, C17)                                                                                   |
| G11 the runner's own uid and gid                                             | 6 fail (C14, C17)                                                                                   |
| G12 the group 0                                                              | 6 fail (C14, C17)                                                                                   |
| G13 the signal handler without `removeContainers`                            | 1 fails (C17)                                                                                       |
| G14 no signal handler in `main()`                                            | 1 fails (C17)                                                                                       |
| G15 `NEON_API_KEY` in the job's `env:`                                       | 1 fails (C16)                                                                                       |
| G16 `NEON_API_KEY` in the workflow's `env:`                                  | 1 fails (C16)                                                                                       |
| G17 `continue-on-error: true` on the rehearse step                           | 1 fails (C16)                                                                                       |
| G18 `runs-on: self-hosted`                                                   | 1 fails (C16)                                                                                       |
| G19 `concurrency` removed                                                    | 2 fail (C16)                                                                                        |
| G20 `cancel-in-progress: true`                                               | 1 fails (C16)                                                                                       |
| G21 the copy container with a network                                        | 2 fail (C14, C17)                                                                                   |
| G22 no memory limit                                                          | 6 fail (C14, C17)                                                                                   |
| G23 no process limit                                                         | 6 fail (C14, C17)                                                                                   |
| G24 `cp -a` for the copy                                                     | 2 fail (C14, C17)                                                                                   |
| G25 the work folder not made writable                                        | 1 fails (C17)                                                                                       |
| G26 a work folder that exists already is taken                               | 1 fails (C17)                                                                                       |
| G27 no cap on a child's output                                               | 2 fail (C15)                                                                                        |
| G28 output cut short counts as success                                       | 2 fail (C15)                                                                                        |
| G29 a failed delete is not tried again                                       | 1 fails (C2)                                                                                        |
| G30 two deletes at once                                                      | 1 fails (C2)                                                                                        |
| G31 a run that got a signal can exit 0                                       | 2 fail (C2, C17)                                                                                    |
| G32 `main()` does not wait for the signal's clean-up                         | **all 157 passed**. A test was added (`2cef5ab`); with G32, 1 of 159 fails (C17)                    |
| G33 the script's own status printed                                          | 1 fails (C4)                                                                                        |
| G34 the script's own count printed                                           | 6 fail (C4, C8, C17)                                                                                |
| G35 any number of account blocks printed                                     | 1 fails (C4)                                                                                        |
| G36 the number of accounts not compared                                      | 1 fails (C4)                                                                                        |
| G37 the user ids not masked                                                  | 3 fail (C8, C12)                                                                                    |
| G38 an id read and masked after the chosen code ran                          | 3 fail (C2, C5, C17)                                                                                |
| G39 the expiry claimed without Neon's answer                                 | 1 fails (C2)                                                                                        |
| G40 the expiry sent with milliseconds                                        | 1 fails (C2)                                                                                        |
| G41 the retry on a signal waits five seconds                                 | 1 fails (C2)                                                                                        |
| G42 any folder may be the checkout                                           | 3 fail (C14)                                                                                        |
| G43 an unknown exit code printed                                             | 1 fails (C4)                                                                                        |
| G44 a failed install prints the container's output                           | 1 fails (C17)                                                                                       |
| G45 a missing key still calls Neon                                           | 2 fail (C17)                                                                                        |
| G46 a `pull_request` trigger                                                 | 1 fails (C16)                                                                                       |
| G47 the account query reads one of the two tables only                       | **all 157 passed**. A test on the real schema was added (`2cef5ab`); with G47, 1 of 159 fails (C12) |
| G48 the "did it move" check always passes                                    | 1 fails (C5)                                                                                        |
| G49 the clean-up command needs `REHEARSAL_DIR`, which its step does not have | **all 159 passed**. A test was added (`9a50f4a`); with G49, 1 of 160 fails (C17)                    |

**Fix round 3** (167 tests). H1 to H13 are the faults the third review found
that all 160 tests let pass.

| Defect put in on purpose                                            | Result        |
| ------------------------------------------------------------------- | ------------- |
| H1 `NODE_OPTIONS: --require ./chosen/evil.cjs` on the rehearse step | 1 fails (C16) |
| H2 `BASH_ENV: chosen/evil.sh` on the clean-up step                  | 1 fails (C16) |
| H3 `repository: someone-else/fork` on the chosen checkout           | 1 fails (C16) |
| H4 `${{ toJSON(secrets) }}` in the install step's `env:`            | 1 fails (C16) |
| H5 `${{ github.token }}` in the install step's `env:`               | 1 fails (C16) |
| H6 an extra pinned step that uploads `rehearsal-work`               | 1 fails (C16) |
| H7 `submodules: true` on the chosen checkout                        | 1 fails (C16) |
| H8 `lfs: true` on the chosen checkout                               | 1 fails (C16) |
| H9 `RUNNER_TEMP` overridden on the install step                     | 1 fails (C16) |
| H10 the cache of setup-node turned on                               | 1 fails (C16) |
| H11 the `finally` block swallows a failed last delete               | 1 fails (C2)  |
| H12 psql's raw exit code printed                                    | 1 fails (C5)  |
| H13 the SQLSTATE pattern widened to any text (`/ERROR:\s+(.+)$/m`)  | 2 fail (C5)   |
| H14 the SQLSTATE pattern without its end                            | 2 fail (C5)   |
| H15 the password line printed before the reset's operations finish  | 2 fail (C2)   |
| H16 no line about the password                                      | 1 fails (C2)  |
| H17 the expiry claimed without Neon's answer                        | 1 fails (C2)  |
| H18 one more line in a passing run                                  | 1 fails (C2)  |

**Fix round 4** (185 tests).

| Defect put in on purpose                                | Result        |
| ------------------------------------------------------- | ------------- |
| J1 the repository's `NEON_API_KEY` in the rehearse step | 3 fail (C16)  |
| J2 the old key as a fallback (two names with `or`)      | 3 fail (C16)  |
| J3 `vars.NEON_PROJECT_ID` in the clean-up step          | 3 fail (C16)  |
| J4 no check of the environment                          | 2 fail (C16)  |
| J5 `actions: write`                                     | 1 fails (C16) |
| J6 any rule counts as a reviewer                        | 2 fail (C18)  |
| J7 a reviewer rule with nobody in it counts             | 1 fails (C18) |
| J8 an answer that is not 2xx counts as fine             | 2 fail (C18)  |
| J9 no answer counts as fine                             | 2 fail (C18)  |
| J10 the message names the old secrets                   | 3 fail (C17)  |
| J11 another environment is checked                      | 10 fail (C18) |
| J12 the repository's name not checked                   | 2 fail (C18)  |

## Results

**Fix round 4**, local, 2026-12-21, at the head of the branch:

- `npx vitest run scripts/rehearsal-workflow.test.mjs scripts/rehearse-move-workflow.test.mjs`:
  185 passed: 171 component tests of the helper and 14 static checks of the
  workflow file.
- `npm run test:unit`: 55 files, 1850 passed and 12 skipped.
- `format:check`, `lint`, `typecheck`, `typecheck:app`, `typecheck:api` and
  `check:pii` exit 0; every Red row of the TDD evidence check holds.

**Fix round 3**, local, 2026-12-21, at `d7157d0`:

- `npx vitest run scripts/rehearsal-workflow.test.mjs
scripts/rehearse-move-workflow.test.mjs`: 167 passed: 154 component tests of
  the helper and 13 static checks of the workflow file.
- `npm run test:unit`: 55 files, 1832 passed and 12 skipped.
- `format:check`, `lint`, `typecheck`, `typecheck:app`, `typecheck:api` and
  `check:pii` exit 0; every Red row of the TDD evidence check holds.
- The local check with real containers (fix round 2) was not repeated: no
  container argument changed.

**Fix round 2**, local, 2026-12-21, at `8ba3f3f`:

- `npx vitest run scripts/rehearsal-workflow.test.mjs
scripts/rehearse-move-workflow.test.mjs`: 160 passed: 148 component tests of
  the helper and 12 static checks of the workflow file.
- `npm run test:unit`: 55 files, 1825 passed and 12 skipped. One earlier run,
  at the same time as lint and three typechecks, had 7 files of `api/` fail
  with "Hook timed out in 10000ms" (PGlite's start on a busy machine); run
  alone, the suite passes. The new PGlite test has a limit of 30 seconds.
- `format:check`, `lint`, `typecheck`, `typecheck:app`, `typecheck:api` and
  `check:pii` exit 0.
- `BASE_SHA=c2eb144 node scripts/check-tdd-evidence.mjs`: every Red row fails
  at its red commit with the stated message and passes at the head.
- `test:e2e` was not run locally: no file it covers changed. CI runs it.

**Fix round 1**, local, 2026-12-19, at `e9cf07a`:

- `npx vitest run scripts/rehearsal-workflow.test.mjs
scripts/rehearse-move-workflow.test.mjs`: 123 passed: 113 component tests and
  10 static checks.
- `npm run test:unit`: 55 files, 1788 passed and 12 skipped.
- `format:check`, `lint`, `typecheck`, `typecheck:app`, `typecheck:api` and
  `check:pii` exit 0.
- `BASE_SHA=c2eb144 node scripts/check-tdd-evidence.mjs`: the Red rows of
  `cfb8178` and `592be8e` (both commands) fail at their red commit with the
  stated message and pass at the head.
- `test:e2e` was not run locally: no file it covers changed. CI runs it on the
  pull request.
- The local checks are under "How the workflow file was checked".

**First round**, at `9fd808d`: `npm run test:unit` 1717 passed and 12 skipped; CI green at
`9fd808d` (run `50540424721`).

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
