// A test-only route that writes a document straight into the local server's
// in-memory database (plan batch 8.2). Stub.

/**
 * @param {{ execute: (query: import("drizzle-orm").SQL) => Promise<unknown> }} _db
 * @param {Record<string, string | undefined>} [_env]
 * @returns {import("hono").Hono}
 */
export const createTestSeedRoutes = (_db, _env = process.env) => {
  throw new Error("not implemented");
};
