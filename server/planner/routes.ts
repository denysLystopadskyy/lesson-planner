import { Hono, type Context } from "hono";
import { bodyLimit } from "hono/body-limit";

import {
  CHANGES_MAX_BYTES,
  CHANGES_MAX_ITEMS,
  REPLACE_MAX_BYTES,
  isTimeZone,
  parseChanges,
  parseReplace,
} from "../../shared/planner/changes.ts";
import { isRealDate } from "../../shared/planner/convert.ts";
import type { OpenRequest } from "../../shared/planner/types.ts";
import { getDb } from "../db.ts";
import { isRecord } from "../documents/validate.ts";
import { identify } from "../identify.ts";
import { CLOSED, MOVE_FAILED, openPlanner } from "./open.ts";
import { deletePlanner, replacePlanner, saveChanges } from "./save.ts";

/**
 * The planner routes: `POST /api/planner/open` (batch 8.3), and
 * `POST /api/planner/changes`, `PUT /api/planner` and `DELETE /api/planner`
 * (batch 8.4).
 *
 * **Mounted only by `createApp({ planner: true })`.** The deployed entry is
 * built with `false` until batch 8.6, so in production every `/api/planner`
 * route answers `404` and her data cannot move early: if `open` ran before
 * 8.6, the app would keep saving to the old document, and the move would then
 * show old data. `api/deployed-entry.test.ts` checks the built file.
 *
 * Sign-in, the allowlist and `WHERE user_id` work as for the documents.
 */

/** 4 KB: the body is a time zone and a date. */
const BODY_LIMIT_BYTES = 4096;

/** The body of `open`, or the reason it was refused. */
const parseOpen = async (
  request: Request,
): Promise<{ request: OpenRequest } | { error: string }> => {
  const declared = Number(request.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > BODY_LIMIT_BYTES) {
    return { error: "the body is too large" };
  }
  const bytes = await request.arrayBuffer();
  if (bytes.byteLength > BODY_LIMIT_BYTES) {
    return { error: "the body is too large" };
  }
  let body: unknown;
  try {
    body = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return { error: "the request is not JSON" };
  }
  if (!isRecord(body)) return { error: "the request is not an object" };
  const { timeZone, confirmFrom } = body;
  if (!isTimeZone(timeZone)) {
    return {
      error: "timeZone must be a time zone name, such as Europe/Warsaw",
    };
  }
  if (confirmFrom === undefined) return { request: { timeZone } };
  if (typeof confirmFrom !== "string" || !isRealDate(confirmFrom)) {
    return { error: "confirmFrom must be a date, such as 2026-12-14" };
  }
  return { request: { timeZone, confirmFrom } };
};

export const plannerRoutes = new Hono();

plannerRoutes.post("/planner/open", async (c) => {
  const caller = await identify(c.req.header("authorization"));
  if (!caller.ok) return c.json({ error: caller.error }, caller.status);

  const parsed = await parseOpen(c.req.raw);
  if ("error" in parsed) return c.json({ error: parsed.error }, 400);

  const outcome = await openPlanner(getDb(), caller.userId, parsed.request);
  switch (outcome.status) {
    case 200:
      return c.json(outcome.planner);
    case 422:
      return c.json({ error: MOVE_FAILED, reasons: outcome.reasons }, 422);
    case 503:
      return c.json({ error: CLOSED }, 503);
  }
});

const TOO_LARGE = "the body is too large";

/** A body above `maxSize` bytes is a `413`, read or declared (Hono's `bodyLimit`). */
const limit = (maxSize: number) =>
  bodyLimit({
    maxSize,
    onError: (c) => c.json({ error: TOO_LARGE }, 413),
  });

/** The JSON body, or `undefined` when it is not JSON. */
const jsonOf = async (c: Context): Promise<unknown> => {
  try {
    return (await c.req.json()) as unknown;
  } catch {
    return undefined;
  }
};

plannerRoutes.post("/planner/changes", limit(CHANGES_MAX_BYTES), async (c) => {
  const caller = await identify(c.req.header("authorization"));
  if (!caller.ok) return c.json({ error: caller.error }, caller.status);

  const body = await jsonOf(c);
  if (body === undefined)
    return c.json({ error: "the request is not JSON" }, 400);
  // More items than one request may hold is a size limit too: the app splits
  // its save (batch 8.5).
  if (
    isRecord(body) &&
    Array.isArray(body["changes"]) &&
    body["changes"].length > CHANGES_MAX_ITEMS
  ) {
    return c.json({ error: TOO_LARGE }, 413);
  }
  const parsed = parseChanges(body);
  if ("error" in parsed) return c.json({ error: parsed.error }, 400);

  const outcome = await saveChanges(
    getDb(),
    caller.userId,
    parsed.request,
    new Date(),
  );
  switch (outcome.status) {
    case 200:
      return c.json(outcome.answer);
    case 400:
      return c.json({ error: outcome.error }, 400);
    case 409:
      return c.json(outcome.answer, 409);
    case 503:
      return c.json({ error: CLOSED }, 503);
  }
});

plannerRoutes.put("/planner", limit(REPLACE_MAX_BYTES), async (c) => {
  const caller = await identify(c.req.header("authorization"));
  if (!caller.ok) return c.json({ error: caller.error }, caller.status);

  const body = await jsonOf(c);
  if (body === undefined)
    return c.json({ error: "the request is not JSON" }, 400);
  const parsed = parseReplace(body);
  if ("error" in parsed) return c.json({ error: parsed.error }, 400);

  const outcome = await replacePlanner(
    getDb(),
    caller.userId,
    parsed.request,
    new Date(),
  );
  switch (outcome.status) {
    case 200:
      return c.json(outcome.planner);
    case 400:
      return c.json({ error: outcome.error }, 400);
    case 409:
      return c.json(outcome.answer, 409);
    case 503:
      return c.json({ error: CLOSED }, 503);
  }
});

plannerRoutes.delete("/planner", async (c) => {
  const caller = await identify(c.req.header("authorization"));
  if (!caller.ok) return c.json({ error: caller.error }, caller.status);
  return c.json({ deleted: await deletePlanner(getDb(), caller.userId) });
});
