# Batch 6.5 — Recovery drills and erasure

Phase 6 · [Plan home](README.md) · Prev: [6.3](p6-03-move-local-data.md) · Next: [6.6](p6-06-security-closeout.md)

**Merged** on 2026-12-07 in #96 (`cf6a30d`). Shortened on 2026-12-09; the
full page is `39106ad:docs/plan/p6-05-recovery-erasure.md`.

## Goal

The teacher can delete her account and all her data from the account view, and
each recovery path has been practised once on test data, with the date and the
result recorded.

## What landed

- `DELETE /api/documents` removes the caller's documents and versions and
  returns the counts. There is still no per-key delete (`404`).
- **Delete my account and data** on the account view, behind a confirmation
  that names what goes, with the backup button focused first. The sequence is:
  rows, then the Neon Auth user (`deleteUser` in the SDK, the software development kit), then sign-out. A
  failed row delete stops everything; a refused user is told, not hidden.
- `db/runbooks/restore-document-version.sql`, the developer runbook for
  restoring from `document_versions`, tested by `api/restore-runbook.test.ts`.
- **Drills:** A (sign in on a wiped profile), B (JSON import into the account)
  and erasure passed on the local build on 2026-11-30. C1 (restore one version)
  and C2 (Neon point-in-time restore on a branch) passed on Neon drill branches
  on 2026-12-07, with the owner's yes; `production` then held 0 documents and
  got no writes. Both drill branches were deleted at 21:26 UTC.
- Two archived Neon preview branches were deleted first (owner's approval),
  because the Free plan allows 10 branches.
- Counts (2026-12-07, maintainer's Mac): `test:unit` 829, `test:e2e` 299 (292
  pass; 7 known pixel failures). Coverage 42 / 42. Fault seeding: 11 defects,
  all caught.
- Test conditions: C1 `DELETE /api/documents`, C2 erasure isolation, C3 delete
  my account and data, C4 drill A, C5 drill B, C6 drill C1, C7 drill C2, C8
  drill erasure, C9 the erase sequence, C10 `deleteAllDocuments`, C11 the
  restore runbook.

## Decisions

- Erasure, the runbook and the drills:
  [backend.md](../../.claude/context/backend.md), "Built in batch 6.5".
  Retention stays `TBD` in
  [security-auth.md](../../.claude/context/security-auth.md).

## Defects and lessons

- Findings, not fixed: a token outlives the erasure by up to 15 minutes (no
  revocation list; backend.md); erasure does not reach Neon's restore window or
  branches made from `production`; erasure does not clear this browser, and a
  second open tab can write rows back for the erased account (never for another
  account).
- Commit `39c6ff7` has no Red commit: a process error, proven afterwards by a
  seeded fault.
- No lesson cites this batch.

## TDD log

| Step  | Commit    | Command                                                                                            | Result                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ----- | --------- | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Red   | `48c3e04` | `npx vitest run api/documents.test.ts app/src/documents-api.test.ts app/src/erase-account.test.ts` | fails with: `AssertionError: expected 404 to be 200` (also `… to be 401`, `… 403`, `… 500`) — 20 of 97 tests fail: 12 route cells (`DELETE /api/documents` is a 404), and 8 that call the stubs (`Error: not implemented`). The 77 that pass include the 53 old cells; one new cell (an answer without counts must be an error) passes at Red because the stub always rejects.                                            |
| Green | `b054af4` | same command                                                                                       | passes: 97 of 97. The whole `test:unit` run passes: 823 of 823. One Red expectation was wrong (the "Neon user refused" cell forgot the `rows` call) and was corrected in the Green commit.                                                                                                                                                                                                                                |
| Red   | `742a51d` | `npx vitest run api/restore-runbook.test.ts`                                                       | fails with: `Error: ENOENT: no such file or directory` — the file `db/runbooks/restore-document-version.sql` is missing, so the suite does not load                                                                                                                                                                                                                                                                       |
| Green | `5c9e118` | same command                                                                                       | passes: 4 of 4. The whole `test:unit` run passes: 827 of 827                                                                                                                                                                                                                                                                                                                                                              |
| Red   | `888ca5a` | `npx vitest run app/src/auth-client.test.ts`                                                       | fails with: `AssertionError: promise resolved "undefined" instead of rejecting` — review M1: `signOut` ignored the `{ error }` the auth client returns. 1 of 2 tests fails; the "no error" test passes at Red, as it should                                                                                                                                                                                               |
| Green | `559d605` | same command                                                                                       | passes: 2 of 2. `typecheck:app` and `lint` exit 0                                                                                                                                                                                                                                                                                                                                                                         |
| Red   | `a608978` | `npx playwright test e2e/features/account-erasure.spec.ts`                                         | fails with: `Error: expect(locator).toBeAttached() failed` — review M4: the dialog had no `role="status"` region before the erasure started. 1 test fails, the other 10 pass                                                                                                                                                                                                                                              |
| Green | `d34f995` | same command                                                                                       | passes: 11 of 11                                                                                                                                                                                                                                                                                                                                                                                                          |
| Test  | `39c6ff7` | —                                                                                                  | **I1. No Red commit exists for this change.** The commit changed `deleteAuthUser` to count only `"User deleted"` and added its e2e cell in the same commit, so the cell never ran against the old code. This is a process error, not an exception from testing.md §1.5. History is not rewritten. The cell is proven after the fact (see Fault seeding, 2026-12-07): the fault made it fail, so it does detect the defect |
| Test  | `ee95a81` | —                                                                                                  | **M2.** Characterization test (testing.md §1.5): the runbook test now also counts `document_versions` rows. It passed at once, because the runbook already has the `exists` guard. Proven by a seeded fault (Fault seeding)                                                                                                                                                                                               |
| Test  | `87c2aad` | —                                                                                                  | **M3.** Characterization test (testing.md §1.5): the "server cannot delete" spec now also asserts that no sign-out request was sent. It passed at once. Proven by a seeded fault (Fault seeding)                                                                                                                                                                                                                          |

Seeded faults for the `Test` rows (2026-12-07): I1, `deleteAuthUser` returns
`ok: true` for any answer; M2, the runbook insert loses its `exists` guard; M3,
sign-out runs when the row delete fails. Each made its test fail.

## Open after the merge

- **Does `deleteUser` work on production?** After the first real erasure, the
  owner checks with `get_auth_user` that the user is gone, and if not, deletes
  it with `delete_auth_user` (an MCP, Model Context Protocol, write, with the owner's yes). Owner.
- Retention of her data: `TBD`; owner, through her accountant
  (security-auth.md).
- Neon's 90-day inactivity rule in the Frankfurt region, and whether a monthly
  keep-alive is needed: `TBD` (backend.md). Owner.
