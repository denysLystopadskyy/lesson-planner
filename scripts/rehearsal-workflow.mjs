/**
 * The helper of `.github/workflows/rehearse-move.yml` (batch 8.6d): release-day
 * steps 4 and 5 of batch 8.6b as one run. Stub of the red commit.
 */

/**
 * @typedef {{ get: (step: string, path: string) => Promise<any>,
 *   post: (step: string, path: string, body?: unknown) => Promise<any>,
 *   del: (step: string, path: string) => Promise<any> }} NeonApi
 * @typedef {{ code: number, stdout: string, stderr: string }} ProcessResult
 * @typedef {{
 *   api: NeonApi,
 *   runId: string | undefined,
 *   runAttempt: string | undefined,
 *   now: () => Date,
 *   sleep: (ms: number) => Promise<void>,
 *   parentEnv: Record<string, string | undefined>,
 *   runRehearsal: (env: Record<string, string>) => Promise<ProcessResult>,
 *   psql: (uri: string, sql: string) => Promise<ProcessResult>,
 *   readRunbook: (name: string) => Promise<string>,
 *   print: (line: string) => void,
 *   exportEnv: (name: string, value: string) => void,
 *   summary: (lines: string[]) => void,
 * }} RehearseDeps
 */

/**
 * @param {{ fetch: typeof fetch, apiKey: string, projectId: string }} options
 * @returns {NeonApi}
 */
export function neonClient(options) {
  void options;
  throw new Error("not implemented");
}

/**
 * @param {NeonApi} api
 * @returns {Promise<{ branchId: string, endpointId: string }>}
 */
export async function findProduction(api) {
  void api;
  throw new Error("not implemented");
}

/**
 * @param {string | undefined} runId
 * @param {string | undefined} runAttempt
 * @returns {string}
 */
export function branchName(runId, runAttempt) {
  void runId;
  void runAttempt;
  throw new Error("not implemented");
}

/**
 * @param {Record<string, string | undefined>} parentEnv
 * @param {{ url: string, productionEndpoint: string, branchEndpoint: string }} target
 * @returns {Record<string, string>}
 */
export function childEnv(parentEnv, target) {
  void parentEnv;
  void target;
  throw new Error("not implemented");
}

/**
 * @param {ProcessResult} result
 * @returns {{ passed: boolean, accounts: number, equal: number, lines: string[] }}
 */
export function readRehearsal(result) {
  void result;
  throw new Error("not implemented");
}

/**
 * @param {NeonApi} api
 * @param {string} branchId
 * @returns {Promise<string>}
 */
export async function deleteBranch(api, branchId) {
  void api;
  void branchId;
  throw new Error("not implemented");
}

/**
 * @param {RehearseDeps} deps
 * @returns {Promise<number>}
 */
export async function rehearse(deps) {
  void deps;
  throw new Error("not implemented");
}

/**
 * @param {{ api: NeonApi, asked: string | undefined, today: string,
 *   sleep: (ms: number) => Promise<void>, print: (line: string) => void }} deps
 * @returns {Promise<number>}
 */
export async function takeSnapshot(deps) {
  void deps;
  throw new Error("not implemented");
}
