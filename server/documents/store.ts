import { sql } from "drizzle-orm";

import { SCHEMA_VERSION, type DocumentKey } from "../../shared/documents.ts";
import type { Db, DbExecutor } from "../db.ts";
import { hasMoved, moveLock } from "./moved.ts";
import { limitRefusal } from "./validate.ts";

/** How many previous bodies each user and key keeps. */
const VERSION_CAP = 50;

/** One document as the API returns it. */
export type StoredDocument = {
  body: unknown;
  schemaVersion: number;
  updatedAt: string;
};

export type DocumentRow = {
  key: string;
  body: string | null;
  schema_version: number;
  updated_at: string;
};

/**
 * `updated_at` as an ISO 8601 string in UTC, to the millisecond, made by the
 * database so the two drivers cannot format it differently. The client sends
 * this exact string back as `baseUpdatedAt`.
 */
export const UPDATED_AT_ISO = sql.raw(
  `to_char(updated_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')`,
);

export const rowsOf = <T>(result: unknown): T[] =>
  (result as { rows: T[] }).rows;

/**
 * The body is read as text and parsed here, so both drivers hand back the
 * same JSON. A SQL `NULL` and a JSON `null` both read as `null`.
 */
export const toDocument = (row: DocumentRow): StoredDocument => ({
  body: row.body === null ? null : (JSON.parse(row.body) as unknown),
  schemaVersion: row.schema_version,
  updatedAt: row.updated_at,
});

export const selectDocument = async (
  db: DbExecutor,
  userId: string,
  key: DocumentKey,
  lock: boolean,
): Promise<StoredDocument | null> => {
  const [row] = rowsOf<DocumentRow>(
    await db.execute(
      sql`select key, body::text as body, schema_version, ${UPDATED_AT_ISO} as updated_at
          from documents
          where user_id = ${userId} and key = ${key}
          ${lock ? sql`for update` : sql``}`,
    ),
  );
  return row ? toDocument(row) : null;
};

/** What a save did, decided inside the transaction and answered outside it. */
export type SaveOutcome =
  | { saved: true; updatedAt: string }
  | { saved: false; document: StoredDocument | null }
  /** The body adds a value that breaks a limit (batch 8.2). */
  | { saved: false; refused: string };

/** An old route's save: also `gone` when the planner has moved (batch 8.6). */
export type OldSaveOutcome = SaveOutcome | { saved: false; gone: true };

/**
 * The limits for a body that replaces `current`. It may add no break to the
 * stored document, **or** none to the version before it: Undo after an import
 * sends the planner from before the import, and that must save.
 */
const refusalFor = async (
  tx: DbExecutor,
  userId: string,
  key: DocumentKey,
  body: unknown,
  current: StoredDocument | null,
): Promise<string | null> => {
  const refused = limitRefusal(key, body, current?.body ?? null);
  if (refused === null || current === null) return refused;
  const [before] = rowsOf<{ body: string | null }>(
    await tx.execute(
      sql`select body::text as body
          from document_versions
          where user_id = ${userId} and key = ${key}
          order by saved_at desc, id desc
          limit 1`,
    ),
  );
  const older =
    before?.body == null ? null : (JSON.parse(before.body) as unknown);
  return limitRefusal(key, body, older) === null ? null : refused;
};

/**
 * The save itself, in one transaction.
 *
 * The current row is locked first (`for update`), so two saves of one key
 * queue rather than both reading the same base. The new `updated_at` is the
 * database clock to the millisecond, and always at least a millisecond after
 * the old one, so a base can never match two versions.
 *
 * With no row, a save with a `null` base creates one. `on conflict do nothing`
 * covers the race where two first saves arrive together: the second inserts
 * nothing, reads the winner's row, and gets the 409 it would have got had it
 * arrived a moment later.
 *
 * **Only the old route calls this** (`PUT /api/documents/:key`). For an
 * account whose planner has moved it writes nothing and answers `gone`
 * (batch 8.6, DEF-047; see `moved.ts`).
 */
export const saveDocument = (
  db: Db,
  userId: string,
  key: DocumentKey,
  body: unknown,
  base: string | null,
): Promise<OldSaveOutcome> =>
  db.transaction(async (tx): Promise<OldSaveOutcome> => {
    // DEF-047 (batch 8.6), in this order: the user's move lock, then the
    // row lock, then a plain read of `moved_at`. See `moved.ts`.
    await moveLock(tx, userId);
    await selectDocument(tx, userId, key, true);
    if (await hasMoved(tx, userId)) return { saved: false, gone: true };
    return saveDocumentIn(tx, userId, key, body, base);
  });

/**
 * The steps of `saveDocument` inside a transaction that the caller holds,
 * without the move check: the planner's own saves use it after the move.
 * Batch 8.4 saves the settings and the template this way, inside the
 * transaction of a planner save, so that they keep `document_versions` and
 * the limit rule of batch 8.2.
 */
export const saveDocumentIn = async (
  tx: DbExecutor,
  userId: string,
  key: DocumentKey,
  body: unknown,
  base: string | null,
): Promise<SaveOutcome> => {
  const json = JSON.stringify(body);
  const current = await selectDocument(tx, userId, key, true);

  if (current === null) {
    if (base !== null) return { saved: false, document: null };
    const refused = await refusalFor(tx, userId, key, body, null);
    if (refused !== null) return { saved: false, refused };
    const [created] = rowsOf<{ updated_at: string }>(
      await tx.execute(
        sql`insert into documents (user_id, key, body, schema_version, updated_at)
              values (${userId}, ${key}, ${json}::jsonb, ${SCHEMA_VERSION},
                      date_trunc('milliseconds', clock_timestamp()))
              on conflict (user_id, key) do nothing
              returning ${UPDATED_AT_ISO} as updated_at`,
      ),
    );
    if (created) return { saved: true, updatedAt: created.updated_at };
    return {
      saved: false,
      document: await selectDocument(tx, userId, key, false),
    };
  }

  if (base === null || base !== current.updatedAt) {
    return { saved: false, document: current };
  }

  const refused = await refusalFor(tx, userId, key, body, current);
  if (refused !== null) return { saved: false, refused };

  await tx.execute(
    sql`insert into document_versions (user_id, key, body, schema_version, updated_at)
          select user_id, key, body, schema_version, updated_at
          from documents
          where user_id = ${userId} and key = ${key}`,
  );
  const [updated] = rowsOf<{ updated_at: string }>(
    await tx.execute(
      sql`update documents
            set body = ${json}::jsonb,
                schema_version = ${SCHEMA_VERSION},
                updated_at = greatest(
                  date_trunc('milliseconds', clock_timestamp()),
                  updated_at + interval '1 millisecond')
            where user_id = ${userId} and key = ${key}
            returning ${UPDATED_AT_ISO} as updated_at`,
    ),
  );
  await tx.execute(
    sql`delete from document_versions
          where user_id = ${userId} and key = ${key}
            and id not in (
              select id from document_versions
              where user_id = ${userId} and key = ${key}
              order by saved_at desc, id desc
              limit ${VERSION_CAP})`,
  );
  if (!updated) throw new Error("the locked row disappeared");
  return { saved: true, updatedAt: updated.updated_at };
};
