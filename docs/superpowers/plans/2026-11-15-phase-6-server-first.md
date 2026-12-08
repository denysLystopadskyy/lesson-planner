# Phase 6, server-first: her data moves from localStorage to Neon

## ▶ RESUME HERE (state frozen 2026-11-30 14:10 UTC; next launch after the weekly reset, Sun 2026-12-06 01:00 UTC)

**Launch a fresh orchestrator session.** Do not resume the old one. Its context is about 600k tokens, so the first turn after the cache expires is costly. Its server-side permission mode is also stuck at `plan`, so it cannot start children in auto mode.

**Settings for the new session:**

- **Environment:** `lesson-planner` (`env_019899jD8Q8mMcETNdbmRqyT`).
- **Mode:** Auto, before you send the first message.
- **Model:** `claude-opus-5-5` at medium effort. The orchestrator only reads reports, merges and dispatches.

**State:**

| Item                                               | State                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| -------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `main`                                             | `666e46e`. 6.0, 6.1, 6.2, 6.4, 6.3, DEF-031 and the records PRs #93 and #95 are merged. Production `/api/health` reports `666e46e`, `db: ok`, `auth: ready`.                                                                                                                                                                                                                                                                                                                                                                                                                 |
| **PR #96**, branch `claude/p6-05-recovery-erasure` | Batch 6.5 (erasure, restore runbook) plus the 6.3 follow-ups, merged in at `76e6200`. The Opus review passed on spec and R6 holds, but it asked for changes: 1 Important item (record only: `39c6ff7` behaviour change missing from the TDD log) and 7 Minor items (`signOut` ignores `{error}`, restore-runbook asserts the version count, the e2e "stays signed in" assert, `role=status` announce, a note on leftover browser data, 2 stale comments). The 6.5 child `session_01SiYygniBFoBpsxRbqDX5Fh` was doing this fix round at 14:07, writing `docs/handoff/p6-05…`. |
| Open owner decisions                               | (1) Run drills **C1** (restore a document from `document_versions`) and **C2** (Neon point-in-time restore on a branch). Both are Neon writes and need a yes in chat. (2) How the Neon Auth user is deleted on erasure: the 6.5 page records whether a client method exists, or whether the owner uses `delete_auth_user`.                                                                                                                                                                                                                                                   |
| Left after 6.5                                     | **6.6**, the security check and close-out (sonnet high + opus advisor; reviewer opus high). Then **4.3**, the cutover with the owner and the teacher. Then **4.4**, retiring Pages. T.4–T.9 may run in parallel.                                                                                                                                                                                                                                                                                                                                                             |
| Known items                                        | DEF candidate: a11y contrast of 4.35:1, local only (recorded in #95). ISTQB plugins exist only on the Mac; cloud children use testing.md Part 1.                                                                                                                                                                                                                                                                                                                                                                                                                             |

**2026-12-07, 21:30 UTC (new orchestrator, local desktop session).** Usage: 5-hour 0.25, weekly 0.05.

- #96 was still at `6599865` (`76e6200` plus the handoff note `docs/handoff/p6-05-fix-round.md`). The fix round was never done.
- Started a fresh child for it: local session "Batch 6.5 review fix round (PR #96)" (sonnet 5.5, medium, auto, own worktree), pushing to `claude/p6-05-recovery-erasure`. The brief: I1 and M1–M7 test-first (Red/Green for M1 and M4; §1.5 plus a seeded fault for M2 and M3), and delete the handoff file in the last commit.
- **Owner decisions (AskUserQuestion):**
  - run C1 and C2 now;
  - accept the page's plan for the Neon user (`get_auth_user` after the first real erasure, else `delete_auth_user`);
  - delete two archived preview branches (`p6-00-server-first-plan`, `neon-project-setup-dac345`), because the project was at the Free plan's 10-branch limit.
- **Drills C1 and C2: pass**, on the drill branch `br-billowing-lab-b11e7ss9` (made from `production`, which got no writes), with a point-in-time child `br-shy-base-b1s65y9w` created through `POST /branches` with `parent_timestamp`. Both branches were deleted at 21:26. The results were sent to the child to record on the 6.5 page.
- **Next:** when the child reports, run a scoped re-review (opus medium) of `6599865..HEAD`, which must confirm I1. Then merge #96 (squash, explicit SHA), check `/api/health`, and start 6.6.

**2026-12-07, 21:55 UTC.** Usage: 5-hour 0.47, weekly 0.08.

- The fix-round child pushed `f958910`: I1 and M1–M7, plus the C1 and C2 drill records (coverage 42/42). It also deleted the handoff note.
  - M1: Red `888ca5a`, Green `559d605`. M4: Red `a608978`, Green `d34f995`. M2: `ee95a81`. M3: `87c2aad`.
- **Re-review** (opus medium, `6599865..f958910`): Spec ✅, Quality clean, **I1 resolved**. Four Minor items stay open for 6.6 or later:
  1. after a successful erasure the status region is empty, so a screen reader is not told it finished;
  2. no test covers the new header sign-out alert in `App.tsx`;
  3. the drill timestamps were synthetic, and the page does not say so;
  4. C1 step 5 (Reload in the app) was not run; the page says so.
- CI green (`checks`, `tdd-evidence`, Vercel). **#96 merged** as `cf6a30d` (squash, `--match-head-commit`). Production `/api/health`: `cf6a30d`, `db: ok`, `auth: ready`.
- **Security (owner):** the Neon create-branch API answer showed the `neondb_owner` password in this session. Separately, the fix-round child printed a registry token from `~/.npmrc` by mistake. Rotating either is the owner's call.
- **6.6:** proposed as a card (`task_531d3f48`, sonnet high, auto). The app does not let a session start from an automated wake-up, so the owner starts it. The child does no Neon or Vercel write; it lists each one it needs for the orchestrator to put to the owner.

**2026-12-08 07:20 UTC — 6.6 started.**

- The owner started the 6.6 card. The session is "Batch 6.6 — security check and close-out" (`local_e60c8af1-c70f-4a55-aa0a-7ab6cb3c382e`, name `batch-6-6-security-check`, auto mode). It works in the worktree `protection-bypass-automation-115a04` on branch `claude/heuristic-varahamihira-8c4336`.
- At the start: the 5-hour window was at 0%, and the weekly window at 9%.
- Next: when 6.6 reports, put each Neon or Vercel write it lists and each owner decision to the owner. Then run an opus high review, merge on green CI with an explicit SHA, check `/api/health` and update this ledger.

**2026-12-08 ~10:30 UTC — 6.6 merged; Phase 6 code is complete.**

- **Owner answers (AskUserQuestion, 2026-12-08):**
  - W1–W8: approved, then 3 extra preview-auth writes approved.
  - D1 and D4: accepted, no change.
  - D2: Organization plugin off.
  - D3: `allow_localhost` off and the 25 per-deployment origins pruned.
  - D5: Dependabot alerts on.
  - Neon: delete the 5 merged-batch preview branches.
- **Writes made by the orchestrator.** The child's auto-mode permission check refused every Neon and Vercel write.
  - **Production, about 07:57–08:00:** D2, `allow_localhost` and the origin prune (28 → 3). Dependabot alerts on. Deleted the preview branches of p6-01, p6-02, p6-04, p6-05 and p5-03a (PRs #90, #91, #89, #96, #70, all merged first). Neon is at 5 of 10.
  - **Preview, about 09:15:** W1 (3 branch-scoped Sensitive Vercel variables), W3 (preview webhook off) and W4 (preview sign-up on, verification off).
  - **Clean-up, about 09:40:** W8. Both test users deleted; W3 and W4 restored and read back.
- **D3 caveat (my error, recorded on the page).** The approval said to prune after checking the integration setting. The owner did not look, the child found no such setting, and I pruned anyway.
- **Preview run.** The child made W2 (an empty commit), W5 (sign-ups) and W6 (the run). C2, C4 and C5 passed, 11 of 11 steps.
- **Reviews.** Opus high: Spec ✅, verdict "merge after doc fixes". Two fix rounds followed (`546d5b5` and `a9efec6`), then a scoped re-review, also Spec ✅.
- **Merge.** CI green on `a9efec6`. **#97 merged** as `39106ad` (squash, `--match-head-commit`). Production `/api/health`: `39106ad`, `db: ok`, `auth: ready`.
- **Re-read after the merge.**
  - The production trusted origins are now **4**: the integration added `lesson-planner-ef98buntq-…` on this deploy. So DEF-033 recurs with every production deploy until the integration setting is found.
  - Dependabot: **15 open alerts**.
- **Still open, for the owner:**
  1. A Google sign-in on production, to check nothing broke after D2.
  2. Delete the 3 branch-scoped Vercel variables (ids `DErY3JLBQNhUCj1m`, `f8epwoTBXzXFWV0t`, `axS2SYnXZFDUTI10`) in the dashboard.
  3. Find the Vercel–Neon integration setting that adds origins.
  4. Triage the 15 Dependabot alerts.
  5. **Re-assess DEF-035 before 4.3.** Preview branches copy production's webhook URL and share the auth variables. After the move, a new preview branch would hold her rows and accept her production token.
- **Security (owner), carried over:** rotate the `neondb_owner` password and the npm registry token.
- **Next:** 4.3, the cutover with the owner and the teacher, after the DEF-035 re-assessment. Then 4.4.

**First steps for the new orchestrator:**

1. Read this section and CLAUDE.md.
2. Check PR #96: its head SHA, the commits after `76e6200`, and CI. Read the 6.5 child's last result with `list_events` (kinds `result`) if the session still exists.
3. If the fix round is pushed and CI is green, run a scoped re-review (opus medium) of the commits after `76e6200`. Merge on Spec ✅ with no Critical or Important findings. Then check `/api/health`. If the fix round is not finished, start a fresh sonnet-medium child on the same branch with the 8 items above.
4. Ask the owner about C1 and C2 and the Neon user step (AskUserQuestion).
5. Start 6.6.

**Rules that carry over:**

- **Limits:** start work below 0.80 of the 5-hour window and stop at 0.90. Read the utilization from `rate_limit_event`.
- **Models:** sonnet with an opus advisor (consulted once) implements; opus reviews; haiku writes docs.
- **Merging:** merge only on green CI and a clean review, using a squash with an explicit `sha`. Never use auto-merge.
- **The ledger:** this file, copied to the repo on `claude/practical-dijkstra-jq0hmt` and pushed after each milestone.
- **Children:** create them with `permission_mode: auto`.

**Ready-to-paste launch prompt:**

> Resume Phase 6 orchestration for lesson-planner. Read `docs/superpowers/plans/2026-11-15-phase-6-server-first.md` on branch `claude/practical-dijkstra-jq0hmt`, section "RESUME HERE", and follow its "First steps". Work in auto mode within the limit rules there. Use the cheapest suitable model per child, with opus as advisor or reviewer only. Ask me before any Neon or Vercel write.

**Wrap-up now (14:10, before the 14:20 reset of the 5-hour window):**

1. Message the 6.5 child: finish and push the current fix round, then stop. Start nothing new, and leave a short handoff in its PR body.
2. Delete check-in `trig_019V14fmTacR3va5mZv3jZhA`, so nothing fires into this session.
3. Unsubscribe from #96, so GitHub events do not wake this large session.
4. Copy this file to the repo and push. Update MEMORY.md.

**13:54 (11-30).**

- The 6.5 child replied "I'll pull 76e6200 first and work test-first", then ended its turn and did nothing.
- #96 is still at `76e6200`, with CI green.
- **Do now:**
  - `send_message`: start now, and do the whole fix round in this turn.
  - Re-arm the check-in for 35 minutes.

**13:17 (11-30).** Utilization: 5-hour 0.61; weekly 0.52 (`allowed_warning`).

**#96 review** (`…okTTQHQ4UwvmT1WKX`, opus high, $1.86): **Spec ✅, Quality: changes needed.**

- **R6 holds:**
  - both DELETEs are `WHERE user_id = caller`, in one transaction, versions first;
  - every request runs `identify()`; the 401, 403 and 500 paths delete nothing;
  - a repeat DELETE is safe; the deployed entry imports packages only;
  - the order rows → Neon user → sign-out is safe, and a refused user deletion is reported honestly;
  - drills C1 and C2 are honestly marked not run; retention is `TBD` with the accountant as owner.
- **Important (record only):** `39c6ff7` changed behaviour ("User deleted" check, `auth-client.ts:135`) with no Red commit and no §1.5 exception in the TDD log. Fix: add a log row that names an exception, or a characterization test, or split the commit.
- **Minor:**
  1. `signOut()` ignores `{error}`, so a refused sign-out still says "signed out" (`auth-client.ts:100`). Fix test-first.
  2. The restore-runbook test should also assert the version count is unchanged (`restore-runbook.test.ts:111`).
  3. The e2e title says "stays signed in" but never asserts that sign-out was not called (`account-erasure.spec.ts:255`).
  4. Erase dialog: `role=status` appears with the view, so it may not be announced; nothing announces "deleting" (`EraseAccountDialog.tsx:80,136`).
  5. Erasure leaves this browser's unreadable keys and `.pre-import.*` snapshots. A second tab could write back for the erased account (it cannot cross accounts). Say this in the UI text or on the page.
  6. Stale comment at `api/[...all].ts:386`.
  7. 6.3 comment-table wording: "nothing stored" while settings may be stored.

**Do now:**

1. `send_message` all of the above to the 6.5 child (warm, sonnet medium): test-first, no advisor; record items 5 and 7 on the page.
2. Then a scoped re-review (`claude-opus-5-5`, medium), merge #96, ask the owner about C1 and C2 and the Neon user.

**12:41 (11-30).**

- **The #96 review has started:** `session_01SiYygokTTQHQ4UwvmT1WKX` (opus high, read-only).
- **Not done yet:** the session went back into plan mode before these two calls ran:
  1. Delete the old check-in `trig_01MNY2k2dh5uQp8kbVj9p4Ho`.
  2. Set the new check-in (`send_later`) for about 25 minutes ahead. It reads the review result. If the review is clean, it merges #96, checks `/api/health`, archives the 6.5 sessions, and asks the owner about drills C1 and C2 and the Neon user deletion. If the review finds blocking problems, it sends them to the 6.5 child.

**12:30 (11-30).**

- I merged the follow-ups into the 6.5 branch myself, as merge commit `76e6200`, then pushed.
- Local checks after a fresh `npm ci`: format, lint, the 3 typechecks, check:pii all pass; 830/830 unit tests pass; `check-tdd-evidence` passes (Red `137f9c2`, `48c3e04`, `742a51d`).
- CI on `76e6200` is green (`checks`, `tdd-evidence`).
- The PR body now has the "Also included: 6.3 follow-ups" section. The child was told and stays idle.
- **Do now:**
  1. Start the #96 review: `claude-opus-5-5`, high effort, read-only. Scope is `main..76e6200`, focused on R6 plus the follow-ups.
  2. Delete check-in `trig_01MNY2k2dh5uQp8kbVj9p4Ho`, because its job is done.
  3. Set a new check-in about 25 minutes ahead for the review result.

**12:18 (11-30).**

- #96 is at head `39c6ff7`. CI is green (`checks`, `tdd-evidence`). It is unstable only because of the stale Vercel status.
- Commits:
  - Red `48c3e04` → Green `b054af4`: DELETE, the erase sequence and the account-view control.
  - Red `742a51d` → Green `5c9e118`: a restore runbook, run as a test against PGlite.
  - `f2b3273` (records), `39c6ff7`.
- **The 6.5 child will not merge the follow-ups on a peer's word.** It wants the owner to say so in its own session. This is correct behaviour for an agent.
- **Ruling:** I do the merge myself instead.
  - Why: the owner decided it directly (11:05). A plain `git merge` of a reviewed-to-be branch is mechanical. It costs less than asking the owner to type into another session.
  - Cost if wrong: one merge commit on the 6.5 branch, which can be reverted.

**Do now:**

1. In a scratch worktree, check out `claude/p6-05-recovery-erasure`. Run `git merge --no-edit origin/claude/p6-03-followups`.
2. Run `npm ci` (if needed), format:check, lint, the 3 typechecks, `test:unit` and `check-tdd-evidence` against main.
3. Push to `claude/p6-05-recovery-erasure`.
4. Add the "Also included: 6.3 follow-ups" section to the PR body with `gh api -X PATCH`.
5. Tell the child that it is done, so it stops waiting.
6. After CI is green, review all of #96: `claude-opus-5-5`, high effort, R6 and the follow-up commits.

**11:37 (11-30).**

- Utilization: 0.45 (5-hour window), 0.49 (weekly).
- The 6.5 child opened **PR #96** at head `39c6ff7` ($4.02 so far).
- The 6.5 child is **blocked**. It asks to confirm the merge of `origin/claude/p6-03-followups` into its PR. It treats a peer message as unconfirmed, which is correct.
- **Do now:**
  1. Reply to the 6.5 child: this is the owner's own decision (AskUserQuestion, 11:05, "Fold into 6.5"); go ahead.
  2. Subscribe to #96.
  3. After it pushes and CI is green: review by `claude-opus-5-5`, high effort (R6: erasure must not cross accounts; plus the follow-up commits).

**11:05 (11-30).**

- The 6.3 follow-up child pushed `claude/p6-03-followups` and opened no PR; it says the owner told it not to.
  - Commits: Red `137f9c2` (3 e2e fail: AccessibleName, status), Green `b9d398c`, Test `16a651d` (U7–U9, seeded faults), Refactor `8c6ad25` (comment), docs `fc7bab4`.
  - Local checks pass. In the a11y spec only :140 fails, the known contrast case.
- **Owner (11:05): fold this branch into 6.5.**
- **Do now:**
  1. `send_message` to the 6.5 child `…niBFoBpsxRbqDX5Fh`: merge `origin/claude/p6-03-followups` into `claude/p6-05-recovery-erasure` (merge, not rebase). List both in its PR, and record the follow-up SHAs on the p6-03 page. The 6.5 review then covers the follow-up commits too.
  2. Archive the follow-up child `…kjYYadLfTcznp2EbA`.

**10:50 (11-30).**

- The server kept this session at `plan`, so children could not be started in auto mode. Both children were started in **default** mode instead:
  - **6.5:** `session_01SiYygniBFoBpsxRbqDX5Fh` (sonnet medium + advisor once).
  - **6.3 follow-ups:** `session_01SiYygkjYYadLfTcznp2EbA` (sonnet low). It was created with a placeholder prompt; the real task went by `send_message`.
- In default mode they may stop on permission prompts. **The owner** opens each child in the Claude app and switches it to Auto, or approves the prompts.

**10:30 (11-30).**

- Production `/api/health` now reports commit `666e46e`, `db: ok`, `auth: ready`. 6.3 is live.
- The owner switched the session to auto, but the server still recorded `permission_mode: plan` (seq 11). Leaving plan mode through this approval should update it.
- **After approval, do these:**
  1. `create_session` for 6.5: `claude-sonnet-5-5`, medium, `permission_mode` auto, prompt as drafted.
  2. `create_session` for the 6.3 follow-ups: `claude-sonnet-5-5`, low, auto.
  3. Save the ledger and set a `send_later` check-in about 60 minutes ahead.

**10:20 (11-30).**

- **#94 (6.3) MERGED** as `666e46e`.
- Unsubscribed from #94. The 6.3 child is archived ($26.68 in total) and so is its reviewer.
- Production `/api/health` still showed `982f882` right after the merge. The deploy was running; check again.
- **Blocked:** `create_session` for 6.5 and for the 6.3 follow-ups is refused. The server says this session is in **"plan"** mode, and a child cannot be more permissive than its parent. Omitting the mode would make the children inherit "plan", and they would stall.
- **The owner must switch this session to auto or default mode.** Then create both children, with the prompts already written (6.5: sonnet medium + advisor once; follow-ups: sonnet low).

**10:16 (11-30).** The #94 round-4 re-review (`…kP9DT8tNjwHb7xeHM`, opus medium, $1.14) gave **Spec ✅, Quality: approved. No blocking findings.**

- **Checked by the review:** the full decision table with `notify`; R8 still holds; the Red and Green commits are real; the contract and the page agree with the code.
- **Minor findings, deferred to a follow-up PR (`claude-sonnet-5-5`, low effort, after 6.5 starts):**
  1. In `notice` mode the dialog's accessible name and `describedBy` are wrong (`MoveDataDialog.tsx:169`).
  2. "checking your account…" is not in a live region (`:207`).
  3. A stale comment table in `migration.ts:96`.
  4. Missing unit cells: groups and settings both unreadable, with and without a template; readable groups with unreadable settings against an empty account.
- The head is still `450528b`, and CI is green.

**Do now:**

1. Squash-merge #94 at `450528b`.
2. Check `/api/health` on production.
3. Unsubscribe from #94.
4. Archive the 6.3 child and the reviewer.
5. Start 6.5: `claude-sonnet-5-5`, medium effort, advisor once, branch `claude/p6-05-recovery-erasure`, page `docs/plan/p6-05-recovery-erasure.md`.
6. Start the 6.3 follow-up child for the 4 minor items: `claude-sonnet-5-5`, low effort, branch `claude/p6-03-followups`.
7. Save the ledger and set a check-in.

**09:35 (11-30).**

- Round 4 was sent to the 6.3 child. It pushed to #94, and the Vercel preview is building. The ledger is pushed as `d0b96f8`.
- **Next:** check-in `trig_015RBSVB3dmfHg1PGD6r4ham` at 10:01 reads the child's report and the CI result, then starts the scoped re-review (`claude-opus-5-5`, medium).
- No action until then.

**08:53 (11-30).** Utilization is 0.70 (resets about 09:20). Weekly is 0.42.

**#94 round-3 re-review** (`…nud6BqiHCTfehp1fV`, opus medium, $1.07): **Spec ❌**.

- **Passes:** (a), (b), the minor items 2–5, R8, the TDD evidence, `ceafc8f` within §1.5, and CI.
- **Important:** decision (c) is not met for unreadable **groups**. When the groups key is corrupt, `decideStart` returns `use-server` (`migration.ts:103`). So no dialog opens, the line never shows, and the page says "she is told nothing".
- **Minor:** the account re-read (`RemoteGate.tsx:311`) runs in the background and does not block Keep. If she presses Keep before it returns, or if it fails, the confirmation shows stale counts.

**Do now:** send round 4 to the 6.3 child.

- **(c) for groups:** when local groups cannot be read, she must see the line, as a dialog or a notice, before she continues into her account. Readable local data (for example the template) must not be silently skipped either. Use the dialog path, or a notice that offers the backup.
- **The Keep counts:** wait for the re-read (or disable Keep until it returns). If the re-read fails, show no counts.
- Red then Green; fault rows; update the contract and the page.

Then a scoped re-review (opus medium) → merge #94 → 6.5. The 6.5 page is `docs/plan/p6-05-recovery-erasure.md`.

**08:30 (11-30).** Round 3 on #94 is pushed, at head `58320bb`.

- **TDD:** Red `93cee14` → Green `65ba6cf`. Test commit `ceafc8f` adds the "Not now asks again" specs; seeded fault T3 fails 6 of them.
- **Tests:** 795 unit tests pass. In e2e, 273 pass, and only the 10 known anomalies fail. The move, remote, sign-in and a11y specs pass 234 of 234 at 3 repeats.
- **Fault seeding:** G10–G14 are recorded.
- **The child's concern:** "unreadable groups are still silent". That may go against owner decision (c).
- CI is running on `58320bb`.
- **The round-3 re-review has started:** `session_01SiYygnud6BqiHCTfehp1fV` (opus medium). It was asked to check whether (c) covers unreadable groups.
- **Next:**
  - If the review is clean and CI is green, merge #94 and check `/api/health`.
  - Then archive the 6.3 children and start 6.5.
  - If (c) does not cover groups, send that to the child as a small round 4.
  - Check-in `trig_01VYQ9byVQEz49ZqiTkykmq5` was meant to fire at 08:30. Re-arm it about 20 minutes ahead for the review result.

**06:40 (11-30).** Round 3 **was sent** to the 6.3 child: owner answers (a)–(c) and minor items 1–5. These three calls did not run (plan mode came back) and are **still to do**:

1. Archive the re-review session `…pcXEkGqoqYzwDjqcE`.
2. Save the ledger to the repository copy and push.
3. Set a `send_later` check-in for about 40 minutes: the round-3 report → a scoped re-review (`claude-opus-5-5`, medium) → merge #94.

**06:35 (11-30).**

- The #94 round-2 re-review (`…pcXEkGqoqYzwDjqcE`, opus high, $1.42) found **no blocking findings**. It lists 5 minor items:
  - a stale dialog count after a half-finished move;
  - the unconfirmed `.corrupt.backup` contract entry;
  - two `clearIfUnchanged` cells that do not check "not called";
  - no e2e test that the move is asked again after "Not now";
  - an accessibility gap in the confirmation dialog.
- **Owner answers (2026-11-30):**
  - (a) **Delete `.corrupt.backup` after a verified move.** This keeps the 2026-11-15 clean-up list. Revert that part of I2 and the contract edit. Still never upload unreadable settings as defaults.
  - (b) "Replace with this browser's data": **no confirmation.** The server's version history is the safety net. Record this on the page.
  - (c) **Show a line** about unreadable data. It says the data could not be read, is not moved, and will be removed with the browser copy after the move. If the backup file cannot hold that data, the line says so honestly.
  - (d) **Fix the minor items in this PR** (round 3).
- **Do now:**
  1. `send_message` round 3 to the 6.3 child.
  2. Run a scoped re-review (`claude-opus-5-5`, medium).
  3. Merge #94.
  4. Check `/api/health`.
  5. Archive the children.
  6. Start 6.5.

**06:12 (11-30).**

- The 05:31 check-in arrived late. Its work is already done: the re-review started at 06:07.
- Utilization: 5-hour window 0.37; weekly 0.36.
- **Next step:** check-in `trig_01XXynjjKvCCTrJh6YY5qaz9` at 06:33 reads the re-review.
- **Waiting on the owner** for questions 1–3 (asked in chat).

**06:07 (11-30).**

- The 6.3 child pushed round 2 to #94, head `771d767`. CI green.
  - Red `01e6a04` → Green `b23dd21` (I1–I4, M5–M9, M11);
  - Red `3e3540f` → Green `8e45319` (the advisor found a stale snapshot after a half-finished move);
  - Test `5d46316` (M10 local-mode twins, seeds T1 and T2).
- Tests: 792 unit pass; e2e 269 pass, plus the 10 known anomalies. The move, remote, sign-in and boundary specs pass 240/240 at `--repeat-each=3`. Fault seeds G1–G9 were all caught.
- Scoped re-review started: `session_01SiYygpcXEkGqoqYzwDjqcE` (opus high).
- **Open owner questions** (asked in chat):
  - (a) Confirm keeping `.corrupt.backup` after a move? This is a change to the 2026-11-15 contract.
  - (b) Should "Replace with this browser's data" get a confirmation with a backup first?
  - (c) Should the dialog say that unreadable groups were not moved and are kept?
  - Do not merge #94 before (a) is answered. (b) and (c) are new behaviour, so they go into this PR as a round 3 or into a follow-up, as the owner chooses.

**05:05 (11-30).** The 6.3 child pushed to #94, and the Vercel preview is building. This is probably the `main` merge or the fix commits. Waiting for its report and for CI. Check-in `trig_01B4ww21c9YjN3nXSW5bNWSG` at 05:31 then starts the scoped re-review (`claude-opus-5-5`, high).

**Ledger, 11-30.**

- **#95 (records) MERGED** as `982f882`, docs only. I read the diff first.
- The fix list I1–I4 and M5–M11, with the owner's decisions, has been **sent** to the 6.3 child (`…nTYw14s5mgtvLkwu1`). It merges `main` first.
- **Still to do:**
  1. Archive the docs child `…ocG5ajqCJr61rucEt` and the #94 reviewer `…oj2d5Y75Z2LYDr8EE`. The earlier archive calls did not run.
  2. Save the ledger and push.
  3. Set a check-in about 45 minutes ahead: the 6.3 child's report → a scoped re-review by `claude-opus-5-5` at high effort → merge #94 → 6.5.

**21:32 (11-29).** Utilization 0.58; weekly 0.30 (`allowed_warning`).

- **#94 review** (`…oj2d5Y75Z2LYDr8EE`, opus xhigh, $3.24): **Spec ✅, Quality: changes needed.**
  - **Confirmed safe:** no path clears local data before every key is PUT, read back and matched. Partial PUT, a 409 midway, an expired token, a closed tab and `jsonb` key order were all checked. The `startMode` table covers all 16 combinations. The Red commits are real. Fault seeds F1 and F2 were re-run. "No pixel baseline changes" is true.
  - **Important I1:** "Keep my account's data" is the first, focused button, so one Enter deletes the browser copy (`MoveDataDialog.tsx:156`, `RemoteGate.tsx:224`).
  - **Important I2:** the move deletes the `.corrupt.backup` copies (`storage.ts:565`). This contradicts the contract ("unreadable local data is never cleared"). Unreadable settings are uploaded as the default currency and then cleared (`migration.ts:61`).
  - **Important I3:** upload mode has no way out if the move keeps failing, for example a 413 or a lone surrogate (`MoveDataDialog.tsx:135`).
  - **Important I4:** undo after "Use the saved version" overwrites newer server data without a conflict (`App.tsx:317`, `StoreProvider.tsx:369`).
  - **Minor:**
    - M5: re-read local data before the clean-up (a second tab);
    - M6: show `clearError`;
    - M7: `clear-local` drops repairs silently;
    - M8: five `describe` titles lack a technique;
    - M9: weak cells (one date changed, the template back to null, a settings-only diff);
    - M10: local-mode coverage lost in the name and price boundary specs (seed a template to keep local mode);
    - M11: records (run-together DEF-029/030 text, a baseline task still open, "Clear All in remote mode" not recorded).
- **Owner decisions (2026-11-29):**
  - **I1:** "Confirm + backup first". The button is no longer first or focused. A confirmation says the browser copy will be deleted, with "Download a backup first" as the default action.
  - **I3:** "Not now". She can close the dialog and work in her account with the server data. The browser copy stays, and a later sign-in asks again.
- **PR #95 (docs):** green on `4185861`. It changes only agentic-setup.md, def-registry.md, p6-01 and p6-02 (docs only). Merge it after a quick look at the diff.

**Do now:**

1. Squash-merge #95 at `4185861`.
2. `send_message` to the 6.3 child (warm): fix I1–I4 test-first with the owner decisions, then M5–M11. For I2: never clear `.corrupt.backup` copies or unreadable keys; do not upload unreadable settings as defaults; record the change in storage-data-contract.md if needed. For I4: clear the undo memory when a conflict is resolved, or make undo PUT with the current server stamp so a conflict appears. Fault-seeding rows, push, report. Advisor once.
3. Scoped re-review (opus high) → merge #94.
4. Archive the docs child and the #94 reviewer.

**20:44.** Utilization 0.43. Weekly is 0.28, and the weekly flag reads `allowed_warning`.

- **#92 (DEF-031) MERGED** as `7cc465b`. I unsubscribed from it and archived its child and its re-review.
- **6.3:** the child (`…nTYw14s5mgtvLkwu1`, $8.17) opened **PR #94**, head `e642a98`.
  - **TDD:** Red `5ba8cef` → Green `f027142`. A review fix added Red `69d0769` → Green `579cb1b`: the move now uses the stamps from the snapshot the dialog showed, so a save from another device gives a 409.
  - **Tests:** 732 unit tests pass. e2e: 249 pass, plus only the 10 known anomalies. All 37 coverage items are covered, and all 4 required seeded faults were caught. It says no pixel baseline changes.
  - **Owner concerns it raised:**
    - "Keep my account's data" deletes this browser's copy without a second confirmation;
    - unreadable local data is left alone, with no message;
    - a person must check one real move on production.
- I subscribed to #94. `tdd-evidence` ✓, `checks` is still running.
- **Review of #94 started:** `session_01SiYygoj2d5Y75Z2LYDr8EE`, opus xhigh, focused on R8.
- **Not started:** the docs PR child. The `create_session` call did not run (the worker restarted). **Next:** create it again (`claude-haiku-5-5`, low, branch `claude/records-6-1-check-istqb-route`). Its four edits:
  - the p6-01 production-check row;
  - agentic-setup.md: skills in cloud sessions, the local ISTQB route, and advisor once;
  - p6-02: `9f36964` falls under the characterization exception, plus the 3 minor follow-ups;
  - a DEF candidate row for the a11y contrast.
- **Then:** the #94 review result → fixes (the 6.3 child is warm, 423k context, so send the findings there) → re-review → merge → 6.5.
- **For the owner:** the "Keep my account's data" concern needs your decision once the review reports.

**20:04.** #92 is at head `dbd021c`, and CI is green (`checks` and `tdd-evidence`). I read the diff myself:

- testing.md §1.5 adds "Characterization tests", with the owner's 2026-11-29 decision;
- CLAUDE.md adds the `Test:` prefix in two places;
- the DEF-031 page now names the exception and G1–G3;
- the `def-registry.md` row now reads "fixed in #92 (closed on merge)". The other row changes are Prettier re-wrapping the table.

All correct. **Next:**

1. Squash-merge #92 at `dbd021c`.
2. Unsubscribe from #92.
3. Archive the #92 child and its re-review.
4. Start the docs PR child (`claude-haiku-5-5`, low).
5. Cancel check-in `trig_01W1EAM3h1GLdkL37FSVK8qq`; this step is done.

**19:22.** Utilization 0.18.

- **#92 re-review** (`…mpr4tCo8HFW5e9dKG`, opus medium, $0.83): **Spec ✅, Quality: changes needed.** I1–I3 and the minors are fixed. The 13 scratch-repo tests are deterministic. The exact-string rule gives no false pass. Red `d005ad1` is real.
  - **Important:** the `Test:` commit `12a8e0e` has no §1.5 exception that covers it.
  - **Minor:** the page says "two seeded faults", but there are three (G1–G3).
  - **Minor:** `def-registry.md:56` says "closed" in the status column but "closed when it merges" in the fix column.
- **Owner (19:22): add the §1.5 exception.** "Characterization tests" covers tests for behaviour that already exists, each proven by a seeded fault that fails it and named on the batch page. Add the `Test:` prefix to CLAUDE.md. The #92 child makes this change. The docs PR records that the merged 6.2 commit `9f36964` now falls under it.
- **6.3 child:** blocked since 19:05 on a Bash permission prompt (its permission mode is default). **The owner approves it in that session.**

**Do now:**

1. `send_message` to the #92 child with the three items (the §1.5 exception plus the CLAUDE.md prefix; "three seeded faults"; the registry row consistent). Push, then a short report.
2. After green CI, I check the diff myself. It is small and docs only, so no new review session. Then merge #92.
3. Docs PR child (`claude-haiku-5-5`, low, branch `claude/records-6-1-check-istqb-route`), after #92 merges. It adds:
   - the p6-01 production-check row;
   - in agentic-setup.md: the ISTQB, superpowers and engineering skills are not in cloud children; ISTQB runs locally on the Mac;
   - the a11y contrast DEF candidate;
   - the 3 minor items from the #91 re-review;
   - the note that `9f36964` falls under the characterization-test exception.

**19:03.**

- **#91 (6.2) MERGED** as `317fad5`. Production `/api/health`: commit `317fad5`, `db: ok` (84 ms), `auth: ready`, `fra1`.
- The #92 child was told to merge `main` and update the DEF-031 row.
- Archived: the 6.2 fix child and 3 review sessions.
- **6.3 started:** `session_01SiYygnTYw14s5mgtvLkwu1` (sonnet high, advisor once), branch `claude/p6-03-move-local-data`.
- **Next:**
  - the #92 child's report → a scoped re-review (opus medium) of the #92 fixes → merge #92;
  - then the docs PR (haiku);
  - 6.3 review (opus xhigh) when its PR is open.

**18:24.** The #91 re-review (`…kPAwuN9WDfs3Qu5Su`, opus medium, $0.75) found **no blocking findings**. It has 3 minor items:

- the wording of testing.md §1.5;
- a `toJSON` comment in `remote-sync.ts`;
- a test count of 98 on the page that nobody has checked.

The head is still `9f36964`, CI is green, and mergeable is `clean`. Utilization is 0.09; weekly is 0.22.

**Do now:**

1. Squash-merge #91 with `sha=9f36964`. The 3 minor items go to the step 7 docs PR.
2. Check `/api/health` on production: the commit must be the new `main` and `db: ok`.
3. `send_message` to the #92 child: "#91 merged; merge `origin/main` (no rebase), update the DEF-031 row, push, short report".
4. Archive the 6.2 fix child `…nP7XsbogBLrLDAkzt` and the 3 completed review sessions of this window.
5. **Start 6.3:** a child on `claude-sonnet-5-5`, high effort, with the opus advisor **once** before the final push. Branch `claude/p6-03-move-local-data`, from `main`. The prompt covers:
   - follow `docs/plan/p6-03-move-local-data.md` and this plan's 6.3 section;
   - the R8 high-risk rules: clear local data only after the upload is checked, plus the fault-seeding table;
   - compare by `fingerprintOf` or canonical JSON (lesson R1), never raw strings;
   - the regression impact list;
   - pixel baselines go through `baselines.yml`, and the owner downloads them on the Mac;
   - testing.md Part 1 in place of the skills;
   - the 10 known local anomalies, plus the a11y contrast reading;
   - one PR, with Red then Green commits;
   - a report of under 300 words.
6. A check-in about 40 minutes later. 6.3 is large, so expect 1–2 hours.

**Optional, for the owner:** a local ISTQB test-design pass on the 6.3 test conditions on the Mac (owner's route, 2026-11-29). I offer a ready prompt; the work does not wait for it.

**18:11.**

- **#91 round 2** (Red `9752159`, Green `7c1196f`, plus `c8fc5ac` and `9f36964`): CI green at `9f36964`; 651 unit tests pass. A scoped re-review has started (`session_01SiYygkPAwuN9WDfs3Qu5Su`, opus medium).
- **#92 fix child** (`…ma8XrXwof8yJ3W7oL`): **DONE_WITH_CONCERNS** at `5a360a1`. CI green on `3acf924`.
  - Red `d005ad1` → Green `f1c8424`; failure "expected 'base' to be 'neither'".
  - Test-only commit `12a8e0e` adds 13 git-layer tests (W1–W6 and more); fault seeds G1–G3 were each caught.
  - Still waiting: the merge of `main` and the DEF-031 row update, both after #91 merges.
  - **Concern:** a SHA from a merged page that is not in the clone is compared as an exact string. A respelled SHA now fails as "on neither", which is the safe direction. Recorded on the page and in testing.md §1.5.
- **Token note:** the opus advisor input is **not cached**. In the #92 child it cost $1.58 of $2.92, with 304k uncached tokens. From now on, children consult the advisor **once**, before the final push, unless they are blocked.

**17:54:** the 6.2 fix child pushed round 2 to #91, and the Vercel preview is building. Waiting for CI and the child's report. The check-in `trig_01EKwtM6wUTmLeaTq6F9SuCw` at 18:11 takes the next step: a scoped re-review by `claude-opus-5-5` at medium effort.

## Ledger, 17:44: a new window (utilization 0.00; it resets at 22:40; weekly 0.20)

**#91 scoped review** (`…oHHKwEyystXXnaSrK`, opus high, $1.38): **Spec ❌, Quality: changes needed.** The reviewer reproduced both Important findings.

- **R1 (Important): the equal-body 409 shortcut never fires for `data`.**
  - **Where:** `remote-sync.ts:38` (`sameBody`, used at `:68`) compares `JSON.stringify` text.
  - **Why it fails:** Postgres `jsonb` reorders keys (shorter keys first, then byte order). PGlite confirms it: a group goes out as `{name,price,currency,dates,monthlyOverrides}` and comes back as `{name,dates,price,currency,monthlyOverrides}`.
  - **Fix:** compare with sorted keys (a canonical JSON form); never adopt a mismatch as saved.
  - **Test gap:** C10 builds its 409 body from the same literal, so it cannot catch this. Add a test where the server body has its keys in `jsonb` order.
- **R2 (Important): the status stays `retrying` for good after a refused save is undone.**
  - **Where:** `StoreProvider.tsx:302` with `:286`.
  - **Scenario:** a 400 → the teacher undoes the edit → `schedule()` returns early because nothing is pending → `remote/idle` is never sent.
  - **Fix:** `schedule()` sends `remote/idle` when nothing is pending. Add the case to C9 and a fault-seeding row.
- **R3 (Minor):** an edit made during a PUT that is refused waits for the next edit. This existed before. Note it on the page as known behaviour.
- **Checked and correct:** the concurrency paths (an edit during a PUT, a 401 refresh during the debounce, `online` during a retry, a 409 with a newer edit pending); the C3 grid, 30 cells; F1–F10; the SHAs and real failure lines.

**Finding: the superpowers and engineering plugins are not installed in child containers.** The reviewer could not load them. Children follow the skill names as written guidance plus testing.md Part 1. This is the same situation as ISTQB. Record it with the ISTQB route in agentic-setup.md (the step 7 docs PR).

**Next, in order (fix loop round 2):**

1. `send_message` R1, R2 and R3 to the 6.2 fix child `…nP7XsbogBLrLDAkzt` (sonnet high + advisor, its context is warm). Red then Green for each, fault-seeding rows, push, report.
2. Re-review of only the new commits: a fresh `claude-opus-5-5` medium review.
3. Merge #91, then check production `/api/health`, then archive the 6.2 children.
4. The #92 child (`…ma8XrXwof8yJ3W7oL`) waits up to 30 minutes for #91. If it pushes without the DEF-031 row, send it a short follow-up after #91 merges: merge `main` in and update the row.
5. **6.3 can start in this window** (utilization 0). The new work rule is "below 0.80". Start it right after #91 merges: `claude-sonnet-5-5` high + opus advisor, branch `claude/p6-03-move-local-data`. Its review: `claude-opus-5-5` xhigh. Tell it about R1: compare by `fingerprintOf` or canonical JSON.
6. Docs PR (`claude-haiku-5-5` low): the p6-01 row, the ISTQB and plugin routes in agentic-setup.md, and a DEF candidate for the `a11y` contrast of 4.35:1.

## Resume here (state saved 2026-11-29 15:10 UTC) — the work plan for this 5-hour window

**Limits.** My own session's `rate_limit_event` shows `unifiedWindows.five_hour.utilization` and `seven_day.utilization`. Children draw on the same account. On 11-28 the 5-hour window hit 0.99 at 22:05 and reset at 23:00; the weekly window reset at 01:00 on 11-29. Now (15:03) both windows are fresh. **Rules:** read the utilization after every milestone. Below 0.60: start new work. From 0.60 to 0.85: finish what is running, start nothing big. At 0.90: save state (this file → repo copy → push). At 0.95: save and stop; a `send_later` check-in after the reset resumes.

**Child sessions, checked 15:05.** All are idle. 6.2 child (`…kMu3hmCHRz2MsYFE8`, 418k context) and 6.4 child (`…onyWT5C3KthXBNRkj`) failed on the limit on 11-16 and did no fix work. DEF-031 child and all review sessions completed. A fresh child is cheaper than resuming the 418k-context one (the cache expired), so the #91 fixes go to a **new** child.

**PRs, 15:05.** #91 `7b68f77`, #92 `82905fe`, #93 `ece0606`: `checks` ✓ and `tdd-evidence` ✓ on all three. On #92 and #93 the Vercel preview status has been "pending" for 13 days (a stale preview build, not CI). `main` = `bec9b2d`.

**Advisor (owner, 2026-11-29: "use the advisor feature").** Claude Code's advisor (`advisorModel` in settings, `/advisor`): a cheaper main model consults a stronger one. The advisor must rank at or above the main model, so it helps Sonnet children, not Opus ones. `create_session` has no advisor field. So each Sonnet child's **first step** is to add `"advisorModel": "opus"` to `~/.claude/settings.json` in its own container and report whether the advisor answers. If it does not, a review child goes on without it, and a code child stops so I restart it as `claude-opus-5-5`.

**Skills (owner, 2026-11-29: "use superpowers, aqa, sdet, istqb").**

- **Orchestrator:** `superpowers:subagent-driven-development`, adapted to this project. Each child session is the implementer for one task, a separate review session is the task reviewer, and this file is the ledger. A task is done only with a spec verdict **and** a quality verdict. A blocking finding goes back to the same implementer child for a fix, and a scoped re-review follows. Children never start their own reviewers. Before a merge: `superpowers:verification-before-completion`, meaning evidence from CI and the diff, not the child's claim.
- **Every child prompt names:** `superpowers:test-driven-development` (Red, then Green, both in the TDD log); `superpowers:verification-before-completion`; `engineering:testing-strategy`, the AQA/SDET lens (pyramid level per condition, gaps in existing coverage); and the ISTQB skills `istqb-foundation:istqb-foundation-level` and `istqb-test-design:istqb-advanced-level-test-analyst`.
- **ISTQB skills: installed on the owner's Mac, not in the cloud containers.** `.claude/settings.json` enables `istqb-foundation`, `istqb-test-design`, `istqb-test-automation` and `istqb-test-management` from the private marketplace `aqa-instructions`. That marketplace is registered only on the Mac. Here, `known_marketplaces.json` lists only `claude-plugins-official`, and `/reload-skills` on 2026-11-29 added nothing (106 skills). `list_computer_folders` shows no Mac folder, so no child can run there yet. **Until the owner picks a route below,** children follow `.claude/context/testing.md` Part 1 (CLAUDE.md's fallback), and every child prompt says so: levels, types, techniques, coverage items, the technique in each `describe`, and fault seeding for R3, R4, R6 and R8. **Routes to the real skills:** (a) the owner adds the marketplace to the `lesson-planner` environment's setup script. This works only if its source is public or needs no token, and its URL then lives in the environment, never in the repository. (b) The owner serves the project folder from the Mac through Remote Control, and the code children run there.
- **Reviewer checklist (ISTQB/AQA):** every test condition has a level, a type, a technique and coverage items. Every coverage item maps to a test. The BVA (boundary value analysis) values and state transitions are complete. Fault-seeding rows say which test caught each seeded fault. No weak assertion or skipped test passes for green. Test data has no personal data.

**ISTQB route (owner, 2026-11-29: "use it locally, when needed").** Cloud children use the testing.md Part 1 fallback. When a batch needs real ISTQB test design (6.3 test conditions, the 6.5 drills, any test-design review), I give the owner a ready prompt to run in a local Claude Code session on the Mac, where `aqa-instructions` is installed. Its output is committed to the batch branch. Record this in `.claude/context/agentic-setup.md` in the next docs PR (decision rule).

**Ledger, 16:43.** #93 merged as `3b5c7ba`. The old 6.2 and 6.4 children are archived (the owner asked). Review child for #92: `session_01SiYygoTFMpamoC3e7jaznF` (opus medium). 6.2 fix child: `session_01SiYygnP7XsbogBLrLDAkzt` (sonnet high + advisor). Check-in `trig_01QSHR2y3225dbBsZwUeJzXB` at 16:59. Utilization 0.46; the window resets at 17:40.

**Ledger, 16:56 — the order changes.** Utilization 0.57; the window resets at 17:40.

- **#92 review** (`…oTFMpamoC3e7jaznF`, $1.07): **Spec ❌, Quality: changes needed.** The placement logic is right for all 5 topologies, and no fake pass is possible. Findings:
  - **I1:** `def-registry.md` has no DEF-031 row. That row exists only in #91.
  - **I2:** the page's "What changed" line says "`def-registry.md`: DEF-031 closed", but the file is untouched. That is an invented entry.
  - **I3:** C5 calls fault seeding a technique and counts W1–W6, which were run once by hand, toward 30 / 30. The git layer (`placeRows`, `isAncestor`) has no automated test. A `head`/`base` swap would pass.
  - **Minor:** `sameCommit` matches by prefix (use the full SHA); the hub link text "D31" should be "DEF-031"; the page lacks the CI result.
- **6.2 fix child** (`…nP7XsbogBLrLDAkzt`, $2.77): pushed `48e16ba`. Its e2e run is still going, and it waits for #92 to merge before it adds the p6-01 row.
- **Ruling: merge #91 before #92.** Because of I1, #91 carries the DEF-031 registry row, so merging #91 first resolves I1 with no extra work. #91 needs DEF-031 only for the p6-01 row, and that row moves to a later docs PR. Cost if wrong: one more merge of `main` into #92.

**Ledger, 17:01.**

- **6.2 fix child:** pushed `48e16ba`, with Red `2b52b1e`, Green `1f17147` and a docs commit.
- **The advisor works in a cloud child.** Its usage shows `claude-opus-5-5` at $0.80 beside `claude-sonnet-5-5` at $2.13.
- **CI on `48e16ba`:** `checks` ✓, `tdd-evidence` ✓, mergeable `clean`.
- The child's final report is still due. It had not yet acted on the 16:56 "do not wait" message.
- **Step 3 (D2 review of #91) can start now,** on the pushed head `48e16ba`. If the child pushes again, the review covers the new head as well.

**Limit rule, changed by the owner at 17:20 ("continue till 90% of hourly limit, with effective usage").**

- **Below 0.80:** start new work.
- **From 0.80 to 0.90:** finish what is running and start only small tasks (a merge, a scoped review, a haiku docs child).
- **At 0.90:** save state and stop. A `send_later` check-in after the reset resumes the work.

**Token economy:**

- The orchestrator reads only children's `result` events, not their full transcripts.
- Check-ins are spaced to when a child is likely done (about 20–30 minutes), not polled.
- Implementers run on sonnet, with an opus advisor, at the lowest effort that fits: medium for well-specified fixes, high only for design.
- Reviews run on opus, scoped to the fix diff.
- Docs go to haiku.
- An idle child is archived once its PR merges.

**Ledger, 17:25.**

- The #92 fix child `session_01SiYygma8XrXwof8yJ3W7oL` (sonnet medium + advisor) has started. It merges `main` in after #91 lands.
- The old DEF-031 child is archived.
- The #91 review `session_01SiYygoHHKwEyystXXnaSrK` is running.
- Check-in `trig_011HpiuimUuyZngGTyKNW6Mh` is set for 17:43.

**Ledger, 17:16.** Utilization 0.61; the window resets at 17:40.

The 6.2 fix child reported **DONE_WITH_CONCERNS** at head `9fad465`. It cost about $3.3, of which the advisor (opus) was $0.80, consulted 3 times.

- **CI on `9fad465`:** `checks` ✓, `tdd-evidence` ✓, mergeable `clean`.
- **Red and Green:**
  - cycle 1: Red `2b52b1e` → Green `1f17147`, failure "expected 'saving' to be 'saved'";
  - cycle 3, added on the advisor's advice: Red `d43b9a2` → Green `509951f`, the same race in `schedule()`.
- **Tests:** unit 638 / 638; the remote-mode e2e specs 25 / 25 at head; fault seeding F1–F10, each caught.
- **Concerns:**
  - **C1:** `a11y.spec.ts` :140 and :168 fail locally, also on the unchanged `7b68f77`, with a varying set. The failure is `color-contrast` at 4.35:1 on "Per lesson", below AA. It is green in CI. This is a DEF candidate; record it in step 7's docs PR (severity and priority; it appears only in the container's rendering).
  - **C2:** Postgres `jsonb` reorders object keys, so the equal-body 409 shortcut may rarely match against the real server. The dialog still opens, and nothing is lost. Record it as known behaviour on p6-02, and in 6.3 compare with `fingerprintOf`, not raw strings.
  - **C3:** one extra render per keystroke while a save is pending. Acceptable.
- **Ruling:** the D2 review starts now even though utilization is above 0.60. It is a small, read-only review, and the window resets in 24 minutes. Cost if wrong: it runs past the reset, which is harmless.
- The fix child stays alive for a possible fix round.

**Next steps, in order:**

| #   | Step                                                                                                                                                                                                                                                                                                    | Who                                                  | When                               |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- | ---------------------------------- |
| 1   | `send_message` to the 6.2 child: do not wait for #92 and skip the p6-01 row. Finish e2e, then send the final report (Red and Green SHAs, fault seeding, advisor yes or no).                                                                                                                             | me                                                   | now                                |
| 2   | Cancel check-in `trig_01QSHR2y3225dbBsZwUeJzXB`, whose "merge #92" is now wrong. Set a new check-in for 17:15.                                                                                                                                                                                          | me                                                   | now                                |
| 3   | D2: scoped review of #91 `7b68f77..HEAD`, read-only, using the ISTQB/AQA checklist.                                                                                                                                                                                                                     | new review child, `claude-opus-5-5` high             | after step 1's report and green CI |
| 4   | Merge #91 (squash, `sha` = the reviewed head) on Spec ✅ and no Critical or Important finding. Then check `/api/health` on production.                                                                                                                                                                  | me                                                   | after step 3                       |
| 5   | #92 fixes: merge `origin/main` in (this resolves I1); fix I2; fix I3 with automated tests of `placeRows`/`isAncestor` on scratch git repos (W1–W6 replayed), plus a seeded `head`/`base` swap to show they catch it; the minors. Red/Green or the characterization-test exception from testing.md §1.5. | new child, `claude-sonnet-5-5` medium + opus advisor | **after the 17:40 reset**          |
| 6   | Scoped re-review of the #92 fix diff → merge #92.                                                                                                                                                                                                                                                       | new review child, `claude-opus-5-5` medium           | after step 5                       |
| 7   | Docs PR "Records: the 6.1 production check and the local ISTQB route": the p6-01 row (facts in the 6.2 child prompt) plus `agentic-setup.md` (ISTQB skills run locally on the Mac; cloud uses testing.md Part 1).                                                                                       | new child, `claude-haiku-5-5` low                    | after #92 merges                   |
| 8   | 6.3 if utilization < 0.40, else at the next window.                                                                                                                                                                                                                                                     | sonnet high + opus advisor; review opus xhigh        | —                                  |

**Model rule (owner, 2026-11-29).** Each implementer gets the model and effort that suit its task, not the strongest one. The strong model (`claude-opus-5-5`) acts **only as the advisor or the reviewer**. In practice: docs and records go to `claude-haiku-5-5` or `claude-sonnet-5-5` at low effort. Code goes to `claude-sonnet-5-5` with an opus advisor, at medium or high effort by risk. Reviews of code with a high risk (R3, R4, R6, R8) go to `claude-opus-5-5`; small or docs-only diffs go to `claude-sonnet-5-5`. If a Sonnet code child reports that the advisor is not available, it goes on, and its review is done by Opus at one effort level higher.

**This window, in order:**

| #   | Step                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Who (model, effort)                                                                       | Cost   | Done when                                                            |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | ------ | -------------------------------------------------------------------- |
| A   | Squash-merge #93 at `ece0606` (docs only, green).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | me                                                                                        | tiny   | merged                                                               |
| B   | Read-only review of #92 (DEF-031: `scripts/check-tdd-evidence.mjs` skips Red rows of merged pages).                                                                                                                                                                                                                                                                                                                                                                                                                              | new review child, `claude-opus-5-5` medium (reviewer: a CI script that gates every merge) | small  | spec and quality verdicts                                            |
| C   | Merge #92 (squash, `expectedHeadSha`) on no blocking finding; else send the findings to the DEF-031 child `…oWaXafFRnPL1gwJ8f`.                                                                                                                                                                                                                                                                                                                                                                                                  | me                                                                                        | tiny   | merged                                                               |
| D   | #91 fixes, test first, on `claude/p6-02-remote-store`: merge `origin/main` in (after C); findings 1 (always dispatch `remote/saving` in `flush`), 2 (settle the indicator when nothing is pending), 3a (409 whose server body equals what was sent → saved), 4 (component tests for `createRemoteSync`: edit during a PUT, partial-key failure, 409 after a newer edit, 400 not retried) + fault-seeding rows; **and** the 6.1 production-check row on `p6-01` (DEF-031 now allows it). New Red/Green SHAs in the p6-02 TDD log. | new child, `claude-sonnet-5-5` high + opus advisor                                        | medium | pushed, CI green                                                     |
| D2  | Scoped review of the fix diff since `7b68f77` (the race in `flush`, R3/R4 high).                                                                                                                                                                                                                                                                                                                                                                                                                                                 | new review child, `claude-opus-5-5` high                                                  | small  | spec and quality verdicts; a blocking finding goes back to D's child |
| E   | Check CI and the review → merge #91.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | me                                                                                        | tiny   | merged; check `/api/health` on production                            |
| F   | **Only if utilization < 0.40 after E:** start 6.3. Otherwise 6.3 starts at the next window, so it has a whole window.                                                                                                                                                                                                                                                                                                                                                                                                            | new child, `claude-sonnet-5-5` high + opus advisor, branch `claude/p6-03-move-local-data` | large  | PR open                                                              |

B runs while A is merged. D starts after C (it needs `main` with DEF-031). Check-ins with `send_later` every 30–45 minutes while a child works.

**Later windows:**

| Batch                                       | Implementer                                                                           | Reviewer                                                 |
| ------------------------------------------- | ------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| 6.3, the move and clean-up (R8)             | `claude-sonnet-5-5` high + opus advisor; may need two windows                         | `claude-opus-5-5` xhigh                                  |
| 6.5, recovery drills and erasure            | `claude-sonnet-5-5` medium + opus advisor                                             | `claude-opus-5-5` high (erasure must not cross accounts) |
| 6.6, security check and close-out           | `claude-sonnet-5-5` high + opus advisor (reads the live system against the checklist) | `claude-opus-5-5` high                                   |
| Docs or records fixes                       | `claude-haiku-5-5` low                                                                | `claude-sonnet-5-5` low                                  |
| T.4–T.9, in parallel when a window has room | `claude-sonnet-5-5` medium + opus advisor                                             | `claude-sonnet-5-5` medium                               |

Then 4.3 with the owner and the teacher, then 4.4.

**Long-term memory.** Auto memory (`~/.claude/projects/-home-user-lesson-planner/memory/MEMORY.md`) is machine-local and is lost with this container. So the durable memory is the pushed repo copy of this file, `docs/superpowers/plans/2026-11-15-phase-6-server-first.md` on `claude/practical-dijkstra-jq0hmt`. I write both: MEMORY.md points to the repo copy.

## Resume here (state saved 2026-11-28 22:05 UTC)

**2026-11-28 restart.** There was a 12-day gap. `main` is unchanged at `bec9b2d`. Open PRs, all with CI green on their heads:

| PR                              | Head      | State                                                                                                                                            | Next                                                                                                                                              |
| ------------------------------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| #93 records (6.4 "paraphrased") | `ece0606` | Only `p6-04` changes (docs only). The 6.1 production-check row was **not** added: the 6.4 child hit its 5-hour limit at 12:13 on 11-16.          | Merge #93 as it is. Then a new small docs-only PR for the p6-01 row (a fresh child, sonnet-5-5, low).                                             |
| #92 DEF-031                     | `82905fe` | The child finished: 571 unit tests, fault seeding done. Not reviewed.                                                                            | Read-only review (sonnet-5-5, medium) → merge on no blocking finding.                                                                             |
| #91 6.2                         | `7b68f77` | The child hit its 5-hour limit at 12:13 on 11-16, **before** it received the 12:15 review-fix request (findings 1, 2, 3a, 4). Nothing was fixed. | Resend the fix request to the 6.2 child (or a fresh opus-5-5 high child on the same branch if it does not resume) → Red/Green → CI green → merge. |

**Then:** 6.3 (opus-5-5, xhigh) → 6.5 → 6.6 → 4.3 with the owner and the teacher. **Merge order now:** #93 → #92 → #91 (it will need `main` merged in after #92, because #92 changes the tdd-evidence script) → 6.3.

## Resume here (state saved 2026-11-16 12:15 UTC)

**12:15:**

- **#91 (6.2):** `main` is merged in (`55d7351`); CI green at `7b68f77`. The review `session_01SiYygkywjZC5NnbUoH8GS1` wrote "No blocking findings.", but optional finding 1 is a real stuck-save race (a stale `saving` check in `flush`). Findings 1, 2, 3a and 4 were sent to the 6.2 child to fix test-first before merge; 3b and 5 are recorded as known behaviour. **Next:** its new Red and Green → CI green → read the diff → merge #91.
- **Records PR:** the 6.4 child, on `claude/p6-04-record-paraphrased`, does a docs-only PR with the 6.4 "paraphrased" label **and** the 6.1 production-check row (DEF-031 blocks editing the 6.1 page in a code PR). Merge it on green when only those two pages change.
- The DEF-031 child is still running.

**12:00:**

- **6.4 MERGED by the owner** (`bec9b2d`, PR #89, at green head `04ce898`). The child's label commit `4c1863f` missed the merge; it was asked to open a docs-only follow-up PR from `claude/p6-04-record-paraphrased`.
- The 6.2 child was asked to **merge** (not rebase) `origin/main` into `claude/p6-02-remote-store`, resolve `Toolbar.tsx`, run all checks, push, and say whether any signed-out baseline changes.
- #91 review session `session_01SiYygkywjZC5NnbUoH8GS1` is still running. DEF-031 child `session_01SiYygoWaXafFRnPL1gwJ8f` is running.

**11:56:**

- The owner **denied** the long fix message to the 6.4 child, then chose "just label it paraphrased". The child was sent only that one-line fix.
- #91 is subscribed. Review session `session_01SiYygkywjZC5NnbUoH8GS1` (opus-5-5, high) is running.
- The **DEF-031 batch has started**: child `session_01SiYygoWaXafFRnPL1gwJ8f` (sonnet-5-5, high), branch `claude/def-031-tdd-evidence-merged-pages`. The owner chose "skip merged pages".
- **Order:** merge #89 (after the label commit and green CI) → the 6.2 child merges `main` in → after its review, merge #91 → the DEF-031 PR merges `main` in → merge it → start 6.3.

**11:40 status:**

| Batch         | State                                                                                                                                                                                                                                                                                                                                                                                                         | Next                                                                                                                                                                                                                                                                                     |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 6.0, 6.1      | Merged (`2fa6b67`, `a2ee808`); 6.1 is live on production.                                                                                                                                                                                                                                                                                                                                                     | —                                                                                                                                                                                                                                                                                        |
| 6.4 #89       | All 7 baselines committed (`8c1166c`, `7d85b93`); the one-row decision recorded (`04ce898`). **CI green** (`checks` and `tdd-evidence`). The review `session_01SiYygmsofXNAjYdSxA2RLe` found **one blocking item:** the TDD log Red result is a paraphrase shown as a captured message. Optional: stale header and boxes, coverage and count placeholders, the smoke-spec comment, the `openBackupMenu` name. | Send the 6.4 child `session_01SiYygonyWT5C3KthXBNRkj`: re-run Red `e15f049` in a temporary worktree with `npx playwright test e2e/features/backup-menu.spec.ts` and paste the real failure line, or label it as paraphrased; fix the stale records. Then CI green → merge #89 **first**. |
| 6.2 #91       | Child `session_01SiYygkMu3hmCHRz2MsYFE8` opened PR #91. **CI green** (11:36). It recorded **DEF-031**: `tdd-evidence` checks the Red rows of every changed batch page, so editing a merged page fails. **Owner (2026-11-16): a follow-up batch, in parallel with Phase 6; the fix skips merged pages** (only Red commits on the PR's own branch are checked).                                                 | Subscribe #91 → review session (opus-5-5, high) → after #89 merges, the 6.2 child merges `main` in (the `Toolbar.tsx` conflict) → CI green → merge.                                                                                                                                      |
| DEF-031 batch | New.                                                                                                                                                                                                                                                                                                                                                                                                          | Start a child (sonnet-5-5, high), branch `claude/def-031-tdd-evidence-merged-pages`, test first: `scripts/check-tdd-evidence.mjs` skips Red rows whose commit is not on the PR branch's own commits. It needs its own batch page from the template and a hub row. Runs in parallel.      |
| 6.3           | Not started.                                                                                                                                                                                                                                                                                                                                                                                                  | After #91 merges (opus-5-5, xhigh).                                                                                                                                                                                                                                                      |

**10:58:**

- **#89 (6.4):** the owner pushed `8c1166c` (5 of the 7 baselines: calendar-editor, empty-state, group-dialog, review-dialog, template-editor). CI `checks` now fails on **only 2** tests, `The main screen` and `The group edit form`, because `main-screen-app-linux.png` and `group-edit-form-app-linux.png` were not committed; 215 pass. The owner was given commands to copy those 2 from artifact run `43829008272` and push. If they are not in the artifact, dispatch `baselines.yml` on the branch head (mode `changed`) and have the owner download again. **When `checks` is green:** tell the 6.4 child `session_01SiYygonyWT5C3KthXBNRkj` to pull and record on p6-04 the one-row decision (owner, 2026-11-16) and the 7 images → review session (sonnet-5-5, medium) → merge. 6.2 also touches `Toolbar.tsx`, so whoever merges second merges `main` in.
- **6.2:** child `session_01SiYygkMu3hmCHRz2MsYFE8` is working (47 red unit tests, writing e2e). If it blocks on a `.claude/context` permission prompt, tell the owner to open "Batch 6.2 — remote mode in the store".
- The orchestrator's context was at 784k of 1M at 10:56 (it compacts at about 900k). Rely on this section after a compaction.

**10:50:**

- **6.1 MERGED** as `a2ee808` (PR #90). The child's review-fix cycle: Red `7f1783e`, Green `537ed70`, page `2274f7d`; CI green on `2274f7d`. 543 unit tests; fault seeding caught all 8 seeded defects.
- **Production check (10:43):** `/api/health` → commit `a2ee808`, `db: ok`, `auth: ready`. `GET /api/documents` without a token → 401 `application/json` `{"error":"no token"}` (the API, not Vercel's login wall).
- **6.2 started:** child `session_01SiYygkMu3hmCHRz2MsYFE8` (opus-5-5, high), branch `claude/p6-02-remote-store`. It also records the production check on p6-01.
- **6.4 / #89:** still waiting for the owner's baselines commit. 6.2 and 6.4 both touch `Toolbar.tsx`; whoever merges second merges the base in.
- Check-in `trig_01VmVTDdAtjrWTuxT5mmNf2t` at 10:56 UTC.

**10:37:** the 6.1 child pushed its review fixes. Vercel is building a new #90 preview, and CI is pending. Next: when CI is green, read the child's last message (Red/Green SHAs, fault-seeding rows) and the diff since `d6d22b4`, then merge #90.

**10:28:**

- CI on #90 is green at `d6d22b4`. The 6.1 review session `session_01SiYygnYJw5DWkdgLjfUMk5` wrote "No blocking findings.", with optional findings:
  1. the cross-user scope of the version prune and copy is untested;
  2. the local mint route plus a real `DATABASE_URL` opens a door to real data;
  3. the `Content-Length` pre-check is untested;
  4. U+0000 gives 500;
  5. the date-string gap between server and app;
  6. a trailing slash in the auth URL, and a misnamed parity case.
- R6 and R3 are high, so the orchestrator sent findings 1–4 and 6 to the 6.1 child to fix with TDD before merge. Finding 5 goes to the 6.3 open item.
- **Next:** the child's new Red and Green commits → CI green → merge #90 (no second full review; read the diff) → check production with `curl` (`/api/documents` without a token → 401; `/api/health` → `db: ok`) → start 6.2.

**10:16:**

- The 6.1 child pushed `d6d22b4` (the Neon ids and owner answers recorded, docs only); CI was green at `b3a9a16`.
- The preview check on `lesson-planner-git-claude-p6-01-documents-api-denys13.vercel.app` was refused by **Vercel Deployment Protection** (`deployment_authentication_required`, even through the MCP share link). That 401 is Vercel's login wall, **not** the API's.
- So the "401 without a token, `/api/health` db ok" check runs on **production after the merge**, with `curl https://lesson-planner-lac.vercel.app/api/documents` (expect 401 JSON from the API) and `/api/health` (expect `db: ok`). The page row records it that way.
- Waiting on: the 6.1 review session `session_01SiYygnYJw5DWkdgLjfUMk5`, and CI on `d6d22b4`.

**10:12:** the Neon migration is **applied to `production`** (`complete_database_migration`, migration_id `b213f547-6ec7-4a33-9c7b-e23a0018fdcb`; the temporary branch `br-sweet-tooth-b1zysrh3` was deleted). `documents` and `document_versions` are on `br-polished-term-b1eassui`, empty, and match `0000_furry_justice.sql`. Steps 1–2 below are done.

**10:08 check-in:** rate flag `allowed_warning` (weekly). #89: the owner's baselines commit has **not** arrived yet (CI red only on the 7 pixel snapshots). #90 (6.1): `checks` ✓ and `tdd-evidence` ✓ at 09:21. The Neon temporary branch `br-sweet-tooth-b1zysrh3` is still open and waits for `complete_database_migration`. **Next, in order:**

1. `complete_database_migration` (apply_changes true) with the ids in the "Neon migration (09:48)" row;
2. describe both tables on `production`;
3. push this saved state;
4. `send_message` to the 6.1 child: the migration ids, and owner answers 2 (500) and 3 (upload the repaired data) to record;
5. subscribe #90 and start the 6.1 review session (opus-5-5, high);
6. re-arm a check-in for #89 and #90.

**Rule (owner, 2026-11-16):** save this state before a usage limit can stop work. The session sees no percentages, only `rate_limit_info.status` (the weekly flag read `allowed_warning` at 09:16). So the orchestrator saves after **every** milestone: merge, child started or blocked, owner decision, Neon or Vercel write. It also saves at every check-in where the flag is not `allowed`. Each save updates this file, copies it to `docs/superpowers/plans/2026-11-15-phase-6-server-first.md` on branch `claude/practical-dijkstra-jq0hmt`, and pushes. The container is deleted after inactivity, so only the pushed copy survives.

**On resume:** read this section, then call `get_session` for each open child, `pull_request_read` for each open PR and `list_triggers`. Then continue from "Next" below.

| Item                    | State                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Next                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Step 0                  | Done. Environment `lesson-planner` = `env_019899jD8Q8mMcETNdbmRqyT`, proven in a fresh container.                                                                                                                                                                                                                                                                                                                                                                                                                                                         | —                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| 6.0                     | **Merged** `2fa6b67` (PR #88).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | —                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| 6.1 documents API       | Child `session_01SiYygkr8SMLYGAL7nwxwfy` (opus-5-5, high), branch `claude/p6-01-documents-api`. Red `437f268`. **Blocked:** a permission prompt for Prettier on `.claude/context/*.md`. The owner said "I approve it now".                                                                                                                                                                                                                                                                                                                                | When its PR is open: subscribe, review session (opus-5-5, high), the owner's yes → Neon `prepare_database_migration` on a temporary branch of `production` (`br-polished-term-b1eassui`, project `square-lab-10400131`) → `complete_database_migration` → merge on green.                                                                                                                                                                                                                                                                                                                   |
| 6.4 Backup menu         | Child `session_01SiYygonyWT5C3KthXBNRkj` (sonnet-5-5, medium). PR [#89](https://github.com/denysLystopadskyy/lesson-planner/pull/89), subscribed. `checks` is red only on the 7 `visual-layout` pixel snapshots (207 tests pass). The owner said "one-row banner OK".                                                                                                                                                                                                                                                                                     | **The owner** downloads `linux-baselines` from run `43829008272` with `gh run download` on the Mac, in a worktree, looks at the images, commits and pushes. Then: the child records the decision and image list on p6-04 → review session (sonnet-5-5, medium) → merge on green.                                                                                                                                                                                                                                                                                                            |
| 6.1 update (09:25)      | The owner approved the prompt; the child finished. **PR [#90](https://github.com/denysLystopadskyy/lesson-planner/pull/90)**. Red `437f268` (`npm run test:unit -- api/documents.test.ts`, "expected 501 to be 200"), Green `e2fc0cb`. 522 unit tests pass; e2e 197/207 locally (the 10 known anomalies); coverage 65/65; fault seeding 3/3 caught. Migration file `db/migrations/0000_furry_justice.sql`: 2 tables + 1 index; split on `--> statement-breakpoint`. **Never run `db:migrate` on production** (no drizzle record after the MCP migration). | **Owner answers (2026-11-16):** (1) **yes, test then apply** the migration; (2) a missing `NEON_AUTH_BASE_URL` → **500**; (3) the 6.3 move uploads the **repaired** data and lists the repairs in the dialog. Next: `prepare_database_migration` (project `square-lab-10400131`, branch `br-polished-term-b1eassui`) → `describe_table_schema` for both tables → `complete_database_migration` → send the op ids and answers 2 and 3 to the 6.1 child to record (answer 3 goes into storage-data-contract.md and p6-03) → subscribe #90 → review session (opus-5-5, high) → merge on green. |
| Neon migration (09:48)  | `prepare_database_migration` → migration_id `b213f547-6ec7-4a33-9c7b-e23a0018fdcb`, temporary branch `br-sweet-tooth-b1zysrh3` (`mcp-migration-2026-11-16T09-48-12`), parent `br-polished-term-b1eassui`, database `neondb`. SQL = `0000_furry_justice.sql` with the `--> statement-breakpoint` lines removed. **Checked on the temporary branch:** `documents` (5 columns, PK `(user_id,key)`, `documents_key_check`) and `document_versions` (7 columns, PK `id`, index `document_versions_user_key_saved_at_idx`), both empty: match the migration.    | **Next:** `complete_database_migration` with apply_changes true (the owner said yes, 2026-11-16) → describe both tables on `production` → record the ids → send them to the 6.1 child.                                                                                                                                                                                                                                                                                                                                                                                                      |
| 6.2, 6.3, 6.5, 6.6, 4.3 | Not started.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | In the merge order below.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Check-ins               | `trig_01CtV8cGoexri7Skm9Hoj3qy` at 10:06 UTC (6.1 + #89).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Keep one fallback check-in while anything waits.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Side task               | `task_a0a89170` (cause of the 10 local e2e anomalies) was suggested to the owner.                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | —                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans (native, chosen below). Steps use `- [ ]`. Every code task: superpowers:test-driven-development, `Red:` commit then `Green:` commit, SHAs + failure message in the batch page's TDD log (CLAUDE.md; testing.md §1.5).

**Goal:** When the teacher is signed in with Google, Neon Postgres is the only store of her planner. Data found in the browser's localStorage is uploaded once, read back, compared, and only then removed. A CSV download and the JSON backup file are her local copies, both under one **Backup** menu.

**Architecture:** One Hono route set `GET/PUT /api/documents` in `api/[...all].ts`. It checks the Neon Auth JWT (EdDSA, JWKS) and the allowlist on every request, and stores one row per key (`data | settings | template`), keeping the 50 previous bodies. The client gets a remote mode: it loads from the API before the first paint, saves changed documents (debounced, retried, 409 → a dialog), and never writes planner keys to localStorage. Signed out, or a build without `VITE_NEON_AUTH_URL` (GitHub Pages), runs exactly as today.

**Tech stack:** React 19 + Vite 8, Hono 4.13, drizzle-orm 0.45 + `pg`, PGlite 0.5.8 for tests, `@neondatabase/auth` 0.5.0-beta, **new runtime dependency `jose`** (JWT verification), Vitest 5, Playwright 1.63.

**Spec:** the owner's request of 2026-11-15 and their four answers (below); [Neon Auth JWT doc](https://neon.com/docs/auth/guides/plugins/jwt) (token in `getSession().data.session.token`, EdDSA, `iss` = `aud` = origin of the auth URL, 15-minute expiry); the existing Phase 6 pages `docs/plan/p6-0*.md`; RP-07 §3–§6.

## Context

Phase 5 is done: Google sign-in through Neon Auth works on production, the `user.before_create` webhook enforces the allowlist, and `public` holds no tables. Review findings that shape this plan:

1. **The recorded Phase 6 is local-first** ("the local write is the commit; the server is the replica", storage-data-contract.md, state-management.md). The owner now decides the reverse: **Neon is the main storage; localStorage is cleaned after migration.** This is an architectural decision, so batch 6.0 records it in the context files (decision rule).
2. **The teacher still uses GitHub Pages** (4.3 not done). Her data lives in the `github.io` origin, which the Vercel site cannot read.
3. **No API route verifies a user session yet** (5.4 checklist row 13 is deferred to "the first route that reads user data"), and `jose` is only a transitive dependency.
4. **The deployed entry may import published npm packages only** (lessons 26 and 31). So the planned `shared/` validation module cannot be used by the entry; server validation is written inside the entry.
5. **Phase T is an entry criterion for Phase 6**, and T.4–T.10 are not merged. T.10's owner questions 1–5 all concern group ids and a local schema-version key; server-first removes both.
6. Open defects on the touched paths: **DEF-029** (the import promises an undo on an empty planner) and **DEF-030** (`Clear All Data` leaves `.pre-import.*` copies).

**Owner answers (2026-11-15):**

- **One move.** On cutover day she saves a backup on the old site, signs in on the new site, and loads the file straight into her account. The new site also uploads any localStorage data it finds on its own origin.
- **A failed save keeps the edit and retries.** The edit stays in memory, the indicator says so, it retries, and closing the tab warns.
- **Keep both CSV and JSON**, hidden under a **Backup** dropdown.
- **Start after the hourly limits restore** (see Launch).
- **Cloud environment:** create a personal `lesson-planner` environment. **Vercel:** use the Vercel MCP (connected; team access still needs approval). **Google OAuth:** use our own client, not Neon's shared one (Claude in Chrome is not available in a cloud session, so the steps are below). **Merging:** merge automatically when CI passes.
- **Phase 6 goes first;** T.4–T.9 run later in parallel, and T.10 is absorbed into 6.0. **R3, R4, R6 and R8 are high.** **Signed out, with sign-in available and no local data, the app shows only a sign-in screen.** **The documents migration reaches Neon production before 6.1 merges.**

## Environment and services, as checked on 2026-11-15

| Item                                | State                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Action                                                                                                                                                                                                                                                                                                              |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Cloud environment                   | "Default": limited network (package registries only), no setup script. Node 22.23, but the project pins 24.x. `node_modules` is not installed. Chromium is installed.                                                                                                                                                                                                                                                                                                                                                                              | **Step 0:** create the personal environment `lesson-planner` (`create_environment`, `switch_session: network_only`). It allows `lesson-planner-lac.vercel.app` and has a setup script that installs Node 24 and runs `npm ci`. I run the script here first and see it work; you approve the exact hosts and script. |
| Neon MCP                            | Signed in, ADMIN. Project `square-lab-10400131` ("Lesson Planner", aws-eu-central-1, Postgres 18, 6-hour restore window). Branch `production` (`br-polished-term-b1eassui`) is the default. Vercel makes one `preview/<git-branch>` branch from it for each preview.                                                                                                                                                                                                                                                                               | Reads are free; every write needs your yes.                                                                                                                                                                                                                                                                         |
| Neon Auth                           | On `production`. Google uses **shared** credentials. Email and password are off. The `user.before_create` webhook goes to production. The Organization plugin is on (not used). 19 trusted origins, most of them one per deployment.                                                                                                                                                                                                                                                                                                               | Own Google client (below). 6.6 reviews the Organization plugin and replaces the per-deployment origins with one wildcard.                                                                                                                                                                                           |
| Vercel MCP                          | Connected, but team `denys13` (`team_IT8dJuKLlecUKrHC0eu1pvun`) answers 403.                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | **Step 0:** you approve team access through `authorize_team_access` (a single-use link). After that, read the project, env names and deployments.                                                                                                                                                                   |
| Vercel and Neon skills              | Loaded: `neon`, `neon-auth`, `neon-postgres`, `vercel:vercel-functions`, `vercel:env-vars`, `vercel:deployments-cicd`. ISTQB skills: not installed, so testing.md Part 1 is used instead.                                                                                                                                                                                                                                                                                                                                                          | —                                                                                                                                                                                                                                                                                                                   |
| Skill findings that change the plan | (1) A token comes from `authClient.token()` → `data.token`, or `getSession()` → `data.session.token`; check which one the installed `@neondatabase/auth` 0.5.0-beta has. (2) Sign-out does not revoke a JWT that was already issued; it lives up to 15 minutes. (3) On Vercel, attach the `pg` pool with `attachDatabasePool` from `@vercel/functions`, a published package. (4) Test a migration on a branch of production first, over the **direct** connection. (5) A function body is capped at 4.5 MB, so our 256 KB limit is well inside it. | Folded into 6.1 and 6.2.                                                                                                                                                                                                                                                                                            |

## Step 0 progress (2026-11-16)

- **Vercel access: done.** The owner approved team access. Project `lesson-planner` is `prj_a1AOBXV9FIpayrfAhlMzRiCV7825`.
- **Env variable names (read only; values never decrypted):**
  - production: `DATABASE_URL` and `DATABASE_URL_UNPOOLED`, set by the Neon integration;
  - production and preview: `ALLOWED_EMAILS`, `NEON_AUTH_BASE_URL` and `VITE_NEON_AUTH_URL`;
  - preview: `DATABASE_URL` per git branch, set by the integration.
  - Everything 6.1 needs is present. **Finding for 6.6:** Vercel flags `DATABASE_URL`, `DATABASE_URL_UNPOOLED` and `NEON_AUTH_BASE_URL` as `readable-secret` (type `encrypted`, not `sensitive`). security-auth.md says "created as Sensitive", so the record or the setting is wrong.
- **Setup script, tested here:**
  - Node 24 works without touching the system Node: `npm install --prefix /opt/node24 node-linux-x64@24.22.3`, then link `/root/.local/bin/node`, which comes before `/opt/node22/bin` on PATH. Result: `node -v` → v24.22.3.
  - **`npm ci` fails with npm 10.9.9** (`Cannot read properties of null (reading 'edgesOut')`). CI uses the Playwright image, which ships Node 24 with npm 11. So the script also installs `npm@11` (11.21.2) under `/opt/node24` and links `/root/.local/bin/npm`. Then `npm ci` runs again and must succeed before the environment is proposed.
  - Playwright 1.63 needs its own browser build. If the pre-installed Chromium does not match, the baseline uses `executablePath: '/opt/pw-browsers/chromium'` in a scratchpad config only, never in the repository.
- **Script test passed on 2026-11-16, from a clean state** (`/opt/node24`, `/opt/npm11` and `node_modules` removed first): node v24.22.3, npm 11.21.2, `npm ci` installed 305 packages. Node and npm must live in **two separate prefixes**, because a second `npm install --no-save` into the same prefix removes the first package. npm 11.21 skips esbuild's postinstall (its "install-scripts" approval); `require('esbuild')` still works, and the baseline suite will show whether the build does. The script to propose, unchanged:
  ```bash
  #!/bin/bash
  set -euo pipefail
  # Node 24 and npm 11, as in CI's Playwright image. The system Node 22 stays.
  npm install --prefix /opt/node24 --no-save --no-audit --no-fund node-linux-x64@24.22.3
  npm install --prefix /opt/npm11 --no-save --no-audit --no-fund npm@11.21.2
  mkdir -p /root/.local/bin
  ln -sf /opt/node24/node_modules/node-linux-x64/bin/node /root/.local/bin/node
  ln -sf /opt/npm11/node_modules/npm/bin/npm-cli.js /root/.local/bin/npm
  ln -sf /opt/npm11/node_modules/npm/bin/npx-cli.js /root/.local/bin/npx
  export PATH=/root/.local/bin:$PATH
  if [ -d lesson-planner ]; then (cd lesson-planner && npm ci --no-audit --no-fund); fi
  ```
  The environment proposal: personal, named `lesson-planner`, repository `denyslystopadskyy/lesson-planner`, allowed host `lesson-planner-lac.vercel.app`, package managers and MCP servers on, `switch_session: network_only`.
- **Environment created on 2026-11-16:** `lesson-planner` = `env_019899jD8Q8mMcETNdbmRqyT` (personal; allows `lesson-planner-lac.vercel.app`; the setup script above is saved). This session moved onto its network. The script has not run in a fresh container yet, so the first child session proves it; its first message must report `node -v` and the result of `npm ci`. Child sessions use `environment_id: env_019899jD8Q8mMcETNdbmRqyT`.
- **Production answers (2026-11-16):** `GET /api/health` → `{"ok":true,"commit":"7f3f406…","region":"fra1","db":"ok","auth":"ready"}`. The commit is `main`.
- **Baseline on `main` at `7f3f406` in this container (2026-11-16):** `format:check`, `lint`, `typecheck`, `typecheck:app`, `typecheck:api` and `check:pii` → all exit 0. `test:unit` → 454 / 454 pass (15 files). `test:e2e` → 194 pass and **10 fail**. CI is **green on the same commit** (run 181, the same 204 tests), so these 10 are container anomalies, not regressions:
  - `visual-layout.spec.ts` (7 pixel snapshots, about 1% of pixels differ; the baselines are rendered in CI's image);
  - `backup-round-trip.spec.ts:159`, `:185`, `:221` (after export, the import's `setInputFiles` fires no confirm dialog; deterministic with `--workers=1`; `:292` passes).
  - A separate task is suggested to find the cause (`task_a0a89170`). **Rule for children:** locally, these 10 may fail. Any other failure is real. CI is the judge.
- **GitHub push (2026-11-16):** the plan commit `352f561` on `claude/practical-dijkstra-jq0hmt` was refused with 403 ("Claude doesn't have GitHub access … for your organization"). The owner has now installed the Claude GitHub App. Next: retry `git -c push.negotiate=true push -u origin claude/practical-dijkstra-jq0hmt`. If it is still 403, the owner reconnects GitHub at claude.ai and a new session may be needed.
- **Which sessions use the environment:** every child session is created with `environment_id: env_019899jD8Q8mMcETNdbmRqyT`. Sessions the owner starts by hand pick `lesson-planner` from the environment menu; the Default environment stays unchanged.
- **Still to do in Step 0:** push → → commit this plan into the repo (`docs/superpowers/plans/2026-11-15-phase-6-server-first.md`, on `claude/practical-dijkstra-jq0hmt`) → start the 6.0 child session.

## Batch 6.0 progress (2026-11-16)

- Child `session_01SiYygoJVFPwKSvQ5gSMwuU` finished. It opened PR [denysLystopadskyy/lesson-planner#88](https://github.com/denysLystopadskyy/lesson-planner/pull/88): 29 files, 1,185 links, 0 broken. **The setup script is proven in a fresh container:** Node v24.22.3, npm 11.21.2, 305 packages. CI: `checks` ✓, `tdd-evidence` ✓.
- **Owner answers to the child's questions (2026-11-16):**
  1. The Backup menu ships to both builds, Pages included.
  2. **RP-09 AC 23 moves to the server:** the API refuses a `PUT` whose `schemaVersion ≠ 1` (6.1 C5), and the Phase 6 gate lists AC 23 as met by that test. The PR must change its "no longer applies" text before merge.
  3. The `lessons-learned.md` rewrite stays an open T.10 remainder with Phase T.
  - Child questions 4 (DEF-029 and DEF-030 rows have 4 cells for 7 columns, as before) and 5 (R-ratings recorded as likelihood 2–3, impact 3): accepted as written.
- **Done:** the child pushed `c1e344d` (AC 23 moved to the server, Backup-menu decision recorded). CI on `c1e344d`: `checks` ✓, `tdd-evidence` ✓, `mergeable_state: clean`. The review session `session_01SiYygmy5B8RZL1ymtH9GrV` (claude-sonnet-5-5, medium, read only) started at 07:21 UTC. **Next:** read its final message; if it says "No blocking findings.", squash-merge #88, unsubscribe, and start 6.1 and 6.4. If there are blocking findings, send them to the 6.0 child to fix first.
- **Review result (07:24 UTC):** no blocking findings on facts, links or personal data, but two blocking items:
  - **B1:** the repository copy of this plan (`docs/superpowers/plans/…`) has the gate "AC 18, 19 and 21" and lacks the 2026-11-16 answers, while README lists AC 23. Fix: add the 2026-11-16 answers to the plan copy, and AC 23 to its gate.
  - **B2:** `storage-data-contract.md:144-150` still gives `documents(…, client_updated_at)` with only "The shape changed on 2026-11-15". Fix: mark it **Superseded on 2026-11-15**, like the bullets beside it.
  - Optional fixes to include:
    - O3: drop the claim that 6.1 aligns `test-data.ts` (no batch touches it yet);
    - O4: README:90, add "(see 2026-11-15 below)";
    - O5: pt-10:11, say that only the lessons rewrite has not started;
    - O6: p6-00 results, state the link-counting rule.
  - O7 (infrastructure ids in the plan copy): kept. They are not secrets, and the plan needs them for the child sessions.
  - **Next:** `send_message` to the 6.0 child with B1, B2 and O3–O6 → push → CI green → merge without a second review, because the fixes are narrow and the reviewer named them exactly.
- **Earlier step:**
  - `send_message` to the 6.0 child: change the AC 23 wording and the gate on p6-00/p6-01/README, push.
  - `subscribe_pr_activity` #88 → review session (`claude-sonnet-5-5`, medium: facts and links) → merge on green with no open finding.
  - Then start 6.1 and 6.4.

## Batches 6.1 and 6.4 progress (2026-11-16, 08:56 UTC)

- **6.0 merged** as `2fa6b67` (PR #88).
- **6.1** (`session_01SiYygkr8SMLYGAL7nwxwfy`): Red committed as `437f268`. Blocked since 08:11 on a permission prompt (Prettier on `.claude/context/*.md`, a sensitive path). **Owner approves it in that session** (2026-11-16).
- **6.4** (`session_01SiYygonyWT5C3KthXBNRkj`): PR [#89](https://github.com/denysLystopadskyy/lesson-planner/pull/89). Red `e15f049`, Green `9aafd6d`, plus `7ae271a` (page) and `4b82ae6` (geometry check).
  - **Owner (2026-11-16): the one-row banner is OK**, so the changed visual-layout check stays.
  - **Baselines:** run `43829008272` (mode `changed`, on `4b82ae6`) succeeded and uploaded `linux-baselines`. No cloud session can download it: the artifact storage host is blocked, and `gh` is limited to search here. As before (testing.md §2.6 loop), **the owner downloads, looks at and commits them on the Mac, in a worktree** (never in the main checkout):
    ```bash
    cd /Users/denyslystopadskyy/IdeaProjects/lesson-planner
    git fetch origin claude/p6-04-backup-menu
    git worktree add ../lesson-planner-6-4 -b claude/p6-04-backup-menu origin/claude/p6-04-backup-menu
    cd ../lesson-planner-6-4
    gh run download 43829008272 -n linux-baselines -D e2e/features/visual-layout.spec.ts-snapshots/
    git status
    git add e2e/features/visual-layout.spec.ts-snapshots/
    git commit -m "Update the pixel baselines for the Backup menu"
    git push
    ```
    The owner's push starts CI, which compares the committed images again; that is the check.
  - **Next for 6.4:** after the owner's push and green CI → review session (`claude-sonnet-5-5`, medium) → merge.
- **Next for 6.1:** after the owner's approval it continues. When its PR is open → review session (`claude-opus-5-5`, high) → the owner's yes for the Neon migration → merge.

## Google OAuth: our own client (owner steps, before 4.3)

**Status 2026-11-15:** steps 1–6 are done. `get_neon_auth_config` on `production` shows `google` with `type: "standard"` and the owner's own Client ID; the secret is redacted. **Step 7 passed on 2026-11-15:** the owner signed in on production with the new client and came back signed in, so the existing user still matched. **Accepted, known behaviour (owner, 2026-11-15):** Google's consent screen says "Увійдіть у додаток neon.tech" ("Sign in to neon.tech"). The line comes from the redirect host, which Neon owns. Brand verification needs a domain we own, and there is no custom domain. 6.0 records this in security-auth.md. The 4.3 teacher steps, line 2, tell her the Google screen names neon.tech and that this is expected.

Recorded in security-auth.md in 6.0, replacing 5.5's "shared credentials" decision. Never paste the client secret into chat.

1. Open https://console.cloud.google.com and create a project, for example "Lesson Planner".
2. **Google Auth Platform → Branding:** set the app name ("Lesson Planner"), your support e-mail and the developer contact. Under **Authorized domains**, add `vercel.app` if Google accepts it (it may not, because `vercel.app` is a public suffix; then leave it empty).
3. **Audience:** choose **External**. The app asks only for the basic scopes (`openid`, `email`, `profile`), which are non-sensitive. Choose **Publish app → In production**, so the teacher sees no "Testing" warning. If Google asks for verification, check the **Verification Center**. Without brand verification, the consent screen may show the host name instead of the app name, but sign-in still works.
4. **Data access:** keep only `openid`, `.../auth/userinfo.email` and `.../auth/userinfo.profile`.
5. **Clients → Create client → Web application**:
   - **Authorized JavaScript origins:** `https://lesson-planner-lac.vercel.app`
   - **Authorized redirect URIs:** `https://ep-blue-leaf-b1tc3hq3.neonauth.c-5.eu-central-1.aws.neon.tech/neondb/auth/callback/google`

   Copy the redirect URI from Neon's dialog in step 6 rather than from here, in case it differs.

6. Copy the Client ID and Client secret. In the **Neon Console**, open the project "Lesson Planner", branch **production** → **Settings → Auth → OAuth providers → Google → ⋮ → Configure**, paste both values, and choose **Update**. The "Shared credentials" badge disappears.
7. Tell me "done". I check `get_neon_auth_config` (read only): `type` must no longer be `shared`. Then you sign in on production once and I record the result. Preview branches keep Neon's shared credentials; that is acceptable, because only you use previews.

## Decisions this plan records (batch 6.0, in the context files)

| Decision                                                                                                                                                                                                                                                                                                                                                              | File                                          |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| Server-first replaces local-first when signed in. With no auth URL (the GitHub Pages build), the app is unchanged (local mode). With sign-in available and signed out: local data present → local mode, as today, until she signs in and the move runs; no local data → **a sign-in screen only** (owner, 2026-11-15).                                                | storage-data-contract.md, state-management.md |
| Google sign-in uses our own OAuth client on `production`, replacing 5.5's shared credentials. Previews keep the shared ones.                                                                                                                                                                                                                                          | security-auth.md                              |
| Merging: when CI is green I merge the PR myself, through the PR-activity subscription. GitHub auto-merge stays off: `main` has no required checks, so GitHub would merge at once, and CLAUDE.md forbids it.                                                                                                                                                           | deployment.md                                 |
| Old 6.1 is dropped: no group ids, no `groupLessonPlannerSchemaVersion` key, no `groupLessonPlannerSync` key. The version lives on the server row (`schema_version = 1`), and the backup envelope stays at 1. This resolves T.10 questions 1–5 by removing their premise.                                                                                              | storage-data-contract.md                      |
| After a verified upload, the client removes every planner key on its origin: the 3 data keys, `groupLessonPlannerLastBackup`, and every `.pre-import.*`, `.pre-v*.*` and `.corrupt.backup` copy. Keys of other owners (Neon Auth) stay.                                                                                                                               | storage-data-contract.md                      |
| Remote mode loads before the first paint (a gate). This supersedes "hydration is an action, not a gate".                                                                                                                                                                                                                                                              | state-management.md                           |
| The entry verifies the JWT with `jose` (`createRemoteJWKSet`, `algorithms: ['EdDSA']`, issuer and audience = `new URL(NEON_AUTH_BASE_URL).origin`). `user_id` = `sub`. The allowlist is checked on `email` on every request and fails closed.                                                                                                                         | security-auth.md, backend.md                  |
| Validation is written inside the entry; `shared/` is not created (lesson 31). A parity test runs the app's fixtures through both validators.                                                                                                                                                                                                                          | backend.md                                    |
| Body limit is 256 KB. There is no rate limit in code: only allowlisted people get past the first check, and Hobby has no shared state for a counter. 6.6 re-checks this.                                                                                                                                                                                              | security-auth.md                              |
| Conflicts: `PUT` carries `baseUpdatedAt`. A mismatch is a 409 with the server copy; a person chooses, and nothing is merged automatically.                                                                                                                                                                                                                            | storage-data-contract.md                      |
| The old origin (GitHub Pages) keeps its copy as the rollback until 4.4. At the end of the window, 4.4 adds "Remove my data from this old site" to the moved banner.                                                                                                                                                                                                   | deployment.md, p4-04                          |
| Phase T gate: the owner moves Phase 6 ahead of T.4–T.9 (2026-11-15). These stay open and run in parallel. T.10 is absorbed into 6.0.                                                                                                                                                                                                                                  | plan hub                                      |
| Product risks R3, R4, R6 and new **R8** ("moving her data loses or doubles it, or deletes the local copy before the server copy is confirmed") are rated **high** by the owner (likelihood 2 or 3 × impact 3, 2026-11-15): 3-value BVA, all transitions, a fault-seeding table, and a person checks on production.                                                    | testing.md §1.8                               |
| Database migrations: test on a temporary branch of `production` (Neon MCP `prepare_database_migration`), then apply to `production` (`complete_database_migration`) **before** the batch that needs the tables merges. Previews inherit the tables. This resolves backend.md's TBD on preview branches: one branch per preview, made by the integration.              | backend.md, deployment.md                     |
| e2e sessions: `scripts/serve.mjs` (never deployed) makes a throwaway Ed25519 key per process. It serves `/__neon-auth/.well-known/jwks.json` and a local-only `POST /__neon-auth/__test/mint`. The Playwright webServer sets `ALLOWED_EMAILS=planner-e2e@example.test`. Each test mints a token with a **unique `sub`**, so parallel workers never share server rows. | testing.md §2.9                               |

## Global constraints

- Plain B2 English in docs. TypeScript strict, no `any`, `cx()` for classes, kebab-case files.
- `api/[...all].ts` imports only published npm packages. `api/deployed-entry.test.ts` and `api/one-function.test.ts` stay green (one function).
- The 7 frozen testids stay. New testids are added in the same commit as `testid-contract.spec.ts` and testing.md §2.2.
- Button labels the teacher's steps quote stay unchanged: **Save Backup**, **Load Backup**, **Sign in with Google**, **Edit Template**.
- Every batch page starts from `docs/plan/batch-template.md`, with all sections filled.
- Merge only on green CI. Never auto-merge. Run all three typechecks locally. Stop any `npm run serve` before running the suite.
- MCP writes (Neon migrations, Vercel env) need the owner's yes in the chat.
- Remote mode writes **no** planner key to localStorage, ever (an e2e check in 6.2).

## Review focus (failure modes no task names directly; each has its test in the owning task)

1. **The token expires mid-session (15 min).** A 401 on `PUT` → get a fresh token once and retry → then the sign-in prompt. The edit is kept (6.2, `remote-save.spec.ts`).
2. **Two tabs or two devices.** The second save gets a 409 → the dialog names both sides, and nothing is lost silently (6.2).
3. **The tab closes during the debounce or a retry.** The `beforeunload` warning fires (6.2).
4. **The upload stops halfway** (data saved, template failed). The local copy stays. The next sign-in shows the choose dialog, not a silent overwrite (6.3).
5. **The session ends while she is working** (the token expires or she signs out in another tab). The next save gets a 401, and the refresh fails. The edit stays on screen with "Sign in to save". After she signs in again, the save goes through; the app does not drop to the sign-in screen with unsaved edits (6.2/6.3).

---

## Batch 6.0 — Record server-first and rewrite the Phase 6 pages (docs only)

**Files:** the context files above; `docs/plan/README.md` (new section "What changed on 2026-11-15", new merge-order rows, Phase 6 gate); replace `p6-01…p6-05` with new pages `p6-00`…`p6-06` on the template (old pages stay in git history, links updated); `p4-03-cutover-to-vercel.md` (new teacher steps, see 4.3 below); `p4-04-retire-github-pages.md` (old-site cleanup task); `pt-10-…md` (marked "absorbed into 6.0", each finding resolved or moved); `def-registry.md` (DEF-029 and DEF-030 routed to 6.3 for remote mode); testing.md §1.8 (R8) and §2.9 (the e2e session rule); `e2e/features/testid-contract.spec.ts` comment "8" → "7" (T.10 item 9, test code).

- [ ] Write the decisions table into the named files. Mark superseded rules **Superseded on 2026-11-15** and keep them for the history, as the files already do.
- [ ] Each new batch page lists its test conditions (level, type, technique, coverage items) as given below.
- [ ] TDD log: **Exception: docs only.** Run a link check of the whole repository (no broken relative links), then `format:check`.
- [ ] PR → green → merge.

## Batch 6.1 — Documents API

**Files:** Modify `db/schema.ts`, generate `db/migrations/0000_*.sql` (`npm run db:generate`), modify `api/[...all].ts`, `package.json` (+`jose`), `scripts/serve.mjs`, `playwright.config.ts` (webServer env), `.env.example`. Tests: `api/documents.test.ts`, `api/validation-parity.test.ts`, `e2e/features/api-documents.spec.ts`, `e2e/ui/support/session-token.ts`.

**Interfaces (produces):**

- Tables: `documents(user_id text, key text check in ('data','settings','template'), body jsonb null, schema_version int not null, updated_at timestamptz not null, primary key (user_id, key))`. `document_versions(id bigserial pk, user_id, key, body jsonb, schema_version, updated_at, saved_at timestamptz default now())` with an index on `(user_id, key, saved_at desc)`. The entry queries with drizzle `sql` templates only. It does not import the schema, because of lesson 31; the PGlite tests run the real migration, so drift fails a test.
- `GET /api/documents` → `200 {documents: {data|settings|template: {body, schemaVersion, updatedAt} | null}}`.
- `PUT /api/documents/:key` with body `{body, schemaVersion: 1, baseUpdatedAt: string | null}`:
  - success → `200 {updatedAt}`, after copying the old row into `document_versions` and pruning it to 50 (in one transaction);
  - stale or null base while a row exists → `409 {document}`;
  - unknown key, bad shape or `schemaVersion ≠ 1` → `400 {error}`;
  - more than 262 144 bytes → `413`;
  - no or invalid token → `401`; not allowlisted → `403`.
- Exported for tests: `verifyUserToken(token: string, baseUrl: string): Promise<{sub: string; email: string} | null>`, `validateDocument(key: DocumentKey, body: unknown): boolean`, `type DocumentKey = "data" | "settings" | "template"`.
- `scripts/serve.mjs`: throwaway Ed25519 key, JWKS route, `POST /__neon-auth/__test/mint {sub, email}` → `{token}`. `e2e/ui/support/session-token.ts`: `mintToken(request, {sub?, email?}): Promise<string>`, with a unique `sub` per call by default.

**Test conditions:**

| ID  | Condition               | Level                 | Technique                                 | Coverage items                                                                                                                                                                                          |
| --- | ----------------------- | --------------------- | ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| C1  | Token check             | component integration | decision table                            | valid; expired; wrong `iss`; wrong `aud`; wrong alg; unknown `kid`; bad signature; missing header (8 rules)                                                                                             |
| C2  | Allowlist per request   | component integration | equivalence partitioning                  | listed; listed with other case or spaces; not listed; list empty → 403                                                                                                                                  |
| C3  | Isolation (RP-09 AC 21) | component integration | CRUD                                      | user B cannot read, overwrite or version user A's rows (CRUD matrix cells)                                                                                                                              |
| C4  | Optimistic concurrency  | component integration | state transition                          | no row + null base → 200; row + same base → 200; row + stale base → 409 with copy; row + null base → 409                                                                                                |
| C5  | Validation              | component integration | equivalence partitioning + error guessing | one invalid value per case: non-array data, group with no name, price not a number, date not `YYYY-MM-DD`, settings with no currency, template not a string or null, unknown key, schemaVersion 0 and 2 |
| C6  | Version cap             | component integration | 3-value BVA                               | 49, 50, 51 previous versions → keeps 50                                                                                                                                                                 |
| C7  | Body limit              | component integration | 3-value BVA                               | 262 143, 262 144, 262 145 bytes                                                                                                                                                                         |
| C8  | Validation parity       | component             | checklist                                 | each `e2e/fixtures/storage/*.json` is accepted by both validators; each C5 invalid case is refused by the entry                                                                                         |
| C9  | Over HTTP               | system                | scenario-based                            | mint → PUT → GET returns the same body; no token → 401                                                                                                                                                  |

- [ ] Red: write the tests above, plus a stub entry where the routes answer 501 and `verifyUserToken` throws "not implemented". Run `npm run test:unit -- api/documents.test.ts` → it fails on its assertions. Commit `Red: documents API …`.
- [ ] Green: implement the routes. Generate the migration. Add the dev-server key/JWKS/mint and the `ALLOWED_EMAILS` env. Run `npm run test:unit`, `npm run test:e2e`, and the three typechecks. Commit `Green: …`.
- [ ] Fault seeding (high risk): drop `WHERE user_id = …` from GET; skip the `aud` check; prune to 51. Record which tests fail.
- [ ] Wire the `pg` pool with `attachDatabasePool` from `@vercel/functions`. This is a published package; add it as a runtime dependency, and `deployed-entry.test.ts` must still resolve every import.
- [ ] **Before merge, with the owner's yes in chat (MCP write):** run `prepare_database_migration` with the generated SQL on a temporary branch of `production`, then `describe_table_schema` for both tables. On success, run `complete_database_migration` to apply it to `production`. Record both operation ids. The tables stay empty and unread until 6.2.
- [ ] After merge, on a preview (`web_fetch_vercel_url`): `GET /api/documents` without a token → 401, and `/api/health` → `db: ok`. This is a system integration test, recorded on the page.
- [ ] PR → green → merge.

## Batch 6.2 — Remote mode in the store

**Files:** Create `app/src/documents-api.ts`, `app/src/remote-sync.ts`, `app/src/RemoteGate.tsx`, `app/src/SyncIndicator.tsx` (+ module CSS), `app/src/ConflictDialog.tsx`. Modify `app/src/auth-client.ts`, `app/src/store.ts`, `app/src/StoreProvider.tsx`, `app/src/main.tsx`, `app/src/App.tsx`, `app/src/AccountView.tsx` (text: "Your planner is saved in your account"), `app/src/route.ts` and `app/src/types.ts` (the stale "Phase 4" comments, T.10 item 8). Tests: `app/src/remote-sync.test.ts`, `app/src/store.test.ts`, `app/src/documents-api.test.ts`, `e2e/features/remote-save.spec.ts`, `e2e/features/remote-load.spec.ts`; `e2e/ui/support/sign-in.ts` (`stubSession` returns `session.token` from `mintToken`); `e2e/ui/fixtures/test.ts` (new option `serverState`, seeded through the API).

**Interfaces:**

- `auth-client.ts`: `getAccessToken(): Promise<string | null>` (`client.getSession()` → `data?.session.token ?? null`).
- `documents-api.ts`:
  - `fetchDocuments(token): Promise<ServerDocuments>`;
  - `putDocument(token, key, body, baseUpdatedAt): Promise<{kind: "saved"; updatedAt} | {kind: "conflict"; document: RemoteDocument}>`;
  - other failures throw `ApiError {status: number}`;
  - `type RemoteDocument = {body: unknown; schemaVersion: number; updatedAt: string}`, `type ServerDocuments = Record<DocumentKey, RemoteDocument | null>`.
- `remote-sync.ts` (pure):
  - `documentsOf(state): Record<DocumentKey, unknown>`;
  - `changedKeys(current, lastSaved): DocumentKey[]` (compares serialized strings);
  - `retryDelayMs(attempt: number): number` → 1000, 2000, 5000, 10000, then 30000 for every later attempt;
  - `loadedFromServer(docs: ServerDocuments): LoadedData`.
- `store.ts`: `PlannerState.sync: {status: "off" | "saving" | "saved" | "retrying" | "conflict"; savedAt: string | null; conflict: {key: DocumentKey; document: RemoteDocument} | null}`. New actions: `remote/saving`, `remote/saved {at}`, `remote/failed`, `remote/conflict {key, document}`, `remote/resolved`. `pendingReducer` stays exhaustive.
- `StoreProvider` gets `persistence: {kind: "local"} | {kind: "remote"; getToken: () => Promise<string | null>; initial: ServerDocuments}`:
  - local → today's subscriber, unchanged;
  - remote → no localStorage write. A 1 s debounce PUTs `changedKeys`, retries with `retryDelayMs` and on the `online` event, and adds a `beforeunload` guard while the status is not `saved`/`off` or a debounce is pending;
  - a 401 → one fresh token and one retry, then `retrying` plus the sign-in prompt.
- `RemoteGate`: when signed in, shows "Loading your planner…" until `fetchDocuments` answers, then mounts `StoreProvider` in remote mode. If loading fails, it shows an error with **Try again**. In 6.2 it takes the server data as it is; the local-data decision arrives in 6.3.
- `SyncIndicator` (`#syncIndicator`): "Saving…" / "Saved HH:MM" / "Not saved — retrying" / "Changed on another device". Shown only in remote mode. The "Last backup" indicator is hidden in remote mode.
- `ConflictDialog`: names both sides (counts and time), with **Keep this screen** (PUT with the server's `updatedAt` as base) or **Use the saved version** (`backup/restore` from the server copy).

**Test conditions:**

| ID  | Condition                                            | Level               | Technique                         | Coverage items                                                                                |
| --- | ---------------------------------------------------- | ------------------- | --------------------------------- | --------------------------------------------------------------------------------------------- |
| C1  | `retryDelayMs`                                       | component           | 3-value BVA                       | attempts 0, 1, 3, 4, 5, 100                                                                   |
| C2  | `changedKeys`                                        | component           | decision table                    | none, one, all three changed; template null ↔ string                                          |
| C3  | Sync status machine                                  | component (reducer) | state transition, all transitions | off→saving→saved, saving→retrying→saving, saving→conflict→resolved, plus invalid ones ignored |
| C4  | A wiped profile restores by signing in (RP-09 AC 18) | system              | scenario-based                    | server seeded, local empty → groups shown                                                     |
| C5  | Remote mode never writes localStorage                | system              | checklist                         | after an add, an edit, a template save and Clear All → no planner key                         |
| C6  | Offline keeps the edit (AC 19)                       | system              | state transition                  | `setOffline(true)` → "Not saved — retrying", no advance; online → "Saved"                     |
| C7  | Review focus 1–3                                     | system              | error guessing                    | 401 then success; 409 dialog; `beforeunload` dialog fires                                     |
| C8  | Signed out is unchanged                              | system              | regression                        | the full existing suite, signed out                                                           |

- [ ] Red: unit tests + e2e specs, with stubs for the new modules (throwing "not implemented"). Commit `Red: …`. Log the command, e.g. `npm run test:unit -- app/src/remote-sync.test.ts`.
- [ ] Green: implement. Update `sign-in.spec.ts` for the remote empty state (regression). Commit `Green: …`.
- [ ] Record on state-management.md whether trigger 2 fired (needs middleware?); expected answer: no.
- [ ] Fault seeding: indicator advances before the server answers; the debounce never flushes; the 401 retry loops forever.
- [ ] PR → green → merge.

## Batch 6.3 — Move local data into the account, then clean localStorage

**Files:** Create `app/src/migration.ts`, `app/src/MoveDataDialog.tsx`, `app/src/SignInScreen.tsx` (+ CSS module). Modify `app/src/storage.ts` (`clearLocalPlannerData`, `readLocalSnapshot`), `app/src/RemoteGate.tsx`, `app/src/App.tsx` (import, CSV import and Clear All in remote mode). Tests: `app/src/migration.test.ts`, `app/src/storage.test.ts`, `e2e/features/move-local-data.spec.ts`, `e2e/features/remote-import.spec.ts`, `e2e/features/sign-in-screen.spec.ts`.

**The start decision, before anything renders** (`app/src/start-mode.ts`, pure): `startMode({authAvailable, signedIn, isPending, localIsEmpty}): "local" | "sign-in" | "loading" | "remote"`, a decision table.

- No auth URL → local.
- Session still pending → loading.
- Signed in → remote (through `RemoteGate`, which then runs `decideStart`).
- Signed out, local data present → local.
- Signed out, no local data → sign-in.

`SignInScreen` (`data-testid="sign-in-screen"`, a new testid, added to the contract) shows the app name, one line ("Sign in to open your planner") and **Sign in with Google**.

**Regression cost, taken in this batch:** the serve build has an auth URL, so every signed-out spec that starts with an empty planner now meets the sign-in screen.

- The fixture changes: when `signedIn` is true, `plannerState` seeds the **server** (through the minted token), not localStorage.
- Specs that start empty switch to `signedIn: true`.
- Specs about the local contract (`storage-contract`, `storage-guards`, `backup-round-trip`, the CSV specs and `moved-banner`) keep a seeded localStorage, so they still run in local mode.
- The pixel baselines that start empty are re-rendered through `baselines.yml`.
- List each spec that changes on the page (impact analysis).

**Interfaces:**

- `migration.ts`:
  - `type LocalSnapshot = LoadedData & {isEmpty: boolean}`; empty means no groups **and** template null;
  - `decideStart(local: LocalSnapshot, server: ServerDocuments): "use-server" | "upload" | "choose" | "clear-local"`. `clear-local` is for both sides equal by `fingerprintOf`;
  - `uploadAndVerify(local, getToken): Promise<{ok: true} | {ok: false; error: string}>` PUTs all three, GETs them back, and compares `fingerprintOf` (from `backup.ts`) with the local data. It clears nothing.
- `storage.ts`: `clearLocalPlannerData(): WriteResult` removes the keys listed in the decisions table and nothing else. `readLocalSnapshot(): LocalSnapshot`.
- `MoveDataDialog`:
  - **upload**: shows the counts from `countsLine`, with **Move to my account** and **Download a backup first**;
  - **choose**: shows both sides' counts, with **Keep my account's data** / **Replace with this browser's data**, each with a backup link first.
- Remote-mode import: Load Backup and Load CSV confirm "This replaces the planner in your account". Undo keeps the previous state **in memory** for the session, not in localStorage. This fixes DEF-029 in remote mode (undo works on an empty planner) and removes DEF-030's cause there. Local mode is unchanged; the DEF rows say so.

**Test conditions:**

| ID  | Condition                    | Level              | Technique                         | Coverage items                                                                                                    |
| --- | ---------------------------- | ------------------ | --------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| C1  | `decideStart`                | component          | decision table                    | local empty/non-empty × server empty/non-empty × equal/different (5 feasible rules)                               |
| C2  | `clearLocalPlannerData`      | component          | equivalence partitioning          | each planner key class removed; a foreign key kept; prefixed staging keys handled                                 |
| C3  | Upload happy path            | system             | scenario-based                    | dialog → move → server holds the data → localStorage holds no planner key                                         |
| C4  | Clear only after verify (R8) | system + component | error guessing + fault seeding    | PUT fails; GET read-back differs; template PUT fails after data PUT → local untouched, message shown              |
| C5  | Both sides have data         | system             | scenario-based                    | both choices; backup download offered first                                                                       |
| C6  | Import in remote mode        | system             | scenario-based                    | JSON and CSV import go to the server; undo restores, on an empty and a non-empty planner                          |
| C7  | Teacher's cutover path       | system             | scenario-based                    | signed in, empty account, Load Backup file → server holds her counts (the 4.3 steps as a spec)                    |
| C8  | `startMode`                  | component          | decision table                    | the 5 rules above, plus pending with local data                                                                   |
| C9  | Sign-in screen               | system             | state transition, all transitions | signed out + empty → screen; sign in → remote; sign out → screen; signed out + local data → local mode, no screen |

- [ ] Red → Green as above. Fault seeding table: clear before verify; compare only the group count; skip the template in the read-back.
- [ ] DEF-029 and DEF-030 rows: record "fixed in remote mode in 6.3; local mode retires with Pages in 4.4" (confirmation tests lose `test.fixme` where they exist).
- [ ] PR → green → merge.

## Batch 6.4 — The Backup menu

**Files:** Modify `app/src/Toolbar.tsx` (+ CSS module), `e2e/ui/pages/PlannerPage.ts` (its `saveCsv`, `loadCsv`, `saveBackup`, `loadBackup` open the menu first, so specs stay unchanged). Tests: `e2e/features/backup-menu.spec.ts`; `a11y.spec.ts` gains the open menu.

- A disclosure button **Backup ▾** (`#backupMenuBtn`, `aria-expanded`, `aria-controls`). It reveals the four existing buttons with their ids and labels unchanged: Save CSV, Load CSV, Save Backup, Load Backup. Esc and an outside click close it, and focus returns to the button.
- Test conditions: C1 state transition (closed→open→closed by click, Esc, outside, action, all transitions); C2 checklist (keyboard, focus return, axe on the open menu); C3 regression (the CSV and backup specs through the page objects).
- [ ] Red → Green. Re-render pixel baselines with the `baselines.yml` workflow (manual dispatch), then commit them.
- [ ] PR → green → merge.

## Batch 6.5 — Recovery drills and erasure (old 6.4, re-pointed)

- **Delete my account and data** on the account view, behind a confirmation that names what goes. `DELETE /api/documents` removes the documents and versions rows for `sub`; the Neon Auth user is then deleted through the client SDK. Check the `@neondatabase/auth` method in Neon docs first; if none exists, the owner deletes the user with `delete_auth_user` and the page records that.
- Drills on test data, recorded with date and result:
  - A: sign in on a wiped profile;
  - B: JSON import into the account;
  - C1: restore from a `document_versions` row (a developer SQL runbook in backend.md);
  - C2: Neon restore window on a branch;
  - erasure.
- Retention stays `TBD` with its owner (the accountant). Neon's 90-day inactivity question goes to the owner.
- Tests: an erasure route in `api/documents.test.ts` (CRUD delete cells, isolation) and `e2e/features/account-erasure.spec.ts`.

## Batch 6.6 — Data-layer security check and close-out (old 6.5)

- Re-check rows 13–17 and 20–22 of the 5.4 checklist on production:
  - every documents query is scoped by `sub` (read the code, then run the two-user test with two test tokens on a preview);
  - the 256 KB limit is observed;
  - the version cap holds;
  - the no-rate-limit decision is re-read.
- `npm audit`, Dependabot, `@neondatabase/auth` and `jose` at their latest patch.
- No `TBD` without a date and owner; CLAUDE.md description, test counts and phase line; hub gates ticked.

## Batch 4.3 — Cutover (rewritten in 6.0, run after 6.6; owner and teacher)

New teacher steps, still six lines, button names in English:

1. Old site → Backup → **Save Backup**.
2. New site → **Sign in with Google**. Google's screen says "neon.tech"; that is expected.
3. Backup → **Load Backup** → the file.
4. Check the **File** line, then confirm.
5. Check the group count and one lesson count.
6. **Edit Template** → her payment text is there.

The owner sets `MOVED_TO`, a Ukrainian speaker reviews the text, and her first real sign-in is the system integration check (5.4 row 17). The old site stays the rollback until 4.4.

## Merge order

Step 0 → 6.0 → {6.1 (Neon migration on production before merge) ∥ 6.4} → 6.2 → 6.3 → 6.5 → 6.6 (+ owner: own Google client) → **4.3** (teacher) → 4.4 (window end; old-site cleanup button). T.4–T.9 may merge in parallel at any time. Every merge deploys, but the teacher is unaffected until 4.3: the Pages build has no `VITE_NEON_AUTH_URL`, so it stays in local mode.

## Execution and launch

### Sessions, models and effort (owner, 2026-11-15: "split work into subsessions")

**This session is the orchestrator.**

- It does Step 0 and every MCP write (Neon migrations, the cloud environment, Vercel), each with your yes in chat.
- It starts one child session per batch with `create_session`, on the `lesson-planner` environment, and passes the batch page and this plan's section as the prompt.
- It watches each PR, merges on green CI, and starts the next child.

**Child sessions do not do MCP writes and do not merge.** Each one:

- follows superpowers:executing-plans and the TDD skill;
- pushes to its own branch (`outcome_branch`, listed below — your approval of this plan is the permission to push there);
- opens the PR;
- ends its last message with the PR link and the TDD log.

A fresh **review session** checks each code PR before merge, using `code-review` at the level shown.

| Batch                                                                                   | Branch                           | Model                            | Effort | Why this model and effort                                             | Review session                                           |
| --------------------------------------------------------------------------------------- | -------------------------------- | -------------------------------- | ------ | --------------------------------------------------------------------- | -------------------------------------------------------- |
| Step 0 — environment, Vercel access, baseline suite                                     | (none)                           | this session                     | —      | Needs your approvals in this chat                                     | —                                                        |
| 6.0 — record decisions, rewrite Phase 6 pages (docs only)                               | `claude/p6-00-server-first-plan` | `claude-sonnet-5-5`              | medium | Careful B2 writing across many files; no code                         | `claude-sonnet-5-5`, medium: facts and links             |
| 6.1 — documents API (JWT, allowlist, isolation, versions)                               | `claude/p6-01-documents-api`     | `claude-opus-5-5`                | high   | Security code: R6 high, fault seeding                                 | `claude-opus-5-5`, high                                  |
| 6.4 — Backup menu (**parallel with 6.1**: it touches only the toolbar and page objects) | `claude/p6-04-backup-menu`       | `claude-sonnet-5-5`              | medium | Small UI change with an accessibility checklist                       | `claude-sonnet-5-5`, medium                              |
| 6.2 — remote mode in the store                                                          | `claude/p6-02-remote-store`      | `claude-opus-5-5`                | high   | Store state machine, retries and conflicts across interfaces          | `claude-opus-5-5`, high                                  |
| 6.3 — the move, localStorage clean-up, sign-in screen, spec regression                  | `claude/p6-03-move-local-data`   | `claude-opus-5-5`                | xhigh  | R8: the one step that can delete her data, plus the widest regression | `claude-opus-5-5`, xhigh                                 |
| 6.5 — recovery drills, erasure                                                          | `claude/p6-05-recovery-erasure`  | `claude-sonnet-5-5`              | high   | One delete route and runbooks; the drills follow written procedures   | `claude-opus-5-5`, high: erasure must not cross accounts |
| 6.6 — data-layer security check, close-out                                              | `claude/p6-06-security-closeout` | `claude-opus-5-5`                | high   | Reads the live system against the checklist                           | — (it is the review)                                     |
| 4.3 — cutover                                                                           | —                                | this session + you + the teacher | —      | Owner and teacher actions                                             | —                                                        |

**Rules for children.**

- Each child starts from a fresh clone of `main`, after the batch it depends on has merged. 6.4 rebases on `main` if 6.1 merges first.
- A child that is blocked (a failing baseline, an unclear page, a needed MCP write) stops and writes what it needs as its last message. The orchestrator reads it with `list_events` and asks you.
- The orchestrator checks `get_session` for each child: `status_bucket` and `last_served_model`. A model fallback is reported to you, not hidden.

- **Method inside each child:** native (superpowers:executing-plans), because each batch is one tight interface chain. Cross-batch interfaces are fixed in this plan's Interfaces blocks, so a child needs only its own section.
- **Workflow per batch:** the child works on its branch → batch page → Red/Green commits → push → PR into `main` (one batch per PR, with the template's headings). The orchestrator runs `subscribe_pr_activity` → review session → when `checks` and `tdd-evidence` are green and the review has no unresolved finding, **the orchestrator merges (squash)**. This is the owner's "auto merge when CI passed", done without GitHub auto-merge. A red check gets fixed on the branch, never merged → restart the branch from `main` for the next batch.
- **Step 0, before 6.0 (all prompt you):**
  - create the cloud environment;
  - approve Vercel team access;
  - then `npm ci` and the full suite once on `main`, as the baseline. Any failure there is reported before work starts.
- **I stop and ask the owner for:** the Neon migration writes (6.1), any Vercel env change, the Google OAuth steps, and everything in 4.3.
- **Launch:** already scheduled. The one-time message `trig_01A5ocTn94D3VB2pfSVHWiwM` fires into this session at **2026-11-15 22:26 UTC** ("hourly limits restored — start Step 0"). Nothing runs before then. If a usage limit stops work mid-batch, I schedule another resume 60 minutes later from the last pushed commit.

## Verification

- Per batch: `npm run format:check && npm run lint && npm run typecheck && npm run typecheck:app && npm run typecheck:api && npm run check:pii && npm run test:unit && npm run test:e2e`, with every server from `npm run serve` stopped first. Then CI `checks` and `tdd-evidence` green.
- End to end, locally: `npm run serve`, then the `move-local-data`, `remote-save`, `remote-load` and `remote-import` specs green at `--repeat-each=3`.
- On a preview and production (by a person, recorded on the pages):
  - 401 without a token;
  - a real Google sign-in;
  - an edit appears in `documents` (read with the Neon MCP `run_sql`, read-only);
  - a wiped profile restores by signing in;
  - after a move, the DevTools Application tab shows no planner key.
- Phase 6 gate (rewritten in 6.0):
  - RP-09 AC 18, 19 and 21 are green specs;
  - the remote-mode no-localStorage check is green;
  - the drills are recorded;
  - 4.3 is confirmed by the teacher.
