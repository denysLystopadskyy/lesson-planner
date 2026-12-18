import { Hono } from "hono";

import { isRealDate } from "../../shared/planner/convert.ts";
import type { OpenRequest } from "../../shared/planner/types.ts";
import { getDb } from "../db.ts";
import { isRecord } from "../documents/validate.ts";
import { identify } from "../identify.ts";
import { CLOSED, MOVE_FAILED, openPlanner } from "./open.ts";

/**
 * The planner routes (batch 8.3: `POST /api/planner/open`).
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

/** An IANA name such as `Europe/Warsaw` or `UTC`; an offset is refused. */
const ZONE_NAME = /^[A-Za-z_]+(?:\/[A-Za-z0-9_+-]+)*$/;

const isTimeZone = (value: unknown): value is string => {
  if (typeof value !== "string" || value.length > 64) return false;
  if (!ZONE_NAME.test(value)) return false;
  try {
    new Intl.DateTimeFormat("en", { timeZone: value });
    return true;
  } catch {
    return false;
  }
};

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
