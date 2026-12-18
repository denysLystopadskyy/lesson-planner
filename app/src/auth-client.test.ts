import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * `signOut` and the `{ error }` the auth client returns — batch 6.5 review
 * fix M1.
 *
 * Technique: equivalence partitioning on the client's answer to `signOut()`:
 * one partition for "no error" and one for "an error value". A `signOut` that
 * does not read a returned `{ error }` tells the teacher "You are signed out."
 * while the session is still alive.
 *
 * **The client here is a mock.** The real library does not return
 * `{ error }` for a refused sign-out: it throws on every answer that is not
 * 2xx (measured in batch 7.3). So these two tests check the guard in
 * `signOut` only. What the real library does is in
 * `auth-client.http.test.ts`.
 */

const signOutAnswer = vi.fn();

vi.mock("@neon/auth", () => ({
  createAuthClient: () => ({ signOut: signOutAnswer }),
}));
vi.mock("@neon/auth/react/adapters", () => ({
  BetterAuthReactAdapter: () => ({}),
}));

const loadSignOut = async () => {
  vi.resetModules();
  return (await import("./auth-client")).signOut;
};

describe("signOut — equivalence partitioning of the client's answer", () => {
  beforeEach(() => {
    vi.stubEnv("VITE_NEON_AUTH_URL", "https://auth.example.test");
    signOutAnswer.mockReset();
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("resolves when the client answers without an error", async () => {
    signOutAnswer.mockResolvedValue({ data: { success: true }, error: null });
    const signOut = await loadSignOut();

    await expect(signOut()).resolves.toBeUndefined();
  });

  it("rejects, with the reason, when the client answers with an error value", async () => {
    signOutAnswer.mockResolvedValue({
      data: null,
      error: { status: 500, message: "session store down" },
    });
    const signOut = await loadSignOut();

    await expect(signOut()).rejects.toThrow("session store down");
  });
});
