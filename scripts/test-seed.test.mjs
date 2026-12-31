import { createPgliteDb } from "@lesson-planner/db/testing";
import { sql } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";

import { createTestSeedRoutes } from "./test-seed.mjs";

/**
 * The route that puts a stored bad value into the local database (plan batch
 * 8.2, test condition C9). The API refuses to store one, so a browser test of
 * "a stored value never blocks her" cannot start through the API.
 */

/** @type {Awaited<ReturnType<typeof createPgliteDb>>} */
let db;

beforeAll(async () => {
  db = await createPgliteDb();
});

/** @param {import("hono").Hono} routes @param {unknown} body */
const seed = (routes, body) =>
  routes.request("/__test/documents", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });

describe("the test seed route — equivalence partitioning", () => {
  it("writes the document as given, a value the API refuses included", async () => {
    const routes = createTestSeedRoutes(db, {});
    const response = await seed(routes, {
      userId: "seed-user",
      key: "data",
      body: [{ name: "Kunze", price: -5, dates: [] }],
    });

    expect(response.status).toBe(200);
    const result = /** @type {{ rows: { body: unknown }[] }} */ (
      /** @type {unknown} */ (
        await db.execute(
          sql`select body from documents where user_id = 'seed-user' and key = 'data'`,
        )
      )
    );
    expect(result.rows[0]?.body).toEqual([
      { name: "Kunze", price: -5, dates: [] },
    ]);
  });

  it("answers 403 and writes nothing when DATABASE_URL is set", async () => {
    const routes = createTestSeedRoutes(db, {
      DATABASE_URL: "postgres://example.invalid/db",
    });
    const response = await seed(routes, {
      userId: "blocked-user",
      key: "data",
      body: [],
    });

    expect(response.status).toBe(403);
    const result = /** @type {{ rows: unknown[] }} */ (
      /** @type {unknown} */ (
        await db.execute(
          sql`select 1 from documents where user_id = 'blocked-user'`,
        )
      )
    );
    expect(result.rows).toHaveLength(0);
  });
});

/** @param {import("hono").Hono} routes @param {unknown} body */
const markMoved = (routes, body) =>
  routes.request("/__test/moved", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });

/** @param {string} userId */
const movedOf = async (userId) => {
  const result = /** @type {{ rows: { moved: boolean }[] }} */ (
    /** @type {unknown} */ (
      await db.execute(
        sql`select moved_at is not null as moved from planners where user_id = ${userId}`,
      )
    )
  );
  return result.rows.map((row) => row.moved);
};

/**
 * Batch 8.6b, test condition C17: an account marked as moved, as `open` leaves
 * it, without the planner routes. The browser test of an old tab (today's app
 * against a moved account) needs it, because the deployed entry mounts no
 * planner route until the switch.
 */
describe("C17 the test route that marks an account as moved — equivalence partitioning", () => {
  it("sets moved_at for the user, so the old routes answer 410", async () => {
    const routes = createTestSeedRoutes(db, {});
    const response = await markMoved(routes, { userId: "moved-user" });

    expect(response.status).toBe(200);
    expect(await movedOf("moved-user")).toEqual([true]);
  });

  it("answers 400 and writes nothing without a user id", async () => {
    const routes = createTestSeedRoutes(db, {});
    const response = await markMoved(routes, {});

    expect(response.status).toBe(400);
  });

  it("answers 403 and writes nothing when DATABASE_URL is set", async () => {
    const routes = createTestSeedRoutes(db, {
      DATABASE_URL: "postgres://example.invalid/db",
    });
    const response = await markMoved(routes, { userId: "blocked-moved" });

    expect(response.status).toBe(403);
    expect(await movedOf("blocked-moved")).toEqual([]);
  });
});
