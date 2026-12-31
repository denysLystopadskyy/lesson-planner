import { describe, expect, it } from "vitest";

import {
  safeErrorText,
  serverRefusal,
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
const LOCAL = ["--on-a-local-container"];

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

  it("the parameters Neon gives (sslmode, channel_binding): allowed", () => {
    expect(
      targetRefusal(`${BRANCH}&channel_binding=require`, PROD, MINE, FLAG),
    ).toBeNull();
  });

  it("a local container, named as localhost, with its own flag: allowed (for trying it)", () => {
    expect(
      targetRefusal(
        "postgres://postgres:test@localhost:55432/postgres",
        PROD,
        "localhost",
        LOCAL,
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
    [
      "the named branch's label on another domain",
      at("ep-branch-111111.evil.example/db"),
      PROD,
      MINE,
      FLAG,
    ],
    [
      "the named branch's label before production's host",
      at(`ep-branch-111111.ep-prod-222222.${HOST.split("/")[0] ?? ""}`),
      PROD,
      MINE,
      FLAG,
    ],
    [
      "a percent sign in the host",
      at(`ep-branch-111111%2eep-prod-222222.${HOST.split("/")[0] ?? ""}`),
      PROD,
      MINE,
      FLAG,
    ],
    [
      "an options parameter",
      `${BRANCH}&options=endpoint%3D${PROD}`,
      PROD,
      MINE,
      FLAG,
    ],
    ["a port parameter", `${BRANCH}&port=5433`, PROD, MINE, FLAG],
    [
      "an sslrootcert parameter",
      `${BRANCH}&sslrootcert=/etc/passwd`,
      PROD,
      MINE,
      FLAG,
    ],
    [
      "localhost named, another host whose first label is localhost",
      "postgres://p:t@localhost.evil.example/db",
      PROD,
      "localhost",
      FLAG,
    ],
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
  it("messages compared, all equal: passes", () => {
    expect(verdict(2, 14, true)).toEqual({
      line: "Result: all equal",
      code: 0,
    });
  });

  it("messages compared, not all equal: fails", () => {
    expect(verdict(2, 14, false)).toEqual({
      line: "Result: NOT all equal",
      code: 1,
    });
  });

  it("no account compared: fails, and says so", () => {
    expect(verdict(0, 0, true)).toEqual({
      line: "Result: NOTHING COMPARED (no account to move: a branch that is not a fresh copy of production, or one rehearsed already?)",
      code: 1,
    });
  });

  it("accounts but not one payment message: fails, and says so", () => {
    expect(verdict(2, 0, true)).toEqual({
      line: "Result: NOTHING COMPARED (no payment message in any account)",
      code: 1,
    });
  });
});

describe("C9 the guard's gaps of the fourth scoped review, closed in batch 8.6b — equivalence partitioning", () => {
  // DEF-057: `new URL` trims a leading space, `pg-connection-string` does not,
  // so the guard and the driver read different hosts.
  it.each([
    ["a leading space", ` ${BRANCH}`],
    ["a trailing space", `${BRANCH} `],
    ["a leading new line", `\n${BRANCH}`],
    ["a tab inside", BRANCH.replace("@", "@\t")],
  ])("DEF-057: a connection string with %s is refused", (_title, url) => {
    expect(targetRefusal(url, PROD, MINE, FLAG)).toEqual(expect.any(String));
  });

  // DEF-058: an endpoint id written with `-pooler` was accepted, and a
  // production id with `-pooler` was never matched against the host.
  it.each([
    ["production", PRODUCTION, `${PROD}-pooler`, PROD],
    ["the branch", BRANCH, PROD, `${MINE}-pooler`],
  ])("DEF-058: %s named with -pooler is refused", (_title, url, prod, mine) => {
    expect(targetRefusal(url, prod, mine, FLAG)).toEqual(expect.any(String));
  });

  // The open port for localhost: an SSH tunnel to production looks like a
  // local container. localhost now needs its own flag, so a release-day run
  // (`--on-a-branch`) never reaches localhost, and the script asks the server
  // whether it is Neon (`serverRefusal`).
  it("localhost with --on-a-branch: refused", () => {
    expect(
      targetRefusal(
        "postgres://postgres:test@localhost:55432/postgres",
        PROD,
        "localhost",
        FLAG,
      ),
    ).toEqual(expect.any(String));
  });

  it("a Neon branch with --on-a-local-container: refused", () => {
    expect(targetRefusal(BRANCH, PROD, MINE, LOCAL)).toEqual(
      expect.any(String),
    );
  });

  it.each([
    ["a local container that answers as Neon (a tunnel)", "localhost", true],
    ["a branch that does not answer as Neon", MINE, false],
  ])("the server check: %s is refused", (_title, branch, isNeon) => {
    expect(serverRefusal(isNeon, branch)).toEqual(expect.any(String));
  });

  it.each([
    ["a local container that is not Neon", "localhost", false],
    ["a branch that answers as Neon", MINE, true],
  ])("the server check: %s is allowed", (_title, branch, isNeon) => {
    expect(serverRefusal(isNeon, branch)).toBeNull();
  });
});
