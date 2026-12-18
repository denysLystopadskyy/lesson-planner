import { createLocalJWKSet, jwtVerify } from "jose";
import { afterEach, describe, expect, it, vi } from "vitest";

import { app as deployedApp } from "../api/[...all].js";
import {
  LOCAL_USER,
  SESSION_COOKIE,
  createLocalSignInRoutes,
  mintThrough,
} from "./local-sign-in.mjs";
import { createTestTokenRoutes } from "./test-tokens.mjs";

/**
 * C7 of batch 7.5: the local test sign-in.
 *
 * `scripts/serve.mjs` and `scripts/dev.mjs` mount these routes, so a person
 * can open a signed-in planner on a fresh clone. They answer the three routes
 * the sign-in client calls, under the path the local build points it at. The
 * rules under test besides the happy path:
 *
 * - **They never pair with a real database**, like the mint: with
 *   `DATABASE_URL` set every route answers 403.
 * - **The deployed application answers none of them.** Nothing deployed
 *   imports this file; the last group proves the deployed app has no such
 *   route (the lesson of DEF-028: a test door in deployed code is a door).
 */

const BASE_URL = "http://localhost:4173/__neon-auth";
const ORIGIN = "http://localhost:4173";
const REAL_DATABASE = "postgres://someone@db.example.test/neondb";

/** @param {Record<string, string | undefined>} env */
const localAuth = (env) => {
  const tokens = createTestTokenRoutes(env);
  const routes = createLocalSignInRoutes({ env, mint: mintThrough(tokens) });
  return { tokens, routes };
};

/** @param {import("hono").Hono} routes @param {string} [cookie] */
const getSession = (routes, cookie) =>
  routes.request(`${ORIGIN}/__neon-auth/get-session`, {
    headers: cookie === undefined ? {} : { cookie },
  });

/** @param {import("hono").Hono} routes @param {string} callbackURL */
const signIn = (routes, callbackURL) =>
  routes.request(`${ORIGIN}/__neon-auth/sign-in/social`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ provider: "google", callbackURL }),
  });

/** @param {import("hono").Hono} routes @param {string} cookie */
const signOut = (routes, cookie) =>
  routes.request(`${ORIGIN}/__neon-auth/sign-out`, {
    method: "POST",
    headers: { cookie, "content-type": "application/json" },
    body: "{}",
  });

/** The `name=value` part of the session cookie a response sets. */
const cookieOf = (/** @type {Response} */ response) => {
  const header = response.headers.get("set-cookie") ?? "";
  const pair = header.split(";")[0] ?? "";
  return pair.startsWith(`${SESSION_COOKIE}=`) ? pair : null;
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe("the local sign-in — state transition testing", () => {
  it("signed out: the session request answers 200 and null", async () => {
    const { routes } = localAuth({ NEON_AUTH_BASE_URL: BASE_URL });

    const response = await getSession(routes);

    expect(response.status).toBe(200);
    expect(await response.json()).toBeNull();
  });

  it("sign in: sets the cookie and sends the client back to its page", async () => {
    const { routes } = localAuth({ NEON_AUTH_BASE_URL: BASE_URL });

    const response = await signIn(routes, `${ORIGIN}/#/account`);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      url: `${ORIGIN}/#/account`,
      redirect: true,
    });
    expect(cookieOf(response)).not.toBeNull();
    const header = response.headers.get("set-cookie") ?? "";
    expect(header).toMatch(/HttpOnly/i);
    expect(header).toMatch(/Path=\/__neon-auth/i);
  });

  it("signed in: the session is the test user's, with a token the local key set verifies", async () => {
    const { routes, tokens } = localAuth({ NEON_AUTH_BASE_URL: BASE_URL });
    const cookie = cookieOf(await signIn(routes, `${ORIGIN}/`));
    expect(cookie).not.toBeNull();

    const response = await getSession(routes, cookie ?? "");

    expect(response.status).toBe(200);
    const body =
      /** @type {{ session: { token: string }, user: { email: string } }} */ (
        await response.json()
      );
    expect(body.user.email).toBe(LOCAL_USER.email);
    const jwks = /** @type {import("jose").JSONWebKeySet} */ (
      await (await tokens.request("/__neon-auth/.well-known/jwks.json")).json()
    );
    const { payload } = await jwtVerify(
      body.session.token,
      createLocalJWKSet(jwks),
      { algorithms: ["EdDSA"], issuer: ORIGIN, audience: ORIGIN },
    );
    expect(payload).toMatchObject({
      sub: LOCAL_USER.sub,
      email: LOCAL_USER.email,
    });
  });

  it("sign out: removes the cookie, and the next session request answers null", async () => {
    const { routes } = localAuth({ NEON_AUTH_BASE_URL: BASE_URL });
    const cookie = cookieOf(await signIn(routes, `${ORIGIN}/`)) ?? "";

    const response = await signOut(routes, cookie);

    expect(response.status).toBe(200);
    const header = response.headers.get("set-cookie") ?? "";
    expect(header).toContain(`${SESSION_COOKIE}=`);
    expect(header).toMatch(/Max-Age=0/i);
    // The browser drops the cookie, so the next request carries none.
    expect(await (await getSession(routes)).json()).toBeNull();
  });

  it("a callback to another site is not followed: the client goes to the start page", async () => {
    const { routes } = localAuth({ NEON_AUTH_BASE_URL: BASE_URL });

    const response = await signIn(routes, "https://elsewhere.example.test/");

    expect(await response.json()).toEqual({
      url: `${ORIGIN}/`,
      redirect: true,
    });
  });
});

describe("the local sign-in and a real database — equivalence partitioning", () => {
  it.each([
    [
      "the session request",
      (/** @type {import("hono").Hono} */ r) =>
        getSession(r, `${SESSION_COOKIE}=signed-in`),
    ],
    [
      "sign in",
      (/** @type {import("hono").Hono} */ r) => signIn(r, `${ORIGIN}/`),
    ],
    [
      "sign out",
      (/** @type {import("hono").Hono} */ r) =>
        signOut(r, `${SESSION_COOKIE}=signed-in`),
    ],
  ])(
    "with DATABASE_URL set, %s answers 403 and says why",
    async (_name, call) => {
      vi.spyOn(console, "warn").mockImplementation(() => {});
      const { routes } = localAuth({
        NEON_AUTH_BASE_URL: BASE_URL,
        DATABASE_URL: REAL_DATABASE,
      });

      const response = await call(routes);

      expect(response.status).toBe(403);
      const answer = /** @type {{ error?: unknown }} */ (await response.json());
      expect(String(answer.error)).toContain("DATABASE_URL");
      expect(response.headers.get("set-cookie")).toBeNull();
    },
  );
});

describe("the deployed application — equivalence partitioning", () => {
  it.each([
    ["GET", "/__neon-auth/get-session"],
    ["POST", "/__neon-auth/sign-in/social"],
    ["POST", "/__neon-auth/sign-out"],
    ["GET", "/api/__neon-auth/get-session"],
    ["POST", "/api/__neon-auth/sign-in/social"],
    ["POST", "/api/__neon-auth/sign-out"],
  ])("answers %s %s with 404", async (method, path) => {
    const response = await deployedApp.request(path, { method });

    expect(response.status).toBe(404);
  });
});
