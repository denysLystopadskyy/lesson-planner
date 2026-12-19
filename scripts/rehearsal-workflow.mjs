/**
 * The helper of `.github/workflows/rehearse-move.yml` (batch 8.6d): release-day
 * steps 4 and 5 of batch 8.6b as one run that the owner starts and approves.
 *
 *   node scripts/rehearsal-workflow.mjs rehearse   # a branch, the rehearsal,
 *                                                  # the way back, delete
 *   node scripts/rehearsal-workflow.mjs cleanup    # delete the branch again
 *   node scripts/rehearsal-workflow.mjs snapshot   # one snapshot, if asked
 *
 * Why a helper and not Neon's own actions (the page, "Existing solutions"):
 * `create-branch-action` gives the connection string, the password and the
 * host as plain step outputs, and a later step that reads them prints them in
 * its log header before it can mask them; `delete-branch-action` installs
 * `neonctl@v2` unpinned at run time. So one process does every Neon call and
 * masks each value (`::add-mask::`) before anything could print it.
 *
 * The repository and its Actions logs are public. This file prints no
 * connection string, no endpoint, branch or project id, no user id and none
 * of her data: the rehearsal's output is read by an allowlist and only
 * "N of N accounts equal" and the names of failed checks are printed; a Neon
 * API error prints the step and the status, never the URL or the body; a
 * psql error prints its SQLSTATE only.
 *
 * The rehearsal itself (`scripts/rehearse-move.mts` of the ref the owner
 * chose) runs with an environment built here: PATH, HOME and the three
 * REHEARSAL_ values. It never sees the API key.
 */
import { spawn } from "node:child_process";
import { appendFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

/**
 * @typedef {{ get: (step: string, path: string) => Promise<any>,
 *   post: (step: string, path: string, body?: unknown) => Promise<any>,
 *   del: (step: string, path: string) => Promise<any> }} NeonApi
 * @typedef {{ code: number, stdout: string, stderr: string }} ProcessResult
 * @typedef {{
 *   api: NeonApi,
 *   runId: string | undefined,
 *   runAttempt: string | undefined,
 *   chosen?: { ref: string, sha: string },
 *   onStop?: (handler: () => Promise<void>) => void,
 *   now: () => Date,
 *   sleep: (ms: number) => Promise<void>,
 *   parentEnv: Record<string, string | undefined>,
 *   runRehearsal: (env: Record<string, string>) => Promise<ProcessResult>,
 *   psql: (uri: string, sql: string) => Promise<ProcessResult>,
 *   readRunbook: (name: string) => Promise<string>,
 *   print: (line: string) => void,
 *   exportEnv?: (name: string, value: string) => void,
 *   summary: (lines: string[]) => void,
 * }} RehearseDeps
 */

const NEON_API = "https://console.neon.tech/api/v2";

/** The database and role of production (read on 2026-12-19: Neon's defaults). */
const DATABASE = "neondb";
const ROLE = "neondb_owner";

/** A branch this workflow makes is named `rehearsal/run-<id>-<attempt>`. */
const BRANCH_PREFIX = "rehearsal/";

/** The branch deletes itself after this time if no step could delete it. */
const LIFETIME_MS = 2 * 60 * 60 * 1000;

/** How long to wait for Neon to finish making the branch or the snapshot. */
const POLLS = 120;
const POLL_MS = 1000;

const BRANCH_ID = /^br-[a-z0-9-]+$/;
const ENDPOINT_ID = /^ep-[a-z0-9-]+$/;
const USER_ID = /^[A-Za-z0-9_-]{1,100}$/;

/** An error whose message is safe to print: it holds no value of the run. */
class Stop extends Error {}

/** A Neon API answer that was not 2xx. The message names the step only. */
class NeonApiError extends Stop {
  /**
   * @param {string} step
   * @param {number} status
   */
  constructor(step, status) {
    super(`${step}: the Neon API answered ${String(status)}`);
    this.status = status;
  }
}

/**
 * What a failure may print: a `Stop` message, or only the kind of error.
 *
 * @param {unknown} error
 * @returns {string}
 */
const stopText = (error) =>
  error instanceof Stop
    ? `Stopped: ${error.message}.`
    : `Stopped: an unexpected ${error instanceof Error ? error.name : "error"}.`;

/**
 * A small client of the Neon API v2 for one project. Paths are relative to
 * `/projects/<id>`.
 *
 * @param {{ fetch: typeof globalThis.fetch, apiKey: string, projectId: string }} options
 * @returns {NeonApi}
 */
export function neonClient({ fetch, apiKey, projectId }) {
  const base = `${NEON_API}/projects/${encodeURIComponent(projectId)}`;
  /**
   * @param {string} step
   * @param {string} method
   * @param {string} path
   * @param {unknown} [body]
   */
  const call = async (step, method, path, body) => {
    /** @type {Record<string, string>} */
    const headers = {
      accept: "application/json",
      authorization: `Bearer ${apiKey}`,
    };
    if (body !== undefined) headers["content-type"] = "application/json";
    let response;
    try {
      response = await fetch(`${base}${path}`, {
        method,
        headers,
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
    } catch {
      throw new Stop(`${step}: the Neon API could not be reached`);
    }
    if (!response.ok) throw new NeonApiError(step, response.status);
    try {
      return /** @type {any} */ (await response.json());
    } catch {
      throw new Stop(`${step}: the Neon API answered with no JSON`);
    }
  };
  return {
    get: (step, path) => call(step, "GET", path),
    post: (step, path, body) => call(step, "POST", path, body),
    del: (step, path) => call(step, "DELETE", path),
  };
}

/**
 * The one read-write endpoint id in a list of endpoints, or a `Stop`.
 *
 * @param {unknown} endpoints
 * @param {string} whose
 * @returns {{ id: string, host: string }}
 */
const readWriteEndpoint = (endpoints, whose) => {
  const list = Array.isArray(endpoints) ? endpoints : [];
  const found = list.filter(
    (endpoint) =>
      /** @type {{ type?: unknown }} */ (endpoint)?.type === "read_write",
  );
  const endpoint = /** @type {{ id?: unknown, host?: unknown } | undefined} */ (
    found[0]
  );
  const id = endpoint?.id;
  if (found.length !== 1 || typeof id !== "string") {
    throw new Stop(`${whose} has no single read-write endpoint`);
  }
  if (!ENDPOINT_ID.test(id) || id.endsWith("-pooler")) {
    throw new Stop(`the endpoint id of ${whose} has an unexpected shape`);
  }
  return { id, host: typeof endpoint?.host === "string" ? endpoint.host : "" };
};

/**
 * Production: the project's default branch and its read-write endpoint, both
 * read from the Neon API, never written in the repository.
 *
 * @param {NeonApi} api
 * @returns {Promise<{ branchId: string, endpointId: string }>}
 */
export async function findProduction(api) {
  const { branches } = await api.get(
    "reading production's branch",
    "/branches",
  );
  const defaults = (Array.isArray(branches) ? branches : []).filter(
    (branch) => /** @type {{ default?: unknown }} */ (branch)?.default === true,
  );
  const branchId = /** @type {{ id?: unknown } | undefined} */ (defaults[0])
    ?.id;
  if (defaults.length !== 1 || typeof branchId !== "string") {
    throw new Stop("the project has no single default branch");
  }
  if (!BRANCH_ID.test(branchId)) {
    throw new Stop("the id of the default branch has an unexpected shape");
  }
  const { endpoints } = await api.get(
    "reading production's endpoint",
    `/branches/${branchId}/endpoints`,
  );
  return {
    branchId,
    endpointId: readWriteEndpoint(endpoints, "production").id,
  };
}

/**
 * The name of this run's branch. A re-run gets a new attempt number, so it
 * never reuses a branch.
 *
 * @param {string | undefined} runId
 * @param {string | undefined} runAttempt
 * @returns {string}
 */
export function branchName(runId, runAttempt) {
  const number = /^[0-9]{1,20}$/;
  if (
    runId === undefined ||
    runAttempt === undefined ||
    !number.test(runId) ||
    !number.test(runAttempt)
  ) {
    throw new Stop("the run id and the attempt must be numbers");
  }
  return `${BRANCH_PREFIX}run-${runId}-${runAttempt}`;
}

/**
 * The whole environment of the rehearsal process: PATH and HOME, and the
 * three values the rehearsal's guard reads. Nothing else, so the code of the
 * chosen ref never sees the API key or a GitHub token.
 *
 * @param {Record<string, string | undefined>} parentEnv
 * @param {{ url: string, productionEndpoint: string, branchEndpoint: string }} target
 * @returns {Record<string, string>}
 */
export function childEnv(parentEnv, target) {
  /** @type {Record<string, string>} */
  const env = {};
  for (const key of ["PATH", "HOME"]) {
    const value = parentEnv[key];
    if (value !== undefined) env[key] = value;
  }
  env["REHEARSAL_DATABASE_URL"] = target.url;
  env["REHEARSAL_PRODUCTION_ENDPOINT"] = target.productionEndpoint;
  env["REHEARSAL_BRANCH_ENDPOINT"] = target.branchEndpoint;
  return env;
}

/** One check of an account line, with the hashes the script adds. */
const CHECK =
  /^([A-Za-z][A-Za-z ,]*): (equal|NOT EQUAL)(?: \(before [0-9a-f]{16}, after [0-9a-f]{16}\))?$/;

/** The lines of the script's error output that hold no value of the run. */
const SAFE_ERRORS = [
  /^The rehearsal stopped: [A-Za-z]+(?: \(SQLSTATE [0-9A-Z]{5}\))?\.$/,
  /^(?:Refused: |Set REHEARSAL_[A-Z_]+ |REHEARSAL_DATABASE_URL )[^@=0-9]{0,300}$/,
];

/** The script's own result lines; any other text is withheld. */
const RESULT = /^[A-Za-z ,:;()?.-]{1,200}$/;

/**
 * @param {number} count
 * @param {string} what
 */
const withheld = (count, what) =>
  `${String(count)} ${count === 1 ? "line" : "lines"} of ${what} withheld`;

/**
 * Reads the output of `scripts/rehearse-move.mts` by an allowlist of its line
 * shapes. It passes only when the exit code is 0, at least one account was
 * moved, there is one block per account in order, every check of every block
 * says "equal", no line has an unknown shape, and the result is "all equal".
 * The lines it returns hold no hash, id or data.
 *
 * @param {ProcessResult} result
 * @returns {{ passed: boolean, accounts: number, equal: number, lines: string[] }}
 */
export function readRehearsal({ code, stdout, stderr }) {
  /** @type {number | null} */
  let accounts = null;
  /** @type {{ number: number, answered: string | null, checks: { name: string, equal: boolean }[] }[]} */
  const blocks = [];
  /** @type {string | null} */
  let result = null;
  let unknown = 0;

  for (const raw of stdout.split("\n")) {
    const line = raw.replace(/\r$/, "");
    if (line === "" || line.startsWith("Endpoint: ")) continue;
    const count = /^Accounts to move: ([0-9]{1,6})$/.exec(line);
    if (count) {
      accounts = Number(count[1]);
      continue;
    }
    const header =
      /^Account ([0-9]{1,6}):(?: the move answered ([0-9]{3}))?$/.exec(line);
    if (header) {
      blocks.push({
        number: Number(header[1]),
        answered: header[2] ?? null,
        checks: [],
      });
      continue;
    }
    const current = blocks.at(-1);
    if (line.startsWith("  ") && current !== undefined) {
      const parts = line
        .trim()
        .split("; ")
        .map((part) => CHECK.exec(part));
      if (parts.every((part) => part !== null)) {
        const first = parts[0]?.[1] ?? "";
        parts.forEach((part, index) => {
          const name = index === 0 ? first : `${first}, ${part?.[1] ?? ""}`;
          current.checks.push({ name, equal: part?.[2] === "equal" });
        });
        continue;
      }
    }
    const end = /^Result: (.+)$/.exec(line);
    if (end) {
      result = end[1] ?? "";
      continue;
    }
    unknown += 1;
  }

  const isEqual = (/** @type {(typeof blocks)[number]} */ block) =>
    block.answered === null &&
    block.checks.length > 0 &&
    block.checks.every((check) => check.equal);
  const equal = blocks.filter(isEqual).length;
  const total = accounts ?? 0;
  const inOrder = blocks.every((block, index) => block.number === index + 1);
  const passed =
    code === 0 &&
    unknown === 0 &&
    total >= 1 &&
    blocks.length === total &&
    inOrder &&
    equal === total &&
    result === "all equal";

  const summary = `Rehearsal: ${String(equal)} of ${String(total)} accounts equal.`;
  if (passed) return { passed, accounts: total, equal, lines: [summary] };

  /** @type {string[]} */
  const lines = [];
  for (const block of blocks) {
    const label = `Account ${String(block.number)}`;
    if (block.answered !== null)
      lines.push(`${label}: the move answered ${block.answered}`);
    else if (block.checks.length === 0)
      lines.push(`${label}: no check was read`);
    for (const check of block.checks) {
      if (!check.equal) lines.push(`${label}: ${check.name}: NOT EQUAL`);
    }
  }
  if (result !== null && result !== "all equal") {
    lines.push(
      RESULT.test(result)
        ? `Rehearsal result: ${result}`
        : "Rehearsal result: withheld",
    );
  }
  if (result === null) lines.push("The rehearsal printed no result line.");
  lines.push(summary);
  if (code !== 0) lines.push(`The rehearsal exited with code ${String(code)}.`);
  if (unknown > 0)
    lines.push(
      `${withheld(unknown, "the rehearsal's output")} (unknown shape).`,
    );

  let hidden = 0;
  for (const line of stderr.split("\n")) {
    if (line.trim() === "") continue;
    if (SAFE_ERRORS.some((pattern) => pattern.test(line))) lines.push(line);
    else hidden += 1;
  }
  if (hidden > 0)
    lines.push(`${withheld(hidden, "the rehearsal's error output")}.`);
  return { passed, accounts: total, equal, lines };
}

/**
 * Waits until each operation Neon started has finished.
 *
 * @param {NeonApi} api
 * @param {unknown} operations
 * @param {(ms: number) => Promise<void>} sleep
 * @param {string} step
 */
async function waitForOperations(api, operations, sleep, step) {
  const ids = (Array.isArray(operations) ? operations : [])
    .map((operation) => /** @type {{ id?: unknown }} */ (operation)?.id)
    .filter((id) => typeof id === "string" && /^[A-Za-z0-9-]{1,100}$/.test(id));
  for (const id of ids) {
    for (let poll = 0; ; poll += 1) {
      if (poll >= POLLS)
        throw new Stop(`${step}: Neon did not finish within two minutes`);
      const { operation } = await api.get(step, `/operations/${String(id)}`);
      const status = /** @type {{ status?: unknown } | undefined} */ (operation)
        ?.status;
      if (status === "finished" || status === "skipped") break;
      if (
        status === "failed" ||
        status === "error" ||
        status === "cancelling" ||
        status === "cancelled"
      ) {
        throw new Stop(`${step}: the operation ended as ${status}`);
      }
      await sleep(POLL_MS);
    }
  }
}

/**
 * Deletes this run's branch. It refuses any branch that is the default branch
 * or not named `rehearsal/…`, so a wrong id can never delete production or a
 * preview. A branch that is gone already is fine: the clean-up step runs it
 * again after the main step.
 *
 * @param {NeonApi} api
 * @param {string} branchId
 * @param {(ms: number) => Promise<void>} [sleep]
 * @returns {Promise<string>}
 */
export async function deleteBranch(api, branchId, sleep) {
  void sleep;
  const gone = "The Neon branch of this run was already deleted.";
  if (!BRANCH_ID.test(branchId)) {
    throw new Stop("Refused to delete: the branch id has an unexpected shape");
  }
  /** @type {{ name?: unknown, default?: unknown } | undefined} */
  let branch;
  try {
    ({ branch } = await api.get(
      "reading the branch of this run",
      `/branches/${branchId}`,
    ));
  } catch (error) {
    if (error instanceof NeonApiError && error.status === 404) return gone;
    throw error;
  }
  if (
    branch?.default !== false ||
    typeof branch.name !== "string" ||
    !branch.name.startsWith(BRANCH_PREFIX)
  ) {
    throw new Stop(
      "Refused to delete: the branch is not a rehearsal branch of this workflow",
    );
  }
  try {
    await api.del("deleting the branch of this run", `/branches/${branchId}`);
  } catch (error) {
    if (error instanceof NeonApiError && error.status === 404) return gone;
    throw error;
  }
  return "The Neon branch of this run was deleted.";
}

/**
 * The values of a connection string that a log could show: the string, the
 * password (as written and decoded) and the host.
 *
 * @param {string} uri
 * @returns {string[]}
 */
const secretsOf = (uri) => {
  try {
    const parsed = new URL(uri);
    return [
      uri,
      parsed.password,
      decodeURIComponent(parsed.password),
      parsed.hostname,
      parsed.host,
    ];
  } catch {
    return [uri];
  }
};

/** @param {boolean} value */
const yes = (value) => (value ? "yes" : "no");

/**
 * Release-day step 4, second part: `return-to-documents.sql`, then
 * `reopen-after-return.sql`, on one account that the rehearsal moved, with
 * `moved_at` and `locked` read back after each. The files run whole, as text,
 * through psql. Prints its own lines; returns whether both states were right.
 *
 * @param {RehearseDeps} deps
 * @param {string} uri
 * @param {(line: string) => void} say
 * @param {(values: string[]) => void} mask
 * @returns {Promise<boolean>}
 */
async function checkRunbooks(deps, uri, say, mask) {
  /**
   * @param {string} label
   * @param {string} sql
   * @returns {Promise<string | null>}
   */
  const run = async (label, sql) => {
    const result = await deps.psql(uri, sql);
    if (result.code === 0) return result.stdout.trim();
    const state = /ERROR:\s+([0-9A-Z]{5})\s*$/m.exec(result.stderr)?.[1];
    say(
      `${label} failed (psql exit ${String(result.code)}${state === undefined ? "" : `, SQLSTATE ${state}`}).`,
    );
    return null;
  };

  const user = await run(
    "Reading a moved account",
    "select user_id from planners where moved_at is not null order by user_id limit 1;",
  );
  if (user === null) return false;
  if (user === "") {
    say(
      "No account counts as moved after the rehearsal, so the return runbooks did not run.",
    );
    return false;
  }
  if (!USER_ID.test(user)) {
    say(
      "The account id has an unexpected shape, so the return runbooks did not run.",
    );
    return false;
  }
  mask([user]);

  /** @param {string} label */
  const readState = async (label) => {
    const text = await run(
      `Reading moved_at and locked after ${label}`,
      `select (moved_at is null)::text || ',' || locked::text from planners where user_id = '${user}';`,
    );
    const parsed = /^(true|false),(true|false)$/.exec(text ?? "");
    return parsed === null
      ? null
      : { empty: parsed[1] === "true", locked: parsed[2] === "true" };
  };

  /**
   * @param {string} file
   * @param {string} label
   * @param {(state: { empty: boolean, locked: boolean }) => boolean} wanted
   */
  const step = async (file, label, wanted) => {
    const text = (await deps.readRunbook(file)).replaceAll("{{SUB}}", user);
    if ((await run(file, text)) === null) return false;
    const state = await readState(file);
    if (state === null) {
      say(`${file}: moved_at and locked could not be read back.`);
      return false;
    }
    say(
      `${label}: moved_at is empty: ${yes(state.empty)}; locked: ${yes(state.locked)}.`,
    );
    return wanted(state);
  };

  return (
    (await step(
      "return-to-documents.sql",
      "return-to-documents.sql on one moved account",
      (state) => state.empty && state.locked,
    )) &&
    (await step(
      "reopen-after-return.sql",
      "reopen-after-return.sql on that account",
      (state) => state.empty && !state.locked,
    ))
  );
}

/**
 * Release-day step 4 as one run: a branch of production, the rehearsal on it,
 * the two return runbooks once more on one account, and the branch deleted,
 * also when a step failed. Returns the exit code: 0 only when every account
 * was equal, both runbook states were right and the branch was deleted.
 *
 * @param {RehearseDeps} deps
 * @returns {Promise<number>}
 */
export async function rehearse(deps) {
  const { api, print } = deps;
  /** @type {string[]} */
  const summary = [];
  /** @param {string} line */
  const say = (line) => {
    print(line);
    summary.push(line);
  };
  /** @param {string[]} values */
  const mask = (values) => {
    for (const value of new Set(values)) {
      if (value !== "") print(`::add-mask::${value}`);
    }
  };

  /** @type {{ branchId: string, endpointId: string }} */
  let production;
  /** @type {any} */
  let created;
  /** @type {string} */
  let branchId;
  try {
    const name = branchName(deps.runId, deps.runAttempt);
    production = await findProduction(api);
    mask([production.branchId, production.endpointId]);
    created = await api.post("making the branch", "/branches", {
      branch: {
        name,
        parent_id: production.branchId,
        expires_at: new Date(deps.now().getTime() + LIFETIME_MS).toISOString(),
      },
      endpoints: [{ type: "read_write" }],
    });
    const id = created?.branch?.id;
    if (typeof id !== "string" || !BRANCH_ID.test(id)) {
      throw new Stop(
        "making the branch: the Neon API gave no branch id; the branch expires in two hours",
      );
    }
    branchId = id;
    mask([branchId]);
    deps.exportEnv?.("REHEARSAL_BRANCH_ID", branchId);
  } catch (error) {
    say(stopText(error));
    deps.summary(summary);
    return 1;
  }

  let passed = false;
  try {
    const endpoint = readWriteEndpoint(created?.endpoints, "the new branch");
    mask([endpoint.id, endpoint.host]);
    if (
      endpoint.id === production.endpointId ||
      branchId === production.branchId
    ) {
      throw new Stop(
        "Refused: the new branch reports production's branch or endpoint",
      );
    }
    await waitForOperations(
      api,
      created?.operations,
      deps.sleep,
      "waiting for the branch",
    );
    const { uri } = await api.get(
      "reading the branch's connection string",
      `/connection_uri?branch_id=${branchId}&database_name=${DATABASE}&role_name=${ROLE}`,
    );
    if (typeof uri !== "string" || uri === "") {
      throw new Stop(
        "reading the branch's connection string: the answer held none",
      );
    }
    mask(secretsOf(uri));
    say(
      "A Neon branch of production was made for this run. It expires in two hours if no step deletes it.",
    );

    /** @type {ProcessResult} */
    let result;
    try {
      result = await deps.runRehearsal(
        childEnv(deps.parentEnv, {
          url: uri,
          productionEndpoint: production.endpointId,
          branchEndpoint: endpoint.id,
        }),
      );
    } catch {
      throw new Stop("the rehearsal could not be started");
    }
    const read = readRehearsal(result);
    read.lines.forEach(say);
    passed = read.passed && (await checkRunbooks(deps, uri, say, mask));
  } catch (error) {
    say(stopText(error));
    passed = false;
  } finally {
    try {
      say(await deleteBranch(api, branchId));
    } catch (error) {
      say(stopText(error));
      passed = false;
    }
  }
  deps.summary(summary);
  return passed ? 0 : 1;
}

/**
 * Release-day step 5: one manual snapshot of production, only when the run
 * was asked for one. The Free plan allows one manual snapshot, so it never
 * replaces or deletes one: when one exists it stops and says so.
 *
 * @param {{ api: NeonApi, asked: string | undefined, today: string,
 *   sleep: (ms: number) => Promise<void>, print: (line: string) => void }} deps
 * @returns {Promise<number>}
 */
export async function takeSnapshot({ api, asked, today, sleep, print }) {
  if (asked !== "yes") {
    print("Snapshot not asked for: none taken.");
    return 0;
  }
  try {
    if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(today))
      throw new Stop("the date has an unexpected shape");
    const { snapshots } = await api.get(
      "reading the project's snapshots",
      "/snapshots",
    );
    if (Array.isArray(snapshots) && snapshots.length > 0) {
      print(
        "No snapshot taken: the project has a manual snapshot already, and the Free plan allows one. Delete it in the Neon console first, or run without the snapshot.",
      );
      return 1;
    }
    const production = await findProduction(api);
    for (const value of [production.branchId, production.endpointId])
      print(`::add-mask::${value}`);
    const name = `before-the-switch-${today}`;
    const created = await api.post(
      "taking the snapshot",
      `/branches/${production.branchId}/snapshot?name=${encodeURIComponent(name)}`,
    );
    await waitForOperations(
      api,
      created?.operations,
      sleep,
      "taking the snapshot",
    );
    print(`A snapshot of production was taken: ${name}.`);
    return 0;
  } catch (error) {
    print(stopText(error));
    return 1;
  }
}

/**
 * Runs a program and collects its output. The output is returned, never
 * printed: the caller decides what of it may reach the log.
 *
 * @param {string} command
 * @param {string[]} args
 * @param {{ cwd?: string, env: Record<string, string>, input?: string }} options
 * @returns {Promise<ProcessResult>}
 */
export function runProcess(command, args, { cwd, env, input }) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd,
      env,
      stdio: ["pipe", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => (stdout += String(chunk)));
    child.stderr.on("data", (chunk) => (stderr += String(chunk)));
    child.on("error", reject);
    child.on("close", (code) => resolve({ code: code ?? 1, stdout, stderr }));
    child.stdin.end(input ?? "");
  });
}

/**
 * The arguments of psql: no `.psqlrc`, quiet, unaligned rows without
 * headers, stop at the first error, and an error printed as its SQLSTATE
 * only, never with the statement, its context or a row (`VERBOSITY=sqlstate`).
 *
 * @param {string} uri
 * @returns {string[]}
 */
export const psqlArgs = (uri) => [
  "-X",
  "-q",
  "-A",
  "-t",
  "-v",
  "ON_ERROR_STOP=1",
  "-v",
  "VERBOSITY=sqlstate",
  "-v",
  "SHOW_CONTEXT=never",
  "-d",
  uri,
];

/** The two images, pinned by digest (batch 8.6d, fix round 1). */
export const IMAGES = {
  node: "node@sha256:57701ab7c5e907b8a28c043c4ae5dad66156fc2016bc05602f07d688cf2c0202",
  postgres:
    "postgres@sha256:5bf055c7e002b432aea71501b03b09c53097f68e4456a87529efb48637fae579",
};

/**
 * @param {string | undefined} ref
 * @param {string | undefined} sha
 * @returns {string | null}
 */
export function checkInputs(ref, sha) {
  void ref;
  void sha;
  throw new Error("not implemented");
}

/**
 * @param {string} expected
 * @param {string} actual
 * @returns {string | null}
 */
export function checkCommit(expected, actual) {
  void expected;
  void actual;
  throw new Error("not implemented");
}

/**
 * @param {{ name: string, image: string, mount: string | null, readOnly: boolean,
 *   user: string, envNames: string[], command: string[] }} options
 * @returns {string[]}
 */
export function containerArgs(options) {
  void options;
  throw new Error("not implemented");
}

/**
 * @typedef {(command: string, args: string[],
 *   options: { cwd?: string, env: Record<string, string>, input?: string }) => Promise<ProcessResult>} Run
 */

/**
 * @param {{ env: Record<string, string | undefined>, dir: string, runId: string,
 *   runAttempt: string, user: string, run: Run }} options
 * @returns {{ install: () => Promise<ProcessResult>,
 *   runRehearsal: (env: Record<string, string>) => Promise<ProcessResult>,
 *   psql: (uri: string, sql: string) => Promise<ProcessResult>,
 *   readRunbook: (name: string) => Promise<string>,
 *   removeContainers: () => Promise<void> }}
 */
export function systemDeps(options) {
  void options;
  throw new Error("not implemented");
}

/**
 * @param {NeonApi} api
 * @param {string | undefined} runId
 * @param {string | undefined} runAttempt
 * @param {(ms: number) => Promise<void>} sleep
 * @returns {Promise<string>}
 */
export async function cleanup(api, runId, runAttempt, sleep) {
  void api;
  void runId;
  void runAttempt;
  void sleep;
  throw new Error("not implemented");
}

/** The files the rehearsal reads from the chosen ref. */
const RUNBOOKS = new Set([
  "return-to-documents.sql",
  "reopen-after-return.sql",
]);

async function main() {
  const command = process.argv[2];
  /** @param {string} line */
  const print = (line) => process.stdout.write(`${line}\n`);
  const apiKey = process.env["NEON_API_KEY"] ?? "";
  const projectId = process.env["NEON_PROJECT_ID"] ?? "";
  if (apiKey === "" || projectId === "") {
    print(
      "Set NEON_API_KEY and NEON_PROJECT_ID, both secrets of the environment neon-rehearsal.",
    );
    process.exit(2);
  }
  const api = neonClient({ fetch: globalThis.fetch, apiKey, projectId });
  /** @param {number} ms */
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  if (command === "rehearse") {
    const dir = process.env["REHEARSAL_DIR"] ?? "";
    if (dir === "") {
      print("Set REHEARSAL_DIR to the checkout of the chosen ref.");
      process.exit(2);
    }
    // psql gets PATH and HOME only, like the rehearsal: no key, no token.
    const baseEnv = {
      PATH: process.env["PATH"] ?? "",
      HOME: process.env["HOME"] ?? "",
    };
    const code = await rehearse({
      api,
      runId: process.env["GITHUB_RUN_ID"],
      runAttempt: process.env["GITHUB_RUN_ATTEMPT"],
      now: () => new Date(),
      sleep,
      parentEnv: process.env,
      runRehearsal: (env) =>
        runProcess(
          join(dir, "node_modules", ".bin", "tsx"),
          ["scripts/rehearse-move.mts", "--on-a-branch"],
          {
            cwd: dir,
            env,
          },
        ),
      psql: (uri, sql) =>
        runProcess("psql", psqlArgs(uri), { env: baseEnv, input: sql }),
      readRunbook: async (name) => {
        if (!RUNBOOKS.has(name))
          throw new Stop("an unknown runbook was asked for");
        return readFile(join(dir, "db", "runbooks", name), "utf8");
      },
      print,
      exportEnv: (name, value) => {
        const file = process.env["GITHUB_ENV"];
        if (file !== undefined && file !== "")
          appendFileSync(file, `${name}=${value}\n`);
      },
      summary: (lines) => {
        const file = process.env["GITHUB_STEP_SUMMARY"];
        if (file === undefined || file === "") return;
        appendFileSync(
          file,
          [
            "## Rehearsal of the move",
            "",
            ...lines.map((line) => `- ${line}`),
            "",
          ].join("\n"),
        );
      },
    });
    process.exit(code);
  }

  if (command === "cleanup") {
    const branchId = process.env["REHEARSAL_BRANCH_ID"] ?? "";
    if (branchId === "") {
      print("No branch of this run to delete.");
      process.exit(0);
    }
    try {
      print(await deleteBranch(api, branchId));
      process.exit(0);
    } catch (error) {
      print(stopText(error));
      process.exit(1);
    }
  }

  if (command === "snapshot") {
    const code = await takeSnapshot({
      api,
      asked: process.env["SNAPSHOT"],
      today: new Date().toISOString().slice(0, 10),
      sleep,
      print,
    });
    process.exit(code);
  }

  print(
    "Usage: node scripts/rehearsal-workflow.mjs rehearse | cleanup | snapshot",
  );
  process.exit(2);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  main().catch((error) => {
    process.stdout.write(`${stopText(error)}\n`);
    process.exit(1);
  });
}
