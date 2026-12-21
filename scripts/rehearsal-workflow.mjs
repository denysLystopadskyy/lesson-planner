/**
 * The helper of `.github/workflows/rehearse-move.yml` (batch 8.6d): release-day
 * steps 4 and 5 of batch 8.6b as one run that the owner starts and approves.
 *
 *   node scripts/rehearsal-workflow.mjs check-inputs  # REF and SHA, whole strings
 *   node scripts/rehearsal-workflow.mjs check-commit  # the branch is at SHA
 *   node scripts/rehearsal-workflow.mjs install       # npm ci, in a container
 *   node scripts/rehearsal-workflow.mjs rehearse      # a branch, the rehearsal,
 *                                                     # the way back, delete
 *   node scripts/rehearsal-workflow.mjs cleanup       # delete the branch again
 *   node scripts/rehearsal-workflow.mjs snapshot      # one snapshot, if asked
 *
 * Why a helper and not Neon's own actions (the page, "Existing solutions"):
 * `create-branch-action` gives the connection string, the password and the
 * host as plain step outputs, and a later step that reads them prints them in
 * its log header before it can mask them; `delete-branch-action` installs
 * `neonctl@v2` unpinned at run time. So one process does every Neon call and
 * masks each value (`::add-mask::`) before anything could print it.
 *
 * THE KEY AND THE CHOSEN CODE (fix round 1, HIGH 1). The code of the chosen
 * branch and of its packages runs only in containers that this helper starts
 * with `docker run`: one mount (the checkout), a non-root user, no
 * capabilities, no new privileges, no Docker socket, and the values it needs
 * passed by name. This host never opens a file of the checkout and never runs
 * code from it (the runbooks are read with `cat` inside a container). The key
 * and the chosen code are on one machine, in separate containers, with a
 * shared kernel: that is the boundary, and the page says so.
 *
 * THE BRANCH'S PASSWORD (fix round 1, HIGH 2). On Neon's Free plan a child
 * branch keeps the parent's role passwords. So before its connection string
 * is read, the branch's role gets a password of its own.
 *
 * The repository and its Actions logs are public. This file prints no
 * connection string, no endpoint, branch or project id, no user id and none
 * of her data: the rehearsal's output is read by fixed lists of its own lines;
 * a Neon API error prints the step and the status, never the URL or the body;
 * a psql error prints its SQLSTATE only.
 */
import { spawn } from "node:child_process";
import { appendFileSync, mkdirSync } from "node:fs";
import { isAbsolute } from "node:path";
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
 *   chosen: { ref: string | undefined, sha: string | undefined },
 *   onStop: (handler: () => Promise<void>) => void,
 *   now: () => Date,
 *   sleep: (ms: number) => Promise<void>,
 *   parentEnv: Record<string, string | undefined>,
 *   runRehearsal: (env: Record<string, string>) => Promise<ProcessResult>,
 *   psql: (uri: string, sql: string) => Promise<ProcessResult>,
 *   readRunbook: (name: string) => Promise<string>,
 *   print: (line: string) => void,
 *   summary: (lines: string[]) => void,
 * }} RehearseDeps
 * @typedef {(command: string, args: string[],
 *   options: { cwd?: string, env: Record<string, string>, input?: string }) => Promise<ProcessResult>} Run
 */

const NEON_API = "https://console.neon.tech/api/v2";

/** The database and role of production (read on 2026-12-19: Neon's defaults). */
const DATABASE = "neondb";
const ROLE = "neondb_owner";

/** A branch this workflow makes is named `rehearsal/run-<id>-<attempt>`. */
const BRANCH_NAME = /^rehearsal\/run-[0-9]{1,20}-[0-9]{1,20}$/;

/** The branch deletes itself after this time if no step could delete it. */
const LIFETIME_MS = 2 * 60 * 60 * 1000;

/** How long to wait for Neon to finish making the branch or the snapshot. */
const POLLS = 120;
const POLL_MS = 1000;

/** How long to wait before the one more try of a delete that met a 423. */
const LOCKED_RETRY_MS = 5000;

const BRANCH_ID = /^br-[a-z0-9-]+$/;
const ENDPOINT_ID = /^ep-[a-z0-9-]+$/;
const USER_ID = /^[A-Za-z0-9_-]{1,100}$/;

/** The two images, pinned by digest (read on 2026-12-19). */
export const IMAGES = {
  /** `node:24-bookworm-slim`: `npm ci` and the rehearsal. */
  node: "node@sha256:57701ab7c5e907b8a28c043c4ae5dad66156fc2016bc05602f07d688cf2c0202",
  /** `postgres:18`: psql, and `cat` for the runbook files. */
  postgres:
    "postgres@sha256:5bf055c7e002b432aea71501b03b09c53097f68e4456a87529efb48637fae579",
};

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

/** @param {number} ms */
const realSleep = (ms) =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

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
  return `rehearsal/run-${runId}-${runAttempt}`;
}

/**
 * The branch and the commit the owner chose, checked as whole strings (a new
 * line inside a value is refused). Returns why not, or `null`.
 *
 * @param {string | undefined} ref
 * @param {string | undefined} sha
 * @returns {string | null}
 */
export function checkInputs(ref, sha) {
  const branch = /^[A-Za-z0-9][A-Za-z0-9._/-]{0,199}$/;
  if (
    ref === undefined ||
    !branch.test(ref) ||
    /\.\.|\/\/|^refs\/|\.lock$|\/$/.test(ref)
  ) {
    return "Give a branch name, such as main, not refs/… or a commit.";
  }
  if (sha === undefined || !/^[0-9a-f]{40}$/.test(sha)) {
    return "Give the commit as its 40 lower-case hex digits.";
  }
  return null;
}

/**
 * Whether the checked-out branch is at the commit the owner named. Returns
 * why not, or `null`.
 *
 * @param {string} expected
 * @param {string} actual  the output of `git rev-parse HEAD`
 * @returns {string | null}
 */
export function checkCommit(expected, actual) {
  return actual.trim() === expected
    ? null
    : "The branch is not at the commit named: it moved after the run was asked for. Start a new run with the branch's new commit.";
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
  const env = basicEnv(parentEnv);
  env["REHEARSAL_DATABASE_URL"] = target.url;
  env["REHEARSAL_PRODUCTION_ENDPOINT"] = target.productionEndpoint;
  env["REHEARSAL_BRANCH_ENDPOINT"] = target.branchEndpoint;
  return env;
}

/**
 * PATH and HOME of an environment, and nothing else.
 *
 * @param {Record<string, string | undefined>} env
 * @returns {Record<string, string>}
 */
function basicEnv(env) {
  /** @type {Record<string, string>} */
  const result = {};
  for (const key of ["PATH", "HOME"]) {
    const value = env[key];
    if (value !== undefined) result[key] = value;
  }
  return result;
}

/** The rehearsal's own check names (both versions: `main` and #159). */
const CHECK_NAMES = new Set([
  "groups, dates and month rows after the move",
  "payment messages after the move",
  "old documents unchanged by the move",
  "document after the way back",
  "its messages",
  "after part B and the move again",
]);

/** One check of an account line, with the hashes the script adds. */
const CHECK =
  /^([A-Za-z][A-Za-z ,]*): (equal|NOT EQUAL)(?: \(before [0-9a-f]{16}, after [0-9a-f]{16}\))?$/;

/** The rehearsal's own result lines (both versions). */
const RESULTS = new Set([
  "all equal",
  "NOT all equal",
  "NOTHING COMPARED (no account to move: a branch that is not a fresh copy of production, or one rehearsed already?)",
  "NOTHING COMPARED (no payment message in any account)",
]);

/** The script's own error lines (its guard, both versions). */
const SAFE_ERRORS = new Set([
  "REHEARSAL_DATABASE_URL has a parameter that Neon does not write (only sslmode and channel_binding are allowed). Paste the connection string as Neon gives it.",
  "REHEARSAL_DATABASE_URL holds a space, a tab or a new line. Paste the connection string alone, with nothing before or after it.",
  "REHEARSAL_DATABASE_URL is not a URL. Paste the connection string alone, not a psql command.",
  "REHEARSAL_DATABASE_URL is not a postgres:// or postgresql:// URL. Paste the connection string alone, not a psql command.",
  "Refused: add --on-a-branch to say that the database is a Neon branch. The script moves the data.",
  "Refused: localhost answers as a Neon database (a tunnel?). The rehearsal runs on a local container or on a Neon branch named by its endpoint.",
  "Refused: localhost runs only with --on-a-local-container, never on release day. A rehearsal of production runs on a Neon branch.",
  "Refused: the branch named is production's endpoint. The rehearsal moves the data; run it on a branch.",
  "Refused: the connection string is not for the branch named in REHEARSAL_BRANCH_ENDPOINT.",
  "Refused: the server does not answer as a Neon database, so it is not the branch named.",
  "Set REHEARSAL_BRANCH_ENDPOINT to the endpoint id of the branch (ep-…), without -pooler: the rehearsal runs only there.",
  "Set REHEARSAL_DATABASE_URL to the branch's connection string.",
  "Set REHEARSAL_DATABASE_URL.",
  "Set REHEARSAL_PRODUCTION_ENDPOINT to the endpoint id of production (ep-…), without -pooler.",
]);

/** The kinds of error the script's `safeErrorText` may name. */
const ERROR_KINDS = new Set([
  "Error",
  "AggregateError",
  "DatabaseError",
  "RangeError",
  "ReferenceError",
  "SyntaxError",
  "TypeError",
]);

/** @param {string} line */
const isSafeError = (line) => {
  if (SAFE_ERRORS.has(line)) return true;
  const stopped =
    /^The rehearsal stopped: ([A-Za-z]+)(?: \(SQLSTATE [0-9A-Z]{5}\))?\.$/.exec(
      line,
    );
  return stopped !== null && ERROR_KINDS.has(stopped[1] ?? "");
};

/**
 * @param {number} count
 * @param {string} what
 */
const withheld = (count, what) =>
  `${String(count)} ${count === 1 ? "line" : "lines"} of ${what} withheld`;

/**
 * Reads the output of `scripts/rehearse-move.mts` by fixed lists of its own
 * lines. It passes only when the exit code is 0, at least one account was
 * moved, there is one block per account in order, every check of every block
 * says "equal", no line is unknown, and the result is "all equal". The lines
 * it returns hold no hash, id or data: only words from the fixed lists.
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
      if (
        parts.every((part) => part !== null && CHECK_NAMES.has(part[1] ?? ""))
      ) {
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
    if (block.answered !== null) {
      lines.push(`${label}: the move answered ${block.answered}`);
    } else if (block.checks.length === 0) {
      lines.push(`${label}: no check was read`);
    }
    for (const check of block.checks) {
      if (!check.equal) lines.push(`${label}: ${check.name}: NOT EQUAL`);
    }
  }
  if (result !== null && result !== "all equal") {
    lines.push(
      RESULTS.has(result)
        ? `Rehearsal result: ${result}`
        : "Rehearsal result: withheld",
    );
  }
  if (result === null) lines.push("The rehearsal printed no result line.");
  lines.push(summary);
  if (code !== 0) lines.push(`The rehearsal exited with code ${String(code)}.`);
  if (unknown > 0) {
    lines.push(
      `${withheld(unknown, "the rehearsal's output")} (unknown shape).`,
    );
  }

  let hidden = 0;
  for (const line of stderr.split("\n")) {
    if (line.trim() === "") continue;
    if (isSafeError(line)) lines.push(line);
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
      if (poll >= POLLS) {
        throw new Stop(`${step}: Neon did not finish within two minutes`);
      }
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
 * Whether a branch, as the API gives it, is a branch of this workflow: not the
 * default branch, and named exactly `rehearsal/run-<id>-<attempt>`.
 *
 * @param {unknown} branch
 */
const isRehearsalBranch = (branch) => {
  const { name, default: isDefault } =
    /** @type {{ name?: unknown, default?: unknown }} */ (branch ?? {});
  return (
    isDefault === false && typeof name === "string" && BRANCH_NAME.test(name)
  );
};

/**
 * Deletes this run's branch. It refuses any branch that is the default branch
 * or not named `rehearsal/run-<id>-<attempt>`, so a wrong id can never delete
 * production or a preview. A branch that is gone already is fine. A `423`
 * (another operation runs) is tried once more.
 *
 * @param {NeonApi} api
 * @param {string} branchId
 * @param {(ms: number) => Promise<void>} [sleep]
 * @returns {Promise<string>}
 */
export async function deleteBranch(api, branchId, sleep = realSleep) {
  const gone = "The Neon branch of this run was already deleted.";
  if (!BRANCH_ID.test(branchId)) {
    throw new Stop("Refused to delete: the branch id has an unexpected shape");
  }
  /** @type {unknown} */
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
  if (!isRehearsalBranch(branch)) {
    throw new Stop(
      "Refused to delete: the branch is not a rehearsal branch of this workflow",
    );
  }
  for (let attempt = 1; ; attempt += 1) {
    try {
      await api.del("deleting the branch of this run", `/branches/${branchId}`);
      return "The Neon branch of this run was deleted.";
    } catch (error) {
      if (error instanceof NeonApiError && error.status === 404) return gone;
      if (
        error instanceof NeonApiError &&
        error.status === 423 &&
        attempt < 2
      ) {
        await sleep(LOCKED_RETRY_MS);
        continue;
      }
      throw error;
    }
  }
}

/**
 * The clean-up step: finds this run's branch by its name and deletes it.
 * Nothing passes between steps, so a step killed early cannot hide it.
 *
 * @param {NeonApi} api
 * @param {string | undefined} runId
 * @param {string | undefined} runAttempt
 * @param {(ms: number) => Promise<void>} sleep
 * @returns {Promise<string>}
 */
export async function cleanup(api, runId, runAttempt, sleep) {
  const name = branchName(runId, runAttempt);
  const { branches } = await api.get(
    "finding the branch of this run",
    "/branches",
  );
  const found = (Array.isArray(branches) ? branches : []).filter(
    (branch) => /** @type {{ name?: unknown }} */ (branch)?.name === name,
  );
  if (found.length === 0) return "No Neon branch of this run is left.";
  let line = "";
  for (const branch of found) {
    const id = /** @type {{ id?: unknown }} */ (branch).id;
    if (typeof id !== "string") {
      throw new Stop("finding the branch of this run: it has no id");
    }
    line = await deleteBranch(api, id, sleep);
  }
  return line;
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

/**
 * A connection string without its password, and the password (fix round 1,
 * LOW 1): psql gets the password in `PGPASSWORD`, never on its command line.
 *
 * @param {string} uri
 * @returns {{ uri: string, password: string }}
 */
const splitPassword = (uri) => {
  const parsed = new URL(uri);
  const password = decodeURIComponent(parsed.password);
  parsed.password = "";
  return { uri: parsed.toString(), password };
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
 * Release-day step 4 as one run: a branch of production with a password of
 * its own, the rehearsal on it, the two return runbooks once more on one
 * account, and the branch deleted, also when a step failed and on SIGINT or
 * SIGTERM. Returns the exit code: 0 only when every account was equal, both
 * runbook states were right and the branch was deleted.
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
    const refused = checkInputs(deps.chosen.ref, deps.chosen.sha);
    if (refused !== null) throw new Stop(refused.replace(/\.$/, ""));
    say(`Chosen: ${String(deps.chosen.ref)} at ${String(deps.chosen.sha)}.`);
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
  } catch (error) {
    say(stopText(error));
    deps.summary(summary);
    return 1;
  }

  let deleted = false;
  /** @param {boolean} fast  on a signal: GitHub kills the step about 10 s later */
  const remove = async (fast) => {
    if (deleted) return;
    deleted = true;
    try {
      say(
        await deleteBranch(
          api,
          branchId,
          fast ? () => Promise.resolve() : deps.sleep,
        ),
      );
    } catch (error) {
      say(stopText(error));
      throw error;
    }
  };
  deps.onStop(async () => {
    say("Stopped by a signal: deleting the branch of this run.");
    await remove(true).catch(() => undefined);
  });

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

    // HIGH 2: the branch's role gets a password of its own before anyone
    // reads its connection string. The same guard as the delete first: a
    // reset aimed at the wrong branch would lock production out.
    const { branch } = await api.get(
      "reading the new branch",
      `/branches/${branchId}`,
    );
    if (!isRehearsalBranch(branch)) {
      throw new Stop(
        "Refused: the new branch is not a rehearsal branch of this workflow",
      );
    }
    const reset = await api.post(
      "giving the branch its own password",
      `/branches/${branchId}/roles/${ROLE}/reset_password`,
    );
    const password = reset?.role?.password;
    if (typeof password !== "string" || password === "") {
      throw new Stop(
        "giving the branch its own password: the answer held none",
      );
    }
    mask([password, encodeURIComponent(password)]);
    await waitForOperations(
      api,
      reset?.operations,
      deps.sleep,
      "giving the branch its own password",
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
    if (splitPassword(uri).password !== password) {
      throw new Stop(
        "Refused: the branch's connection string does not carry the branch's new password",
      );
    }

    // Every account id of the branch is masked before any code of the
    // chosen branch runs.
    const ids = await deps.psql(
      uri,
      "select distinct user_id from documents order by 1;",
    );
    if (ids.code !== 0) {
      throw new Stop("reading the account ids of the branch failed");
    }
    mask(
      ids.stdout
        .split("\n")
        .map((line) => line.trim())
        .filter((line) => line !== ""),
    );
    say(
      "A Neon branch of production was made for this run, with a password of its own. It expires in two hours if no step deletes it.",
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
      await remove(false);
    } catch {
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
    if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(today)) {
      throw new Stop("the date has an unexpected shape");
    }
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
    for (const value of [production.branchId, production.endpointId]) {
      print(`::add-mask::${value}`);
    }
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
 * printed: the caller decides what of it may reach the log. An error of the
 * child's input (a child that exits without reading it) is not a crash.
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
    child.stdin.on("error", () => undefined);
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
 * @param {string} uri  a connection string without its password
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

/**
 * The arguments of one `docker run` for code of the chosen branch: removed
 * when it ends, a non-root user, no capabilities, no new privileges, HOME in
 * the container's /tmp, only the mounts given (at /src or /work; the work
 * directory is /work), values passed by name only (`-e NAME`: Docker reads
 * them from its own environment, so no value is on a command line), then the
 * image and the command.
 *
 * @param {{ name: string, image: string,
 *   mounts: { host: string, path: string, readOnly: boolean }[],
 *   user: string, envNames: string[], command: string[] }} options
 * @returns {string[]}
 */
export function containerArgs({
  name,
  image,
  mounts,
  user,
  envNames,
  command,
}) {
  if (!/^[a-z0-9][a-z0-9-]{0,99}$/.test(name)) {
    throw new Stop("Refused: the container name has an unexpected shape");
  }
  if (!/^[0-9]{1,10}:[0-9]{1,10}$/.test(user) || user.startsWith("0:")) {
    throw new Stop("Refused: the container's user must be a non-root uid:gid");
  }
  for (const mount of mounts) {
    if (!isAbsolute(mount.host) || /[:,\s]/.test(mount.host)) {
      throw new Stop("Refused: a mount must be one absolute path");
    }
    if (mount.path !== "/src" && mount.path !== "/work") {
      throw new Stop("Refused: a mount goes to /src or /work only");
    }
  }
  if (!envNames.every((envName) => /^[A-Z][A-Z0-9_]{0,63}$/.test(envName))) {
    throw new Stop("Refused: an environment value is passed by name only");
  }
  return [
    "run",
    "--rm",
    "-i",
    "--name",
    name,
    "--user",
    user,
    "--cap-drop",
    "ALL",
    "--security-opt",
    "no-new-privileges",
    "-e",
    "HOME=/tmp",
    ...mounts.flatMap((mount) => [
      "-v",
      `${mount.host}:${mount.path}${mount.readOnly ? ":ro" : ""}`,
    ]),
    ...(mounts.some((mount) => mount.path === "/work") ? ["-w", "/work"] : []),
    ...envNames.flatMap((envName) => ["-e", envName]),
    image,
    ...command,
  ];
}

/** The files the rehearsal reads from the chosen branch. */
const RUNBOOKS = new Set([
  "return-to-documents.sql",
  "reopen-after-return.sql",
]);

/** The values the rehearsal's guard reads. */
const REHEARSAL_NAMES = [
  "REHEARSAL_DATABASE_URL",
  "REHEARSAL_PRODUCTION_ENDPOINT",
  "REHEARSAL_BRANCH_ENDPOINT",
];

/**
 * How the helper runs code of the chosen branch: always `docker run`, with
 * `containerArgs`, and Docker itself gets PATH, HOME and the values it passes
 * on by name, never the helper's environment.
 *
 * No container ever writes the checkout (`dir`): `actions/checkout` runs git
 * in it at the end of the job, on this runner. `install` first copies it,
 * read-only, into `work`, and `npm ci` and the rehearsal run there. The
 * runbooks are read from the checkout itself, read-only: the named commit's.
 *
 * @param {{ env: Record<string, string | undefined>, dir: string, work: string,
 *   runId: string, runAttempt: string, user: string, run: Run }} options
 * @returns {{ install: () => Promise<ProcessResult>,
 *   runRehearsal: (env: Record<string, string>) => Promise<ProcessResult>,
 *   psql: (uri: string, sql: string) => Promise<ProcessResult>,
 *   readRunbook: (name: string) => Promise<string>,
 *   removeContainers: () => Promise<void> }}
 */
export function systemDeps({ env, dir, work, runId, runAttempt, user, run }) {
  const base = `rehearsal-${branchName(runId, runAttempt).slice("rehearsal/run-".length)}`;
  const plain = basicEnv(env);
  /** @type {string[]} */
  const names = [];
  let count = 0;
  /** @param {string} kind */
  const nameFor = (kind) => {
    count += 1;
    const name = `${base}-${kind}-${String(count)}`;
    names.push(name);
    return name;
  };
  /**
   * @param {{ kind: string, image: string,
   *   mounts: { host: string, path: string, readOnly: boolean }[],
   *   envNames: string[], command: string[] }} spec
   * @param {Record<string, string>} values
   * @param {string} [input]
   */
  const docker = (spec, values, input) =>
    run(
      "docker",
      containerArgs({
        name: nameFor(spec.kind),
        image: spec.image,
        mounts: spec.mounts,
        user,
        envNames: spec.envNames,
        command: spec.command,
      }),
      {
        env: { ...plain, ...values },
        ...(input === undefined ? {} : { input }),
      },
    );

  return {
    install: async () => {
      const copied = await docker(
        {
          kind: "copy",
          image: IMAGES.postgres,
          mounts: [
            { host: dir, path: "/src", readOnly: true },
            { host: work, path: "/work", readOnly: false },
          ],
          envNames: [],
          command: ["cp", "-a", "/src/.", "/work/"],
        },
        {},
      );
      if (copied.code !== 0) return copied;
      return docker(
        {
          kind: "install",
          image: IMAGES.node,
          mounts: [{ host: work, path: "/work", readOnly: false }],
          envNames: [],
          command: ["npm", "ci", "--no-audit", "--no-fund"],
        },
        {},
      );
    },
    runRehearsal: (given) => {
      /** @type {Record<string, string>} */
      const values = {};
      for (const key of REHEARSAL_NAMES) values[key] = given[key] ?? "";
      return docker(
        {
          kind: "rehearsal",
          image: IMAGES.node,
          mounts: [{ host: work, path: "/work", readOnly: false }],
          envNames: REHEARSAL_NAMES,
          command: [
            "node_modules/.bin/tsx",
            "scripts/rehearse-move.mts",
            "--on-a-branch",
          ],
        },
        values,
      );
    },
    psql: (uri, sql) => {
      const { uri: bare, password } = splitPassword(uri);
      return docker(
        {
          kind: "psql",
          image: IMAGES.postgres,
          mounts: [],
          envNames: ["PGPASSWORD"],
          command: ["psql", ...psqlArgs(bare)],
        },
        { PGPASSWORD: password },
        sql,
      );
    },
    readRunbook: async (name) => {
      if (!RUNBOOKS.has(name)) {
        throw new Stop("an unknown runbook was asked for");
      }
      const result = await docker(
        {
          kind: "runbook",
          image: IMAGES.postgres,
          mounts: [{ host: dir, path: "/work", readOnly: true }],
          envNames: [],
          command: ["cat", `/work/db/runbooks/${name}`],
        },
        {},
      );
      if (result.code !== 0) {
        throw new Stop(`reading ${name} failed (exit ${String(result.code)})`);
      }
      return result.stdout;
    },
    removeContainers: async () => {
      // In the clean-up step (a new process) the names are not known, so
      // Docker is asked for every container of this run by its name.
      let targets = names;
      if (targets.length === 0) {
        const listed = await run(
          "docker",
          ["ps", "-aq", "--filter", `name=^${base}-`],
          { env: plain },
        ).catch(() => ({ code: 1, stdout: "", stderr: "" }));
        targets = listed.stdout
          .split("\n")
          .filter((id) => /^[0-9a-f]+$/.test(id));
      }
      if (targets.length === 0) return;
      await run("docker", ["rm", "-f", ...targets], { env: plain }).catch(
        () => undefined,
      );
    },
  };
}

/**
 * @param {string} path
 * @returns {void}
 */
export function makeWorkDir(path) {
  void path;
  throw new Error("not implemented");
}

/**
 * @param {unknown} system
 * @returns {Promise<number>}
 */
export async function main(system) {
  void system;
  throw new Error("not implemented");
}

async function runFromCommandLine() {
  const command = process.argv[2];
  /** @param {string} line */
  const print = (line) => process.stdout.write(`${line}\n`);
  /** @param {string} name */
  const env = (name) => process.env[name] ?? "";
  /** @param {string[]} lines */
  const summary = (lines) => {
    const file = env("GITHUB_STEP_SUMMARY");
    if (file === "") return;
    appendFileSync(
      file,
      [
        "## Rehearsal of the move",
        "",
        ...lines.map((line) => `- ${line}`),
        "",
      ].join("\n"),
    );
  };
  const dir = env("REHEARSAL_DIR");
  // The copy of the checkout that npm ci and the rehearsal may write.
  const work = `${env("RUNNER_TEMP") || "/tmp"}/rehearsal-work`;
  const user = `${String(process.getuid?.() ?? 1001)}:${String(process.getgid?.() ?? 1001)}`;

  if (command === "check-inputs") {
    const refused = checkInputs(process.env["REF"], process.env["SHA"]);
    print(refused ?? `Chosen: ${env("REF")} at ${env("SHA")}.`);
    process.exit(refused === null ? 0 : 1);
  }

  if (command === "check-commit") {
    // The only host-side use of the checkout: git reads its own data, before
    // anything of the branch has run.
    const head = await runProcess("git", ["-C", dir, "rev-parse", "HEAD"], {
      env: basicEnv(process.env),
    });
    const refused =
      head.code === 0
        ? checkCommit(env("SHA"), head.stdout)
        : "The commit of the checkout could not be read.";
    print(refused ?? `The branch is at the commit named: ${env("SHA")}.`);
    process.exit(refused === null ? 0 : 1);
  }

  if (dir === "" && (command === "install" || command === "rehearse")) {
    print("Set REHEARSAL_DIR to the checkout of the chosen branch.");
    process.exit(2);
  }
  const system = systemDeps({
    env: process.env,
    dir: dir === "" ? "/nonexistent" : dir,
    work,
    runId: env("GITHUB_RUN_ID"),
    runAttempt: env("GITHUB_RUN_ATTEMPT"),
    user,
    run: runProcess,
  });

  if (command === "install") {
    // No key, no value of the run: these containers get nothing to leak.
    // Their output is not printed: it is text the chosen code controls.
    mkdirSync(work, { recursive: true });
    const result = await system.install();
    print(
      `The copy of the checkout and npm ci, in containers, exited with code ${String(result.code)}.`,
    );
    if (result.code !== 0) {
      print(
        "Their output is not shown here; run npm ci on the branch locally.",
      );
    }
    process.exit(result.code === 0 ? 0 : 1);
  }

  const apiKey = env("NEON_API_KEY");
  const projectId = env("NEON_PROJECT_ID");
  if (apiKey === "" || projectId === "") {
    print(
      "Set NEON_API_KEY and NEON_PROJECT_ID, both secrets of the environment neon-rehearsal.",
    );
    process.exit(2);
  }
  const api = neonClient({ fetch: globalThis.fetch, apiKey, projectId });

  if (command === "rehearse") {
    /** @type {(() => Promise<void>)[]} */
    const stops = [];
    let stopping = false;
    for (const signal of /** @type {const} */ (["SIGINT", "SIGTERM"])) {
      process.on(signal, () => {
        if (stopping) return;
        stopping = true;
        void (async () => {
          for (const stop of stops) await stop();
          await system.removeContainers();
          process.exit(1);
        })();
      });
    }
    const code = await rehearse({
      api,
      runId: env("GITHUB_RUN_ID"),
      runAttempt: env("GITHUB_RUN_ATTEMPT"),
      chosen: { ref: process.env["REF"], sha: process.env["SHA"] },
      onStop: (handler) => stops.push(handler),
      now: () => new Date(),
      sleep: realSleep,
      parentEnv: process.env,
      runRehearsal: system.runRehearsal,
      psql: system.psql,
      readRunbook: system.readRunbook,
      print,
      summary,
    });
    await system.removeContainers();
    process.exit(code);
  }

  if (command === "cleanup") {
    await system.removeContainers();
    try {
      print(
        await cleanup(
          api,
          env("GITHUB_RUN_ID"),
          env("GITHUB_RUN_ATTEMPT"),
          realSleep,
        ),
      );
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
      sleep: realSleep,
      print,
    });
    process.exit(code);
  }

  print(
    "Usage: node scripts/rehearsal-workflow.mjs check-inputs | check-commit | install | rehearse | cleanup | snapshot",
  );
  process.exit(2);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  runFromCommandLine().catch((error) => {
    process.stdout.write(`${stopText(error)}\n`);
    process.exit(1);
  });
}
