import { describe, expect, it } from "vitest";

import { safeErrorText, targetRefusal } from "../scripts/rehearsal-guard.mts";

/**
 * The guards of the rehearsal script (batch 8.6a, test condition C9; final
 * review findings 1 and 2).
 *
 * The rehearsal moves the data it is given, so it must refuse production, and
 * the repository is public, so nothing it prints may hold the connection
 * string, a user id or her data. Equivalence partitioning over the inputs of
 * `targetRefusal` and the errors `safeErrorText` meets. Component testing of a
 * pure module; the values below are made up.
 */

const SECRET = "FAKESECRET";
const BRANCH = `postgresql://neondb_owner:${SECRET}@ep-branch-111111-pooler.c-5.eu-central-1.aws.neon.tech/neondb?sslmode=require`;
const PRODUCTION = `postgresql://neondb_owner:${SECRET}@ep-prod-222222-pooler.c-5.eu-central-1.aws.neon.tech/neondb?sslmode=require`;
const FLAG = ["--on-a-branch"];

describe("C9 the rehearsal refuses every target but a named branch — equivalence partitioning", () => {
  it("a branch, production named, the flag given: allowed", () => {
    expect(targetRefusal(BRANCH, "ep-prod-222222", FLAG)).toBeNull();
  });

  it("the direct (not pooled) host of a branch: allowed", () => {
    expect(
      targetRefusal(BRANCH.replace("-pooler", ""), "ep-prod-222222", FLAG),
    ).toBeNull();
  });

  it.each([
    ["no connection string", undefined, "ep-prod-222222", FLAG],
    ["an empty connection string", "", "ep-prod-222222", FLAG],
    ["production's endpoint", PRODUCTION, "ep-prod-222222", FLAG],
    [
      "production's direct host",
      PRODUCTION.replace("-pooler", ""),
      "ep-prod-222222",
      FLAG,
    ],
    ["production's endpoint not named", BRANCH, undefined, FLAG],
    ["an endpoint that is not an id", BRANCH, "production", FLAG],
    ["no --on-a-branch", BRANCH, "ep-prod-222222", []],
    ["a pasted psql command", `psql '${BRANCH}'`, "ep-prod-222222", FLAG],
    [
      "not a postgres URL",
      `https://${SECRET}@example.test/`,
      "ep-prod-222222",
      FLAG,
    ],
  ] as const)("%s: refused", (_title, url, production, args) => {
    const refusal = targetRefusal(url, production, args);

    expect(refusal).toEqual(expect.any(String));
    expect(refusal).not.toContain(SECRET);
  });

  it("a refusal never repeats the connection string", () => {
    const refusals = [
      targetRefusal(`psql '${BRANCH}'`, "ep-prod-222222", FLAG),
      targetRefusal(PRODUCTION, "ep-prod-222222", FLAG),
    ];

    for (const refusal of refusals) {
      expect(refusal).not.toContain("neondb_owner");
      expect(refusal).not.toContain("ep-branch");
    }
  });
});

describe("C9 an error shows its kind and code, never its message — equivalence partitioning", () => {
  it("a database error: its name and SQLSTATE", () => {
    const error = Object.assign(
      new Error(`Failed query: insert … params: ${SECRET}`),
      {
        code: "22P02",
      },
    );

    expect(safeErrorText(error)).toBe("Error (SQLSTATE 22P02)");
  });

  it("an error wrapped by drizzle: the code of its cause", () => {
    const cause = Object.assign(new Error(`params: ${SECRET}`), {
      code: "57P01",
    });
    const error = new Error(`Failed query: … ${SECRET}`, { cause });

    expect(safeErrorText(error)).toBe("Error (SQLSTATE 57P01)");
  });

  it("an error with no code: its name only", () => {
    expect(safeErrorText(new TypeError(`Invalid URL: ${SECRET}`))).toBe(
      "TypeError",
    );
  });

  it("something that is not an error", () => {
    expect(safeErrorText(SECRET)).toBe("an unknown error");
  });
});
