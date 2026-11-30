# Handoff: batch 6.5, review fix round

Written 2026-11-30 so a new session can finish the work after the usage limit
resets. Branch `claude/p6-05-recovery-erasure`, pull request #96, head
`76e6200` when this was written.

## Where the batch stands

- Built and pushed: `DELETE /api/documents`, the erase sequence, the account-view
  control and confirmation, the restore runbook file with its test, the drills
  A, B and erasure (local), the fault seeding, and the notes in backend.md and
  security-auth.md.
- Red and Green SHAs: `48c3e04` / `b054af4`, and `742a51d` / `5c9e118`.
- `39c6ff7` ("User deleted" check) has **no Red commit**. Fix item I1 below.
- The orchestrator merged `claude/p6-03-followups` as `76e6200`.
- Local results before that merge: `test:unit` 827 of 827; `test:e2e` 288 pass,
  10 known container failures (7 `visual-layout`, 3 `backup-round-trip`).
  `check-tdd-evidence` passed.
- Opus review: Spec OK, Quality "changes needed". Nothing below is done yet.

## The fix round (test first, then push)

- **I1, record.** Add a TDD log row in `docs/plan/p6-05-recovery-erasure.md` for
  `39c6ff7`. Say honestly it is a behaviour fix with no Red commit and why, or
  name the testing.md section 1.5 characterization exception with a seeded fault
  that proves the test. Do not rewrite history.
- **M1.** `app/src/auth-client.ts` `signOut()` ignores the `{ error }` the client
  returns, so a refused sign-out shows "You are signed out." Write a Red test,
  then check `error`.
- **M2.** `api/restore-runbook.test.ts`, the "changes nothing" test: also assert
  the version count is unchanged (removing the `exists` guard must fail).
- **M3.** `e2e/features/account-erasure.spec.ts`, the spec titled "she stays
  signed in": assert sign-out was not called.
- **M4.** `app/src/EraseAccountDialog.tsx`: put the `role="status"` region in the
  DOM before its text changes, and announce "deleting..." while busy.
- **M5.** Say honestly that erasure leaves this browser's unreadable keys and
  `.pre-import.*` snapshots, and that a second open tab can write data back for
  the erased account (never across accounts). In the account-view text, the
  batch page, or both.
- **M6.** Remove the stale comment "Nothing in the app calls it yet; batch 6.2
  does" in `api/[...all].ts` (near line 386).
- **M7.** In the 6.3 comment table above `decideStart`, "nothing stored, nothing
  unreadable" is slightly wrong (settings alone may be stored and the result is
  still `use-server`). Fix it in the comment and on the p6-03 page.

Then run: `format:check`, `lint`, the three typechecks, `check:pii`, `test:unit`,
the `account-erasure`, `move-local-data` and `a11y` e2e specs, and
`BASE_SHA=<origin/main> HEAD_SHA=$(git rev-parse HEAD) node scripts/check-tdd-evidence.mjs`.
Stop any `npm run serve` first. Merge, never rebase.

## Still open for the owner (not code)

- Drills C1 and C2 on Neon (writes, with the owner's yes).
- Check the Neon user is gone after the first real erasure; else `delete_auth_user`.
- Neon 90-day inactivity question; retention (accountant).

## How to start the new session

Open a fresh cloud session on this repository, check out
`claude/p6-05-recovery-erasure`, and send it this as **your own message**:

> Read docs/handoff/p6-05-fix-round.md and do the fix round on PR #96, test
> first. Push to claude/p6-05-recovery-erasure and report in under 150 words.
