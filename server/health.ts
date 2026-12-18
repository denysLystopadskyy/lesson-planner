import { Hono } from "hono";

import { pingDb } from "./db.ts";

/** Whether sign-in can work on this deployment. */
export type AuthHealth = "ready" | "unconfigured";

/**
 * Can this deployment sign anyone in?
 *
 * It used to ask whether the auth tables existed in our database, because we
 * ran the auth server. Neon runs it now (batch 5.5) and owns those tables in
 * its own `neon_auth` schema, so that question stopped being about us.
 *
 * What is left is the thing this deployment actually controls: whether the
 * allowlist webhook can verify that a request came from Neon. Without
 * `NEON_AUTH_BASE_URL` it cannot fetch the signing keys, so it refuses every
 * sign-up — and this route says so rather than leaving it to be discovered by
 * somebody who cannot sign in.
 *
 * It makes no network call. Reaching Neon on every health check would turn a
 * cheap route into a slow one and make our health depend on theirs.
 */
export const authHealth = (): AuthHealth =>
  process.env["NEON_AUTH_BASE_URL"] ? "ready" : "unconfigured";

/** The health route, mounted under `/api` by `app.ts`. */
export const healthRoutes = new Hono();

/**
 * The deployment's own identity, never the app's data.
 *
 * Both variables are Vercel *system* variables, which are public by definition —
 * the commit SHA is already visible in the repository and the region is visible
 * in a response header. No secret is read here, and none should be: this route
 * answers before anyone has signed in.
 *
 * `null` rather than a guess when a variable is absent. Locally there is no
 * deployment, so there is no commit and no region, and saying so is more useful
 * than "unknown" — a caller can tell "not deployed" from "deployed and broken".
 */
healthRoutes.get("/health", async (c) => {
  const db = await pingDb();
  const auth = authHealth();

  return c.json({
    ok: true,
    commit: process.env["VERCEL_GIT_COMMIT_SHA"] ?? null,
    region: process.env["VERCEL_REGION"] ?? null,
    db: db.status,
    dbQueryMs: db.status === "unconfigured" ? null : db.queryMs,
    // Separate from `db` on purpose: sign-in no longer lives in this database
    // at all, so a healthy database says nothing about whether anyone can sign
    // in. It reports whether the allowlist webhook can verify Neon's signature,
    // which is the part of sign-in this deployment is responsible for.
    auth,
  });
});
