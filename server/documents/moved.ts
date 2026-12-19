import { sql } from "drizzle-orm";

import type { DbExecutor } from "../db.ts";

/**
 * The old documents routes after the move (batch 8.6a; design, "Outdated open
 * tabs").
 *
 * Once `open` has moved an account's `data` document into the tables
 * (`planners.moved_at` is set), every old route of that account answers `410`
 * with this message. A tab that was opened before the move still shows the
 * old app; its save is refused and its text stays on the screen. The return
 * runbook (`db/runbooks/return-to-documents.sql`) clears `moved_at`, and the
 * old routes work again.
 *
 * **DEF-047: a document save at the moment of the move.** Three locks keep a
 * save from being left behind in the old document:
 *
 * 1. `open` reads the `data` row `for share`, so it waits for a save that
 *    already holds the row, and then reads the new body;
 * 2. a document save checks `moved_at` inside its own transaction, after it
 *    holds its row lock, with a plain `select` (read committed sees a move
 *    that committed while it waited);
 * 3. **an account with no `data` row has no row to lock**, and a transaction
 *    does not see the other's uncommitted insert. So `open` (when it moves) and
 *    every old route that writes take this user's advisory lock first
 *    (`moveLock`): the two wait for each other whether a row exists or not.
 *
 * Proven on a real Postgres with two connections by
 * `scripts/proofs/move-lock-proof.mts` (PGlite runs one transaction at a time).
 */

export const MOVED =
  "Your planner has moved to the new version of the app. Reload the page.";

/**
 * This user's move lock, held to the end of the transaction. The key is a
 * 64-bit hash of the user id, so two users share a lock only by a hash
 * collision, which costs a short wait and nothing else.
 */
export const moveLock = async (
  tx: DbExecutor,
  userId: string,
): Promise<void> => {
  await tx.execute(
    sql`select pg_advisory_xact_lock(hashtextextended(${`planner-move:${userId}`}, 0))`,
  );
};

/** Whether this user's planner has moved. A plain read: no lock. */
export const hasMoved = async (
  tx: DbExecutor,
  userId: string,
): Promise<boolean> => {
  const result = await tx.execute(
    sql`select moved_at is not null as moved
        from planners where user_id = ${userId}`,
  );
  // The same reading as `rowsOf` in `store.ts`, which imports this file.
  const [row] = (result as { rows: { moved: boolean }[] }).rows;
  return row?.moved === true;
};
