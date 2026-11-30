import { describe, expect, it, vi } from "vitest";
import { eraseAccount, type EraseSteps } from "./erase-account";

/**
 * The order of an erasure — plan batch 6.5, test condition C9.
 *
 * Technique: state transition testing. The states are "rows present", "rows
 * gone", "user gone" and "signed out", and the order is the point: the rows go
 * first, because a failure there must leave everything as it was, and the
 * sign-out comes last, whatever happened to the Neon user.
 */

const steps = (overrides: Partial<EraseSteps> = {}) => {
  const calls: string[] = [];
  const all: EraseSteps = {
    deleteRows: vi.fn(() => {
      calls.push("rows");
      return Promise.resolve({ documents: 3, versions: 1 });
    }),
    deleteAuthUser: vi.fn(() => {
      calls.push("user");
      return Promise.resolve({ ok: true });
    }),
    signOut: vi.fn(() => {
      calls.push("signOut");
      return Promise.resolve();
    }),
    ...overrides,
  };
  return { all, calls };
};

describe("eraseAccount — state transition", () => {
  it("rows, then the Neon user, then sign-out, in that order", async () => {
    const { all, calls } = steps();

    const result = await eraseAccount(all);

    expect(calls).toEqual(["rows", "user", "signOut"]);
    expect(result).toEqual({
      ok: true,
      authUserDeleted: true,
      signedOut: true,
    });
  });

  it("the rows cannot be deleted: stop, with nothing else touched and the reason kept", async () => {
    const { all, calls } = steps({
      deleteRows: () => Promise.reject(new Error("the server answered 500")),
    });

    const result = await eraseAccount(all);

    expect(calls).toEqual([]);
    expect(result).toEqual({ ok: false, error: "the server answered 500" });
  });

  it("the Neon user cannot be deleted: still signed out, and the result says the user stays", async () => {
    const { all, calls } = steps({
      deleteAuthUser: () => {
        return Promise.resolve({ ok: false, error: "deletion is disabled" });
      },
    });

    const result = await eraseAccount(all);

    expect(calls).toEqual(["rows", "signOut"]);
    expect(result).toEqual({
      ok: true,
      authUserDeleted: false,
      signedOut: true,
    });
  });

  it("the Neon user call throws: treated as not deleted, not as a failed erasure", async () => {
    const { all } = steps({
      deleteAuthUser: () => Promise.reject(new Error("network")),
    });

    expect(await eraseAccount(all)).toEqual({
      ok: true,
      authUserDeleted: false,
      signedOut: true,
    });
  });

  it("sign-out fails: the rows are gone, and the result says she is not signed out", async () => {
    const { all } = steps({
      signOut: () => Promise.reject(new Error("network")),
    });

    expect(await eraseAccount(all)).toEqual({
      ok: true,
      authUserDeleted: true,
      signedOut: false,
    });
  });
});
