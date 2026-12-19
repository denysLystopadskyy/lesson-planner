import { describe, expect, it } from "vitest";

import {
  safeErrorText,
  targetRefusal,
  verdict,
} from "../scripts/rehearsal-guard.mts";

/**
 * The guards of the rehearsal script (batch 8.6a, test condition C9; final
 * review findings 1 and 2, scoped review findings 1 and 2).
 *
 * The rehearsal moves the data it is given, so it runs only on the branch
 * that the person names, never on production, and the repository is public,
 * so nothing it prints may hold the connection string, a user id or her data.
 * Equivalence partitioning over the inputs of `targetRefusal`, the errors
 * `safeErrorText` meets, and the results `verdict` sums up. Component testing
 * of a pure module; the values below are made up.
 */

const SECRET = "FAKESECRET";
const HOST = "c-5.eu-central-1.aws.neon.tech/neondb?sslmode=require";
const at = (host: string, rest = HOST.slice(HOST.indexOf("/"))): string =>
  `postgresql://neondb_owner:${SECRET}@${host}${rest}`;
const BRANCH = at(`ep-branch-111111-pooler.${HOST.split("/")[0] ?? ""}`);
const PRODUCTION = at(`ep-prod-222222-pooler.${HOST.split("/")[0] ?? ""}`);
const PROD = "ep-prod-222222";
const MINE = "ep-branch-111111";
const FLAG = ["--on-a-branch"];

describe("C9 the rehearsal runs only on the named branch — equivalence partitioning", () => {
  it("the named branch, production named, the flag given: allowed", () => {
    expect(targetRefusal(BRANCH, PROD, MINE, FLAG)).toBeNull();
  });

  it("the direct (not pooled) host of the named branch: allowed", () => {
    expect(
      targetRefusal(BRANCH.replace("-pooler", ""), PROD, MINE, FLAG),
    ).toBeNull();
  });

  it("the named branch in capitals: allowed (a host name has no case)", () => {
    expect(
      targetRefusal(BRANCH.replace("ep-branch", "EP-BRANCH"), PROD, MINE, FLAG),
    ).toBeNull();
  });

  it("a local container, named as localhost: allowed (for trying it)", () => {
    expect(
      targetRefusal(
        "postgres://postgres:test@localhost:55432/postgres",
        PROD,
        "localhost",
        FLAG,
      ),
    ).toBeNull();
  });

  it.each([
    ["no connection string", undefined, PROD, MINE, FLAG],
    ["an empty connection string", "", PROD, MINE, FLAG],
    ["production's endpoint", PRODUCTION, PROD, MINE, FLAG],
    [
      "production's direct host",
      PRODUCTION.replace("-pooler", ""),
      PROD,
      MINE,
      FLAG,
    ],
    [
      "production in capitals",
      PRODUCTION.replace("ep-prod", "EP-PROD"),
      PROD,
      MINE,
      FLAG,
    ],
    [
      "production's pooler in capitals",
      PRODUCTION.replace("-pooler", "-POOLER"),
      PROD,
      MINE,
      FLAG,
    ],
    [
      "production percent-encoded",
      PRODUCTION.replace("222222", "22222%32"),
      PROD,
      MINE,
      FLAG,
    ],
    [
      "a host query parameter (it overrides the host)",
      `${BRANCH}&host=ep-prod-222222.${HOST.split("/")[0] ?? ""}`,
      PROD,
      MINE,
      FLAG,
    ],
    [
      "a hostaddr query parameter",
      `${BRANCH}&hostaddr=10.0.0.1`,
      PROD,
      MINE,
      FLAG,
    ],
    ["no host (pg would take PGHOST)", "postgres:///neondb", PROD, MINE, FLAG],
    ["production's endpoint not named", BRANCH, undefined, MINE, FLAG],
    ["the branch's endpoint not named", BRANCH, PROD, undefined, FLAG],
    [
      "another endpoint than the named branch",
      BRANCH,
      PROD,
      "ep-other-333333",
      FLAG,
    ],
    ["the branch named as production too", BRANCH, MINE, MINE, FLAG],
    ["an endpoint that is not an id", BRANCH, "production", MINE, FLAG],
    ["no --on-a-branch", BRANCH, PROD, MINE, []],
    ["a pasted psql command", `psql '${BRANCH}'`, PROD, MINE, FLAG],
    ["not a postgres URL", `https://${SECRET}@example.test/`, PROD, MINE, FLAG],
  ] as const)("%s: refused", (_title, url, production, branch, args) => {
    const refusal = targetRefusal(url, production, branch, args);

    expect(refusal).toEqual(expect.any(String));
    expect(refusal).not.toContain(SECRET);
  });

  it("a refusal never repeats the connection string", () => {
    const refusals = [
      targetRefusal(`psql '${BRANCH}'`, PROD, MINE, FLAG),
      targetRefusal(PRODUCTION, PROD, MINE, FLAG),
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
      { code: "22P02" },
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

describe("C9 the verdict: nothing compared is not a pass — equivalence partitioning", () => {
  it("accounts compared, all equal: passes", () => {
    expect(verdict(2, true)).toEqual({ line: "Result: all equal", code: 0 });
  });

  it("accounts compared, not all equal: fails", () => {
    expect(verdict(2, false)).toEqual({
      line: "Result: NOT all equal",
      code: 1,
    });
  });

  it("no account compared: fails, and says so", () => {
    expect(verdict(0, true)).toEqual({
      line: "Result: NOTHING COMPARED (no account to move: is this the right branch?)",
      code: 1,
    });
  });
});
