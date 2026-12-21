import { sql } from "drizzle-orm";

import {
  documentDifference,
  fromDocument,
  refusalsOf,
  toDocument,
  withCurrencies,
} from "../../shared/planner/convert.ts";
import {
  DEFAULT_CURRENCY,
  type Group,
  type OpenRequest,
  type Planner,
} from "../../shared/planner/types.ts";
import type { Db, DbExecutor } from "../db.ts";
import { moveLock } from "../documents/moved.ts";
import { isRecord, validateDocument } from "../documents/validate.ts";
import { rowsOf } from "../documents/store.ts";
import { readPlanner } from "./store.ts";

/**
 * `open`: the first call moves the old `data` document into the tables; every
 * call answers the whole planner (batch 8.3; design, "Moving her data").
 *
 * **One transaction, and every refusal undoes all of it**, the `planners` row
 * included. The old documents are only read, never changed.
 *
 * **Two calls at once move once.** The `planners` row is the marker and the
 * lock: `insert … on conflict do nothing`, then `select … for update`. A second
 * transaction waits at the insert or the lock until the first ends, then sees
 * `moved_at` and moves nothing. Without the `moved_at` check a second move
 * would write every group again, because each move makes new ids. The same
 * pattern as `saveDocument` in `server/documents/store.ts`.
 *
 * **A document save at the moment of the move (DEF-047, batch 8.6).** The move
 * takes the user's move lock and reads the old documents `for share`, and an
 * old document save takes the same move lock and checks `moved_at` after its
 * row lock. So a save is either in the move or refused with `410`, never left
 * behind (`server/documents/moved.ts`).
 */

// The app recognises these words, so they live in `shared/` (batch 8.6b).
export { CLOSED, MOVE_FAILED } from "../../shared/planner/messages.ts";
import { MOVE_FAILED } from "../../shared/planner/messages.ts";

/** The moment of this transaction, to the millisecond, for every new row. */
const NOW = sql.raw("date_trunc('milliseconds', now())");

/**
 * The number a new planner starts at (batch 8.6c, DEF-059): random, from 1
 * to 2^30. After "Delete my account and data" the same user can start again,
 * and a tab may still hold the deleted planner. It says that planner's
 * number, and the new one must be another. The database cannot remember the
 * old number, because the deletion leaves nothing behind. The first move adds
 * one, and the column ends at 2^31 - 1, so the highest start still leaves
 * 2^30 - 2 replacements.
 */
const FIRST_NUMBER = sql.raw("1 + floor(random() * (1 << 30))::integer");

/** Thrown inside the transaction, so that it rolls back. */
class MoveRefused extends Error {
  constructor(readonly reasons: string[]) {
    super(MOVE_FAILED);
  }
}
class PlannerClosed extends Error {}

export type OpenOutcome =
  | { status: 200; planner: Planner }
  | { status: 422; reasons: string[] }
  | { status: 503 };

/**
 * The rule that refused a row, when the database refused one (SQLSTATE class
 * 23: a `check`, a key, a link), or `null`. Drizzle wraps the driver's error,
 * so the causes are followed. The conversion refuses everything a rule would
 * first; this is the guard that keeps a missed case a `422` and not a `500`.
 */
export const refusedRule = (error: unknown): string | null => {
  let current: unknown = error;
  for (let depth = 0; depth < 5 && isRecord(current); depth += 1) {
    const { code, constraint, message, cause } = current;
    if (typeof code === "string" && code.startsWith("23")) {
      if (typeof constraint === "string") return constraint;
      return typeof message === "string" ? message : code;
    }
    current = cause;
  }
  return null;
};

const parsed = (body: string | null | undefined): unknown =>
  body == null ? null : (JSON.parse(body) as unknown);

/** Reads the old documents, refusing what the tables cannot hold. */
const oldDocument = async (
  tx: DbExecutor,
  userId: string,
): Promise<Group[]> => {
  const rows = rowsOf<{ key: string; body: string | null }>(
    await tx.execute(
      sql`select key, body::text as body
          from documents
          where user_id = ${userId} and key in ('data', 'settings')
          for share`,
    ),
  );
  const data = rows.find((row) => row.key === "data");
  const settings = parsed(rows.find((row) => row.key === "settings")?.body);
  const body = data === undefined ? [] : parsed(data.body);
  if (!validateDocument("data", body)) {
    throw new MoveRefused([
      "The stored planner has a shape the app cannot read.",
    ]);
  }
  const fallback =
    isRecord(settings) && typeof settings["defaultCurrency"] === "string"
      ? settings["defaultCurrency"]
      : DEFAULT_CURRENCY;
  return withCurrencies(body as Group[], fallback);
};

/** Writes the rows of the old document, reads them back and compares. */
const move = async (
  tx: DbExecutor,
  userId: string,
  timeZone: string,
): Promise<void> => {
  const original = await oldDocument(tx, userId);
  const reasons = refusalsOf(original);
  if (reasons.length > 0) throw new MoveRefused(reasons);

  const { groups, lessons } = fromDocument(original, timeZone, () =>
    crypto.randomUUID(),
  );
  const groupJson = JSON.stringify(
    groups.map((group) => ({
      id: group.id,
      name: group.name,
      price_minor: group.priceMinor,
      currency: group.currency,
      participants: group.participants,
      usual_times: group.usualTimes,
      usual_minutes: group.usualMinutes,
      position: group.position,
    })),
  );
  const monthJson = JSON.stringify(
    groups.flatMap((group) =>
      Object.entries(group.months).map(([month, priceMinor]) => ({
        group_id: group.id,
        month,
        price_minor: priceMinor,
      })),
    ),
  );
  const lessonJson = JSON.stringify(
    lessons.map((lesson) => ({
      id: lesson.id,
      group_id: lesson.groupId,
      local_date: lesson.localDate,
      start_time: lesson.startTime,
      minutes: lesson.minutes,
      time_zone: lesson.timeZone,
      status: lesson.status,
      charged_month: lesson.chargedMonth,
    })),
  );

  await tx.execute(
    sql`insert into groups (user_id, id, name, price_minor, currency,
          participants, usual_times, usual_minutes, position,
          created_at, updated_at)
        select ${userId}, r.id, r.name, r.price_minor, r.currency,
          r.participants, r.usual_times, r.usual_minutes, r.position,
          ${NOW}, ${NOW}
        from jsonb_to_recordset(${groupJson}::jsonb) as r(id uuid, name text,
          price_minor integer, currency text, participants integer,
          usual_times jsonb, usual_minutes integer, position integer)`,
  );
  await tx.execute(
    sql`insert into group_months (user_id, group_id, month, price_minor)
        select ${userId}, r.group_id, r.month, r.price_minor
        from jsonb_to_recordset(${monthJson}::jsonb)
          as r(group_id uuid, month text, price_minor integer)`,
  );
  await tx.execute(
    sql`insert into lessons (user_id, id, group_id, local_date, start_time,
          minutes, time_zone, status, charged_month, created_at, updated_at)
        select ${userId}, r.id, r.group_id, r.local_date, r.start_time,
          r.minutes, r.time_zone, r.status, r.charged_month, ${NOW}, ${NOW}
        from jsonb_to_recordset(${lessonJson}::jsonb) as r(id uuid,
          group_id uuid, local_date date, start_time text, minutes integer,
          time_zone text, status text, charged_month text)`,
  );

  // Read back what the database holds, not what was sent.
  const stored = await readPlanner(tx, userId);
  const rebuilt = toDocument(
    stored.groups.map((group) => group.value),
    stored.lessons.map((lesson) => lesson.value),
  );
  const difference = documentDifference(original, rebuilt);
  if (difference !== null) throw new MoveRefused([difference]);

  await tx.execute(
    // A move gives every item a new id, so it counts as a replacement (batch
    // 8.6c, DEF-059). That matters after the way back
    // (`return-to-documents.sql`), when an open tab may hold the ids of the
    // first move.
    sql`update planners set moved_at = ${NOW}, updated_at = ${NOW},
          replaced_revision = replaced_revision + 1
        where user_id = ${userId}`,
  );
};

/** Opens the planner of one user, moving the old document the first time. */
export const openPlanner = async (
  db: Db,
  userId: string,
  request: OpenRequest,
): Promise<OpenOutcome> => {
  try {
    const planner = await db.transaction(async (tx) => {
      await tx.execute(
        sql`insert into planners (user_id, time_zone, revision,
              replaced_revision, locked, updated_at)
            values (${userId}, ${request.timeZone}, 0, ${FIRST_NUMBER}, false,
              ${NOW})
            on conflict (user_id) do nothing`,
      );
      const [state] = rowsOf<{
        moved: boolean;
        locked: boolean;
        time_zone: string;
      }>(
        await tx.execute(
          sql`select moved_at is not null as moved, locked, time_zone
              from planners
              where user_id = ${userId}
              for update`,
        ),
      );
      if (!state) throw new Error("the planner row disappeared");
      if (state.locked) throw new PlannerClosed();
      if (!state.moved) {
        // DEF-047 (batch 8.6): wait for an old document save that is under
        // way, also when the account has no `data` row (`moved.ts`).
        await moveLock(tx, userId);
        await move(tx, userId, state.time_zone);
      }
      if (request.confirmFrom !== undefined) {
        await tx.execute(
          sql`update planners set confirm_from = ${request.confirmFrom}::date
              where user_id = ${userId} and confirm_from is null`,
        );
      }
      return readPlanner(tx, userId);
    });
    return { status: 200, planner };
  } catch (error) {
    if (error instanceof MoveRefused) {
      return { status: 422, reasons: error.reasons };
    }
    if (error instanceof PlannerClosed) return { status: 503 };
    const rule = refusedRule(error);
    if (rule !== null) {
      return {
        status: 422,
        reasons: [`A rule of the database refused the planner: ${rule}.`],
      };
    }
    throw error;
  }
};
