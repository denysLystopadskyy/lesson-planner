// The API, the test-token routes and the local test sign-in, as one Hono app
// for a local server on `port` (plan batch 7.5).
//
// `scripts/serve.mjs` (the built app, port 4173) and `scripts/dev.mjs` (Vite
// with hot reload, port 5173) both mount it, so the two local commands answer
// the same routes the same way. Nothing deployed imports this file.
//
// The API is the built entry, `api/[...all].js`, not the source in `server/`
// (batch 7.4): the local servers run the bytes that deploy. Both npm scripts
// build it first. Its `setDb` and its `app` come from that one file, so they
// share one database seam.

import { Hono } from "hono";

import { createPgliteDb } from "@lesson-planner/db/testing";

import { app as api, setDb } from "../api/[...all].js";
import {
  LOCAL_USER,
  createLocalSignInRoutes,
  mintThrough,
} from "./local-sign-in.mjs";
import { createTestSeedRoutes } from "./test-seed.mjs";
import { createTestTokenRoutes } from "./test-tokens.mjs";

/**
 * Settings the local sign-in needs, when nobody gave them.
 *
 * The API checks a token against `NEON_AUTH_BASE_URL` and admits the addresses
 * in `ALLOWED_EMAILS`. The Playwright `webServer` sets both; a person who runs
 * `npm run serve` or `npm run dev:app` by hand set neither, so the local
 * sign-in could not open a planner. Given only when unset, and **never with
 * `DATABASE_URL`**: then the API talks to a real database, and the local
 * sign-in and the mint are off.
 *
 * @param {number} port
 * @param {Record<string, string | undefined>} [env]
 */
export const prepareLocalEnv = (port, env = process.env) => {
  if (env.DATABASE_URL) return;
  env.NEON_AUTH_BASE_URL ??= `http://localhost:${String(port)}/__neon-auth`;
  env.ALLOWED_EMAILS ??= LOCAL_USER.email;
};

/**
 * The local API on `port`. With no `DATABASE_URL`, the API gets an in-process
 * PGlite database with the project's migrations, before the first request
 * (backend.md).
 *
 * @param {number} port
 * @returns {Promise<Hono>}
 */
export const createLocalApi = async (port) => {
  prepareLocalEnv(port);

  const pglite = process.env.DATABASE_URL ? null : await createPgliteDb();
  if (pglite !== null) {
    setDb(pglite);
    console.log(
      "No DATABASE_URL: the API is using an in-process PGlite database.",
    );
  }

  const app = new Hono();
  // Test tokens (batch 6.1) and the local sign-in (batch 7.5). The rules,
  // including "nothing with a real database", are in those two files.
  const tokens = createTestTokenRoutes();
  app.route("/", tokens);
  app.route("/", createLocalSignInRoutes({ mint: mintThrough(tokens) }));
  // A stored value the API would refuse, for the specs of batch 8.2. Only with
  // the in-memory database.
  if (pglite !== null) app.route("/", createTestSeedRoutes(pglite));
  // `api` carries its own `/api` base path.
  app.route("/", api);
  return app;
};
