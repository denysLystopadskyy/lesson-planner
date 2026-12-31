/**
 * The helper of `.github/workflows/rehearse-move.yml` (batch 8.6d): release-day
 * steps 4 and 5 of batch 8.6b as one run that the owner starts and approves.
 *
 *   node scripts/rehearsal-workflow.mjs check-environment  # reviewer, no bypass, main only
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
 * with `docker run`: uid and gid 65534 (nobody, never the runner's own, and
 * in no other group), no capabilities, no new privileges, no Docker
 * socket, limits on memory and processes, and the values it needs passed by
 * name. The checkout is mounted read-only; npm ci and the rehearsal run in a
 * copy. This host never opens a file of the checkout and never runs code from
 * it (the runbooks are read with `cat` inside a container). The key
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
import { appendFileSync, chmodSync, mkdirSync } from "node:fs";
import { basename, isAbsolute } from "node:path";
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

/**
 * The expiry asked of Neon for the branch, in case no step could delete it.
 * Neon calls it Early Access: `rehearse` prints whether Neon confirmed it.
 */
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

/**
 * The user and group of every container: `nobody`. A fixed value, never the
 * runner's own: a way out of a container that gives only file access on the
 * host would then not be the runner, but a user that should own nothing there
 * (the page: not checked on a runner). The runner's uid can
 * read the helper's environment and use sudo.
 */
const CONTAINER_USER = "65534:65534";

/** The most a child may write to one stream before it is stopped. */
const MAX_OUTPUT = 4 * 1024 * 1024;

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

/** The environment of the workflow's job. */
const ENVIRONMENT = "neon-rehearsal";

/** Where the owner's setup is written. */
const SETUP = "(the owner's setup, docs/plan/p8-06d-rehearsal-workflow.md)";

/**
 * The fixed lines of `check-environment`. Each names what is wrong and what
 * the owner does. Nothing GitHub answered is ever printed.
 */
const ENVIRONMENT_LINES = {
  allowed: `The environment ${ENVIRONMENT} asks a reviewer to approve each run, lets no administrator bypass its rules and takes only the branch main.`,
  unread: `Refused: the rules of the environment ${ENVIRONMENT} could not be read.`,
  unreadBranches: `Refused: the branch rules of the environment ${ENVIRONMENT} could not be read.`,
  noReviewer: `Refused: the environment ${ENVIRONMENT} asks no reviewer, so nobody approved this run. Set its rules first ${SETUP}.`,
  bypass: `Refused: administrators can bypass the rules of the environment ${ENVIRONMENT}, so the approval of a run can be skipped. Untick "Allow administrators to bypass configured protection rules" ${SETUP}.`,
  bypassUnknown: `Refused: the answer does not say whether administrators can bypass the rules of the environment ${ENVIRONMENT}.`,
  notMain: `Refused: the environment ${ENVIRONMENT} is not limited to the branch main, so a changed copy of the workflow file on another branch could get the key. Choose "Selected branches and tags" and add main only ${SETUP}.`,
};

/**
 * @param {unknown} value
 * @returns {value is Record<string, unknown>}
 */
const isRecord = (value) =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * One read of GitHub's API with the job's token. Any failure is `undefined`:
 * the caller treats an answer it cannot read as a refusal.
 *
 * @param {typeof globalThis.fetch} fetch
 * @param {string} token
 * @param {string} url
 * @returns {Promise<unknown>}
 */
async function readGitHub(fetch, token, url) {
  try {
    const response = await fetch(url, {
      headers: {
        accept: "application/vnd.github+json",
        authorization: `Bearer ${token}`,
      },
    });
    if (!response.ok) return undefined;
    return await response.json();
  } catch {
    return undefined;
  }
}

/**
 * Whether a required-reviewers rule with at least one reviewer is in the list
 * of protection rules. An entry that is not an object is not a reviewer.
 *
 * @param {unknown} rules
 */
const asksReviewer = (rules) =>
  (Array.isArray(rules) ? rules : []).some(
    (rule) =>
      isRecord(rule) &&
      rule["type"] === "required_reviewers" &&
      Array.isArray(rule["reviewers"]) &&
      rule["reviewers"].some(isRecord),
  );

/**
 * The line that refuses the environment's branch rule, or `null` when exactly
 * one deployment branch policy exists and it is the branch `main`. The list of
 * policies exists only for custom branch policies (GitHub's page, "List
 * deployment branch policies"), so it is read only then.
 *
 * @param {Record<string, unknown>} environment
 * @param {string} base  the URL of the environment
 * @param {(url: string) => Promise<unknown>} read
 * @returns {Promise<string | null>}
 */
async function branchRuleRefusal(environment, base, read) {
  const policy = environment["deployment_branch_policy"];
  if (policy === null) return ENVIRONMENT_LINES.notMain;
  if (
    !isRecord(policy) ||
    typeof policy["custom_branch_policies"] !== "boolean"
  ) {
    return ENVIRONMENT_LINES.unreadBranches;
  }
  if (!policy["custom_branch_policies"]) return ENVIRONMENT_LINES.notMain;
  const list = await read(`${base}/deployment-branch-policies`);
  if (
    !isRecord(list) ||
    !Number.isInteger(list["total_count"]) ||
    !Array.isArray(list["branch_policies"])
  ) {
    return ENVIRONMENT_LINES.unreadBranches;
  }
  const [only] = list["branch_policies"];
  const isMain =
    list["total_count"] === 1 &&
    list["branch_policies"].length === 1 &&
    isRecord(only) &&
    only["name"] === "main" &&
    only["type"] === "branch";
  return isMain ? null : ENVIRONMENT_LINES.notMain;
}

/**
 * Whether the job's environment is the one the owner set up: a required
 * reviewer, no bypass for administrators, and the branch `main` as its only
 * deployment branch. GitHub makes an environment that does not exist, with no
 * rules, and then the job waits for nobody; a missing branch rule lets an
 * edited copy of the workflow file on another branch get the key.
 *
 * Returns the lines that refuse it, all of them, so the owner fixes every gap
 * at once; an empty list means all is well. It fails closed: an answer it
 * cannot read, a missing field or a failed request is a refusal.
 *
 * @param {{ fetch: typeof globalThis.fetch, repository: string, token: string }} options
 * @returns {Promise<string[]>}
 */
async function checkEnvironment({ fetch, repository, token }) {
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repository)) {
    return [ENVIRONMENT_LINES.unread];
  }
  const base = `https://api.github.com/repos/${repository}/environments/${ENVIRONMENT}`;
  /** @param {string} url */
  const read = (url) => readGitHub(fetch, token, url);
  const environment = await read(base);
  if (!isRecord(environment)) return [ENVIRONMENT_LINES.unread];

  /** @type {string[]} */
  const refusals = [];
  if (!asksReviewer(environment["protection_rules"])) {
    refusals.push(ENVIRONMENT_LINES.noReviewer);
  }
  const bypass = environment["can_admins_bypass"];
  if (bypass === true) refusals.push(ENVIRONMENT_LINES.bypass);
  else if (bypass !== false) refusals.push(ENVIRONMENT_LINES.bypassUnknown);
  const branches = await branchRuleRefusal(environment, base, read);
  if (branches !== null) refusals.push(branches);
  return refusals;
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

/** What `openPlanner` answers when it does not move (server/planner/open.ts). */
const MOVE_STATUSES = new Set(["422", "503"]);

/**
 * Reads the output of `scripts/rehearse-move.mts` by fixed lists of its own
 * lines. It passes only when the exit code is 0, the script moved exactly the
 * accounts that the helper itself read from the branch before the script ran
 * (`expected`), there is one block per account in order, every check of every
 * block says "equal", no line is unknown, and the result is "all equal".
 *
 * The lines it returns are fixed texts. The script's own numbers are never
 * printed: accounts are counted here, a status or an exit code is printed only
 * when it is a known one, each line is printed once, and what is withheld is
 * not counted. What the chosen code can still choose is which of these texts
 * appear, and the five characters of one SQLSTATE.
 *
 * @param {ProcessResult} result
 * @param {number} expected
 * @returns {{ passed: boolean, equal: number, lines: string[] }}
 */
export function readRehearsal({ code, stdout, stderr }, expected) {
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
  const known = blocks.slice(0, expected);
  const equal = known.filter(isEqual).length;
  const sameCount = accounts === expected && blocks.length === expected;
  const inOrder = blocks.every((block, index) => block.number === index + 1);
  const passed =
    code === 0 &&
    unknown === 0 &&
    expected >= 1 &&
    sameCount &&
    inOrder &&
    equal === expected &&
    result === "all equal";

  const summary = `Rehearsal: ${String(equal)} of ${String(expected)} accounts equal.`;
  if (passed) return { passed, equal, lines: [summary] };

  /** @type {Set<string>} */
  const lines = new Set();
  known.forEach((block, index) => {
    const label = `Account ${String(index + 1)}`;
    if (block.answered !== null) {
      const status = MOVE_STATUSES.has(block.answered)
        ? block.answered
        : "another status";
      lines.add(`${label}: the move answered ${status}`);
    } else if (block.checks.length === 0) {
      lines.add(`${label}: no check was read`);
    }
    for (const check of block.checks) {
      if (!check.equal) lines.add(`${label}: ${check.name}: NOT EQUAL`);
    }
  });
  if (!sameCount) {
    lines.add(
      "The rehearsal counted another number of accounts than the branch holds.",
    );
  }
  if (result === null) lines.add("The rehearsal printed no result line.");
  else if (result !== "all equal") {
    lines.add(
      RESULTS.has(result)
        ? `Rehearsal result: ${result}`
        : "Rehearsal result: withheld",
    );
  }
  lines.add(summary);
  if (code !== 0) {
    lines.add(
      code === 1 || code === 2
        ? `The rehearsal exited with code ${String(code)}.`
        : "The rehearsal exited with another code than 0, 1 or 2.",
    );
  }
  if (unknown > 0) {
    lines.add(
      "Some of the rehearsal's output was withheld: not one of the script's own lines.",
    );
  }

  let hidden = false;
  let stopped = false;
  for (const line of stderr.split("\n")) {
    if (line.trim() === "") continue;
    const isStop = line.startsWith("The rehearsal stopped: ");
    if (isSafeError(line) && !(isStop && stopped)) lines.add(line);
    else hidden = true;
    stopped ||= isStop;
  }
  if (hidden) lines.add("Some of the rehearsal's error output was withheld.");
  return { passed, equal, lines: [...lines] };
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

/**
 * Every user id of the branch, and whether the rehearsal will move that
 * account: it has old documents and has not moved (the same condition as in
 * `scripts/rehearse-move.mts`).
 */
const ACCOUNTS_SQL = `with ids as (
  select user_id from documents union select user_id from planners
)
select i.user_id,
  exists (select 1 from documents d
          where d.user_id = i.user_id and d.key = 'data')
  and not exists (select 1 from planners p
                  where p.user_id = i.user_id and p.moved_at is not null)
from ids i order by i.user_id;`;

/**
 * Reads the answer to `ACCOUNTS_SQL`: one `<id>|t` or `<id>|f` per line.
 *
 * @param {string} text
 * @returns {{ user: string, toMove: boolean }[]}
 */
const readAccounts = (text) =>
  text
    .split("\n")
    .filter((line) => line !== "")
    .map((line) => {
      const [user = "", flag, ...rest] = line.split("|");
      if (
        !USER_ID.test(user) ||
        (flag !== "t" && flag !== "f") ||
        rest.length > 0
      ) {
        throw new Stop("an account id of the branch has an unexpected shape");
      }
      return { user, toMove: flag === "t" };
    });

/** @param {boolean} value */
const yes = (value) => (value ? "yes" : "no");

/**
 * Release-day step 4, second part: `return-to-documents.sql`, then
 * `reopen-after-return.sql`, on one account that the rehearsal moved, with
 * `moved_at` and `locked` read back after each. The files run whole, as text,
 * through psql. Prints its own lines; returns whether both states were right.
 *
 * The account is one the helper read and masked before the chosen code ran.
 * No id is read or masked here: the chosen code could plant one, such as
 * "equal", and the mask would then hide that word in the whole log.
 *
 * @param {RehearseDeps} deps
 * @param {string} uri
 * @param {string} user
 * @param {(line: string) => void} say
 * @returns {Promise<boolean>}
 */
async function checkRunbooks(deps, uri, user, say) {
  /**
   * @param {string} label
   * @param {string} sql
   * @returns {Promise<string | null>}
   */
  const run = async (label, sql) => {
    const result = await deps.psql(uri, sql);
    if (result.code === 0) return result.stdout.trim();
    const state = /ERROR:\s+([0-9A-Z]{5})\s*$/m.exec(result.stderr)?.[1];
    const exit = [1, 2, 3].includes(result.code)
      ? String(result.code)
      : "another code";
    say(
      `${label} failed (psql exit ${exit}${state === undefined ? "" : `, SQLSTATE ${state}`}).`,
    );
    return null;
  };

  const moved = await run(
    "Reading whether the account moved",
    `select 't' from planners where user_id = '${user}' and moved_at is not null;`,
  );
  if (moved === null) return false;
  if (moved !== "t") {
    say(
      "The account did not count as moved after the rehearsal, so the return runbooks did not run.",
    );
    return false;
  }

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
        // Neon's API reference wants a precision of seconds, no milliseconds.
        expires_at: new Date(deps.now().getTime() + LIFETIME_MS)
          .toISOString()
          .replace(/\.[0-9]{3}Z$/, "Z"),
      },
      endpoints: [{ type: "read_write" }],
    });
    const id = created?.branch?.id;
    if (typeof id !== "string" || !BRANCH_ID.test(id)) {
      throw new Stop(
        "making the branch: the Neon API gave no branch id; the clean-up step looks for the branch by its name",
      );
    }
    branchId = id;
    mask([branchId]);
    const expiry =
      typeof created?.branch?.expires_at === "string"
        ? "It expires in two hours if no step deletes it."
        : "Neon did not confirm an expiry: if no step deletes it, delete it in the Neon console.";
    say(`A Neon branch of production was made for this run. ${expiry}`);
  } catch (error) {
    say(stopText(error));
    deps.summary(summary);
    return 1;
  }

  /** @type {Promise<void> | null} */
  let removal = null;
  let stopped = false;
  /**
   * Deletes the branch once: a second caller waits for the delete under way.
   * A delete that failed can be tried again.
   *
   * @param {boolean} fast  on a signal: GitHub kills the step about 10 s later
   */
  const remove = (fast) => {
    removal ??= (async () => {
      try {
        say(
          await deleteBranch(
            api,
            branchId,
            fast ? () => Promise.resolve() : deps.sleep,
          ),
        );
      } catch (error) {
        removal = null;
        say(stopText(error));
        throw error;
      }
    })();
    return removal;
  };
  deps.onStop(async () => {
    stopped = true;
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
    say("The Neon branch has a password of its own.");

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

    // Every account id of the branch is read and masked before any code of the
    // chosen branch runs, and none after.
    const ids = await deps.psql(uri, ACCOUNTS_SQL);
    if (ids.code !== 0) {
      throw new Stop("reading the account ids of the branch failed");
    }
    const accounts = readAccounts(ids.stdout);
    mask(accounts.map((account) => account.user));
    const toMove = accounts.filter((account) => account.toMove);
    const first = toMove[0];
    if (first === undefined) {
      throw new Stop("the branch holds no account to move");
    }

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
    const read = readRehearsal(result, toMove.length);
    read.lines.forEach(say);
    passed = read.passed && (await checkRunbooks(deps, uri, first.user, say));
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
  return passed && !stopped ? 0 : 1;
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
 * child's input (a child that exits without reading it) is not a crash. A
 * child that writes more than `MAX_OUTPUT` to one stream is killed and counts
 * as failed, so its output cannot fill the helper's memory and a file cut
 * short is never taken for a whole one.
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
    let tooMuch = false;
    /** @param {string} text */
    const check = (text) => {
      if (text.length <= MAX_OUTPUT || tooMuch) return;
      tooMuch = true;
      child.kill("SIGKILL");
    };
    child.stdout
      .setEncoding("utf8")
      .on("data", (/** @type {string} */ chunk) => {
        if (!tooMuch) check((stdout += chunk));
      });
    child.stderr
      .setEncoding("utf8")
      .on("data", (/** @type {string} */ chunk) => {
        if (!tooMuch) check((stderr += chunk));
      });
    child.stdin.on("error", () => undefined);
    child.on("error", reject);
    child.on("close", (code) =>
      resolve({ code: tooMuch ? 1 : (code ?? 1), stdout, stderr }),
    );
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
 * The arguments of one `docker run`: removed when it ends, uid and gid 65534,
 * no capabilities, no new privileges, limits on processes and memory, no
 * network unless it needs one, HOME in the container's /tmp, only the mounts
 * given (at /src or /work; the work directory is /work), values passed by name
 * only (`-e NAME`: Docker reads them from its own environment, so no value is
 * on a command line), then the image and the command.
 *
 * @param {{ name: string, image: string,
 *   mounts: { host: string, path: string, readOnly: boolean }[],
 *   network: boolean, memory: string, envNames: string[],
 *   command: string[] }} options
 * @returns {string[]}
 */
export function containerArgs({
  name,
  image,
  mounts,
  network,
  memory,
  envNames,
  command,
}) {
  if (!/^[a-z0-9][a-z0-9-]{0,99}$/.test(name)) {
    throw new Stop("Refused: the container name has an unexpected shape");
  }
  if (!mounts.every(({ path }) => path === "/src" || path === "/work")) {
    throw new Stop("Refused: a mount goes to /src or /work only");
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
    CONTAINER_USER,
    "--cap-drop",
    "ALL",
    "--security-opt",
    "no-new-privileges",
    "--pids-limit",
    "512",
    "--memory",
    memory,
    ...(network ? [] : ["--network", "none"]),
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

/**
 * A folder the containers may see: an absolute path with the expected last
 * name, so a wrong variable can never mount the workspace, $RUNNER_TEMP (the
 * runner's command files) or /var/run.
 *
 * @param {string} path
 * @param {string} name
 */
const checkFolder = (path, name) => {
  if (!isAbsolute(path) || /[:,\s]/.test(path) || basename(path) !== name) {
    throw new Stop(`Refused: the ${name} folder has an unexpected path`);
  }
};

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
 *   runId: string, runAttempt: string, run: Run }} options
 * @returns {{ install: () => Promise<ProcessResult>,
 *   runRehearsal: (env: Record<string, string>) => Promise<ProcessResult>,
 *   psql: (uri: string, sql: string) => Promise<ProcessResult>,
 *   readRunbook: (name: string) => Promise<string>,
 *   removeContainers: () => Promise<void> }}
 */
export function systemDeps({ env, dir, work, runId, runAttempt, run }) {
  checkFolder(dir, "chosen");
  checkFolder(work, "rehearsal-work");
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
   *   network: boolean, memory: string, envNames: string[],
   *   command: string[] }} spec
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
        network: spec.network,
        memory: spec.memory,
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
          network: false,
          memory: "512m",
          envNames: [],
          // Not `cp -a`: uid 65534 does not own /work, so setting its times
          // fails and cp exits 1 although every file was copied.
          command: ["cp", "-R", "/src/.", "/work/"],
        },
        {},
      );
      if (copied.code !== 0) return copied;
      return docker(
        {
          kind: "install",
          image: IMAGES.node,
          mounts: [{ host: work, path: "/work", readOnly: false }],
          network: true,
          memory: "4g",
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
          network: true,
          memory: "4g",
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
          network: true,
          memory: "512m",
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
          network: false,
          memory: "512m",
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
 * Makes the folder the containers may write: new, never one that exists, and
 * writable for any user, because the containers' uid owns nothing here.
 *
 * @param {string} path
 */
export function makeWorkDir(path) {
  mkdirSync(path);
  chmodSync(path, 0o777);
}

/**
 * The commands of the helper. Everything it takes from the process comes in
 * here, so a test can run it. Returns the exit code.
 *
 * On SIGINT or SIGTERM during `rehearse` (GitHub's cancel or a time-out) it
 * deletes the branch, then removes the containers, then ends with 1.
 *
 * @param {{ command: string | undefined, env: Record<string, string | undefined>,
 *   fetch: typeof globalThis.fetch, run: Run, now: () => Date,
 *   sleep: (ms: number) => Promise<void>, print: (line: string) => void,
 *   writeSummary: (text: string) => void, makeWorkDir: (path: string) => void,
 *   onSignal: (handler: () => Promise<void>) => void,
 *   exit: (code: number) => void }} system
 * @returns {Promise<number>}
 */
export async function main({ command, env: given, run, print, ...system }) {
  /** @param {string} name */
  const env = (name) => given[name] ?? "";

  if (command === "check-environment") {
    const refusals = await checkEnvironment({
      fetch: system.fetch,
      repository: env("GITHUB_REPOSITORY"),
      token: env("GITHUB_TOKEN"),
    });
    if (refusals.length === 0) print(ENVIRONMENT_LINES.allowed);
    for (const line of refusals) print(line);
    return refusals.length === 0 ? 0 : 1;
  }

  if (command === "check-inputs") {
    const refused = checkInputs(given["REF"], given["SHA"]);
    print(refused ?? `Chosen: ${env("REF")} at ${env("SHA")}.`);
    return refused === null ? 0 : 1;
  }

  const dir = env("REHEARSAL_DIR");
  if (command === "check-commit") {
    // The helper's only use of the checkout on the host: git reads its own
    // data, before anything of the branch has run.
    const head = await run("git", ["-C", dir, "rev-parse", "HEAD"], {
      env: basicEnv(given),
    });
    const refused =
      head.code === 0
        ? checkCommit(env("SHA"), head.stdout)
        : "The commit of the checkout could not be read.";
    print(refused ?? `The branch is at the commit named: ${env("SHA")}.`);
    return refused === null ? 0 : 1;
  }

  const usesContainers = command === "install" || command === "rehearse";
  if (usesContainers && (dir === "" || env("RUNNER_TEMP") === "")) {
    print(
      "Set REHEARSAL_DIR to the checkout of the chosen branch, and RUNNER_TEMP.",
    );
    return 2;
  }
  // The copy of the checkout that npm ci and the rehearsal may write.
  const work = `${env("RUNNER_TEMP")}/rehearsal-work`;
  const containers = () =>
    systemDeps({
      env: given,
      dir: dir === "" ? "/nonexistent/chosen" : dir,
      work,
      runId: env("GITHUB_RUN_ID"),
      runAttempt: env("GITHUB_RUN_ATTEMPT"),
      run,
    });

  if (command === "install") {
    // No key, no value of the run: these containers get nothing to leak.
    // Their output is not printed: it is text the chosen code controls.
    system.makeWorkDir(work);
    const result = await containers().install();
    print(
      result.code === 0
        ? "The checkout was copied and npm ci ran, in containers."
        : "The copy of the checkout or npm ci failed, in containers. Their output is not shown here; run npm ci on the branch locally.",
    );
    return result.code === 0 ? 0 : 1;
  }

  if (!["rehearse", "cleanup", "snapshot"].includes(command ?? "")) {
    print(
      "Usage: node scripts/rehearsal-workflow.mjs check-environment | check-inputs | check-commit | install | rehearse | cleanup | snapshot",
    );
    return 2;
  }
  const apiKey = env("NEON_API_KEY");
  const projectId = env("NEON_PROJECT_ID");
  if (apiKey === "" || projectId === "") {
    print(
      "Set NEON_REHEARSAL_API_KEY and NEON_REHEARSAL_PROJECT_ID, both secrets of the environment neon-rehearsal and of nothing else.",
    );
    return 2;
  }
  const api = neonClient({ fetch: system.fetch, apiKey, projectId });

  if (command === "snapshot") {
    return takeSnapshot({
      api,
      asked: given["SNAPSHOT"],
      today: system.now().toISOString().slice(0, 10),
      sleep: system.sleep,
      print,
    });
  }

  const docker = containers();
  if (command === "cleanup") {
    await docker.removeContainers();
    try {
      print(
        await cleanup(
          api,
          env("GITHUB_RUN_ID"),
          env("GITHUB_RUN_ATTEMPT"),
          system.sleep,
        ),
      );
      return 0;
    } catch (error) {
      print(stopText(error));
      return 1;
    }
  }

  /** @type {(() => Promise<void>)[]} */
  const stops = [];
  /** @type {Promise<void> | null} */
  let stopping = null;
  system.onSignal(() => {
    stopping ??= (async () => {
      for (const stop of stops) await stop();
      await docker.removeContainers();
      system.exit(1);
    })();
    return stopping;
  });
  const code = await rehearse({
    api,
    runId: given["GITHUB_RUN_ID"],
    runAttempt: given["GITHUB_RUN_ATTEMPT"],
    chosen: { ref: given["REF"], sha: given["SHA"] },
    onStop: (handler) => stops.push(handler),
    now: system.now,
    sleep: system.sleep,
    parentEnv: given,
    runRehearsal: docker.runRehearsal,
    psql: docker.psql,
    readRunbook: docker.readRunbook,
    print,
    summary: (lines) =>
      system.writeSummary(
        [
          "## Rehearsal of the move",
          "",
          ...lines.map((line) => `- ${line}`),
          "",
        ].join("\n"),
      ),
  });
  await docker.removeContainers();
  // A signal's clean-up may still be under way: never end before it.
  if (stopping !== null) await stopping;
  return code;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  main({
    command: process.argv[2],
    env: process.env,
    fetch: globalThis.fetch,
    run: runProcess,
    now: () => new Date(),
    sleep: realSleep,
    print: (line) => process.stdout.write(`${line}\n`),
    writeSummary: (text) => {
      const file = process.env["GITHUB_STEP_SUMMARY"] ?? "";
      if (file !== "") appendFileSync(file, text);
    },
    makeWorkDir,
    onSignal: (handler) => {
      for (const signal of ["SIGINT", "SIGTERM"]) {
        process.on(signal, () => void handler());
      }
    },
    exit: (code) => process.exit(code),
  }).then(
    (code) => process.exit(code),
    (error) => {
      process.stdout.write(`${stopText(error)}\n`);
      process.exit(1);
    },
  );
}
