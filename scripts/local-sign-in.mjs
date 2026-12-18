// The local test sign-in (plan batch 7.5, testing.md §2.9).
//
// `scripts/serve.mjs` and `scripts/dev.mjs` mount these routes, so a person
// can press "Sign in with Google" on a fresh clone and get a signed-in
// planner: `npm run serve` and `npm run dev:app` both build the app with its
// sign-in URL pointed here. Before this file, nobody could sign in locally,
// and the planner that worked signed out is gone.
//
// **What it stands in for.** Neon runs the real sign-in server (batch 5.5).
// The browser's client asks it three things, and these routes answer them the
// way it does:
//
// - `GET  /__neon-auth/get-session` — the session, or `null` when signed out;
// - `POST /__neon-auth/sign-in/social` — `{ url, redirect: true }`, which the
//   client follows (Better Auth's redirect plugin). Google is skipped: the
//   answer sends the browser straight back to the page it came from;
// - `POST /__neon-auth/sign-out` — ends the session.
//
// "Signed in" is one cookie. The session's token comes from the local mint
// (`scripts/test-tokens.mjs`), so the API checks it with exactly the code that
// checks a real one.
//
// **One test user.** `LOCAL_USER` below, on the address the local server
// allows. The browser suite does not sign in here: each of its tests mints a
// token with its own `sub`, so parallel workers never share rows. This is for
// people, and for the one spec that walks the local flow end to end.
//
// **It cannot work on production** (the batch 7.5 page says how each point is
// tested):
//
// 1. No deployed file imports it. The Vercel function is `api/[...all].js`,
//    built from `server/`, which imports published packages only, and it
//    answers none of these routes (`local-sign-in.test.mjs`). The built file
//    holds none of this file's text (`api/deployed-entry.test.ts`, C4).
// 2. The deployed app points its sign-in client at Neon, never here.
// 3. Its tokens are signed by a key made when the local process starts.
// 4. **It never pairs with a real database**, like the mint: with
//    `DATABASE_URL` set every route answers 403.

import { Hono } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";

/** The one test user of the local sign-in. Fake, on a reserved TLD. */
export const LOCAL_USER = {
  sub: "local-test-user",
  email: "planner-e2e@example.test",
};

/** The cookie that says "signed in" to the local sign-in. */
export const SESSION_COOKIE = "lp-local-sign-in";

const BASE = "/__neon-auth";

const REAL_DATABASE =
  "DATABASE_URL is set, so the API uses a real database. The local test " +
  "sign-in is off and answers 403. Unset DATABASE_URL to use PGlite.";

/**
 * Asks for a token for `sub` and `email`; answers like the mint route.
 *
 * @typedef {(sub: string, email: string) => Promise<Response>} Mint
 */

/**
 * The three sign-in routes, read against `env` at request time.
 *
 * @param {{ env?: Record<string, string | undefined>, mint: Mint }} options
 * @returns {Hono}
 */
export const createLocalSignInRoutes = ({ env = process.env, mint }) => {
  const routes = new Hono();

  routes.use(`${BASE}/*`, async (c, next) => {
    if (env.DATABASE_URL) return c.json({ error: REAL_DATABASE }, 403);
    await next();
  });

  routes.get(`${BASE}/get-session`, async (c) => {
    if (getCookie(c, SESSION_COOKIE) === undefined) return c.json(null);
    const minted = await mint(LOCAL_USER.sub, LOCAL_USER.email);
    if (!minted.ok) {
      // The mint says why (no `NEON_AUTH_BASE_URL`, say). Passing its answer
      // on keeps the reason on screen in the network tab.
      return new Response(minted.body, {
        status: minted.status,
        headers: { "content-type": "application/json" },
      });
    }
    const { token } = /** @type {{ token: string }} */ (await minted.json());
    return c.json(sessionBody(token));
  });

  routes.post(`${BASE}/sign-in/social`, async (c) => {
    const input = /** @type {unknown} */ (await c.req.json().catch(() => null));
    const callbackURL =
      typeof input === "object" && input !== null && "callbackURL" in input
        ? input.callbackURL
        : undefined;
    setCookie(c, SESSION_COOKIE, "signed-in", {
      path: BASE,
      httpOnly: true,
      sameSite: "Lax",
    });
    return c.json({
      url: sameOriginUrl(callbackURL, c.req.url),
      redirect: true,
    });
  });

  routes.post(`${BASE}/sign-out`, (c) => {
    deleteCookie(c, SESSION_COOKIE, { path: BASE });
    return c.json({ success: true });
  });

  return routes;
};

/**
 * A mint that asks the mint route of `scripts/test-tokens.mjs`, in process.
 * One key, one signing path: the routes here never hold the key themselves.
 *
 * @param {Hono} tokenRoutes
 * @returns {Mint}
 */
export const mintThrough = (tokenRoutes) => (sub, email) =>
  Promise.resolve(
    tokenRoutes.request(`${BASE}/__test/mint`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ sub, email }),
    }),
  );

/**
 * The callback, when it is a page of this origin; else the start page.
 *
 * @param {unknown} callbackURL
 * @param {string} requestUrl
 * @returns {string}
 */
const sameOriginUrl = (callbackURL, requestUrl) => {
  const origin = new URL(requestUrl).origin;
  if (typeof callbackURL !== "string") return `${origin}/`;
  try {
    const target = new URL(callbackURL, origin);
    return target.origin === origin ? target.toString() : `${origin}/`;
  } catch {
    return `${origin}/`;
  }
};

/**
 * What Neon's server answers for a session: the shape the client reads, with
 * the JWT in `session.token` (see `getAccessToken` in `app/src/auth-client.ts`).
 *
 * @param {string} token
 */
const sessionBody = (token) => ({
  session: {
    id: "local-session",
    token,
    userId: LOCAL_USER.sub,
    expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
  },
  user: {
    id: LOCAL_USER.sub,
    email: LOCAL_USER.email,
    name: "Local test user",
    emailVerified: true,
    image: null,
  },
});
