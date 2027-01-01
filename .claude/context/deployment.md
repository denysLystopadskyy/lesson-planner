# Deployment

How the site reaches its host. Referenced from [CLAUDE.md](../../CLAUDE.md).
Background: [RP-04](../../docs/research/rp04-build-deploy/rp04-build-deploy.md)
for the GitHub Pages era; the
[RP-10 hosting page](../../docs/research/rp10-service-evaluation/hosting.md)
for the move to Vercel.

## Decided on 2027-01-01 — a pull request gets no automatic preview (DEF-035b)

Owner decisions, on a question card, 2027-01-01: "No automatic previews
(Recommended)", "Two settings, no key" and, for other branch names, "Also
revert-… (Recommended)". Page:
[DEF-035b](../../docs/plan/def-035-no-automatic-previews.md).

- **Vercel makes no deployment for a branch named `claude/…` or `revert-…`**
  (`git.deploymentEnabled` in `vercel.json`). Without a deployment Neon gets no
  signal, so it does not copy production. Shown on the batch's own branch: no
  deployment and no Neon branch.
- **Name every pull request branch `claude/…`.** GitHub's Revert button makes
  `revert-…`, which is covered too. **A branch with any other name still gets a
  preview, and that preview copies her data.**
- **No pattern names `main`, so a merge is meant to deploy.**
  `scripts/preview-deployments.test.mjs` fails when a pattern also matches
  `main`. This is no promise: the merge of #184 got no deployment (the section
  below). The 3-minute check after each merge decides.
- **What is lost: Vercel no longer builds a pull request before its merge.** The
  first build of a change on Vercel is the production deployment. So the
  3-minute check after each merge is the only test of that build.
- **A preview is made only on request,** for a change that only Vercel can check
  (how the API is packaged, a build setting). Ask the owner first. Then push the
  same commit to a branch named `with-preview/…`. It makes one copy of her data.
  Delete that copy and that git branch when the check is done, with the owner's
  yes in the chat.
- **Before you push `with-preview/…`, read whether the guard will build it.**
  The copy is made in any case, and a skipped build shows nothing. The guard
  (`scripts/should-build-preview.mjs`) builds when a changed file is in its
  list. Since DEF-035b the list has `scripts/build-api.mjs`, which Vercel's
  build command runs. Other files under `scripts/` are not in it.
- **Two settings remove the copy of a merged pull request, without a key:**
  Neon's "Automatically delete obsolete Neon branches" and GitHub's
  "Automatically delete head branches". Both are the owner's steps (O1 and O2 on
  the page), not confirmed when this was written. They are a second line and do
  not replace the delete by hand:
  - **Neon's clean-up runs only when the next preview is made,** so it can be
    late by weeks.
  - **A pull request that is closed without a merge keeps its git branch, and so
    its copy.** Delete both by hand, with the owner's yes. It happened with #194
    on 2027-01-01.
- **With GitHub's setting on, a merge deletes the pull request's branch.** So a
  pull request never targets another pull request's branch (lesson 25).
- **After a merge, or after a pull request is closed without one, read the Neon
  branch list** when a preview was made on request, or when the branch did not
  have this change. It must hold only
  `production` and copies that somebody still uses.
- **The status "Vercel Deployments – Lesson Planner" stays "pending"** on a
  commit that has no deployment (seen on #195). It is not a required check, but
  it changes what a merge reads; see "How to read the checks before a merge"
  under "The `checks` job is a required check on `main`".
- **Our integration is the Neon-Managed one** (Neon: the organization is managed
  by `console`; Vercel: installation type `external`). Read its
  [page](https://neon.com/docs/guides/neon-managed-vercel-integration), not the
  page of the Vercel-Managed one.
- **The way back:** a pull request that reverts #195. Its branch no longer has the
  setting, so it should make one preview and one copy itself (an inference: no
  such branch was pushed). After its merge, previews and their copies come back,
  and the delete after every merge too.

## Added on 2027-01-01: after each merge, check that Vercel deployed it

- **What happened:** the records merge `c79dd9f` (pull request #184, documents
  only, 2026-12-31 23:25 UTC) got no Vercel deployment: no status on the commit
  and no deployment record. Read on 2027-01-01 at 00:07 UTC, 42 minutes after
  the merge, and again at about 10:30 UTC. A branch push six minutes before the merge was deployed as usual,
  and the status pages of Vercel and GitHub showed no incident. **The cause is
  not known.** The next merges, `ae06422` and `93d9819`, were deployed within
  two minutes (comments on
  [issue #176](https://github.com/denysLystopadskyy/lesson-planner/issues/176)).
- **The check:** after each merge, `/api/health` must show the merge commit
  within about 3 minutes. If it does not, stop and tell the owner. The old code
  keeps running, so waiting is safe. A redeploy is a Vercel write and needs the
  owner's yes. A preview of the branch does not prove that the merge deploys.

## Release reads added on 2026-12-30 (from the release day of batch 8.6b)

Source: [issue #124](https://github.com/denysLystopadskyy/lesson-planner/issues/124), comments of 2026-12-30 and 2026-12-31. The
full list, "Release-day list", is in the full text of the
[8.6b page](../../docs/plan/p8-06b-the-switch.md) (commit `d5f2e2d`).

- **Read GitHub's status before the rehearsal run and again before the merge:**
  "GitHub reports Actions as operational, with no open incident". **Why:** the
  run needs a GitHub runner, and the way back is a revert pull request that
  needs one `checks` run. On 2026-12-30 an open incident made the run wait
  3 hours and 20 minutes, while no manual snapshot existed. A rule of the
  planning session.
- **A rehearsal and its snapshot stay valid while three reads hold:** the last
  document change on production, the head of the pull request and `main` are
  what the run saw. Then the merge needs no second run, also on a later day. If
  one changes, the owner's steps repeat (notes, backup files, key, snapshot,
  run). This is the planning session's reading; the owner decides. On
  2026-12-31 the owner replaced it for that one release, after the owner's own
  account had been saved ("Merge without a repeat").
- **Read right before the action.** Reads that passed at 04:18 UTC on
  2026-12-31 did not hold at 04:24.

## Decided in batch 8.6d (2026-12-19) — the rehearsal of the move runs as a workflow

Decided by the batch, for the owner's review in its pull request. Page:
[8.6d](../../docs/plan/p8-06d-rehearsal-workflow.md). The key itself is in
[security-auth.md](security-auth.md).

- **Release-day steps 4 and 5 of batch 8.6b can run as one workflow,**
  `.github/workflows/rehearse-move.yml` ("Rehearse the move"). It makes a Neon
  branch of production (`rehearsal/run-<id>-<attempt>`), runs
  `scripts/rehearse-move.mts --on-a-branch` of the chosen branch on it, runs
  the two return runbooks through psql on one moved account and reads back
  `moved_at` and `locked`, deletes the Neon branch, and, if asked, takes one
  snapshot of production. Since fix round 1 the branch's role gets a password
  of its own first, and the chosen branch's code (`npm ci`, the rehearsal,
  psql) runs only in `docker run` containers that the helper starts, since fix
  round 2 as uid and gid 65534; see
  [security-auth.md](security-auth.md).
- **Started by hand only:** `workflow_dispatch`, with the inputs `ref` (a
  branch name, default `main`), `sha` (the commit that branch must be at; the
  run stops if the branch moved) and `snapshot` (`no` or `yes`). No
  `pull_request` or `pull_request_target` trigger.
- **Approved by the owner:** the job uses the environment `neon-rehearsal`,
  whose required reviewer is the owner, with "Allow administrators to bypass
  configured protection rules" unticked, and whose only deployment branch is
  `main`. That approval is the owner's yes for the Neon writes of the run (a
  branch made and deleted, its password reset, and the snapshot if asked).
- **Why "main only" matters:** GitHub lets a hand-started workflow run once
  the file exists on the default branch, and then a run can be started on any
  branch and uses that branch's copy of the file. The environment's branch
  rule is what keeps an edited copy away from the key. Since batch 8.6e
  ([page](../../docs/plan/p8-06e-environment-branch-rule.md)) the first step of
  the run, `check-environment`, reads the environment and refuses the run
  unless it has a required reviewer, no administrator bypass and exactly one
  deployment branch policy, the branch `main`. The workflow gives it only `actions: read`: GitHub's page of permissions for
  fine-grained tokens lists both reads under "Actions" at read. That the
  job's token with `actions: read` gets both was an inference; the trial runs
  of 2026-12-21 showed it (the rules in run 50836724478, the list of policies
  in run 50854536989).
  The first trial run (2026-12-21) passed with no branch rule, because the
  check did not look for it (DEF-063).
- **The branch of a run is deleted with the run, by the helper or by the
  clean-up step:** the helper deletes it in a `finally` block and on SIGINT or
  SIGTERM (a cancel or a time-out; the step runs `exec node`, because GitHub
  signals a `run:` step's bash, and no run on GitHub has shown it yet), a
  clean-up step with `if: always()` finds it by its name and deletes it again,
  and a delete that meets a `423` is tried once more. On a signal the helper
  may not manage it (a signal while Neon makes the branch, or two failed
  tries), and then the clean-up step deletes it. A kill with no signal, or a
  second `423` in both places, can leave it. The run asks Neon for an expiry
  of two hours, but Neon calls `expires_at` "Early Access", so it may be
  refused or ignored; the log says whether Neon confirmed it. **After a run
  that did not end normally, look for a `rehearsal/…` branch in the Neon
  console.** It is not a Vercel preview branch, so the rule "delete the
  preview branch after every merge" does not apply to it.
- **The first real run was a trial** (2026-12-21): on `main`, with
  `snapshot: no`. After it, production's role kept its `updated_at` and
  `/api/health` answered `db: ok`, so the password reset on the branch left
  production alone. The batch page lists what no run has shown yet.
- **The Neon key is made just before a run and revoked after it** (the rule is
  in [security-auth.md](security-auth.md)).
- **The snapshot runs only after a passing run and only when no manual
  snapshot exists.** The Free plan allows one manual snapshot per project; the
  workflow never deletes or replaces one.
- **Limits of the Free plan:** 10 branches per project (7 on 2026-12-19, after
  this batch's push); one manual snapshot (none on 2026-12-19).

## Decided on 2026-12-10 — Phase 4 closes

Owner decisions, in chat, 2026-12-10.

- **The app stays on the Vercel Hobby plan, with the risk accepted.** Hobby's
  terms allow "personal or non-commercial use". The app is a personal tool for
  one person. No answer from Vercel Support was ever recorded, and the teacher
  moved on Hobby anyway on 2026-12-09, against the rule "batch 4.3 does not
  start on Hobby without an answer" (below). The owner accepts this risk. If
  Vercel objects, the fallback is Pro ($20/month on 2026-09-09). Asking Support
  stays optional.
- **The production gate is a smoke check, not the full suite.** The suite can
  no longer pass against production: since Phase 5 the signed-in specs use a
  stubbed session and test tokens signed by the local server
  (`scripts/test-tokens.mjs`), and production refuses both, as it should. Run
  as a full suite, it would also risk Vercel's DDoS mitigation (lesson 29). The
  check instead: `npm run probe:deployment -- https://lesson-planner-lac.vercel.app`
  (`/api/health` and `/` both pass, and the commit equals `origin/main`), plus
  `GET /api/documents` without a token answers 401. **Run on 2026-12-10:**
  commit `14d8198` (= `origin/main`), region `fra1`, `db: ok`, `auth: ready`,
  `/` 200, documents 401. The teacher's own confirmation (2026-12-09) is the
  acceptance check.

## Decided on 2026-12-10 — GitHub Pages is retired (batch 4.4)

- **The app is served only by Vercel**, at
  `https://lesson-planner-lac.vercel.app`. The teacher moved her data into her
  account on 2026-12-09 (batch 4.3).
- **GitHub Pages is disabled** (owner's choice in chat, 2026-12-09: disable,
  no redirect page). Done on 2026-12-10 through the GitHub API, at the owner's
  request; the old URL answers 404. The repository variable `PAGES_ACTIONS` is
  deleted; `MOVED_TO` was never created. The `github-pages` environment may
  still be listed in the repository settings; it deploys nothing.
- **`.github/workflows/deploy.yml` is deleted**, with the "moved" banner, its
  spec and the `/moved/` build
  ([4.4](../../docs/plan/p4-04-retire-github-pages.md)). Every check its
  `verify` job ran is also in `ci.yml`.
- **No "Remove my data from this old site" button** (dropped, owner,
  2026-12-09). It could only run on the old site, which is off. Her old copy
  stays in her own browser under the `github.io` origin.
- **Rollback is now Vercel's only:** Instant Rollback to the previous
  deployment, plus `git revert`. (The revert is a pull request: it merges when
  its `checks` job is green, the time of one CI run; see "The `checks` job is a
  required check on `main`" below.)
- **After the switch (batch 8.6b), rollback has a first step in the
  database** (batch [8.6a](../../docs/plan/p8-06a-server-ready-for-the-move.md),
  2026-12-19). `db/runbooks/return-to-documents.sql` takes each
  moved account back to its `data` document and locks it; then `git revert`
  of the switch, merged and deployed (the revert is a pull request and merges
  when its `checks` job is green, the time of one CI run; a direct push to
  `main` is refused). **Not Instant Rollback**: it reaches
  only the deployment directly before, and every merge to `main` makes a new
  one. **The way back exists only until the first value of batch 8.7 is saved**
  (a number of participants, a usual time or length, a lesson time): the runbook
  refuses such a planner. From then on a problem is repaired forward: `git revert`
  of the batch (the build of 8.6c keeps the values it does not show) or
  `restore-planner.sql`
  ([8.7 page](../../docs/plan/p8-07-lesson-times.md), "The way back"). The order of the
  release day is in the "Release-day list" of the
  [8.6b page](../../docs/plan/p8-06b-the-switch.md) (its full text; it was drafted
  on the 8.6a page). After the return she reloads the page:
  a tab of the new version retries its saves against a locked planner
  (`503`) until then.

Sections below that describe GitHub Pages, the transition window or the moved
banner are history.

## The Vercel project, as it exists (2026-09-15)

- **Account `denys13`, project `lesson-planner`, production at
  `https://lesson-planner-lac.vercel.app`.** Created by the owner on
  2026-09-15 with MFA on and "Vercel for GitHub" scoped to this repository.
  Build `npm run build:app`, output `app/dist`, install `npm ci`, Node 24,
  root = repository root.
- **`GET /api/health` answers there**, with `region: "fra1"` and the commit of
  `main`. Verified by reading the body on 2026-09-15; see the batch 4.2 results
  table. It took three deployments — two of them reported success while the
  function could not answer.
- **Previews are protected, production is public.** Protection covered
  production at first. That would have blocked the teacher outright, because she
  has no Vercel account to sign in with, and it was corrected the same day.
  Re-check this after any change to Deployment Protection, before batch 4.3.
- **`lesson-planner.vercel.app` is not this project.** It belongs to somebody
  else and also answers `/api/health` with `{"ok":true}`. The production URL is
  the one above, and the way to tell them apart is the `commit` field.
- **Custom domain: no, for now** (owner, 2026-09-15). RP-10 recommends one and
  the plan calls it recommended, so this is a deliberate departure. The
  consequence is on the record: batch 4.3's rule is that _the origin she
  migrates to is the one that stays_, so the teacher will be given
  `lesson-planner-lac.vercel.app`, and adding a domain later means migrating her
  a second time.
- **Deployment Protection is `all_except_custom_domains`, and with no custom
  domain that is worth re-reading before 4.3.** Measured on 2026-09-15: the
  production alias `lesson-planner-lac.vercel.app` answers publicly, while
  `lesson-planner-denys13.vercel.app` and the branch alias both redirect to
  Vercel SSO. So her access rests on the production alias being exempt, not on
  anything explicit. A custom domain would be exempt by name. Re-check that the
  URL she is given answers **from a signed-out browser** immediately before the
  cutover.
- **Running the full suite against production trips Vercel's DDoS mitigation.**
  Measured 2026-09-15. The suite is 188 tests from one IP, and after two runs
  plus a burst of parallel requests the edge began answering **403 with a
  "Vercel Security Checkpoint" page** — `ANOMALY_SCORE_EXCEEDED`, an automatic
  system mitigation, not a setting anyone turned on. It is scoped to the
  offending IP: the same URL fetched from Vercel's own network returned 200
  throughout, so no visitor was affected.
  This matters because batch [4.3](../../docs/plan/p4-03-cutover-to-vercel.md)
  asks for "full suite exit 0 against the new production URL". Read that as a
  **spot-check, not a habit**: run it once, with `--workers=1`, and expect the
  edge to start challenging if it is repeated. A blocked run looks like mass
  failures with HTML where JSON was expected, which is easy to mistake for a
  broken deployment. Confirm from outside the blocked IP before believing it.
  **The bypass secret does not help with this, and nothing on Hobby does**
  (checked 2026-10-17). Vercel documents the firewall's order as "bypass, then
  system mitigations, attack challenge mode, IP blocks, custom rules", and
  Deployment Protection comes after all of it. The one exemption ahead of the
  mitigation is an IP system-bypass rule, and reading those for this team
  answers `402 payment_required`: "Pro and Enterprise plans include it". So the
  remedies are fewer requests, and time. `scripts/probe-deployment.mjs` sends
  two, one after the other, and names this page when it gets it. A fetch
  through the Vercel MCP runs on Vercel's side rather than from this machine's
  IP, which is one way to confirm from outside the blocked IP.
- **Before batch 4.3, still outstanding:** Vercel Support's answer on the Hobby
  non-commercial clause. **Closed on 2026-12-10:** the owner accepted the risk
  (see the top of this file).

## Re-checked on 2026-10-17 — the state just before the cutover

- **Pricing and fair use: no material change since RP-10.** Hobby is still
  "$0/mo." and Pro still "$20/mo." Every Hobby figure RP-10 recorded still
  stands: Fast Data Transfer "First 100 GB", Function Invocations
  "First 1,000,000", Active CPU "4 CPU-hrs", Provisioned Memory "360 GB-hrs",
  Runtime Logs "1 hour of logs". The one RP-10 called "Edge Requests" is now
  written "CDN Requests"; the figure is the same 1,000,000. The overage
  rule is word for word the one RP-10 quoted: "if you exceed your usage limits
  on the Hobby plan, you will have to wait until 30 days have passed before you
  can use the feature again".
- **The non-commercial rule is unchanged in substance.** The Terms of Service
  still read "Last Updated June 1, 2026" and still say "You shall only use the
  Services under a Hobby plan for your personal or non-commercial use." The
  Fair Use Guidelines page now carries `last_updated: 2026-09-14`, five days
  after RP-10 read it, and the definition of commercial usage and its five
  examples are word for word what RP-10 quoted. Three things were added, none
  of which changes RP-10's assessment: "All commercial usage of the platform
  requires either a Pro or Enterprise plan"; the advertising example now names
  Google AdSense; and a note that "Asking for Donations **does not** fall under
  commercial usage". The sentence telling unsure users to contact Support is
  still there, which is the route batch 4.1 took.
- **Both origins serve the same commit, and a differing JS hash does not mean
  they do not.** Measured after `a003ce0` merged: `/api/health` on Vercel
  reports `a003ce0`, and the last successful `deploy.yml` run built `a003ce0`
  for Pages. The bundles still differ — Pages serves `index-DFb_TYlW.js`,
  Vercel `index-BBTscEc1.js` — while the stylesheet hash is identical on both
  (`index-OHJe2vSh.css`). The JS differs because the build environment does:
  `base` is `/lesson-planner/` on Pages and `/` on Vercel, and
  `VITE_NEON_AUTH_URL` is set only on Vercel. So compare `/api/health`'s
  `commit` to the `deploy.yml` run, never the asset hashes.
- **The new origin shows a control the old one does not.** Because
  `VITE_NEON_AUTH_URL` is set only on Vercel, the header there offers
  **Sign in with Google** and the Pages header does not. The teacher's
  migration steps must account for it: on the new site she meets a button that
  does not exist on the site she knows, and the Google consent screen behind it
  names **Neon**, not the planner (5.4 row 10).

## Decided on 2026-12-09 — which pull requests build a preview (DEF-035a)

Owner decision, in chat, 2026-12-09.

- **A preview builds only when the pull request can change the deployment.**
  Vercel's Ignored Build Step runs `node scripts/should-build-preview.mjs`
  (`ignoreCommand` in `vercel.json`). It compares the commit's tree with the
  tip of `main`. It lets the build run when a changed path is under `app/`,
  `api/`, `db/`, `server/` or `shared/` (the last two since batch 7.4), or is `package.json`, `package-lock.json`, `vercel.json`,
  `.vercelignore`, `.npmrc` or `neon.ts`, or `scripts/build-api.mjs` (since DEF-035b, 2027-01-01). Otherwise it cancels the build.
- **Production always builds.** So does a preview whose change set cannot be
  read (fail safe).
- **Why:** every preview gets a Neon branch, a Neon branch copies production,
  and production holds the teacher's data since 2026-12-09 (DEF-035, in
  [security-auth.md](security-auth.md)). This is a partial mitigation. A pull
  request that changes the app still gets a preview with a copy of her data,
  and the Neon integration makes the branch even for a skipped build (observed
  on #99, 2026-12-09).
- **Superseded on 2027-01-01 (DEF-035b, above)** for every branch that has
  that change; still in force for a branch without it, also when its pull request
  is closed without a merge. **After every merge, delete the pull request's preview Neon branch** (`preview/<git branch>`), because it holds a copy of her data (owner,
  2026-12-10). Use the Neon MCP server (`delete_branch`, with the owner's yes in the chat,
  as for every MCP write) or the Neon console. Check that the branch list
  holds only `production` and branches of open pull requests.

## Decided on 2026-11-15 — merging and the move, rewritten for server-first (batch 6.0)

Owner decisions, confirmed in chat on 2026-11-15 and 2026-11-16. Plan:
[Phase 6 server-first](../../docs/superpowers/plans/2026-11-15-phase-6-server-first.md).

- **Merging.** When CI is green, the orchestrating session merges the pull
  request itself (squash), through the pull-request activity subscription. This
  is the owner's "merge automatically when CI passes". **GitHub auto-merge stays
  off:** when this was written `main` had no required checks, so GitHub would
  merge at once (since 2026-12-21 it has one, `checks`; see "The `checks` job is a
  required check on `main`"), and CLAUDE.md forbids it. A red pull request is never merged.
- **The order is now:** Step 0, 6.0, {6.1 and 6.4 in parallel}, 6.2, 6.3, 6.5,
  6.6, then **4.3** (the teacher moves), then 4.4. The teacher moves after the
  data layer exists, so she moves once, into her account.
- **The teacher's move is one step.** On cutover day she saves a backup on the
  old site, signs in on the new site, and loads the file into her account. The
  new site also uploads any `localStorage` data it finds on its own origin.
  Batch 6.0 rewrites the six steps on the 4.3 page.
- **The old origin (GitHub Pages) keeps her data as the rollback until 4.4.**
  At the end of the window, 4.4 adds "Remove my data from this old site" to the
  moved banner.
- **The Pages build stays in local mode**, because it has no
  `VITE_NEON_AUTH_URL`. Every merge deploys, but she is unaffected until 4.3.
- **Database migrations reach Neon production before the batch that needs them
  merges.** Rules in [backend.md](backend.md).

## Decided on 2026-09-09 — the move to Vercel (plan Phase 4)

- **Hosting moves to Vercel** on the Hobby plan: one project linked to this
  repository through Vercel for GitHub. Functions run in region `fra1`
  (Frankfurt) on Node 24. ~~Every pull request gets a preview deployment;~~
  (superseded on 2027-01-01 by DEF-035b, above) `main` deploys to production. Why Vercel and not Cloudflare, Netlify or staying on
  Pages: the RP-10 hosting page. The evaluation is dated 2026-09-09, and the
  re-check it asks for before batch 4.3 was done on 2026-10-17 — see
  **Re-checked on 2026-10-17** above.
- **The Hobby plan's non-commercial clause is an open risk until Vercel
  Support answers in writing.** The question is sent in plan batch
  [4.1](../../docs/plan/p4-01-vercel-project-previews.md); the answer is
  recorded here with its date. If the answer is no: Vercel Pro ($20/month on
  2026-09-09) or Cloudflare Workers (RP-10's runner-up). Batch 4.3 does not
  start on Hobby without an answer. **Superseded on 2026-12-10:** 4.3 ran on
  Hobby without an answer, and the owner accepted the risk.
- **The origin changes once, in batch
  [4.3](../../docs/plan/p4-03-cutover-to-vercel.md), and only through a
  rehearsed export/import** (RP-07 §6 Procedure B, with the batch 3.3 export).
  This replaces the older rule that the origin may never change. An origin
  change is still never part of a rollback: after 4.3, rollback is "keep using
  the old URL", because the Pages site keeps serving her untouched data during
  the transition window.
- **Transition window.** After the cutover, GitHub Pages keeps serving the full
  app with a "moved" banner (build variable `VITE_MOVED_TO`) until the date
  recorded below. Then batch
  [4.4](../../docs/plan/p4-04-retire-github-pages.md) retires Pages: a redirect
  page, or Pages disabled — the owner's choice. **History:** no window was
  used; Pages was disabled on 2026-12-10.
- **"A red suite cannot publish" must survive the move.** Vercel's Git
  integration deploys `main` whatever CI says. Two ways to keep the property:
  make the CI `checks` job a **required status check** for `main` (owner
  action, recommended), or deploy from GitHub Actions with `vercel build` and
  `vercel deploy --prebuilt`, gated on the verify job. Batch 4.3 recorded no
  choice. **Chosen on 2026-12-21:** the first way, a required status check; see
  "The `checks` job is a required check on `main`" below.
- **Rollback on Vercel:** Instant Rollback to the immediately previous
  deployment (the Hobby limit), plus `git revert` of the offending PR (a pull
  request that merges when its `checks` job is green; see "The `checks` job is a
  required check on `main`"). The
  Pages-era rollback (`PAGES_ACTIONS=false`) ended on 2026-12-10 (4.4).
- **Build settings** (also in the 4.1 runbook): root = repository root; build
  `npm run build:app`; output `app/dist`; install `npm ci`; Node 24.
  **Since batch 7.4 (2026-12-18), `build:app` first runs
  `node scripts/build-api.mjs --check`:** the build fails when the committed
  function `api/[...all].js` is not what `server/` and `shared/` build to. So
  a stale function cannot deploy, even when CI is red or not run. The function
  itself is not built on Vercel ([backend.md](backend.md)).
  `vercel.json` holds the region, the `/api/:path*` rewrite (batch 5.2b) and
  the response headers with the Content-Security-Policy (batch 5.4a). The Vite `base` is `/` on Vercel and
  `/lesson-planner/` on Pages — passed by the build flag, never set in
  `vite.config.ts` ([react-migration.md](react-migration.md)).
- **Previews are protected** by Vercel Authentication (the Hobby default).
  Production is public. ~~Automation uses the documented bypass header.~~
  **Corrected on 2026-10-17:** no bypass secret existed when that was written,
  and batch 5.4 found none (row 5). Batch
  [4.3b](../../docs/plan/p4-03b-deployment-probe.md) names one in
  [security-auth.md](security-auth.md) for `scripts/probe-deployment.mjs`, and
  the owner creates it. Until then a preview answers a script with the login
  wall, and the probe says so by name. Claude's own checks of a preview use the
  Vercel MCP's `web_fetch_vercel_url`, which needs no secret.
- **Every secret on Vercel is created as Sensitive, and MFA is on.** The April
  2026 Vercel incident exposed non-sensitive variables. Details in
  [security-auth.md](security-auth.md). **Exception, decided 2026-12-08
  (owner):** `DATABASE_URL` and `DATABASE_URL_UNPOOLED` (made and refreshed by
  the Neon integration) and `NEON_AUTH_BASE_URL` (a public URL) keep the
  `readable-secret` flag; the reason is in security-auth.md, "Decided on
  2026-12-08".
- **Two batches are inert for the live site and may land during Phase 3.**
  4.1 and 4.2 change `vercel.json`, `package.json`, `api/`, `scripts/` and the
  workflows only. The plan hub records this as the one exception to strict
  merge order.
- **Custom domain: recommended; the owner decides (TBD below).** If yes, it is
  set up before the teacher migrates in 4.3, so the origin she moves to is the
  one that stays for any later host change.

## History — the GitHub Pages era (until 2026-12-10)

- **Hosting:** GitHub Pages, project site at
  `https://denyslystopadskyy.github.io/lesson-planner/`.
- **Publishing source: GitHub Actions**, since 2026-09-06. The owner switched
  it and set `PAGES_ACTIONS=true` that day, and the first Actions deploy served
  a root page byte-identical to the branch-published one. Before that it was
  branch `main`, folder `/`.
- **The site is one path since the cutover (plan batch 2a.4):** `/` serves the
  React build. Between the Actions switch and the cutover it was two — `/` for
  the legacy `index.html` and `/next/` for the staging build. `docs/` and the
  raw `app/` sources return 404, as intended.
- **Staging isolation is verified live, not merely configured.** With one group
  seeded under `groupLessonPlannerData` and another under
  `next:groupLessonPlannerData`, the `/next/` build rendered only the prefixed
  one and left the unprefixed key untouched.
- **Merge-target rule:** every plan batch is a pull request into `main`.
  "Deployable" means: after the merge, the live site still serves correctly.
- **Never select `main` + `/docs` as the publishing source.** That would
  publish the research folder instead of the app.
- **The Actions switch is done** (2026-09-06). The workflow is no longer inert:
  every push to `main` now publishes. Rollback stays one step — set
  `PAGES_ACTIONS` to `false`, or switch the source back to branch `main` / `/`.
- **Cutover and rollback:** the cutover happened in plan batch 2a.4. Rollback is
  one revert of that PR, which restores `index.html`, the two-project suite and
  the `/next/` publish together. The origin and the three storage keys never
  changed, which is why the teacher's data survived the move (see
  [storage-data-contract.md](storage-data-contract.md)).
- **The cutover PR is larger than the plan predicted, and the guarantee is
  unaffected.** The plan said three files. Deleting `index.html` also retires
  the project that served it, the specs whose subject was that page, and the
  `@ported` tags that told the two projects apart. The guarantee was never a
  file count — it is that the batch is one squashed commit, so `git revert`
  restores every part of it at once.
- While publishing is branch-based, source files in `app/` are published raw
  at `/lesson-planner/app/`. This is harmless and stops after the Actions
  switch.
- **Node is pinned to 24 in CI** (`actions/setup-node` with `node-version: '24'`),
  matching the version the toolchain was installed and verified against
  (v24.10.0). Set in plan batch 1.7. The deploy workflow in batch 2a.2 must use
  the same major. Batch 4.1 adds `"engines": { "node": "24.x" }` so Vercel
  agrees too.
- **The deploy workflow exists and is inert.** `.github/workflows/deploy.yml`
  builds the site and assembles the artifact on every push to `main`, but its
  deploy job is gated on the repository variable `PAGES_ACTIONS` being `true`.
  Until the owner sets it and switches the publishing source, the workflow
  proves the build and stops. Runbook: plan batch
  [2a.2](../../docs/plan/p2a-02-deploy-workflow-runbook.md).
- **Only the assembled artifact is published.** Branch-based publishing copied
  the whole branch, so `docs/` and the raw `app/` sources were served. The
  workflow publishes one thing: the React build at `/`. That is a deliberate
  narrowing, not an omission. Between the Actions switch and the cutover it
  published two — the legacy page at `/`, copied rather than rebuilt so it
  stayed byte-identical, and the staging build at `/next/`.
- **The `/next/` build sets `VITE_STORAGE_PREFIX=next:`.** Staging shares the
  origin with the real app, so the prefix is the only thing keeping it away
  from the teacher's data. Never remove it before the cutover in batch
  [2a.4](../../docs/plan/p2a-04-cutover.md), which is where the prefix is
  dropped deliberately and the app moves to `/`.
- **The `checks` job is a required check on `main`** (since 2026-12-21; CI was
  advisory before). Option 1 of [#101](https://github.com/denysLystopadskyy/lesson-planner/issues/101).
  **History, all on 2026-12-21.** At 16:12 UTC the planning session set
  classic branch protection on `main` on the owner's word in chat, "bind
  everyone", with two required checks, `checks` and `tdd-evidence`
  ([the record](https://github.com/denysLystopadskyy/lesson-planner/issues/101#issuecomment-7918563205)).
  **Decided by the owner on 2026-12-21, in chat: "Checks only".** At 16:37 UTC
  the planning session changed the rule and read it back
  ([the record](https://github.com/denysLystopadskyy/lesson-planner/issues/101#issuecomment-7919318164)). What `main` has now (classic
  branch protection, no rule set):
  - **one** required status check, `checks`, accepted only from GitHub
    Actions;
  - **administrators are bound too** (`enforce_admins` on, from "bind
    everyone"). Every session works through the owner's account, which is an
    administrator, so only this form stops a session;
  - no required review (the owner is the only person here), and a pull request
    need not be up to date with `main` first (`strict` off);
  - force pushes to `main` and deleting `main` are off.
  - **What it changes for the work:** a direct push to `main` is refused, so
    everything goes through a pull request, and it merges when its `checks`
    job is green. If the job `checks` is renamed or split, change the required
    check with it (see testing.md). If CI itself is broken, the owner can
    switch the rule off in Settings → Branches.
  - **How to read the checks before a merge** (since 2027-01-01, DEF-035b). One
    Vercel status stays "pending" on every pull request without a deployment. So
    GitHub calls each one "unstable", and that word no longer shows a red
    `tdd-evidence`. `gh pr checks <n>` exits with 8. Use
    `gh pr checks <n> --required` (it exits with 0 when `checks` is green, run on
    #195), and read `tdd-evidence` by its name. Step O4 on the
    [DEF-035b page](../../docs/plan/def-035-no-automatic-previews.md) should take
    the pending status away.
  - **`tdd-evidence` is not required.** It was required from 16:12 to 16:37
    UTC. It still runs on every pull request, and the planning session reads
    its result before every merge. **Why:** the way back after a bad release
    is a revert pull request, and `tdd-evidence` fails on a revert (read from
    `scripts/check-tdd-evidence.mjs` on `main` on 2026-12-21; **not run**). A
    revert of a merged batch changes production code, and it deletes that
    batch's page when the page was new in the batch. The script leaves out a
    page the branch deleted ("A page the branch deleted has no log to read"),
    so rule R2 of its decision table applies (production code changed, no batch
    page changed) and the job fails; when the revert touches an older page,
    rule R9 fails it. With only `checks` required, a revert whose suite is
    green can merge: that is the way back of batch 8.6b ("merge the revert"),
    and it takes the time of one CI run. testing.md §1.5 has no exception for a
    revert. **An idea, not a decision:** the evidence check could learn what a
    revert is, and then `tdd-evidence` could be required too.
  - **Seen right after each change:** with both jobs required, pull request
    #164, with its `checks` job still running, changed from "unstable" to
    "blocked", and #159, with both jobs green, stayed "clean". After "Checks
    only", #164 with a running `checks` job stayed "blocked" and #159 with
    `checks` green stayed "clean". **Not shown:** a pull request with a red
    `checks` job was not tried, no revert pull request was opened, and how a
    Dependabot pull request stands under the rule is not verified (none was
    open, and `tdd-evidence` has never run on one).
- **CI runs every typecheck; `deploy.yml` does not.** This used to read the
  other way round, and was corrected in batch
  [4.2](../../docs/plan/p4-02-api-skeleton-local-server.md). `typecheck:app`
  and `check:pii` moved into `ci.yml` on 2026-09-12 (PR #52) — earlier than the
  plan expected — and `typecheck:api` was added there when `api/` arrived. The
  point of the move stands: `deploy.yml` was deleted in batch 4.4
  (2026-12-10), and no check left with it.

## TBD (owner decisions, all Phase 4)

**Closed on 2026-12-09 and 2026-12-10:** the Hobby plan is accepted (owner,
2026-12-10). Pages retirement is **disabled** (no
redirect page; done 2026-12-10). The custom domain is **no** (owner, 2026-09-15, see
above), and there is **no transition window**: the teacher moved on 2026-12-09
and the owner chose to retire GitHub Pages at once (in chat, 2026-12-09).

Each open item names its owner and the date it was raised (batch 6.6 rule,
2026-12-08). The last one, raised on 2026-09-09 and tracked as GitHub issue
#101, was decided on 2026-12-21. The issue closed with pull request #164,
merged on 2026-12-21, which carries its records:

- ~~The CI-gate choice: required status check, or CLI deploy from Actions —
  batch 4.3. Needed by: 4.3; still open after 4.3 closed on 2026-12-09. Once
  4.4 deletes `deploy.yml`, nothing stops a red suite from deploying to
  her.~~ **Decided by the owner on 2026-12-21, in chat: "bind everyone"** (the
  required status check, with administrators bound) **and "Checks only"**
  (only `checks` is required); see "The `checks` job is a required check on
  `main`" above. Nothing is open here.
