// A test-only route that writes a document straight into the local server's
// in-memory database (plan batch 8.2, testing.md §2.9).
//
// The API refuses to store a value that breaks a limit, so a browser test of
// "a value already stored never blocks her" cannot seed one through it. **No
// deployed file imports this one**: the Vercel function is `api/[...all].js`
// alone, built from `server/`. `local-api.mjs` mounts it only with PGlite, and
// the route also refuses when `DATABASE_URL` is set.

import { sql } from "drizzle-orm";
import { Hono } from "hono";

const KEYS = ["data", "settings", "template"];

/**
 * `POST /__test/documents` with `{userId, key, body}`.
 *
 * @param {{ execute: (query: import("drizzle-orm").SQL) => unknown }} db
 * @param {Record<string, string | undefined>} [env]
 * @returns {Hono}
 */
export const createTestSeedRoutes = (db, env = process.env) => {
  const routes = new Hono();

  routes.post("/__test/documents", async (c) => {
    if (env.DATABASE_URL) {
      return c.json({ error: "DATABASE_URL is set: no test seed." }, 403);
    }
    const input = /** @type {unknown} */ (await c.req.json().catch(() => null));
    const { userId, key, body } =
      typeof input === "object" && input !== null
        ? /** @type {{ userId?: unknown, key?: unknown, body?: unknown }} */ (
            input
          )
        : {};
    if (typeof userId !== "string" || !KEYS.includes(String(key))) {
      return c.json({ error: "Send {userId, key, body}." }, 400);
    }
    await db.execute(
      sql`insert into documents (user_id, key, body, schema_version, updated_at)
          values (${userId}, ${String(key)}, ${JSON.stringify(body)}::jsonb, 1,
                  date_trunc('milliseconds', clock_timestamp()))
          on conflict (user_id, key)
          do update set body = excluded.body, updated_at = excluded.updated_at`,
    );
    return c.json({ written: true });
  });

  /**
   * `POST /__test/moved` with `{userId}` (batch 8.6b): the account's planner
   * counts as moved, as `open` leaves it, so the old documents routes answer
   * `410`. For the browser test of an old tab, which runs while no planner
   * route is mounted.
   */
  routes.post("/__test/moved", async (c) => {
    if (env.DATABASE_URL) {
      return c.json({ error: "DATABASE_URL is set: no test seed." }, 403);
    }
    const input = /** @type {unknown} */ (await c.req.json().catch(() => null));
    const { userId } =
      typeof input === "object" && input !== null
        ? /** @type {{ userId?: unknown }} */ (input)
        : {};
    if (typeof userId !== "string" || userId === "") {
      return c.json({ error: "Send {userId}." }, 400);
    }
    await db.execute(
      sql`insert into planners (user_id, time_zone, moved_at, updated_at)
          values (${userId}, 'UTC', clock_timestamp(), clock_timestamp())
          on conflict (user_id) do update set moved_at = excluded.moved_at`,
    );
    return c.json({ moved: true });
  });

  return routes;
};
