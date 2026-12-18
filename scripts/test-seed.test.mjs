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
