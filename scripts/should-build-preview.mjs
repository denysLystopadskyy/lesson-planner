/**
 * The preview guard (plan batch DEF-035a). Vercel runs this file as the
 * Ignored Build Step (`ignoreCommand` in vercel.json): exit 0 cancels the
 * build, exit 1 lets it run.
 *
 * Why it exists: every preview deployment gets a Neon branch, and a Neon
 * branch copies production's rows. Since 2026-12-09 production holds the
 * teacher's data (DEF-035). A change that cannot alter the deployed app, such
 * as a docs-only pull request, must not build a preview and so must not copy
 * her data.
 *
 * Since batch DEF-035b a pull request branch makes no deployment at all
 * (`git.deploymentEnabled` in vercel.json). So this guard decides only for a
 * preview that somebody asked for, and for a branch with another name.
 *
 * It fails safe: whenever the change set cannot be read, the preview builds.
 * A wasted preview is a cost; a skipped one hides a broken deployment.
 */
import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";

/** Folders whose files are built or served by Vercel. */
// `server/` and `shared/` since batch 7.4: the deployed entry is built from
// them, and the app's build reads `shared/`.
const BUILD_FOLDERS = ["app/", "api/", "db/", "server/", "shared/"];

/** Single files that change how Vercel installs, builds or serves. */
const BUILD_FILES = new Set([
  "package.json",
  "package-lock.json",
  "vercel.json",
  ".vercelignore",
  ".npmrc",
  "neon.ts",
  // `build:app`, Vercel's build command, runs it with `--check`.
  "scripts/build-api.mjs",
]);

/** The production branch. Its tip is what a preview is compared with. */
const PRODUCTION_BRANCH = "main";

/**
 * True when a changed file can change what Vercel deploys.
 *
 * @param {string} path a path relative to the repository root
 * @returns {boolean}
 */
export function isBuildRelevant(path) {
  return (
    BUILD_FILES.has(path) ||
    BUILD_FOLDERS.some((folder) => path.startsWith(folder))
  );
}

/**
 * The decision table of the batch page, rows D1 to D6.
 *
 * @param {{ vercelEnv: string | undefined, changedFiles: string[] | null }} input
 * @returns {{ result: "build" | "skip", reason: string }}
 */
export function decide({ vercelEnv, changedFiles }) {
  if (vercelEnv === "production") {
    return { result: "build", reason: "a production deployment always builds" };
  }
  if (changedFiles === null) {
    return { result: "build", reason: "the change set could not be read" };
  }
  if (changedFiles.length === 0) {
    return { result: "build", reason: "the change set is empty" };
  }
  const relevant = changedFiles.find(isBuildRelevant);
  if (relevant !== undefined) {
    return { result: "build", reason: `${relevant} can change the deployment` };
  }
  return {
    result: "skip",
    reason: `none of the ${String(changedFiles.length)} changed files can change the deployment`,
  };
}

/**
 * The public clone URL of the repository, from Vercel's system variables.
 * The repository is public, so the fetch needs no credentials.
 *
 * @param {Record<string, string | undefined>} env
 * @returns {string | null}
 */
export function repoUrl(env) {
  const owner = env["VERCEL_GIT_REPO_OWNER"];
  const slug = env["VERCEL_GIT_REPO_SLUG"];
  if (env["VERCEL_GIT_PROVIDER"] !== "github" || !owner || !slug) return null;
  return `https://github.com/${owner}/${slug}.git`;
}

/**
 * @param {string[]} args
 * @returns {string | null} stdout, or null when git failed
 */
function git(args) {
  const run = spawnSync("git", args, { encoding: "utf8" });
  return run.status === 0 ? run.stdout : null;
}

/**
 * The files that differ between the tip of `main` and this commit. A tree
 * diff, not a merge-base diff: Vercel clones shallowly, and a tree diff needs
 * no shared history. If `main` moved on, its changes show here too, which
 * can only make a preview build, never skip one.
 *
 * @param {Record<string, string | undefined>} env
 * @returns {string[] | null}
 */
function changedFiles(env) {
  const url = repoUrl(env);
  if (url === null) return null;
  const fetched = git([
    "fetch",
    "--depth=1",
    "--no-tags",
    url,
    PRODUCTION_BRANCH,
  ]);
  if (fetched === null) return null;
  const diff = git(["diff", "--name-only", "FETCH_HEAD", "HEAD"]);
  if (diff === null) return null;
  return diff.split("\n").filter((line) => line !== "");
}

function main() {
  const env = process.env;
  const vercelEnv = env["VERCEL_ENV"];
  const files = vercelEnv === "production" ? [] : changedFiles(env);
  const { result, reason } = decide({ vercelEnv, changedFiles: files });
  console.log(`should-build-preview: ${result} — ${reason}`);
  process.exit(result === "skip" ? 0 : 1);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) main();
