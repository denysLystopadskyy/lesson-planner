import { sql } from "drizzle-orm";
import { Hono } from "hono";

import {
  DOCUMENT_KEYS,
  SCHEMA_VERSION,
  type DocumentKey,
} from "../../shared/documents.ts";
import { getDb } from "../db.ts";
import { identify } from "../identify.ts";
import { MOVED, hasMoved, moveLock } from "./moved.ts";
import {
  UPDATED_AT_ISO,
  rowsOf,
  saveDocument,
  toDocument,
  type DocumentRow,
  type StoredDocument,
} from "./store.ts";
import { isRecord, validateDocument } from "./validate.ts";

/**
 * The documents API (batch 6.1): `GET /api/documents` and
 * `PUT /api/documents/:key`, and `DELETE /api/documents` (batch 6.5). The app
 * calls all of them (batch 6.2 and batch 6.5).
 *
 * The teacher's three planner keys become three rows on the server, one per
 * user and key. The rules are in .claude/context/backend.md and
 * security-auth.md, "Decided on 2026-11-15":
 *
 * - **Every request is checked, not only sign-up.** The Neon Auth token is
 *   verified, then its e-mail is checked against the allowlist. Both fail
 *   closed.
 * - **Every query has `WHERE user_id = <sub>`.** There is no other way in to a
 *   row: no admin route and no user listing.
 * - **Every write keeps the previous version**, capped at 50 per key, in the
 *   same transaction as the write.
 * - **A write names the version it replaces** (`baseUpdatedAt`). A stale base
 *   is a 409 with the server copy; a person chooses, nothing is merged.
 * - **A write adds no value that breaks a limit** (batch 8.2): 400 with the
 *   group and the value, and nothing is written. A value already stored is
 *   kept as sent (`store.ts`).
 * - **After the move, every route answers `410`** (batch 8.6a): an account
 *   whose planner moved into the tables reads, saves and deletes through
 *   `/api/planner`. No document is read, written or deleted for it here
 *   (`moved.ts`). A `PUT` body is still read and checked first, as before,
 *   so a body the checks refuse answers `400` (or `413`) before the `410`.
 *
 * The queries are drizzle `sql` templates and do not import `db/schema.ts`.
 * They were written that way while the deployed entry could import published
 * packages only (lesson 31; batch 7.4 lifted that for the source). The PGlite
 * tests apply the real migration, so a column that exists here and not in the
 * schema fails a test.
 */

const isDocumentKey = (key: string): key is DocumentKey =>
  (DOCUMENT_KEYS as readonly string[]).includes(key);

/** 256 KB. A Vercel function body is capped at 4.5 MB, well above this. */
const BODY_LIMIT_BYTES = 262_144;

/** The documents routes, mounted under `/api` by `app.ts`. */
export const documentRoutes = new Hono();

documentRoutes.get("/documents", async (c) => {
  const caller = await identify(c.req.header("authorization"));
  if (!caller.ok) return c.json({ error: caller.error }, caller.status);

  // Batch 8.6: a moved account reads its planner through `open`.
  if (await hasMoved(getDb(), caller.userId)) {
    return c.json({ error: MOVED }, 410);
  }

  const rows = rowsOf<DocumentRow>(
    await getDb().execute(
      sql`select key, body::text as body, schema_version, ${UPDATED_AT_ISO} as updated_at
          from documents
          where user_id = ${caller.userId}`,
    ),
  );

  const documents: Record<DocumentKey, StoredDocument | null> = {
    data: null,
    settings: null,
    template: null,
  };
  for (const row of rows) {
    if (isDocumentKey(row.key)) documents[row.key] = toDocument(row);
  }
  return c.json({ documents });
});

/**
 * Reads the request body, refusing it above the limit.
 *
 * A `Content-Length` over the limit is refused before anything is read. The
 * bytes are counted as well, because a request need not carry the header.
 */
const readLimitedBody = async (
  request: Request,
): Promise<{ text: string } | { tooLarge: true }> => {
  const declared = Number(request.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > BODY_LIMIT_BYTES) {
    return { tooLarge: true };
  }
  const bytes = await request.arrayBuffer();
  if (bytes.byteLength > BODY_LIMIT_BYTES) return { tooLarge: true };
  return { text: new TextDecoder().decode(bytes) };
};

/** A `PUT` body, checked field by field, or the reason it was refused. */
const parseSave = (
  key: DocumentKey,
  raw: string,
): { body: unknown; base: string | null } | { error: string } => {
  let payload: unknown;
  try {
    payload = JSON.parse(raw);
  } catch {
    return { error: "the request is not JSON" };
  }
  if (!isRecord(payload) || !("body" in payload)) {
    return { error: "the request has no body field" };
  }
  if (payload["schemaVersion"] !== SCHEMA_VERSION) {
    return { error: `schemaVersion must be ${String(SCHEMA_VERSION)}` };
  }
  const base = payload["baseUpdatedAt"];
  if (
    base !== null &&
    (typeof base !== "string" || Number.isNaN(Date.parse(base)))
  ) {
    return { error: "baseUpdatedAt must be a timestamp or null" };
  }
  if (!validateDocument(key, payload["body"])) {
    return { error: `the body is not a valid ${key} document` };
  }
  // Compared as the canonical ISO string the server hands out, so an
  // equivalent spelling of the same instant still matches.
  return {
    body: payload["body"],
    base: base === null ? null : new Date(base).toISOString(),
  };
};

documentRoutes.put("/documents/:key", async (c) => {
  const caller = await identify(c.req.header("authorization"));
  if (!caller.ok) return c.json({ error: caller.error }, caller.status);

  const key = c.req.param("key");
  if (!isDocumentKey(key)) return c.json({ error: "unknown key" }, 400);

  const raw = await readLimitedBody(c.req.raw);
  if ("tooLarge" in raw) {
    return c.json({ error: "the body is too large" }, 413);
  }

  const save = parseSave(key, raw.text);
  if ("error" in save) return c.json({ error: save.error }, 400);

  const outcome = await saveDocument(
    getDb(),
    caller.userId,
    key,
    save.body,
    save.base,
  );
  if (outcome.saved) return c.json({ updatedAt: outcome.updatedAt });
  if ("gone" in outcome) return c.json({ error: MOVED }, 410);
  if ("refused" in outcome) return c.json({ error: outcome.refused }, 400);
  return c.json({ document: outcome.document }, 409);
});

/**
 * `DELETE /api/documents` — erasure (batch 6.5, risk R6).
 *
 * Removes **every** document and **every** version of the caller, and nothing
 * of anyone else: both deletes carry `WHERE user_id = <sub>`, where the sub
 * comes from the verified token and never from the request. The same
 * `identify()` check as GET and PUT runs first, so an unknown token, or an
 * address that is not on the allowlist, deletes nothing.
 *
 * One transaction, versions first. A failure leaves the account whole; there
 * is no state with documents gone and versions left behind to be found later.
 * An account with nothing to delete answers 200 with zero counts, so a retry
 * after a lost answer is safe. There is no per-key delete and no body.
 *
 * It does not delete the Neon Auth user: that record lives in Neon's own
 * schema and is not reachable from here. The browser asks Neon for it after
 * this answers (`app/src/erase-account.ts`).
 */
documentRoutes.delete("/documents", async (c) => {
  const caller = await identify(c.req.header("authorization"));
  if (!caller.ok) return c.json({ error: caller.error }, caller.status);

  const deleted = await getDb().transaction(async (tx) => {
    // Batch 8.6: a moved account deletes through `DELETE /api/planner`. An
    // old tab's "Delete my account" then says that nothing was deleted,
    // which is true. The move lock first, as for a save (DEF-047).
    await moveLock(tx, caller.userId);
    if (await hasMoved(tx, caller.userId)) return null;
    const versions = rowsOf<{ id: unknown }>(
      await tx.execute(
        sql`delete from document_versions
            where user_id = ${caller.userId}
            returning id`,
      ),
    );
    const documents = rowsOf<{ key: string }>(
      await tx.execute(
        sql`delete from documents
            where user_id = ${caller.userId}
            returning key`,
      ),
    );
    return { documents: documents.length, versions: versions.length };
  });
  if (deleted === null) return c.json({ error: MOVED }, 410);
  return c.json({ deleted });
});
