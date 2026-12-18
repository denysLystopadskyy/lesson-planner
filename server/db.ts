import { attachDatabasePool } from "@vercel/functions";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

/**
 * The database, and how this function gets one.
 *
 * Narrow on purpose. `Db` is the shape both drizzle instances satisfy — the
 * node-postgres one this file builds, and the PGlite one the tests and
 * `scripts/serve.mjs` inject. Two operations are needed: running a statement,
 * and running several in one transaction, which the documents `PUT` needs
 * (batch 6.1) so that a save, its version copy and the prune land together or
 * not at all.
 *
 * PGlite is never named in this file. It is a devDependency, absent from a
 * deployment, and an ESM import resolves when the module loads rather than when
 * a branch is taken — so naming it on a branch that never runs would still
 * crash the function on import, while passing every local check. Lesson 30.
 */
export type DbExecutor = {
  execute: (query: ReturnType<typeof sql>) => Promise<unknown>;
};

export type Db = DbExecutor & {
  transaction: <T>(run: (tx: DbExecutor) => Promise<T>) => Promise<T>;
};

let currentDb: Db | null = null;

/**
 * Replace the database this process uses.
 *
 * Called by the tests and by `scripts/serve.mjs`, which pass a PGlite database
 * so that `npm run serve` and the whole Playwright suite need no account and no
 * secret. A deployment never calls it, so `getDb()` builds the real pool.
 */
export const setDb = (db: Db | null): void => {
  currentDb = db;
};

/**
 * The database for this process, created once and reused.
 *
 * One pool at module scope, not one per request: a pool per invocation is how a
 * serverless function exhausts a database's connection limit, and Neon's pooled
 * endpoint expects a long-lived client. `pg` over TCP against the pooled string
 * rather than Neon's HTTP driver — that driver's pool must be opened and closed
 * inside one handler, which does not suit an auth library holding one pool.
 * The reasoning is in .claude/context/backend.md.
 *
 * Throws when there is no connection string and nothing was injected. A clear
 * message at the first query beats a connection error further away from its
 * cause.
 */
export const getDb = (): Db => {
  if (currentDb) return currentDb;

  const url = process.env["DATABASE_URL"];
  if (!url) {
    throw new Error(
      "No database: DATABASE_URL is unset and no database was injected with setDb().",
    );
  }

  const pool = new Pool({ connectionString: url });
  // Vercel suspends a function between requests. Without this, idle clients
  // stay open across the suspension and leak; with it, Vercel waits for idle
  // clients to close before it suspends (batch 6.1). Outside Vercel it does
  // nothing, so the local server and the tests are unaffected.
  attachDatabasePool(pool);
  currentDb = drizzle(pool);
  return currentDb;
};

/** What `GET /api/health` reports about the database. */
export type DbHealth =
  | { status: "ok"; queryMs: number }
  | { status: "error"; queryMs: number }
  | { status: "unconfigured" };

/**
 * Ask the database whether it is answering, and how long it took.
 *
 * `SELECT 1` and nothing else. This route answers before anyone has signed in,
 * so it must never read or write application data.
 *
 * A failure is reported, never thrown: a health check that crashes tells a
 * caller less than one that answers "error". `unconfigured` is a third answer
 * rather than a failure, because "no database is configured here" is the true
 * state on a laptop with no `.env.local`, in CI, and on a deployment that has
 * not been given a connection string — the same distinction `commit: null`
 * draws between "not deployed" and "deployed and wrong".
 */
export const pingDb = async (): Promise<DbHealth> => {
  let db: Db;
  try {
    db = getDb();
  } catch {
    return { status: "unconfigured" };
  }

  const started = performance.now();
  try {
    await db.execute(sql`select 1`);
    return { status: "ok", queryMs: Math.round(performance.now() - started) };
  } catch {
    return {
      status: "error",
      queryMs: Math.round(performance.now() - started),
    };
  }
};
