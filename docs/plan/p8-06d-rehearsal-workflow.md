# Batch 8.6d — The rehearsal of the move and the snapshot run as one workflow

Phase 8 · [Plan home](README.md) · Prev: [8.6a](p8-06a-server-ready-for-the-move.md)
· Next: [8.6b](p8-06b-the-switch.md) (#159, merged 2026-12-31)
· Issue: [#161](https://github.com/denysLystopadskyy/lesson-planner/issues/161)

**Merged** on 2026-12-21 in
[#162](https://github.com/denysLystopadskyy/lesson-planner/pull/162). **Closed**;
shortened on 2026-12-31. Full text: `d5f2e2d` (see the end of this page).

## Goal

Release-day steps 4 and 5 of batch 8.6b become one run in GitHub Actions. The
owner starts it and approves it. The run makes a Neon branch of production,
rehearses the move on it, runs the two return runbooks once more on one
account, deletes the branch whatever happened and, if asked, takes one
snapshot of production.

## What landed

The workflow `.github/workflows/rehearse-move.yml` ("Rehearse the move") and its
helper `scripts/rehearsal-workflow.mjs`. It ran three times with success: runs
50836724478 and 50854536989 (trials, 2026-12-21) and 52834158829 (release day,
2026-12-30). The decisions are in
[security-auth.md](../../.claude/context/security-auth.md) and
[deployment.md](../../.claude/context/deployment.md). A session never starts, approves
or re-runs this workflow.

**Shown by the three runs** (read on 2026-12-31 from issue #124):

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

## Still open

- **Limits:** the key and the chosen code share a machine (separate containers);
  the chosen code can leak the copy of her data through the network, so run only
  `main` or a reviewed branch; the approval cannot tell the owner from a session;
  a branch can outlive a run that did not end normally, so look at the Neon branch
  list after such a run.
- **Not verified:** that Neon honours `expires_at`; the shapes of Neon's answers
  beyond its documentation; the runner's own uid and gid, and that uid 65534 owns
  nothing on the runner image; that uid 65534 reads the whole checkout under Linux
  ownership; what the runner says when it cleans the work folder; that
  `docker ps --filter name=^…` finds this run's containers there; that the two
  image digests are the right images; whether GitHub's approval dialog shows the
  run's inputs; that a cancel or a time-out on GitHub deletes the branch in time;
  what GitHub does with a step killed with no signal; whether artifacts of a
  public repository can be downloaded by anyone.

## Where the full text is

`d5f2e2d:docs/plan/p8-06d-rehearsal-workflow.md`, on `main`. The list of what the runs showed is newer than that text, and is on this page. Its
sections: "Goal", "Test basis", "Existing solutions", "Fix round 1 — the design (written before its Red commit)", "Fix round 2 — what changed and why", "Fix round 3 — tests that pin what the page says", "Fix round 4 — the secret's name was taken", "Product risks", "Entry criteria", "Test conditions", "Tasks", "TDD log", "Acceptance criteria", "Exit criteria", "What the log shows", "The owner's setup before the first run", "Proposed wording of release-day steps 4 and 5 (for #159)", "Limits", "Not verified by anyone", "Confirmation and regression testing", "Fault seeding", "Results", "Merge order and dependencies".
