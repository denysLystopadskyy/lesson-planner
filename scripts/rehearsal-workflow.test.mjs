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
import { mkdtempSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { createPgliteDb } from "@lesson-planner/db/testing";
import { describe, expect, it } from "vitest";

import {
  IMAGES,
  branchName,
  checkCommit,
  checkInputs,
  childEnv,
  cleanup,
  containerArgs,
  deleteBranch,
  findProduction,
  main,
  makeWorkDir,
  neonClient,
  readRehearsal,
  rehearse,
  runProcess,
  systemDeps,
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
/** Production's password: a child branch of an unprotected parent keeps it. */
const PROD_PASSWORD = "FAKEPRODPASSWORD1";
/** The password the reset gives the new branch's role. */
const PASSWORD = "FAKEPASSWORD9x";
/** @param {string} password */
const uriWith = (password) =>
  `postgresql://neondb_owner:${password}@${HOST}/neondb?sslmode=require&channel_binding=require`;
const URI = uriWith(PASSWORD);
const URI_NO_PASSWORD = `postgresql://neondb_owner@${HOST}/neondb?sslmode=require&channel_binding=require`;
const USER_ID = "00000000-0000-4000-8000-00000000fa4e";
const USER_ID_2 = "00000000-0000-4000-8000-00000000fa5f";
const SHA = "a1b2c3d4e5f60718293a4b5c6d7e8f9012345678";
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
  PROD_PASSWORD,
  URI,
  USER_ID,
  USER_ID_2,
  HASH,
];

/** The two fixed lines about the new branch, and the two about its expiry. */
const MADE = "A Neon branch of production was made for this run.";
const OWN_PASSWORD = "The Neon branch has a password of its own.";
const EXPIRES = "It expires in two hours if no step deletes it.";
const NO_EXPIRY =
  "Neon did not confirm an expiry: if no step deletes it, delete it in the Neon console.";

/** The values that the helper must mask before any later step can print them. */
const MASKED = [
  PROD_BRANCH,
  PROD_EP,
  NEW_BRANCH,
  NEW_EP,
  HOST,
  PASSWORD,
  URI,
  USER_ID,
  USER_ID_2,
];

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
 * The new branch's role starts with production's password, as Neon's Free
 * plan does (protected branches are a paid feature); `reset_password` gives it
 * a new one, and the connection string carries whichever is current.
 *
 * @param {{ fail?: Record<string, number>, operationStatus?: string,
 *   snapshots?: string[], defaultBranch?: boolean,
 *   productionEndpoint?: string, newEndpoint?: string,
 *   newName?: string, uriPassword?: string, locked?: number,
 *   deleteGate?: Promise<void>, noExpiry?: boolean }} [options]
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
  let password = PROD_PASSWORD;
  let locked = options.locked ?? 0;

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
        name: options.newName ?? request.branch.name,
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
        branch: {
          ...branch,
          ...(options.noExpiry === true
            ? {}
            : { expires_at: "2026-12-20T12:00:00Z" }),
        },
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
    if (
      route === `POST /branches/${NEW_BRANCH}/roles/neondb_owner/reset_password`
    ) {
      password = PASSWORD;
      return answer(200, {
        role: { branch_id: NEW_BRANCH, name: "neondb_owner", password },
        operations: [{ id: "op-reset", status: "running" }],
      });
    }
    if (route === "GET /operations/op-reset") {
      return answer(200, { operation: { id: "op-reset", status: "finished" } });
    }
    if (route === "GET /operations/op-snapshot") {
      return answer(200, {
        operation: { id: "op-snapshot", status: "finished" },
      });
    }
    if (route === "GET /connection_uri") {
      return answer(200, { uri: uriWith(options.uriPassword ?? password) });
    }
    const one = /^(GET|DELETE) \/branches\/([^/]+)$/.exec(route);
    if (one) {
      const index = branches.findIndex((branch) => branch.id === one[2]);
      if (index === -1) return answer(404, { message: "not found" });
      const branch = branches[index];
      if (one[1] === "DELETE") await options.deleteGate;
      if (one[1] === "DELETE" && locked > 0) {
        locked -= 1;
        return answer(423, { message: "locked" });
      }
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
  return { api, fetch: fakeFetch, calls, branches, snapshots };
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
 * @param {{ lockAfterReturn?: boolean, returnFails?: boolean,
 *   returnError?: { code: number, stderr: string },
 *   movedAccounts?: number, accounts?: string }} [options]
 */
function fakeDatabase(options = {}) {
  const state = { moved: true, locked: false };
  /** @type {string[]} */
  const scripts = [];
  /** @type {string[]} */
  const accountQueries = [];
  /** @type {(uri: string, sql: string) => Promise<import("./rehearsal-workflow.mjs").ProcessResult>} */
  const psql = async (uri, sql) => {
    expect(uri).toBe(URI);
    if (sql.startsWith("with ids as")) {
      accountQueries.push(sql);
      return {
        code: 0,
        stdout: options.accounts ?? `${USER_ID}|t\n${USER_ID_2}|t\n`,
        stderr: "",
      };
    }
    scripts.push(sql);
    if (sql.includes("{{SUB}}"))
      throw new Error("the runbook still holds {{SUB}}");
    if (sql.includes("RETURN-FILE")) {
      if (options.returnError !== undefined) {
        return { stdout: "", ...options.returnError };
      }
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
    if (sql.includes("moved_at is not null")) {
      return {
        code: 0,
        stdout: (options.movedAccounts ?? 1) === 0 ? "" : "t\n",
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
  return { psql, readRunbook, state, scripts, accountQueries };
}

/**
 * A full run of `rehearse` against the fakes; records what was printed, in
 * order, and when the rehearsal process started.
 *
 * @param {{ neon?: Parameters<typeof fakeNeon>[0],
 *   database?: Parameters<typeof fakeDatabase>[0],
 *   rehearsal?: import("./rehearsal-workflow.mjs").ProcessResult | Error,
 *   chosen?: { ref: string, sha: string }, signal?: boolean | "background" }} [options]
 */
async function run(options = {}) {
  const neon = fakeNeon(options.neon);
  const database = fakeDatabase(options.database);
  /** @type {string[]} */
  const printed = [];
  /** @type {string[]} */
  const summaries = [];
  /** @type {Record<string, string>[]} */
  const childEnvs = [];
  /** @type {(() => Promise<void>)[]} */
  const stops = [];
  /** @type {number[]} */
  const sleeps = [];
  let printedBeforeRehearsal = -1;
  /** @type {string[] | null} */
  let branchesDuringStop = null;
  const code = await rehearse({
    api: neon.api,
    runId: "77",
    runAttempt: "2",
    chosen: options.chosen ?? { ref: "main", sha: SHA },
    now: () => NOW,
    sleep: async (ms) => {
      sleeps.push(ms);
    },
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
      if (options.signal === true) {
        for (const stop of stops) await stop();
        branchesDuringStop = rehearsalBranches(neon.branches).map((b) => b.id);
      }
      if (options.signal === "background") {
        for (const stop of stops) void stop();
      }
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
    onStop: (handler) => stops.push(handler),
    print: (line) => printed.push(line),
    summary: (lines) => summaries.push(...lines),
  });
  return {
    code,
    neon,
    database,
    printed,
    summaries,
    childEnvs,
    stops,
    sleeps,
    branchesDuringStop,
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
        expires_at: "2026-12-20T12:00:00Z",
      },
      endpoints: [{ type: "read_write" }],
    });
    expect(result.childEnvs).toHaveLength(1);
    expect(
      result.database.scripts.some((sql) => sql.includes("REOPEN-FILE")),
    ).toBe(true);
    expect(rehearsalBranches(result.neon.branches)).toEqual([]);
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

  it("on a signal a 423 is tried again at once: GitHub kills the step about 10 s after the signal", async () => {
    const result = await run({ signal: true, neon: { locked: 1 } });
    expect(result.branchesDuringStop).toEqual([]);
    // 1000 ms is the poll of the branch's creation; 5000 ms the wait after a 423.
    expect(result.sleeps).not.toContain(5000);
  });

  it("everything passed, but the delete met a 423 twice: exit 1, because the branch is left", async () => {
    const result = await run({ neon: { locked: 2 } });
    expect(visible(result.printed)).toContain(
      "Rehearsal: 2 of 2 accounts equal.",
    );
    expect(rehearsalBranches(result.neon.branches)).toHaveLength(1);
    expect(result.code).toBe(1);
  });

  it("a cancel or a time-out (SIGINT, SIGTERM) during the rehearsal deletes the branch at once", async () => {
    const result = await run({ signal: true });
    expect(result.stops).toHaveLength(1);
    expect(result.branchesDuringStop).toEqual([]);
  });

  it("a run that got a signal never passes, whatever the rehearsal says", async () => {
    expect((await run({ signal: true })).code).toBe(1);
  });

  it("the signal's delete failed (two 423s): the run tries its own delete again", async () => {
    const result = await run({ signal: true, neon: { locked: 3 } });
    expect(result.branchesDuringStop).toEqual([NEW_BRANCH]);
    expect(rehearsalBranches(result.neon.branches)).toEqual([]);
  });

  it("the signal's delete is still under way: the run waits for it, and sends no second one", async () => {
    /** @type {() => void} */
    let release = () => undefined;
    /** @type {Promise<void>} */
    const deleteGate = new Promise((resolve) => {
      release = resolve;
    });
    let ended = false;
    const running = run({ signal: "background", neon: { deleteGate } });
    void running.then(() => {
      ended = true;
    });
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(ended).toBe(false);
    release();
    const result = await running;
    expect(
      result.neon.calls.filter((call) => call.method === "DELETE"),
    ).toHaveLength(1);
    expect(rehearsalBranches(result.neon.branches)).toEqual([]);
  });

  it("a passing run prints exactly these lines, in this order", async () => {
    const result = await run();
    expect(visible(result.printed)).toEqual([
      `Chosen: main at ${SHA}.`,
      `${MADE} ${EXPIRES}`,
      OWN_PASSWORD,
      "Rehearsal: 2 of 2 accounts equal.",
      "return-to-documents.sql on one moved account: moved_at is empty: yes; locked: yes.",
      "reopen-after-return.sql on that account: moved_at is empty: yes; locked: no.",
      "The Neon branch of this run was deleted.",
    ]);
    expect(result.summaries).toEqual(visible(result.printed));
  });

  // The branch is made and its expiry said before anything else can stop the
  // run; "a password of its own" only when Neon has finished the reset.
  it.each([
    [
      "the branch's operation fails",
      { operationStatus: "failed" },
      EXPIRES,
      "Stopped: waiting for the branch: the operation ended as failed.",
    ],
    [
      "the same, and Neon's answer has no expiry",
      { operationStatus: "failed", noExpiry: true },
      NO_EXPIRY,
      "Stopped: waiting for the branch: the operation ended as failed.",
    ],
    [
      "the reset's operation cannot be read",
      { fail: { "GET /operations/op-reset": 500 } },
      EXPIRES,
      "Stopped: giving the branch its own password: the Neon API answered 500.",
    ],
  ])(
    "%s: the log says the branch was made, and nothing of a password of its own",
    async (_label, neon, expiry, stopped) => {
      const result = await run({ neon });
      expect(visible(result.printed)).toEqual([
        `Chosen: main at ${SHA}.`,
        `${MADE} ${expiry}`,
        stopped,
        "The Neon branch of this run was deleted.",
      ]);
    },
  );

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

  it("the rehearsal's connection string carries the branch's new password, never production's", async () => {
    const { childEnvs } = await run();
    expect(childEnvs[0]?.["REHEARSAL_DATABASE_URL"]).toBe(URI);
    expect(JSON.stringify(childEnvs)).not.toContain(PROD_PASSWORD);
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
    const read = readRehearsal(
      {
        code: 0,
        stdout: rehearsalOutput(),
        stderr: "",
      },
      2,
    );
    expect(read).toMatchObject({ passed: true, equal: 2 });
    expect(read.lines).toEqual(["Rehearsal: 2 of 2 accounts equal."]);
  });

  it("R2 a non-zero exit code → not passed, even when every line says equal", () => {
    const read = readRehearsal(
      {
        code: 1,
        stdout: rehearsalOutput(),
        stderr: "",
      },
      2,
    );
    expect(read.passed).toBe(false);
  });

  it("R3 one check NOT EQUAL → not passed, 1 of 2, the failed check named without hashes", () => {
    const failed = [...EQUAL_BLOCK];
    failed[1] = `  payment messages after the move: NOT EQUAL (before ${HASH}, after fedcba9876543210)`;
    const read = readRehearsal(
      {
        code: 1,
        stdout: rehearsalOutput({
          blocks: [EQUAL_BLOCK, failed],
          result: "Result: NOT all equal",
        }),
        stderr: "",
      },
      2,
    );
    expect(read).toMatchObject({ passed: false, equal: 1 });
    expect(read.lines).toContain(
      "Account 2: payment messages after the move: NOT EQUAL",
    );
    expect(read.lines).toContain("Rehearsal: 1 of 2 accounts equal.");
    expect(read.lines.join("\n")).not.toMatch(/[0-9a-f]{16}/);
  });

  it("R4 no account to move → not passed", () => {
    const read = readRehearsal(
      {
        code: 0,
        stdout: rehearsalOutput({ blocks: [], result: "Result: all equal" }),
        stderr: "",
      },
      2,
    );
    expect(read).toMatchObject({ passed: false, equal: 0 });
  });

  it("R5 fewer account blocks than accounts → not passed", () => {
    const read = readRehearsal(
      {
        code: 0,
        stdout: rehearsalOutput({ accounts: 3 }),
        stderr: "",
      },
      2,
    );
    expect(read.passed).toBe(false);
  });

  it("R6 a line of an unknown shape → not passed, and the line is not printed", () => {
    const stdout = rehearsalOutput().replace(
      "Result: all equal",
      "Fake Group: 123.00 EUR\nResult: all equal",
    );
    const read = readRehearsal({ code: 0, stdout, stderr: "" }, 2);
    expect(read.passed).toBe(false);
    expect(read.lines.join("\n")).not.toContain("Fake Group");
    expect(read.lines).toContain(
      "Some of the rehearsal's output was withheld: not one of the script's own lines.",
    );
  });

  it("R7 an account whose move answered 422 → not passed, the known status printed", () => {
    const read = readRehearsal(
      {
        code: 1,
        stdout: rehearsalOutput({
          blocks: [EQUAL_BLOCK, []],
          result: "Result: NOT all equal",
        }).replace("Account 2:\n", "Account 2: the move answered 422\n"),
        stderr: "",
      },
      2,
    );
    expect(read.passed).toBe(false);
    expect(read.lines).toContain("Account 2: the move answered 422");
  });

  it("R8 a last line that is not 'Result: all equal' → not passed", () => {
    const read = readRehearsal(
      {
        code: 0,
        stdout: rehearsalOutput({
          result:
            "Result: NOTHING COMPARED (no payment message in any account)",
        }),
        stderr: "",
      },
      2,
    );
    expect(read.passed).toBe(false);
  });

  it("R9 a check name the script does not write → not passed, the line withheld", () => {
    const stdout = rehearsalOutput().replace(
      "old documents unchanged by the move: equal",
      "Fake Group, the price: equal",
    );
    const read = readRehearsal({ code: 0, stdout, stderr: "" }, 2);
    expect(read.passed).toBe(false);
    expect(read.lines.join("\n")).not.toContain("Fake Group");
  });

  it("R10 a result line the script does not write → withheld", () => {
    const read = readRehearsal(
      {
        code: 1,
        stdout: rehearsalOutput({ result: "Result: Fake Group differs" }),
        stderr: "",
      },
      2,
    );
    expect(read.passed).toBe(false);
    expect(read.lines.join("\n")).not.toContain("Fake Group");
    expect(read.lines).toContain("Rehearsal result: withheld");
  });

  it.each([
    "Refused: Fake Group is not a branch.",
    "Set REHEARSAL_DATABASE_URL to Fake Group.",
    "The rehearsal stopped: FakeGroup (SQLSTATE 22P02).",
  ])(
    "stderr: %s is not one of the script's own lines, so it is withheld",
    (line) => {
      const read = readRehearsal({ code: 2, stdout: "", stderr: line }, 2);
      expect(read.lines.join("\n")).not.toContain("Fake");
      expect(read.lines).toContain(
        "Some of the rehearsal's error output was withheld.",
      );
    },
  );

  it.each([
    "Refused: the branch named is production's endpoint. The rehearsal moves the data; run it on a branch.",
    "Refused: the server does not answer as a Neon database, so it is not the branch named.",
    "Set REHEARSAL_DATABASE_URL.",
    "The rehearsal stopped: TypeError.",
  ])("stderr: the script's own line %s is printed", (line) => {
    const read = readRehearsal({ code: 2, stdout: "", stderr: line }, 2);
    expect(read.lines).toContain(line);
  });

  it("stderr: the script's own safe lines are printed, anything else is withheld", () => {
    const read = readRehearsal(
      {
        code: 1,
        stdout: "",
        stderr: [
          "The rehearsal stopped: DatabaseError (SQLSTATE 22P02).",
          "Refused: add --on-a-branch to say that the database is a Neon branch. The script moves the data.",
          `error: invalid input syntax near "${USER_ID}"`,
        ].join("\n"),
      },
      2,
    );
    expect(read.passed).toBe(false);
    expect(read.lines).toContain(
      "The rehearsal stopped: DatabaseError (SQLSTATE 22P02).",
    );
    expect(read.lines).toContain(
      "Refused: add --on-a-branch to say that the database is a Neon branch. The script moves the data.",
    );
    expect(read.lines.join("\n")).not.toContain(USER_ID);
    expect(read.lines).toContain(
      "Some of the rehearsal's error output was withheld.",
    );
  });

  it("R11 another number of accounts than the helper read from the branch → not passed, its number not printed", () => {
    const read = readRehearsal(
      { code: 0, stdout: rehearsalOutput(), stderr: "" },
      3,
    );
    expect(read.passed).toBe(false);
    expect(read.lines).toContain(
      "The rehearsal counted another number of accounts than the branch holds.",
    );
    expect(read.lines).toContain("Rehearsal: 2 of 3 accounts equal.");
  });

  it("R12 digits of the script's choice never reach the log: account numbers, statuses, counts, exit codes", () => {
    const stdout = [
      "Accounts to move: 481516",
      ...Array.from(
        { length: 500 },
        (_, index) =>
          `Account ${String(700000 + index)}: the move answered ${String(100 + index)}`,
      ),
      ...Array.from({ length: 2342 }, () => "unknown"),
      "Result: NOT all equal",
    ].join("\n");
    const read = readRehearsal(
      { code: 137, stdout, stderr: "x\n".repeat(815) },
      2,
    );
    expect(read.passed).toBe(false);
    expect(read.lines).toEqual([
      "Account 1: the move answered another status",
      "Account 2: the move answered another status",
      "The rehearsal counted another number of accounts than the branch holds.",
      "Rehearsal result: NOT all equal",
      "Rehearsal: 0 of 2 accounts equal.",
      "The rehearsal exited with another code than 0, 1 or 2.",
      "Some of the rehearsal's output was withheld: not one of the script's own lines.",
      "Some of the rehearsal's error output was withheld.",
    ]);
  });

  it("R13 a repeated line is printed once, and only one 'stopped' line", () => {
    const failed = "  old documents unchanged by the move: NOT EQUAL";
    const read = readRehearsal(
      {
        code: 1,
        stdout: rehearsalOutput({
          blocks: [EQUAL_BLOCK, Array.from({ length: 300 }, () => failed)],
          result: "Result: NOT all equal",
        }),
        stderr: [
          "The rehearsal stopped: Error (SQLSTATE AAAAA).",
          "The rehearsal stopped: Error (SQLSTATE BBBBB).",
          "Set REHEARSAL_DATABASE_URL.",
          "Set REHEARSAL_DATABASE_URL.",
        ].join("\n"),
      },
      2,
    );
    expect(
      read.lines.filter((line) => line.includes("NOT EQUAL")),
    ).toHaveLength(1);
    expect(read.lines.filter((line) => line.includes("SQLSTATE"))).toEqual([
      "The rehearsal stopped: Error (SQLSTATE AAAAA).",
    ]);
    expect(read.lines.filter((line) => line.startsWith("Set "))).toHaveLength(
      1,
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

  // A runbook is a file of the chosen branch: `\set VERBOSITY default` in it
  // brings back psql's full error text, with a row of her data in it.
  it.each([
    [
      "VERBOSITY verbose: text after the code",
      3,
      "ERROR:  23514: new row violates a check (Fake Group)\nDETAIL:  Failing row contains (Fake Group, 123.00).\n",
      "return-to-documents.sql failed (psql exit 3).",
    ],
    [
      "VERBOSITY default: text and no code",
      3,
      "ERROR:  Fake Group costs 123.00\nCONTEXT:  Fake Group\n",
      "return-to-documents.sql failed (psql exit 3).",
    ],
    [
      "an exit code psql does not have",
      123,
      "ERROR:  P0001\n",
      "return-to-documents.sql failed (psql exit another code, SQLSTATE P0001).",
    ],
  ])(
    "psql fails, %s: only this line about it is printed",
    async (_label, code, stderr, line) => {
      const result = await run({ database: { returnError: { code, stderr } } });
      expect(result.code).toBe(1);
      const lines = visible(result.printed);
      expect(lines.filter((one) => one.includes(".sql"))).toEqual([line]);
      expect(result.printed.join("\n")).not.toMatch(
        /Fake Group|123\.00|exit 123/,
      );
      expect(result.summaries.join("\n")).not.toMatch(
        /Fake Group|123\.00|exit 123/,
      );
    },
  );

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

describe("C6 the delete: names and a busy project — equivalence partitioning", () => {
  it.each([
    ["preview/claude/rehearsal/run-1-1"],
    ["rehearsal/run-1-1-extra"],
    ["rehearsal-run-1-1"],
    ["my-rehearsal/run-1-1"],
  ])("refuses a branch named %s, with no DELETE sent", async (name) => {
    const neon = fakeNeon();
    neon.branches.push({ id: "br-odd-000005", name, default: false });
    await expect(
      deleteBranch(neon.api, "br-odd-000005", async () => {}),
    ).rejects.toThrow(/Refused/);
    expect(neon.calls.some((call) => call.method === "DELETE")).toBe(false);
  });

  it("a 423 (another operation runs) is tried once more", async () => {
    const neon = fakeNeon({ locked: 1 });
    neon.branches.push({
      id: NEW_BRANCH,
      name: "rehearsal/run-1-1",
      default: false,
    });
    /** @type {number[]} */
    const slept = [];
    await expect(
      deleteBranch(neon.api, NEW_BRANCH, async (ms) => {
        slept.push(ms);
      }),
    ).resolves.toBe("The Neon branch of this run was deleted.");
    expect(slept).toHaveLength(1);
    expect(rehearsalBranches(neon.branches)).toEqual([]);
  });

  it("a second 423 stops the delete with the status", async () => {
    const neon = fakeNeon({ locked: 2 });
    neon.branches.push({
      id: NEW_BRANCH,
      name: "rehearsal/run-1-1",
      default: false,
    });
    await expect(
      deleteBranch(neon.api, NEW_BRANCH, async () => {}),
    ).rejects.toThrow(/423/);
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

describe("C10 the branch gets its own password before anyone reads its connection string — state transition testing", () => {
  it("the reset is called on the new branch, its operations are waited for, then the string is read", async () => {
    const result = await run();
    const paths = result.neon.calls.map(
      (call) => `${call.method} ${call.path.split("?")[0] ?? ""}`,
    );
    const reset = paths.indexOf(
      `POST /projects/${PROJECT}/branches/${NEW_BRANCH}/roles/neondb_owner/reset_password`,
    );
    const wait = paths.indexOf(`GET /projects/${PROJECT}/operations/op-reset`);
    const read = paths.indexOf(`GET /projects/${PROJECT}/connection_uri`);
    expect(reset).toBeGreaterThan(-1);
    expect(wait).toBeGreaterThan(reset);
    expect(read).toBeGreaterThan(wait);
    expect(
      paths.some((path) => path.includes(`branches/${PROD_BRANCH}/roles`)),
    ).toBe(false);
  });

  it("the new password is masked as soon as the reset returns it", async () => {
    const result = await run();
    const index = result.printed.indexOf(`::add-mask::${PASSWORD}`);
    expect(index).toBeGreaterThan(-1);
    // Before the connection string is even read (its mask comes after).
    expect(index).toBeLessThan(result.printed.indexOf(`::add-mask::${URI}`));
  });

  it("a connection string with another password than the reset's: no rehearsal, exit 1, branch deleted", async () => {
    const result = await run({ neon: { uriPassword: PROD_PASSWORD } });
    expect(result.code).toBe(1);
    expect(visible(result.printed)).toContain(
      "Stopped: Refused: the branch's connection string does not carry the branch's new password.",
    );
    expect(result.childEnvs).toEqual([]);
    expect(rehearsalBranches(result.neon.branches)).toEqual([]);
  });

  it("a new branch that is not named rehearsal/run-…: no reset, no rehearsal, exit 1", async () => {
    const result = await run({ neon: { newName: "preview/claude/x2" } });
    expect(result.code).toBe(1);
    expect(
      result.neon.calls.some((call) => call.path.includes("reset_password")),
    ).toBe(false);
    expect(result.childEnvs).toEqual([]);
  });

  it("the reset fails: no rehearsal, exit 1, branch deleted", async () => {
    const result = await run({
      neon: {
        fail: {
          [`POST /branches/${NEW_BRANCH}/roles/neondb_owner/reset_password`]: 500,
        },
      },
    });
    expect(result.code).toBe(1);
    expect(result.childEnvs).toEqual([]);
    expect(rehearsalBranches(result.neon.branches)).toEqual([]);
  });
});

describe("C11 the clean-up step finds the branch by its name — equivalence partitioning", () => {
  it("deletes rehearsal/run-<id>-<attempt> when it is still there", async () => {
    const neon = fakeNeon();
    neon.branches.push({
      id: NEW_BRANCH,
      name: "rehearsal/run-77-2",
      default: false,
    });
    neon.branches.push({
      id: "br-other-000006",
      name: "rehearsal/run-77-1",
      default: false,
    });
    await expect(cleanup(neon.api, "77", "2", async () => {})).resolves.toBe(
      "The Neon branch of this run was deleted.",
    );
    expect(rehearsalBranches(neon.branches).map((b) => b.name)).toEqual([
      "rehearsal/run-77-1",
    ]);
  });

  it("says so when no branch of this run is left", async () => {
    const neon = fakeNeon();
    await expect(cleanup(neon.api, "77", "2", async () => {})).resolves.toBe(
      "No Neon branch of this run is left.",
    );
    expect(neon.calls.some((call) => call.method === "DELETE")).toBe(false);
  });
});

describe("C12 every user id of the branch is read and masked before the rehearsal starts — error guessing", () => {
  it("both accounts' ids are masked before the rehearsal process starts", async () => {
    const result = await run();
    const before = masks(
      result.printed.slice(0, result.printedBeforeRehearsal),
    );
    expect(before).toEqual(expect.arrayContaining([USER_ID, USER_ID_2]));
  });

  it("nothing is masked after the chosen code ran: a planted id cannot hide a word of the log", async () => {
    const result = await run();
    expect(result.code).toBe(0);
    expect(masks(result.printed.slice(result.printedBeforeRehearsal))).toEqual(
      [],
    );
  });

  it("the runbooks use an account that was to move before the rehearsal, not the first id", async () => {
    const result = await run({
      database: { accounts: `${USER_ID_2}|f\n${USER_ID}|t\n` },
      rehearsal: {
        code: 0,
        stdout: rehearsalOutput({ blocks: [EQUAL_BLOCK] }),
        stderr: "",
      },
    });
    expect(result.code).toBe(0);
    expect(
      result.database.scripts.every((sql) => !sql.includes(USER_ID_2)),
    ).toBe(true);
  });

  it("the query on the real schema: every id of both tables, and which accounts are to move", async () => {
    const { client } = await createPgliteDb().then((db) => ({
      client: db.$client,
    }));
    await client.exec(`
      insert into documents (user_id, key, body, schema_version, updated_at)
      values ('a-documents-only', 'data', '[]', 1, now()),
             ('b-moved', 'data', '[]', 1, now()),
             ('c-returned', 'data', '[]', 1, now()),
             ('d-settings-only', 'settings', '{}', 1, now());
      insert into planners (user_id, time_zone, moved_at, updated_at)
      values ('b-moved', 'Europe/Warsaw', now(), now()),
             ('c-returned', 'Europe/Warsaw', null, now()),
             ('e-planner-only', 'Europe/Warsaw', now(), now());
    `);
    const sql = (await run()).database.accountQueries;
    expect(sql).toHaveLength(1);
    const { rows } = await client.query(sql[0] ?? "", [], {
      rowMode: "array",
    });
    expect(rows).toEqual([
      ["a-documents-only", true],
      ["b-moved", false],
      ["c-returned", true],
      ["d-settings-only", false],
      ["e-planner-only", false],
    ]);
    // PGlite starts slowly on a busy machine (testing.md §2.9).
  }, 30_000);

  it.each([
    ["no account at all", ""],
    ["no account to move", `${USER_ID}|f\n`],
    ["an id of an unexpected shape", "a'; drop|t\n"],
    ["a line of an unexpected shape", `${USER_ID}\n`],
  ])("%s: no rehearsal, exit 1, branch deleted", async (_label, accounts) => {
    const result = await run({ database: { accounts } });
    expect(result.code).toBe(1);
    expect(result.childEnvs).toEqual([]);
    expect(rehearsalBranches(result.neon.branches)).toEqual([]);
  });
});

describe("C13 the chosen branch and commit — equivalence partitioning", () => {
  it.each([
    ["main", SHA],
    ["claude/p8-06b-the-switch-3daf34", SHA],
  ])("checkInputs accepts %s at a 40-digit commit", (ref, sha) => {
    expect(checkInputs(ref, sha)).toBeNull();
  });

  it.each([
    ["refs/pull/1/head", SHA],
    ["a..b", SHA],
    ["x/", SHA],
    ["-x", SHA],
    ["a b", SHA],
    ["a$(id)", SHA],
    ["", SHA],
    ["a.lock", SHA],
    ["main\nrefs/pull/1/head", SHA],
    ["main\n", SHA],
    [undefined, SHA],
    ["main", SHA.slice(0, 39)],
    ["main", SHA.toUpperCase()],
    ["main", `${SHA}\n`],
    ["main", undefined],
  ])("checkInputs refuses ref %j and commit %j", (ref, sha) => {
    expect(checkInputs(ref, sha)).toMatch(/branch name|commit/);
  });

  it("checkCommit: the branch's head must be the commit named", () => {
    expect(checkCommit(SHA, `${SHA}\n`)).toBeNull();
    expect(
      checkCommit(SHA, "fedcba9876543210fedcba9876543210fedcba98\n"),
    ).toMatch(/not at the commit/);
  });

  it("the log and the summary name the branch and the commit", async () => {
    const result = await run({ chosen: { ref: "main", sha: SHA } });
    expect(result.summaries).toContain(`Chosen: main at ${SHA}.`);
  });

  it("rehearse refuses inputs that checkInputs refuses, before any Neon call", async () => {
    const result = await run({ chosen: { ref: "refs/pull/1/head", sha: SHA } });
    expect(result.code).toBe(1);
    expect(result.neon.calls).toEqual([]);
  });
});

/** The runner's folders, and an environment full of things to leak. */
const DIR = "/home/runner/work/repo/repo/chosen";
const TEMP = "/home/runner/work/_temp";
const WORK = `${TEMP}/rehearsal-work`;
const PARENT = {
  PATH: "/usr/bin",
  HOME: "/home/runner",
  NEON_API_KEY: API_KEY,
  NEON_PROJECT_ID: PROJECT,
  GITHUB_ENV: `${TEMP}/_runner_file_commands/set_env_x`,
  GITHUB_TOKEN: "ghs_FAKE",
  GITHUB_RUN_ID: "77",
  GITHUB_RUN_ATTEMPT: "2",
  RUNNER_TEMP: TEMP,
  REHEARSAL_DIR: DIR,
  REF: "main",
  SHA,
};
const PLAIN = { PATH: "/usr/bin", HOME: "/home/runner" };

/**
 * The whole `docker run` line of each container, written out here and not
 * taken from the code: one more flag, one changed flag or one more mount
 * fails the test.
 */
const POSTGRES =
  "postgres@sha256:5bf055c7e002b432aea71501b03b09c53097f68e4456a87529efb48637fae579";
const NODE =
  "node@sha256:57701ab7c5e907b8a28c043c4ae5dad66156fc2016bc05602f07d688cf2c0202";
/** @param {string} name @param {string} memory */
const START = (name, memory) => [
  "run",
  "--rm",
  "-i",
  "--name",
  name,
  "--user",
  "65534:65534",
  "--cap-drop",
  "ALL",
  "--security-opt",
  "no-new-privileges",
  "--pids-limit",
  "512",
  "--memory",
  memory,
];
/** @param {number} n */
const COPY = (n) => [
  ...START(`rehearsal-77-2-copy-${String(n)}`, "512m"),
  ...["--network", "none", "-e", "HOME=/tmp"],
  ...["-v", `${DIR}:/src:ro`, "-v", `${WORK}:/work`, "-w", "/work"],
  ...[POSTGRES, "cp", "-R", "/src/.", "/work/"],
];
/** @param {number} n */
const INSTALL = (n) => [
  ...START(`rehearsal-77-2-install-${String(n)}`, "4g"),
  ...["-e", "HOME=/tmp", "-v", `${WORK}:/work`, "-w", "/work"],
  ...[NODE, "npm", "ci", "--no-audit", "--no-fund"],
];
/** @param {number} n */
const REHEARSAL = (n) => [
  ...START(`rehearsal-77-2-rehearsal-${String(n)}`, "4g"),
  ...["-e", "HOME=/tmp", "-v", `${WORK}:/work`, "-w", "/work"],
  ...["-e", "REHEARSAL_DATABASE_URL"],
  ...["-e", "REHEARSAL_PRODUCTION_ENDPOINT"],
  ...["-e", "REHEARSAL_BRANCH_ENDPOINT"],
  ...[NODE, "node_modules/.bin/tsx"],
  ...["scripts/rehearse-move.mts", "--on-a-branch"],
];
/** @param {number} n */
const PSQL = (n) => [
  ...START(`rehearsal-77-2-psql-${String(n)}`, "512m"),
  ...["-e", "HOME=/tmp", "-e", "PGPASSWORD"],
  ...[POSTGRES, "psql", "-X", "-q", "-A", "-t"],
  ...["-v", "ON_ERROR_STOP=1", "-v", "VERBOSITY=sqlstate"],
  ...["-v", "SHOW_CONTEXT=never", "-d", URI_NO_PASSWORD],
];
/** @param {number} n @param {string} file */
const CAT = (n, file) => [
  ...START(`rehearsal-77-2-runbook-${String(n)}`, "512m"),
  ...["--network", "none", "-e", "HOME=/tmp"],
  ...["-v", `${DIR}:/work:ro`, "-w", "/work"],
  ...[POSTGRES, "cat", `/work/db/runbooks/${file}`],
];
const PS = ["ps", "-aq", "--filter", "name=^rehearsal-77-2-"];

/**
 * @typedef {{ command: string, args: string[], env: Record<string, string>,
 *   input?: string, cwd?: string }} RunCall
 */

describe("C14 the chosen code runs only in containers the helper starts — equivalence partitioning", () => {
  /** @param {{ dir?: string, work?: string }} [folders] */
  const fakeSystem = (folders = {}) => {
    /** @type {RunCall[]} */
    const calls = [];
    const deps = systemDeps({
      env: PARENT,
      dir: folders.dir ?? DIR,
      work: folders.work ?? WORK,
      runId: "77",
      runAttempt: "2",
      run: async (command, args, options) => {
        calls.push({ command, args, ...options });
        if (args.includes("cat"))
          return { code: 0, stdout: "-- a runbook\n", stderr: "" };
        return { code: 0, stdout: "", stderr: "" };
      },
    });
    return { deps, calls };
  };
  const CHILD = childEnv(PARENT, {
    url: URI,
    productionEndpoint: PROD_EP,
    branchEndpoint: NEW_EP,
  });

  it("the images are the two pinned digests", () => {
    expect(IMAGES).toEqual({ node: NODE, postgres: POSTGRES });
  });

  it("install: the exact copy container, then the exact npm ci container; Docker gets PATH and HOME only", async () => {
    const { deps, calls } = fakeSystem();
    await deps.install();
    expect(calls).toEqual([
      { command: "docker", args: COPY(1), env: PLAIN },
      { command: "docker", args: INSTALL(2), env: PLAIN },
    ]);
  });

  it("the rehearsal: the exact container; Docker gets PATH, HOME and the three values only", async () => {
    const { deps, calls } = fakeSystem();
    await deps.runRehearsal({ ...CHILD, NEON_API_KEY: API_KEY });
    expect(calls).toEqual([
      {
        command: "docker",
        args: REHEARSAL(1),
        env: {
          ...PLAIN,
          REHEARSAL_DATABASE_URL: URI,
          REHEARSAL_PRODUCTION_ENDPOINT: PROD_EP,
          REHEARSAL_BRANCH_ENDPOINT: NEW_EP,
        },
      },
    ]);
  });

  it("psql: the exact container, no mount; the password by name, never on the command line", async () => {
    const { deps, calls } = fakeSystem();
    await deps.psql(URI, "select 1;");
    expect(calls).toEqual([
      {
        command: "docker",
        args: PSQL(1),
        env: { ...PLAIN, PGPASSWORD: PASSWORD },
        input: "select 1;",
      },
    ]);
  });

  it("a runbook: the exact container, the checkout read-only, no network", async () => {
    const { deps, calls } = fakeSystem();
    await expect(deps.readRunbook("return-to-documents.sql")).resolves.toBe(
      "-- a runbook\n",
    );
    expect(calls).toEqual([
      {
        command: "docker",
        args: CAT(1, "return-to-documents.sql"),
        env: PLAIN,
      },
    ]);
  });

  it("readRunbook refuses a name that is not one of the two runbooks", async () => {
    const { deps, calls } = fakeSystem();
    await expect(deps.readRunbook("../../etc/passwd")).rejects.toThrow(
      /runbook/,
    );
    expect(calls).toEqual([]);
  });

  it.each([
    ["the workspace as the checkout", { dir: "/home/runner/work/repo/repo" }],
    ["a relative checkout", { dir: "chosen" }],
    ["the runner's temp folder as the work folder", { work: TEMP }],
    ["the host's /var/run as the work folder", { work: "/var/run" }],
    ["a second mount hidden in a path", { work: `/x:/y,${WORK}` }],
  ])("systemDeps refuses %s", (_label, folders) => {
    expect(() => fakeSystem(folders)).toThrow(/Refused/);
  });

  it.each([
    ["a name with a space", { name: "a b" }],
    ["an env value in a name", { envNames: ["A=1"] }],
    [
      "a path in the container other than /src or /work",
      { mounts: [{ host: DIR, path: "/var/run", readOnly: true }] },
    ],
  ])("containerArgs refuses %s", (_label, change) => {
    expect(() =>
      containerArgs({
        name: "rehearsal-77-2-x",
        image: IMAGES.node,
        mounts: [{ host: DIR, path: "/work", readOnly: true }],
        network: false,
        memory: "512m",
        envNames: [],
        command: ["true"],
        ...change,
      }),
    ).toThrow(/Refused/);
  });

  it("removeContainers removes the containers this process started, by name", async () => {
    const { deps, calls } = fakeSystem();
    await deps.install();
    await deps.removeContainers();
    expect(calls[2]).toEqual({
      command: "docker",
      args: ["rm", "-f", "rehearsal-77-2-copy-1", "rehearsal-77-2-install-2"],
      env: PLAIN,
    });
  });
});

describe("C15 a child that does not read its input, or writes too much — error guessing", () => {
  const env = { PATH: process.env["PATH"] ?? "" };

  it("runProcess survives a child that exits before reading 2 MB of input", async () => {
    const result = await runProcess(
      process.execPath,
      ["-e", "process.exit(0)"],
      { env, input: "x".repeat(2 * 1024 * 1024) },
    );
    expect(result.code).toBe(0);
  });

  it.each(["stdout", "stderr"])(
    "a child that writes without end to %s is stopped, and its result is a failure",
    async (stream) => {
      const result = await runProcess(
        process.execPath,
        [
          "-e",
          `const b = "x".repeat(65536); const w = () => { while (process.${stream}.write(b)); process.${stream}.once("drain", w); }; w();`,
        ],
        { env },
      );
      expect(result.code).not.toBe(0);
      expect(result.stdout.length + result.stderr.length).toBeLessThan(
        10 * 1024 * 1024,
      );
    },
  );
});

describe("C17 main(): the wiring of the commands — scenario-based testing", () => {
  /**
   * `main` with a fake Neon API, a fake Docker and a fake process.
   *
   * @param {string} command
   * @param {{ env?: Record<string, string | undefined>,
   *   neon?: Parameters<typeof fakeNeon>[0], signal?: boolean | "background",
   *   removeGate?: Promise<void>,
   *   branches?: Branch[], containers?: string, head?: string,
   *   installFails?: boolean }} [options]
   */
  const runMain = async (command, options = {}) => {
    const neon = fakeNeon(options.neon);
    neon.branches.push(...(options.branches ?? []));
    const database = fakeDatabase();
    /** @type {string[]} */
    const events = [];
    /** @type {string[]} */
    const printed = [];
    /** @type {string[]} */
    const summaries = [];
    /** @type {RunCall[]} */
    const calls = [];
    /** @type {string[]} */
    const workDirs = [];
    /** @type {number[]} */
    const exits = [];
    /** @type {(() => Promise<void>) | undefined} */
    let signalled;
    let removals = 0;
    const code = await main({
      command,
      env: { ...PARENT, ...options.env },
      fetch: async (input, init) => {
        const answer = await neon.fetch(input, init);
        if (init?.method === "DELETE") events.push("branch deleted");
        return answer;
      },
      run: async (program, args, given) => {
        calls.push({ command: program, args, ...given });
        const ok = { code: 0, stdout: "", stderr: "" };
        if (program === "git")
          return { ...ok, stdout: `${options.head ?? SHA}\n` };
        if (args[0] === "ps")
          return { ...ok, stdout: options.containers ?? "" };
        if (args[0] === "rm") {
          // The gate holds the first removal only: the signal's own.
          const gate = removals === 0 ? options.removeGate : undefined;
          removals += 1;
          await gate;
          events.push("containers removed");
          return ok;
        }
        if (args.includes("npm") && options.installFails === true)
          return { code: 9, stdout: "Fake Group", stderr: "Fake Group" };
        if (args.includes("cat"))
          return {
            ...ok,
            stdout: await database.readRunbook(
              (args.at(-1) ?? "").split("/").at(-1) ?? "",
            ),
          };
        if (args.includes("psql")) return database.psql(URI, given.input ?? "");
        if (args.includes("scripts/rehearse-move.mts")) {
          if (options.signal === true) await signalled?.();
          if (options.signal === "background") {
            void signalled?.();
            // Let the signal's delete finish and its removal start.
            await new Promise((resolve) => setTimeout(resolve, 20));
          }
          return { ...ok, stdout: rehearsalOutput() };
        }
        return ok;
      },
      now: () => NOW,
      sleep: async () => {},
      print: (line) => printed.push(line),
      writeSummary: (text) => summaries.push(text),
      makeWorkDir: (path) => workDirs.push(path),
      onSignal: (handler) => {
        signalled = handler;
      },
      exit: (value) => {
        events.push(`exit ${String(value)}`);
        exits.push(value);
      },
    });
    return {
      ...{ code, neon, events, printed, summaries, calls, workDirs, exits },
    };
  };

  it("rehearse: exactly these containers, in this order, and the branch deleted", async () => {
    const result = await runMain("rehearse");
    expect(visible(result.printed)).toContain(
      "Rehearsal: 2 of 2 accounts equal.",
    );
    expect(result.code).toBe(0);
    expect(result.calls.map((call) => call.args)).toEqual([
      PSQL(1),
      REHEARSAL(2),
      PSQL(3),
      CAT(4, "return-to-documents.sql"),
      PSQL(5),
      PSQL(6),
      CAT(7, "reopen-after-return.sql"),
      PSQL(8),
      PSQL(9),
      ["rm", "-f", ...result.calls.slice(0, 9).map((call) => call.args[4])],
    ]);
    for (const call of result.calls) {
      const text = JSON.stringify(call);
      for (const secret of [API_KEY, PROJECT, "ghs_FAKE", "_runner_file"]) {
        expect(text).not.toContain(secret);
      }
    }
    expect(rehearsalBranches(result.neon.branches)).toEqual([]);
    expect(result.summaries.join("")).toContain(`- Chosen: main at ${SHA}.`);
  });

  it("a signal during the rehearsal: the branch deleted, then the containers removed, then exit 1", async () => {
    const result = await runMain("rehearse", { signal: true });
    expect(result.events.slice(0, 3)).toEqual([
      "branch deleted",
      "containers removed",
      "exit 1",
    ]);
    expect(result.code).toBe(1);
  });

  it("the signal's clean-up is still under way: main ends only after it", async () => {
    /** @type {() => void} */
    let open = () => undefined;
    /** @type {Promise<void>} */
    const removeGate = new Promise((resolve) => (open = resolve));
    let ended = false;
    const running = runMain("rehearse", { signal: "background", removeGate });
    void running.then(() => (ended = true));
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(ended).toBe(false);
    open();
    const result = await running;
    expect(result.events.at(-1)).toBe("exit 1");
    expect(result.code).toBe(1);
  });

  it("install: the work folder is made under RUNNER_TEMP, then the two containers", async () => {
    const result = await runMain("install");
    expect(result.code).toBe(0);
    expect(result.workDirs).toEqual([WORK]);
    expect(result.calls.map((call) => call.args)).toEqual([
      COPY(1),
      INSTALL(2),
    ]);
  });

  it("install fails: exit 1, and nothing it wrote is printed", async () => {
    const result = await runMain("install", { installFails: true });
    expect(result.code).toBe(1);
    expect(result.printed.join("\n")).not.toContain("Fake Group");
  });

  it("cleanup: asks Docker for exactly this run's containers, removes them, and deletes the branch by name", async () => {
    const result = await runMain("cleanup", {
      containers: "0123456789ab\nba9876543210\n",
      branches: [
        { id: NEW_BRANCH, name: "rehearsal/run-77-2", default: false },
      ],
    });
    expect(result.code).toBe(0);
    expect(result.calls.map((call) => call.args)).toEqual([
      PS,
      ["rm", "-f", "0123456789ab", "ba9876543210"],
    ]);
    expect(rehearsalBranches(result.neon.branches)).toEqual([]);
  });

  it("cleanup with the clean-up step's own env, which has no REHEARSAL_DIR: the branch is deleted", async () => {
    const result = await runMain("cleanup", {
      env: { REHEARSAL_DIR: undefined },
      branches: [
        { id: NEW_BRANCH, name: "rehearsal/run-77-2", default: false },
      ],
    });
    expect(result.code).toBe(0);
    expect(rehearsalBranches(result.neon.branches)).toEqual([]);
  });

  it("snapshot: taken only when SNAPSHOT is yes", async () => {
    expect(
      (await runMain("snapshot", { env: { SNAPSHOT: "no" } })).neon.calls,
    ).toEqual([]);
    const asked = await runMain("snapshot", { env: { SNAPSHOT: "yes" } });
    expect(asked.code).toBe(0);
    expect(asked.neon.snapshots.map((one) => one.name)).toEqual([
      "before-the-switch-2026-12-20",
    ]);
  });

  it.each([
    ["check-inputs", {}, 0],
    ["check-inputs", { env: { REF: "refs/pull/1/head" } }, 1],
    ["check-commit", {}, 0],
    ["check-commit", { head: "b".repeat(40) }, 1],
    ["rehearse", { env: { REHEARSAL_DIR: undefined } }, 2],
    ["rehearse", { env: { RUNNER_TEMP: undefined } }, 2],
    ["rehearse", { env: { NEON_API_KEY: "" } }, 2],
    ["cleanup", { env: { NEON_PROJECT_ID: undefined } }, 2],
    ["nothing", {}, 2],
  ])("%s %j → exit %i, no Neon call", async (command, options, code) => {
    const result = await runMain(command, options);
    expect(result.code).toBe(code);
    expect(result.neon.calls).toEqual([]);
  });

  it.each(["rehearse", "cleanup", "snapshot"])(
    "%s without a key names the two secrets to set",
    async (command) => {
      const result = await runMain(command, { env: { NEON_API_KEY: "" } });
      expect(result.printed).toEqual([
        "Set NEON_REHEARSAL_API_KEY and NEON_REHEARSAL_PROJECT_ID, both secrets of the environment neon-rehearsal and of nothing else.",
      ]);
    },
  );

  it("makeWorkDir: a new folder that any user may write, and never one that exists", () => {
    const parent = mkdtempSync(join(tmpdir(), "rehearsal-test-"));
    try {
      const path = join(parent, "rehearsal-work");
      makeWorkDir(path);
      expect(statSync(path).mode & 0o777).toBe(0o777);
      expect(() => makeWorkDir(path)).toThrow();
    } finally {
      rmSync(parent, { recursive: true });
    }
  });
});

describe("C18 the run stops unless its environment asks a reviewer, lets no administrator bypass and takes only main — decision table testing", () => {
  const ENVIRONMENT_URL =
    "https://api.github.com/repos/some-owner/some-repo/environments/neon-rehearsal";
  const POLICIES_URL = `${ENVIRONMENT_URL}/deployment-branch-policies`;
  const REVIEWER = {
    type: "required_reviewers",
    reviewers: [{ type: "User", reviewer: { login: "fake-owner" } }],
  };
  const SETUP = "(the owner's setup, docs/plan/p8-06d-rehearsal-workflow.md)";

  // The fixed lines. Each one names what is wrong and what the owner does.
  const ALLOWED =
    "The environment neon-rehearsal asks a reviewer to approve each run, lets no administrator bypass its rules and takes only the branch main.";
  const NO_REVIEWER = `Refused: the environment neon-rehearsal asks no reviewer, so nobody approved this run. Set its rules first ${SETUP}.`;
  const BYPASS = `Refused: administrators can bypass the rules of the environment neon-rehearsal, so the approval of a run can be skipped. Untick "Allow administrators to bypass configured protection rules" ${SETUP}.`;
  const BYPASS_UNKNOWN =
    "Refused: the answer does not say whether administrators can bypass the rules of the environment neon-rehearsal.";
  const NOT_MAIN = `Refused: the environment neon-rehearsal is not limited to the branch main, so a changed copy of the workflow file on another branch could get the key. Choose "Selected branches and tags" and add main only ${SETUP}.`;
  const UNREAD =
    "Refused: the rules of the environment neon-rehearsal could not be read.";
  const UNREAD_BRANCHES =
    "Refused: the branch rules of the environment neon-rehearsal could not be read.";

  /** One deployment branch policy, as GitHub lists it. */
  const policy = (/** @type {unknown} */ name, type = "branch") => ({
    id: 2,
    node_id: "MDE2OkdhdGVCcmFuY2hQb2xpY3k",
    name,
    type,
  });
  /** @param {...unknown} policies */
  const listOf = (...policies) => ({
    total_count: policies.length,
    branch_policies: policies,
  });
  const MAIN_ONLY = listOf(policy("main"));
  const CUSTOM = { protected_branches: false, custom_branch_policies: true };

  /**
   * An environment as GitHub answers it, with the changes given. A change to
   * `undefined` leaves the field out.
   *
   * @param {Record<string, unknown>} [changes]
   */
  const environment = (changes = {}) => {
    /** @type {Record<string, unknown>} */
    const body = {
      id: 1,
      name: "neon-rehearsal",
      can_admins_bypass: false,
      protection_rules: [{ type: "branch_policy" }, REVIEWER],
      deployment_branch_policy: CUSTOM,
      ...changes,
    };
    for (const [key, value] of Object.entries(changes)) {
      if (value === undefined) delete body[key];
    }
    return body;
  };

  /** @param {unknown} body */
  const json = (body) => () => new Response(JSON.stringify(body));
  /** @param {number} status */
  const status = (status) => () =>
    new Response('{"message":"Fake Group"}', { status });
  const noJson = () => new Response("Fake Group");
  const noAnswer = () => {
    throw new Error("Fake Group");
  };

  /**
   * `check-environment` with one answer of GitHub's API for each of the two
   * reads. A request to any other address fails the test.
   *
   * @param {{ environment?: () => Response, policies?: () => Response }} [answers]
   * @param {Record<string, string | undefined>} [env]
   */
  const check = async (answers = {}, env = {}) => {
    /** @type {{ url: string, method: string, authorization: string | null }[]} */
    const calls = [];
    /** @type {string[]} */
    const printed = [];
    const never = () => {
      throw new Error("not part of this command");
    };
    const code = await main({
      command: "check-environment",
      env: {
        GITHUB_REPOSITORY: "some-owner/some-repo",
        GITHUB_TOKEN: "ghs_FAKE",
        ...env,
      },
      fetch: async (input, init) => {
        const url = String(input);
        calls.push({
          url,
          method: init?.method ?? "GET",
          authorization: new Headers(init?.headers).get("authorization"),
        });
        if (url === ENVIRONMENT_URL) {
          return (answers.environment ?? json(environment()))();
        }
        if (url === POLICIES_URL) {
          return (answers.policies ?? json(MAIN_ONLY))();
        }
        throw new Error(`a request that this command must not make: ${url}`);
      },
      run: never,
      now: () => NOW,
      sleep: async () => {},
      print: (line) => printed.push(line),
      writeSummary: never,
      makeWorkDir: never,
      onSignal: never,
      exit: never,
    });
    return { code, calls, printed };
  };

  const READ_ENVIRONMENT = {
    url: ENVIRONMENT_URL,
    method: "GET",
    authorization: "Bearer ghs_FAKE",
  };
  const READ_POLICIES = { ...READ_ENVIRONMENT, url: POLICIES_URL };

  it("R1 a reviewer, no bypass, custom branch rules, exactly one policy: main as a branch → exit 0, after one read of the rules and one of the policies", async () => {
    const result = await check();
    expect(result.printed).toEqual([ALLOWED]);
    expect(result.code).toBe(0);
    expect(result.calls).toEqual([READ_ENVIRONMENT, READ_POLICIES]);
  });

  it("R46 a reviewer rule with a null entry beside a real reviewer → exit 0: the real one counts", async () => {
    const result = await check({
      environment: json(
        environment({
          protection_rules: [
            {
              type: "required_reviewers",
              reviewers: [null, REVIEWER.reviewers[0]],
            },
          ],
        }),
      ),
    });
    expect(result.printed).toEqual([ALLOWED]);
    expect(result.code).toBe(0);
  });

  it.each([
    // The reviewer rule
    [
      "R2 no rule at all: GitHub just made the environment",
      { protection_rules: [] },
      [NO_REVIEWER],
    ],
    [
      "R3 other rules only",
      {
        protection_rules: [
          { type: "branch_policy" },
          { type: "wait_timer", wait_timer: 30 },
        ],
      },
      [NO_REVIEWER],
    ],
    [
      "R4 a reviewer rule with nobody in it",
      { protection_rules: [{ type: "required_reviewers", reviewers: [] }] },
      [NO_REVIEWER],
    ],
    [
      "R5 an answer without rules",
      { protection_rules: undefined },
      [NO_REVIEWER],
    ],
    [
      "R44 a reviewer rule whose only entry is null",
      { protection_rules: [{ type: "required_reviewers", reviewers: [null] }] },
      [NO_REVIEWER],
    ],
    [
      "R45 a reviewer rule whose only entry is text",
      {
        protection_rules: [
          { type: "required_reviewers", reviewers: ["fake-owner"] },
        ],
      },
      [NO_REVIEWER],
    ],
    // The administrators' bypass
    ["R6 administrators can bypass", { can_admins_bypass: true }, [BYPASS]],
    [
      "R7 the answer has no bypass field",
      { can_admins_bypass: undefined },
      [BYPASS_UNKNOWN],
    ],
    [
      "R8 the bypass is the text false, not the value false",
      { can_admins_bypass: "false" },
      [BYPASS_UNKNOWN],
    ],
    ["R9 the bypass is null", { can_admins_bypass: null }, [BYPASS_UNKNOWN]],
  ])(
    "%s → exit 1, one fixed line, one read",
    async (_label, changes, lines) => {
      const result = await check({ environment: json(environment(changes)) });
      expect(result.printed).toEqual(lines);
      expect(result.code).toBe(1);
      // The branch rules are custom here, so the policies are read too.
      expect(result.calls).toEqual([READ_ENVIRONMENT, READ_POLICIES]);
    },
  );

  it.each([
    [
      "R10 no rule for branches (null): the state the trial run found",
      null,
      NOT_MAIN,
    ],
    [
      "R11 protected branches only",
      { protected_branches: true, custom_branch_policies: false },
      NOT_MAIN,
    ],
    [
      "R12 both flags false",
      { protected_branches: false, custom_branch_policies: false },
      NOT_MAIN,
    ],
    [
      "R13 custom branch policies as the text true",
      { protected_branches: false, custom_branch_policies: "true" },
      UNREAD_BRANCHES,
    ],
    [
      "R14 no custom_branch_policies field",
      { protected_branches: false },
      UNREAD_BRANCHES,
    ],
    ["R15 not an object", "main", UNREAD_BRANCHES],
    ["R16 no deployment_branch_policy field", undefined, UNREAD_BRANCHES],
  ])(
    "%s → exit 1, and the list of policies is not read",
    async (_label, branchPolicy, line) => {
      const result = await check({
        environment: json(
          environment({ deployment_branch_policy: branchPolicy }),
        ),
      });
      expect(result.printed).toEqual([line]);
      expect(result.code).toBe(1);
      expect(result.calls).toEqual([READ_ENVIRONMENT]);
    },
  );

  it.each([
    ["R17 an empty list", listOf()],
    ["R18 main and another branch", listOf(policy("main"), policy("release"))],
    ["R19 another branch only", listOf(policy("release"))],
    ["R20 a tag named main", listOf(policy("main", "tag"))],
    ["R21 a policy with no type", listOf({ id: 2, name: "main" })],
    ["R22 a policy with no name", listOf({ id: 2, type: "branch" })],
    [
      "R23 a second page: the total says 2, the page shows main",
      { total_count: 2, branch_policies: [policy("main")] },
    ],
    [
      "R24 the total says 1, the page shows main and another",
      { total_count: 1, branch_policies: [policy("main"), policy("x")] },
    ],
    ["R25 main twice", listOf(policy("main"), policy("main"))],
    ["R42 the only entry is null", listOf(null)],
    ["R43 the only entry is the text main", listOf("main")],
    ...["Main", "main*", "main ", " main", "refs/heads/main", "release/*"].map(
      (name) => [
        `R26 a policy named ${JSON.stringify(name)}`,
        listOf(policy(name)),
      ],
    ),
  ])("%s → exit 1: not limited to main", async (_label, list) => {
    const result = await check({ policies: json(list) });
    expect(result.printed).toEqual([NOT_MAIN]);
    expect(result.code).toBe(1);
    expect(result.calls).toEqual([READ_ENVIRONMENT, READ_POLICIES]);
  });

  it.each([
    ["R27 a 403", status(403)],
    [
      "R28 a 404: GitHub's answer for an environment with no custom rules",
      status(404),
    ],
    ["R29 a 500", status(500)],
    ["R30 no JSON", noJson],
    ["R31 no answer", noAnswer],
    ["R32 an empty answer (null)", json(null)],
    ["R33 an answer with no fields", json({})],
    ["R34 no list of policies", json({ total_count: 1 })],
    [
      "R35 a list that is not a list",
      json({ total_count: 1, branch_policies: "main" }),
    ],
    ["R36 no total", json({ branch_policies: [policy("main")] })],
    [
      "R37 the total as text",
      json({ total_count: "1", branch_policies: [policy("main")] }),
    ],
  ])(
    "the policies cannot be read, %s → exit 1, the branch rules named as unread",
    async (_label, policies) => {
      const result = await check({ policies });
      expect(result.printed).toEqual([UNREAD_BRANCHES]);
      expect(result.code).toBe(1);
      expect(result.calls).toEqual([READ_ENVIRONMENT, READ_POLICIES]);
    },
  );

  it.each([
    [
      "R38 no reviewer, a bypass and no branch rule",
      {
        protection_rules: [],
        can_admins_bypass: true,
        deployment_branch_policy: null,
      },
      MAIN_ONLY,
      [NO_REVIEWER, BYPASS, NOT_MAIN],
      [READ_ENVIRONMENT],
    ],
    [
      "R39 a bypass and main with another branch",
      { can_admins_bypass: true },
      listOf(policy("main"), policy("release")),
      [BYPASS, NOT_MAIN],
      [READ_ENVIRONMENT, READ_POLICIES],
    ],
    [
      "R40 no reviewer and a list that cannot be read",
      { protection_rules: [] },
      null,
      [NO_REVIEWER, UNREAD_BRANCHES],
      [READ_ENVIRONMENT, READ_POLICIES],
    ],
    [
      "R41 an empty answer ({}): every field missing",
      {
        id: undefined,
        name: undefined,
        can_admins_bypass: undefined,
        protection_rules: undefined,
        deployment_branch_policy: undefined,
      },
      MAIN_ONLY,
      [NO_REVIEWER, BYPASS_UNKNOWN, UNREAD_BRANCHES],
      [READ_ENVIRONMENT],
    ],
  ])(
    "%s → exit 1: every gap is named, so the owner fixes all at once",
    async (_label, changes, list, lines, calls) => {
      const result = await check({
        environment: json(environment(changes)),
        policies: list === null ? noJson : json(list),
      });
      expect(result.printed).toEqual(lines);
      expect(result.code).toBe(1);
      expect(result.calls).toEqual(calls);
    },
  );

  it("exactly one combination of the 48 passes: a reviewer, bypass false, custom rules, main only", async () => {
    const reviewers = [true, false];
    const bypasses = [false, true, undefined];
    /** @type {{ policy: unknown, list?: unknown }[]} */
    const kinds = [
      { policy: null },
      { policy: { protected_branches: true, custom_branch_policies: false } },
      ...[
        MAIN_ONLY,
        listOf(),
        listOf(policy("main"), policy("release")),
        listOf(policy("release")),
        listOf(policy("main", "tag")),
        null,
      ].map((list) => ({ policy: CUSTOM, list })),
    ];
    /** @type {string[]} */
    const passed = [];
    for (const reviewer of reviewers) {
      for (const bypass of bypasses) {
        for (const kind of kinds) {
          const result = await check({
            environment: json(
              environment({
                protection_rules: reviewer ? [REVIEWER] : [],
                can_admins_bypass: bypass,
                deployment_branch_policy: kind.policy,
              }),
            ),
            policies:
              kind.list === undefined || kind.list === null
                ? noJson
                : json(kind.list),
          });
          if (result.code === 0) {
            passed.push(
              JSON.stringify({
                reviewer,
                bypass,
                kind: kind.list ?? kind.policy,
              }),
            );
          }
        }
      }
    }
    expect(passed).toEqual([
      JSON.stringify({ reviewer: true, bypass: false, kind: MAIN_ONLY }),
    ]);
  });

  it.each([
    ["a 403", status(403)],
    ["a 404", status(404)],
    ["no JSON", noJson],
    ["no answer", noAnswer],
    ["an empty answer (null)", json(null)],
    ["text, not an object", json("Fake Group")],
  ])(
    "the rules cannot be read, %s: exit 1, and the policies are not read",
    async (_label, answer) => {
      const result = await check({ environment: answer });
      expect(result.printed).toEqual([UNREAD]);
      expect(result.code).toBe(1);
      expect(result.calls).toEqual([READ_ENVIRONMENT]);
    },
  );

  it("nothing of GitHub's answer reaches the log: no name, no message, no reviewer", async () => {
    const result = await check({
      environment: json(
        environment({
          can_admins_bypass: true,
          protection_rules: [{ type: "Fake Group" }],
        }),
      ),
      policies: json(listOf(policy("Fake Group"), policy("fake-owner"))),
    });
    expect(result.code).toBe(1);
    expect(result.printed.join("\n")).not.toMatch(/Fake Group|fake-owner/);
    expect(result.printed.join("\n")).not.toContain("ghs_FAKE");
  });

  it.each([undefined, "", "some-owner", "some-owner/some-repo/../x"])(
    "GITHUB_REPOSITORY %j: exit 1, no request",
    async (repository) => {
      const result = await check({}, { GITHUB_REPOSITORY: repository });
      expect(result.code).toBe(1);
      expect(result.printed).toEqual([UNREAD]);
      expect(result.calls).toEqual([]);
    },
  );
});
