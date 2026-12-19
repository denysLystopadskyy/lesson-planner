/**
 * Component tests for the helper of the rehearsal workflow (batch 8.6d).
 *
 * `.github/workflows/rehearse-move.yml` runs release-day steps 4 and 5 of
 * batch 8.6b: a Neon branch of production, the rehearsal of the move on it,
 * the two return runbooks once more, the branch deleted, and then, if asked,
 * one snapshot of production. The helper does every Neon call, so these tests
 * run it against a fake Neon API (`fakeNeon` below) and fake processes. The
 * repository and its Actions logs are public: test condition C8 checks that
 * no printed line holds a secret value. Every value below is made up.
 */
import { describe, expect, it } from "vitest";

import {
  branchName,
  childEnv,
  deleteBranch,
  findProduction,
  neonClient,
  readRehearsal,
  rehearse,
  takeSnapshot,
} from "./rehearsal-workflow.mjs";

const API = "https://console.neon.tech/api/v2";
const API_KEY = "napi_FAKEKEY0000";
const PROJECT = "fake-project-000001";
const PROD_BRANCH = "br-prod-000001";
const PROD_EP = "ep-prod-000001";
const NEW_BRANCH = "br-rehearsal-000002";
const NEW_EP = "ep-branch-000002";
const HOST = `${NEW_EP}.c-9.eu-central-1.aws.neon.tech`;
const PASSWORD = "FAKEPASSWORD9x";
const URI = `postgresql://neondb_owner:${PASSWORD}@${HOST}/neondb?sslmode=require&channel_binding=require`;
const USER_ID = "00000000-0000-4000-8000-00000000fa4e";
const HASH = "0123456789abcdef";
const NOW = new Date("2026-12-20T10:00:00Z");

/** Every value that must never appear in a printed line. */
const SECRETS = [
  API_KEY,
  PROJECT,
  PROD_BRANCH,
  PROD_EP,
  NEW_BRANCH,
  NEW_EP,
  HOST,
  PASSWORD,
  URI,
  USER_ID,
  HASH,
];

/** The values that the helper must mask before any later step can print them. */
const MASKED = [PROD_BRANCH, PROD_EP, NEW_BRANCH, NEW_EP, HOST, PASSWORD, URI];

/**
 * @typedef {{ origin: string, method: string, path: string, body: unknown }} Call
 * @typedef {{ id: string, name: string, default: boolean }} Branch
 */

/**
 * A fake of the Neon API v2, enough for the helper: branches, endpoints,
 * operations, the connection URI and snapshots. `fail` makes one route answer
 * with a status; its body holds the connection string, so a test can see that
 * an error never prints a body.
 *
 * @param {{ fail?: Record<string, number>, operationStatus?: string,
 *   snapshots?: string[], defaultBranch?: boolean,
 *   productionEndpoint?: string, newEndpoint?: string }} [options]
 */
function fakeNeon(options = {}) {
  /** @type {Call[]} */
  const calls = [];
  /** @type {Branch[]} */
  const branches = [
    {
      id: PROD_BRANCH,
      name: "production",
      default: options.defaultBranch ?? true,
    },
    { id: "br-preview-000003", name: "preview/claude/x", default: false },
  ];
  /** @type {Record<string, { id: string, type: string, host: string }[]>} */
  const endpoints = {
    [PROD_BRANCH]: [
      {
        id: "ep-readonly-000009",
        type: "read_only",
        host: "ep-readonly-000009.x.neon.tech",
      },
      {
        id: options.productionEndpoint ?? PROD_EP,
        type: "read_write",
        host: `${PROD_EP}.x.neon.tech`,
      },
    ],
  };
  const snapshots = (options.snapshots ?? []).map((name) => ({
    id: `snap-${name}`,
    name,
  }));
  let operationPolls = 0;

  /**
   * @param {number} status
   * @param {unknown} body
   */
  const answer = (status, body) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { "content-type": "application/json" },
    });

  /** @type {typeof globalThis.fetch} */
  const fakeFetch = async (input, init) => {
    const url = new URL(String(input));
    const method = init?.method ?? "GET";
    const path = url.pathname.replace("/api/v2", "") + url.search;
    const body =
      init?.body === undefined ? undefined : JSON.parse(String(init.body));
    calls.push({ origin: url.origin, method, path, body });
    const headers = new Headers(init?.headers);
    if (headers.get("authorization") !== `Bearer ${API_KEY}`) {
      return answer(401, { message: "no key" });
    }
    const route = `${method} ${url.pathname.replace(`/api/v2/projects/${PROJECT}`, "")}`;
    const failure = options.fail?.[route];
    if (failure !== undefined) {
      return answer(failure, { message: `broken; the string was ${URI}` });
    }
    if (!url.pathname.startsWith(`/api/v2/projects/${PROJECT}/`)) {
      return answer(404, { message: "not found" });
    }
    if (route === "GET /branches") return answer(200, { branches });
    const endpointsOf = /^GET \/branches\/([^/]+)\/endpoints$/.exec(route);
    if (endpointsOf) {
      return answer(200, { endpoints: endpoints[endpointsOf[1] ?? ""] ?? [] });
    }
    if (route === "POST /branches") {
      const request = /** @type {{ branch: { name: string } }} */ (body);
      const branch = {
        id: NEW_BRANCH,
        name: request.branch.name,
        default: false,
      };
      branches.push(branch);
      const endpoint = {
        id: options.newEndpoint ?? NEW_EP,
        type: "read_write",
        host: HOST,
      };
      endpoints[NEW_BRANCH] = [endpoint];
      return answer(201, {
        branch,
        endpoints: [endpoint],
        operations: [{ id: "op-create", status: "running" }],
      });
    }
    if (route === "GET /operations/op-create") {
      operationPolls += 1;
      const status =
        operationPolls < 2
          ? "running"
          : (options.operationStatus ?? "finished");
      return answer(200, { operation: { id: "op-create", status } });
    }
    if (route === "GET /operations/op-snapshot") {
      return answer(200, {
        operation: { id: "op-snapshot", status: "finished" },
      });
    }
    if (route === "GET /connection_uri") return answer(200, { uri: URI });
    const one = /^(GET|DELETE) \/branches\/([^/]+)$/.exec(route);
    if (one) {
      const index = branches.findIndex((branch) => branch.id === one[2]);
      if (index === -1) return answer(404, { message: "not found" });
      const branch = branches[index];
      if (one[1] === "DELETE") branches.splice(index, 1);
      return answer(200, { branch, operations: [] });
    }
    if (route === "GET /snapshots") return answer(200, { snapshots });
    const snapshotOf = /^POST \/branches\/([^/]+)\/snapshot$/.exec(route);
    if (snapshotOf) {
      const name = url.searchParams.get("name") ?? "";
      snapshots.push({ id: "snap-new", name });
      return answer(201, {
        snapshot: { id: "snap-new", name },
        operations: [{ id: "op-snapshot", status: "running" }],
      });
    }
    return answer(404, { message: "not found" });
  };

  const api = neonClient({
    fetch: fakeFetch,
    apiKey: API_KEY,
    projectId: PROJECT,
  });
  return { api, calls, branches, snapshots };
}

/** @param {{ name: string, result: string }[]} checks */
const block = (checks) =>
  checks.map(({ name, result }) => `  ${name}: ${result}`);

const EQUAL_BLOCK = [
  "  groups, dates and month rows after the move: equal",
  `  payment messages after the move: equal (before ${HASH}, after ${HASH})`,
  "  old documents unchanged by the move: equal",
  "  document after the way back: equal; its messages: equal",
  "  after part B and the move again: equal; its messages: equal",
];

/**
 * The output of `scripts/rehearse-move.mts`, in its shape on 2026-12-19.
 *
 * @param {{ accounts?: number, blocks?: string[][], result?: string }} [options]
 */
const rehearsalOutput = (options = {}) => {
  const blocks = options.blocks ?? [EQUAL_BLOCK, EQUAL_BLOCK];
  return [
    `Endpoint: ${NEW_EP} (check that it is the branch's)`,
    `Accounts to move: ${String(options.accounts ?? blocks.length)}`,
    ...blocks.flatMap((lines, index) => [
      `Account ${String(index + 1)}:`,
      ...lines,
    ]),
    options.result ?? "Result: all equal",
    "",
  ].join("\n");
};

/**
 * The fake database of the runbook check: one moved account. `psql` answers
 * the helper's queries and runs the two runbooks on this state.
 *
 * @param {{ lockAfterReturn?: boolean, returnFails?: boolean, movedAccounts?: number }} [options]
 */
function fakeDatabase(options = {}) {
  const state = { moved: true, locked: false };
  /** @type {string[]} */
  const scripts = [];
  /** @type {(uri: string, sql: string) => Promise<import("./rehearsal-workflow.mjs").ProcessResult>} */
  const psql = async (uri, sql) => {
    expect(uri).toBe(URI);
    scripts.push(sql);
    if (sql.includes("{{SUB}}"))
      throw new Error("the runbook still holds {{SUB}}");
    if (sql.includes("RETURN-FILE")) {
      if (options.returnFails === true) {
        return {
          code: 3,
          stdout: "",
          stderr: `psql:<stdin>:40: ERROR:  P0001\nDETAIL: Failing row contains (${USER_ID}, Fake Group, 123.00)\n`,
        };
      }
      state.moved = false;
      state.locked = options.lockAfterReturn ?? true;
      return { code: 0, stdout: "", stderr: "" };
    }
    if (sql.includes("REOPEN-FILE")) {
      if (!state.moved && state.locked) state.locked = false;
      return { code: 0, stdout: "", stderr: "" };
    }
    if (sql.includes("moved_at is null")) {
      return {
        code: 0,
        stdout: `${String(!state.moved)},${String(state.locked)}\n`,
        stderr: "",
      };
    }
    if (sql.includes("select user_id from planners")) {
      return {
        code: 0,
        stdout: (options.movedAccounts ?? 1) === 0 ? "" : `${USER_ID}\n`,
        stderr: "",
      };
    }
    return { code: 1, stdout: "", stderr: "unknown query" };
  };
  /** @param {string} name */
  const readRunbook = async (name) => {
    if (name === "return-to-documents.sql")
      return "-- RETURN-FILE\nselect '{{SUB}}';\n";
    if (name === "reopen-after-return.sql")
      return "-- REOPEN-FILE\nselect '{{SUB}}';\n";
    throw new Error(`no runbook ${name}`);
  };
  return { psql, readRunbook, state, scripts };
}

/**
 * A full run of `rehearse` against the fakes; records what was printed, in
 * order, and when the rehearsal process started.
 *
 * @param {{ neon?: Parameters<typeof fakeNeon>[0],
 *   database?: Parameters<typeof fakeDatabase>[0],
 *   rehearsal?: import("./rehearsal-workflow.mjs").ProcessResult | Error }} [options]
 */
async function run(options = {}) {
  const neon = fakeNeon(options.neon);
  const database = fakeDatabase(options.database);
  /** @type {string[]} */
  const printed = [];
  /** @type {string[]} */
  const summaries = [];
  /** @type {Record<string, string>} */
  const exported = {};
  /** @type {Record<string, string>[]} */
  const childEnvs = [];
  let printedBeforeRehearsal = -1;
  const code = await rehearse({
    api: neon.api,
    runId: "77",
    runAttempt: "2",
    now: () => NOW,
    sleep: async () => {},
    parentEnv: {
      PATH: "/usr/bin",
      HOME: "/home/runner",
      NEON_API_KEY: API_KEY,
      NEON_PROJECT_ID: PROJECT,
      GITHUB_TOKEN: "ghs_FAKE",
    },
    runRehearsal: async (env) => {
      childEnvs.push(env);
      printedBeforeRehearsal = printed.length;
      const result = options.rehearsal ?? {
        code: 0,
        stdout: rehearsalOutput(),
        stderr: "",
      };
      if (result instanceof Error) throw result;
      return result;
    },
    psql: database.psql,
    readRunbook: database.readRunbook,
    print: (line) => printed.push(line),
    exportEnv: (name, value) => {
      exported[name] = value;
    },
    summary: (lines) => summaries.push(...lines),
  });
  return {
    code,
    neon,
    database,
    printed,
    summaries,
    exported,
    childEnvs,
    printedBeforeRehearsal,
  };
}

/** @param {string[]} lines */
const visible = (lines) =>
  lines.filter((line) => !line.startsWith("::add-mask::"));

/** @param {string[]} lines */
const masks = (lines) =>
  lines
    .filter((line) => line.startsWith("::add-mask::"))
    .map((line) => line.slice(12));

const rehearsalBranches = (/** @type {Branch[]} */ branches) =>
  branches.filter((branch) => branch.name.startsWith("rehearsal/"));

describe("C1 production is the default branch and its read-write endpoint — equivalence partitioning", () => {
  it("finds the default branch and its read_write endpoint, not the read_only one", async () => {
    const { api } = fakeNeon();
    await expect(findProduction(api)).resolves.toEqual({
      branchId: PROD_BRANCH,
      endpointId: PROD_EP,
    });
  });

  it("refuses a project with no default branch", async () => {
    const { api } = fakeNeon({ defaultBranch: false });
    await expect(findProduction(api)).rejects.toThrow(/default branch/);
  });

  it("refuses an endpoint id that is not ep-…", async () => {
    const { api } = fakeNeon({ productionEndpoint: "ep-prod-000001-pooler.x" });
    await expect(findProduction(api)).rejects.toThrow(/endpoint/);
  });
});

describe("C2 the branch of the run is always deleted — state transition testing", () => {
  it("a passing run: branch made from production, rehearsal, way back, branch deleted, exit 0", async () => {
    const result = await run();
    expect(result.code).toBe(0);
    const create = result.neon.calls.find((call) => call.method === "POST");
    expect(create?.body).toEqual({
      branch: {
        name: "rehearsal/run-77-2",
        parent_id: PROD_BRANCH,
        expires_at: "2026-12-20T12:00:00.000Z",
      },
      endpoints: [{ type: "read_write" }],
    });
    expect(result.childEnvs).toHaveLength(1);
    expect(
      result.database.scripts.some((sql) => sql.includes("REOPEN-FILE")),
    ).toBe(true);
    expect(rehearsalBranches(result.neon.branches)).toEqual([]);
    expect(result.exported).toEqual({ REHEARSAL_BRANCH_ID: NEW_BRANCH });
  });

  it("the rehearsal says NOT EQUAL: exit 1, the runbooks do not run, the branch is still deleted", async () => {
    const result = await run({
      rehearsal: {
        code: 1,
        stdout: rehearsalOutput({
          blocks: [
            EQUAL_BLOCK,
            block([
              {
                name: "groups, dates and month rows after the move",
                result: "NOT EQUAL",
              },
            ]),
          ],
          result: "Result: NOT all equal",
        }),
        stderr: "",
      },
    });
    expect(result.code).toBe(1);
    expect(result.database.scripts).toEqual([]);
    expect(rehearsalBranches(result.neon.branches)).toEqual([]);
  });

  it("the rehearsal process cannot start: exit 1, the branch is still deleted", async () => {
    const result = await run({
      rehearsal: new Error(`spawn failed for ${URI}`),
    });
    expect(result.code).toBe(1);
    expect(rehearsalBranches(result.neon.branches)).toEqual([]);
  });

  it("the branch's operation fails: no rehearsal, exit 1, the branch is still deleted", async () => {
    const result = await run({ neon: { operationStatus: "failed" } });
    expect(result.code).toBe(1);
    expect(result.childEnvs).toEqual([]);
    expect(rehearsalBranches(result.neon.branches)).toEqual([]);
  });

  it("the connection string cannot be read: exit 1, the branch is still deleted", async () => {
    const result = await run({
      neon: { fail: { "GET /connection_uri": 500 } },
    });
    expect(result.code).toBe(1);
    expect(result.childEnvs).toEqual([]);
    expect(rehearsalBranches(result.neon.branches)).toEqual([]);
  });

  it("the branch id is exported for the always-run clean-up step before anything else can fail", async () => {
    const result = await run({ neon: { operationStatus: "failed" } });
    expect(result.exported).toEqual({ REHEARSAL_BRANCH_ID: NEW_BRANCH });
  });

  it("production cannot be read: no branch is made, exit 1", async () => {
    const result = await run({ neon: { fail: { "GET /branches": 503 } } });
    expect(result.code).toBe(1);
    expect(result.neon.calls.some((call) => call.method === "POST")).toBe(
      false,
    );
  });
});

describe("C3 the rehearsal process sees no API key and the two endpoint ids from the API — equivalence partitioning", () => {
  it("childEnv keeps PATH and HOME and adds the three REHEARSAL_ values only", () => {
    expect(
      childEnv(
        {
          PATH: "/usr/bin",
          HOME: "/home/runner",
          NEON_API_KEY: API_KEY,
          GITHUB_TOKEN: "ghs_FAKE",
        },
        { url: URI, productionEndpoint: PROD_EP, branchEndpoint: NEW_EP },
      ),
    ).toEqual({
      PATH: "/usr/bin",
      HOME: "/home/runner",
      REHEARSAL_DATABASE_URL: URI,
      REHEARSAL_PRODUCTION_ENDPOINT: PROD_EP,
      REHEARSAL_BRANCH_ENDPOINT: NEW_EP,
    });
  });

  it("the rehearsal gets production's endpoint as the one to refuse, and the new branch's as its own", async () => {
    const { childEnvs } = await run();
    expect(childEnvs[0]).toEqual({
      PATH: "/usr/bin",
      HOME: "/home/runner",
      REHEARSAL_DATABASE_URL: URI,
      REHEARSAL_PRODUCTION_ENDPOINT: PROD_EP,
      REHEARSAL_BRANCH_ENDPOINT: NEW_EP,
    });
  });

  it("refuses to rehearse when the new branch reports production's endpoint", async () => {
    const result = await run({ neon: { newEndpoint: PROD_EP } });
    expect(result.code).toBe(1);
    expect(result.childEnvs).toEqual([]);
    expect(rehearsalBranches(result.neon.branches)).toEqual([]);
  });

  it.each([
    ["77", "2", "rehearsal/run-77-2"],
    ["123456789", "1", "rehearsal/run-123456789-1"],
  ])("branchName(%s, %s) is %s", (id, attempt, name) => {
    expect(branchName(id, attempt)).toBe(name);
  });

  it.each([
    [undefined, "1"],
    ["77", undefined],
    ["77; rm", "1"],
    ["", "1"],
  ])("branchName refuses run id %s and attempt %s", (id, attempt) => {
    expect(() => branchName(id, attempt)).toThrow(/run id/);
  });
});

describe("C4 reading the rehearsal's output — decision table testing", () => {
  it("R1 exit 0, two accounts, every check equal, Result: all equal → passed, 2 of 2", () => {
    const read = readRehearsal({
      code: 0,
      stdout: rehearsalOutput(),
      stderr: "",
    });
    expect(read).toMatchObject({ passed: true, accounts: 2, equal: 2 });
    expect(read.lines).toEqual(["Rehearsal: 2 of 2 accounts equal."]);
  });

  it("R2 a non-zero exit code → not passed, even when every line says equal", () => {
    const read = readRehearsal({
      code: 1,
      stdout: rehearsalOutput(),
      stderr: "",
    });
    expect(read.passed).toBe(false);
  });

  it("R3 one check NOT EQUAL → not passed, 1 of 2, the failed check named without hashes", () => {
    const failed = [...EQUAL_BLOCK];
    failed[1] = `  payment messages after the move: NOT EQUAL (before ${HASH}, after fedcba9876543210)`;
    const read = readRehearsal({
      code: 1,
      stdout: rehearsalOutput({
        blocks: [EQUAL_BLOCK, failed],
        result: "Result: NOT all equal",
      }),
      stderr: "",
    });
    expect(read).toMatchObject({ passed: false, accounts: 2, equal: 1 });
    expect(read.lines).toContain(
      "Account 2: payment messages after the move: NOT EQUAL",
    );
    expect(read.lines).toContain("Rehearsal: 1 of 2 accounts equal.");
    expect(read.lines.join("\n")).not.toMatch(/[0-9a-f]{16}/);
  });

  it("R4 no account to move → not passed", () => {
    const read = readRehearsal({
      code: 0,
      stdout: rehearsalOutput({ blocks: [], result: "Result: all equal" }),
      stderr: "",
    });
    expect(read).toMatchObject({ passed: false, accounts: 0 });
  });

  it("R5 fewer account blocks than accounts → not passed", () => {
    const read = readRehearsal({
      code: 0,
      stdout: rehearsalOutput({ accounts: 3 }),
      stderr: "",
    });
    expect(read.passed).toBe(false);
  });

  it("R6 a line of an unknown shape → not passed, and the line is not printed", () => {
    const stdout = rehearsalOutput().replace(
      "Result: all equal",
      "Fake Group: 123.00 EUR\nResult: all equal",
    );
    const read = readRehearsal({ code: 0, stdout, stderr: "" });
    expect(read.passed).toBe(false);
    expect(read.lines.join("\n")).not.toContain("Fake Group");
    expect(read.lines).toContain(
      "1 line of the rehearsal's output withheld (unknown shape).",
    );
  });

  it("R7 an account whose move answered 409 → not passed, the status printed", () => {
    const read = readRehearsal({
      code: 1,
      stdout: rehearsalOutput({
        blocks: [EQUAL_BLOCK, []],
        result: "Result: NOT all equal",
      }).replace("Account 2:\n", "Account 2: the move answered 409\n"),
      stderr: "",
    });
    expect(read.passed).toBe(false);
    expect(read.lines).toContain("Account 2: the move answered 409");
  });

  it("R8 a last line that is not 'Result: all equal' → not passed", () => {
    const read = readRehearsal({
      code: 0,
      stdout: rehearsalOutput({
        result: "Result: NOTHING COMPARED (no payment message in any account)",
      }),
      stderr: "",
    });
    expect(read.passed).toBe(false);
  });

  it("stderr: the script's own safe lines are printed, anything else is withheld", () => {
    const read = readRehearsal({
      code: 1,
      stdout: "",
      stderr: [
        "The rehearsal stopped: DatabaseError (SQLSTATE 22P02).",
        "Refused: add --on-a-branch to say that the database is a Neon branch. The script moves the data.",
        `error: invalid input syntax near "${USER_ID}"`,
      ].join("\n"),
    });
    expect(read.passed).toBe(false);
    expect(read.lines).toContain(
      "The rehearsal stopped: DatabaseError (SQLSTATE 22P02).",
    );
    expect(read.lines).toContain(
      "Refused: add --on-a-branch to say that the database is a Neon branch. The script moves the data.",
    );
    expect(read.lines.join("\n")).not.toContain(USER_ID);
    expect(read.lines).toContain(
      "1 line of the rehearsal's error output withheld.",
    );
  });
});

describe("C5 the two return runbooks once more, on one moved account — state transition testing", () => {
  it("return then reopen: moved_at empty and locked, then moved_at empty and not locked", async () => {
    const result = await run();
    expect(result.code).toBe(0);
    expect(visible(result.printed)).toEqual(
      expect.arrayContaining([
        "return-to-documents.sql on one moved account: moved_at is empty: yes; locked: yes.",
        "reopen-after-return.sql on that account: moved_at is empty: yes; locked: no.",
      ]),
    );
    const order = result.database.scripts.map((sql) =>
      sql.includes("RETURN-FILE")
        ? "return"
        : sql.includes("REOPEN-FILE")
          ? "reopen"
          : "query",
    );
    expect(order).toEqual(["query", "return", "query", "reopen", "query"]);
    expect(result.database.scripts[1]).toContain(USER_ID);
  });

  it("the planner is not locked after the return → exit 1", async () => {
    const result = await run({ database: { lockAfterReturn: false } });
    expect(result.code).toBe(1);
    expect(visible(result.printed)).toContain(
      "return-to-documents.sql on one moved account: moved_at is empty: yes; locked: no.",
    );
    expect(rehearsalBranches(result.neon.branches)).toEqual([]);
  });

  it("the return refuses: exit 1, only the SQLSTATE is printed, never psql's text", async () => {
    const result = await run({ database: { returnFails: true } });
    expect(result.code).toBe(1);
    expect(visible(result.printed)).toContain(
      "return-to-documents.sql failed (psql exit 3, SQLSTATE P0001).",
    );
    expect(visible(result.printed).join("\n")).not.toContain("Fake Group");
    expect(rehearsalBranches(result.neon.branches)).toEqual([]);
  });

  it("no account counts as moved after the rehearsal → exit 1, no runbook runs", async () => {
    const result = await run({ database: { movedAccounts: 0 } });
    expect(result.code).toBe(1);
    expect(
      result.database.scripts.some((sql) => sql.includes("RETURN-FILE")),
    ).toBe(false);
  });
});

describe("C6 the delete touches only this run's branch — equivalence partitioning", () => {
  it("deletes a rehearsal/ branch", async () => {
    const neon = fakeNeon();
    neon.branches.push({
      id: NEW_BRANCH,
      name: "rehearsal/run-1-1",
      default: false,
    });
    await expect(deleteBranch(neon.api, NEW_BRANCH)).resolves.toBe(
      "The Neon branch of this run was deleted.",
    );
    expect(rehearsalBranches(neon.branches)).toEqual([]);
  });

  it("a branch that is already gone is fine", async () => {
    const neon = fakeNeon();
    await expect(deleteBranch(neon.api, NEW_BRANCH)).resolves.toBe(
      "The Neon branch of this run was already deleted.",
    );
  });

  it.each([
    ["the default branch", PROD_BRANCH],
    ["a preview branch", "br-preview-000003"],
  ])("refuses %s, with no DELETE sent", async (_label, id) => {
    const neon = fakeNeon();
    await expect(deleteBranch(neon.api, id)).rejects.toThrow(/Refused/);
    expect(neon.calls.some((call) => call.method === "DELETE")).toBe(false);
  });
});

describe("C6 the delete refuses a default branch whatever its name — equivalence partitioning (fault F5)", () => {
  it("refuses a default branch even when it is named rehearsal/…", async () => {
    const neon = fakeNeon();
    neon.branches.push({
      id: "br-odd-000004",
      name: "rehearsal/run-9-9",
      default: true,
    });
    await expect(deleteBranch(neon.api, "br-odd-000004")).rejects.toThrow(
      /Refused/,
    );
    expect(neon.calls.some((call) => call.method === "DELETE")).toBe(false);
  });
});

describe("C7 the snapshot of production — decision table testing", () => {
  /** @param {string | undefined} asked @param {string[]} [existing] */
  const snapshot = async (asked, existing = []) => {
    const neon = fakeNeon({ snapshots: existing });
    /** @type {string[]} */
    const printed = [];
    const code = await takeSnapshot({
      api: neon.api,
      asked,
      today: "2026-12-20",
      sleep: async () => {},
      print: (line) => printed.push(line),
    });
    return { code, neon, printed };
  };

  it.each([["no"], [""], [undefined], ["Yes"]])(
    "not asked (%s): no Neon call at all, exit 0",
    async (asked) => {
      const { code, neon, printed } = await snapshot(asked);
      expect(code).toBe(0);
      expect(neon.calls).toEqual([]);
      expect(printed).toEqual(["Snapshot not asked for: none taken."]);
    },
  );

  it("asked, and none exists: one snapshot of production's branch, named for the day", async () => {
    const { code, neon, printed } = await snapshot("yes");
    expect(code).toBe(0);
    const posts = neon.calls.filter((call) => call.method === "POST");
    expect(posts.map((call) => call.path)).toEqual([
      `/projects/${PROJECT}/branches/${PROD_BRANCH}/snapshot?name=before-the-switch-2026-12-20`,
    ]);
    expect(visible(printed)).toEqual([
      "A snapshot of production was taken: before-the-switch-2026-12-20.",
    ]);
  });

  it("asked, but a manual snapshot exists: exit 1, no snapshot taken, none deleted", async () => {
    const { code, neon, printed } = await snapshot("yes", ["older"]);
    expect(code).toBe(1);
    expect(neon.calls.some((call) => call.method !== "GET")).toBe(false);
    expect(visible(printed)).toEqual([
      "No snapshot taken: the project has a manual snapshot already, and the Free plan allows one. Delete it in the Neon console first, or run without the snapshot.",
    ]);
  });
});

describe("C8 no secret value is printed — error guessing", () => {
  it.each([
    ["a passing run", {}],
    [
      "a failing rehearsal",
      {
        rehearsal: {
          code: 1,
          stdout: rehearsalOutput({ result: "Result: NOT all equal" }),
          stderr: `error: connection to ${URI} failed for ${USER_ID}`,
        },
      },
    ],
    ["a failing return", { database: { returnFails: true } }],
    ["an API error", { neon: { fail: { "GET /connection_uri": 500 } } }],
  ])(
    "%s: no visible line or summary holds a secret",
    async (_label, options) => {
      const result = await run(
        /** @type {Parameters<typeof run>[0]} */ (options),
      );
      for (const line of [...visible(result.printed), ...result.summaries]) {
        for (const secret of SECRETS) expect(line).not.toContain(secret);
      }
    },
  );

  it("each value a later step could print is masked before the rehearsal starts", async () => {
    const result = await run();
    const before = masks(
      result.printed.slice(0, result.printedBeforeRehearsal),
    );
    for (const value of MASKED) expect(before).toContain(value);
  });

  it("the user id is masked before the runbooks get it", async () => {
    const result = await run();
    expect(masks(result.printed)).toContain(USER_ID);
  });

  it("an API error prints the step and the status, never the URL or the body", async () => {
    const result = await run({
      neon: { fail: { "GET /connection_uri": 500 } },
    });
    expect(visible(result.printed)).toContain(
      "Stopped: reading the branch's connection string: the Neon API answered 500.",
    );
  });

  it("the summary says how many accounts were equal and that the branch was deleted", async () => {
    const result = await run();
    expect(result.summaries).toEqual(
      expect.arrayContaining([
        "Rehearsal: 2 of 2 accounts equal.",
        "The Neon branch of this run was deleted.",
      ]),
    );
  });

  it("the client sends the key as a bearer token to the Neon API, and only there", async () => {
    const neon = fakeNeon();
    await findProduction(neon.api);
    expect(neon.calls.map((call) => call.path)).toEqual([
      `/projects/${PROJECT}/branches`,
      `/projects/${PROJECT}/branches/${PROD_BRANCH}/endpoints`,
    ]);
    expect(new Set(neon.calls.map((call) => call.origin))).toEqual(
      new Set([new URL(API).origin]),
    );
  });
});
