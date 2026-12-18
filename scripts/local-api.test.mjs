import { describe, expect, it } from "vitest";

import { prepareLocalEnv } from "./local-api.mjs";

/**
 * Batch 7.5: the two sign-in settings a local server fills when a person did
 * not set them. Equivalence partitioning on the environment: nothing set, a
 * value already set, and a real database.
 *
 * The rule under test besides the happy path: **never with `DATABASE_URL`.**
 * Then the API talks to a real database, and the local sign-in must not be
 * made to work against it.
 */
describe("prepareLocalEnv — equivalence partitioning on the environment", () => {
  it("nothing set: points the token check here and admits the test address", () => {
    /** @type {Record<string, string | undefined>} */
    const env = {};

    prepareLocalEnv(4173, env);

    expect(env).toEqual({
      NEON_AUTH_BASE_URL: "http://localhost:4173/__neon-auth",
      ALLOWED_EMAILS: "planner-e2e@example.test",
    });
  });

  it("values already set: keeps them", () => {
    /** @type {Record<string, string | undefined>} */
    const env = {
      NEON_AUTH_BASE_URL: "http://localhost:9999/__neon-auth",
      ALLOWED_EMAILS: "someone@example.test",
    };

    prepareLocalEnv(5173, env);

    expect(env).toEqual({
      NEON_AUTH_BASE_URL: "http://localhost:9999/__neon-auth",
      ALLOWED_EMAILS: "someone@example.test",
    });
  });

  it("DATABASE_URL set: fills nothing", () => {
    /** @type {Record<string, string | undefined>} */
    const env = { DATABASE_URL: "postgres://someone@db.example.test/neondb" };

    prepareLocalEnv(4173, env);

    expect(env).toEqual({
      DATABASE_URL: "postgres://someone@db.example.test/neondb",
    });
  });
});
