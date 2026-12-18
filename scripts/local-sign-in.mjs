// The local test sign-in (plan batch 7.5). Red stub: the routes are not
// written yet.

import { Hono } from "hono";

/** The one test user of the local sign-in. */
export const LOCAL_USER = {
  sub: "local-test-user",
  email: "planner-e2e@example.test",
};

/** The cookie that says "signed in" to the local sign-in. */
export const SESSION_COOKIE = "lp-local-sign-in";

/**
 * @typedef {(sub: string, email: string) => Promise<Response>} Mint
 */

/**
 * @param {{ env?: Record<string, string | undefined>, mint: Mint }} _options
 * @returns {Hono}
 */
export const createLocalSignInRoutes = (_options) => {
  const routes = new Hono();
  routes.all("/__neon-auth/*", () => {
    throw new Error("not implemented");
  });
  return routes;
};

/**
 * @param {Hono} _tokenRoutes
 * @returns {Mint}
 */
export const mintThrough = (_tokenRoutes) => () => {
  throw new Error("not implemented");
};
