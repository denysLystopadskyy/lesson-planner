/**
 * Tests for the git layer of the TDD evidence check (DEF-031, review finding I3).
 *
 * `check-tdd-evidence.test.mjs` tests the pure functions. This file runs the
 * real script, `node scripts/check-tdd-evidence.mjs`, as a child process on
 * throwaway git repositories. That covers what the pure tests cannot: reading
 * the page at the base commit, `isAncestor`, `placeRows`, and the worktree run.
 *
 * The base repository has the shape of a squash-merged `main`: a merged batch
 * page whose Red commit is in no ancestry and no longer in the repository, as
 * in a clone of the real `main`. Each test then builds one branch and runs the
 * script from it. Replays of the manual runs W1–W6 of the batch page, and more.
 */
import { spawnSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

const SCRIPT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "check-tdd-evidence.mjs",
);

// `npm ci` runs in a worktree for each Red row on the branch.
const SLOW = 120_000;

/** The environment of the child: no GIT_* variable of an outer git hook. */
function cleanEnv() {
  /** @type {Record<string, string>} */
  const env = {};
  for (const [key, value] of Object.entries(process.env)) {
    if (value !== undefined && !key.startsWith("GIT_")) env[key] = value;
  }
  return env;
}

/**
 * @param {string} cwd
 * @param {string[]} args
 */
function git(cwd, args) {
  const result = spawnSync(
    "git",
    [
      "-c",
      "user.name=Test",
      "-c",
      "user.email=test@example.invalid",
      "-c",
      "commit.gpgsign=false",
      ...args,
    ],
    { cwd, encoding: "utf8", env: cleanEnv() },
  );
  if (result.status !== 0) {
    throw new Error(`git ${args.join(" ")} failed:\n${result.stderr}`);
  }
  return result.stdout.trim();
}

/**
 * @param {string} cwd
 * @param {Record<string, string>} files path → content
 * @param {string} message
 * @returns {string} the full SHA of the new commit
 */
function commit(cwd, files, message) {
  for (const [file, content] of Object.entries(files)) {
    const target = path.join(cwd, file);
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(target, content);
  }
  git(cwd, ["add", "-A"]);
  git(cwd, ["commit", "-q", "-m", message]);
  return git(cwd, ["rev-parse", "HEAD"]);
}

const RED_MESSAGE = "RED-MARKER: value is bad";
const COMMAND = "npm run test:unit";

/**
 * A batch page with a TDD log.
 *
 * @param {{ reds?: string[], green?: string, exception?: string }} log
 */
function page({ reds = [], green = "", exception }) {
  const rows = [
    "| Step | Commit | Command | Result |",
    "| ---- | ------ | ------- | ------ |",
    ...reds.map(
      (sha) =>
        `| Red | \`${sha}\` | \`${COMMAND}\` | fails with: \`${RED_MESSAGE}\` |`,
    ),
    ...(green === ""
      ? []
      : [`| Green | \`${green}\` | \`${COMMAND}\` | passes |`]),
  ];
  return [
    "# Batch",
    "",
    "## TDD log",
    "",
    ...(exception === undefined ? rows : [`**Exception: ${exception}.**`]),
    "",
    "## Next",
    "",
  ].join("\n");
}

const PACKAGE_JSON = JSON.stringify({
  name: "scratch",
  version: "1.0.0",
  scripts: { "test:unit": "node t.test.mjs" },
});
const LOCKFILE = JSON.stringify({
  name: "scratch",
  version: "1.0.0",
  lockfileVersion: 3,
  requires: true,
  packages: { "": { name: "scratch", version: "1.0.0" } },
});
// Passes when value.txt says "ok", else fails with the Red message.
const TEST_FILE = `import { readFileSync } from "node:fs";
const value = readFileSync("value.txt", "utf8").trim();
if (value !== "ok") {
  console.error("RED-MARKER: value is " + value);
  process.exit(1);
}
`;

const MERGED_PAGE = "docs/plan/p9-01-merged.md";
const SURVIVOR_PAGE = "docs/plan/p9-02-survivor.md";
const SHORT_PAGE = "docs/plan/p9-03-short.md";
const OWN_PAGE = "docs/plan/def-032-own.md";
// A short SHA of a commit that never existed here, as a page may write it.
const SHORT_RED = "1abcdef";
const PRODUCTION = "scripts/feature.mjs";

/** @type {string} */
let dir;
/** @type {string} */
let base; // the squash commit on main
/** @type {string} */
let root; // the first commit on main: on the base, on every branch
/** @type {string} */
let mergedRed; // the merged batch's Red commit: in no ancestry, pruned
/** @type {string} */
let survivor; // a merged batch's Red commit that is still in the repository

/**
 * Starts a branch from the base. Returns nothing; commits go through `commit`.
 */
function startBranch() {
  git(dir, ["checkout", "-q", "-f", "-B", "feat", base]);
}

/**
 * Commits an own Red and Green pair on the branch. Returns the Red SHA.
 *
 * @param {{ redFails: boolean }} options
 */
function ownRedAndGreen({ redFails }) {
  const red = commit(
    dir,
    { "value.txt": redFails ? "bad\n" : "ok\n", "red.txt": "red\n" },
    "Red: a test",
  );
  commit(dir, { "value.txt": "ok\n", [PRODUCTION]: "export {};\n" }, "Green");
  return red;
}

/**
 * Runs the script at the head of the branch, against the base.
 *
 * @param {Record<string, string>} [extraEnv] set in the script's environment
 * @returns {{ exitCode: number, output: string }}
 */
function check(extraEnv = {}) {
  const head = git(dir, ["rev-parse", "HEAD"]);
  const result = spawnSync("node", [SCRIPT], {
    cwd: dir,
    encoding: "utf8",
    env: { ...cleanEnv(), BASE_SHA: base, HEAD_SHA: head, ...extraEnv },
  });
  return {
    exitCode: result.status ?? -1,
    output: `${result.stdout}${result.stderr}`,
  };
}

beforeAll(() => {
  dir = mkdtempSync(path.join(tmpdir(), "tdd-git-"));
  git(dir, ["init", "-q", "-b", "main"]);
  root = commit(
    dir,
    {
      "package.json": PACKAGE_JSON,
      "package-lock.json": LOCKFILE,
      "t.test.mjs": TEST_FILE,
      "value.txt": "ok\n",
    },
    "Start",
  );
  // A batch on its own branch, then a squash merge: the batch's Red commit
  // ends up in no ancestry of main.
  git(dir, ["checkout", "-q", "-b", "merged-batch"]);
  mergedRed = commit(dir, { "value.txt": "bad\n" }, "Red: merged batch");
  const mergedGreen = commit(
    dir,
    {
      "value.txt": "ok\n",
      "scripts/merged.mjs": "export {};\n",
      [MERGED_PAGE]: page({ reds: [mergedRed], green: "abcdef1" }),
    },
    "Green: merged batch",
  );
  expect(mergedGreen).not.toBe(mergedRed);
  git(dir, ["checkout", "-q", "main"]);
  git(dir, ["merge", "--squash", "merged-batch"]);
  git(dir, ["commit", "-q", "-m", "Batch 9.1 (#1)"]);
  git(dir, ["branch", "-q", "-D", "merged-batch"]);
  // A second merged batch. Its Red commit is still in the repository (a branch
  // keeps it), and its page spells it with seven characters. A third merged
  // page records a short SHA of a commit that is gone.
  git(dir, ["checkout", "-q", "-b", "kept", root]);
  survivor = commit(dir, { "kept.txt": "kept\n" }, "Red: kept batch");
  git(dir, ["checkout", "-q", "main"]);
  base = commit(
    dir,
    {
      [SURVIVOR_PAGE]: page({ reds: [survivor.slice(0, 7)], green: "abcdef1" }),
      [SHORT_PAGE]: page({ reds: [SHORT_RED], green: "abcdef1" }),
    },
    "Batch 9.2 (#2)",
  );
  // Like a clone of the real main: the Red commit is not in the repository.
  git(dir, ["reflog", "expire", "--expire=now", "--all"]);
  git(dir, ["gc", "-q", "--prune=now"]);
});

afterAll(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe("check-tdd-evidence on scratch repositories — decision table (P1–P4, R7–R10)", () => {
  it("the fixture: the merged Red commit is in no ancestry and not in the repository", () => {
    const lookup = spawnSync(
      "git",
      ["cat-file", "-e", `${mergedRed}^{commit}`],
      { cwd: dir, env: cleanEnv() },
    );
    expect(lookup.status).not.toBe(0);
    const text = git(dir, ["show", `${base}:${MERGED_PAGE}`]);
    expect(text).toContain(mergedRed);
  });

  it(
    "W1: production code and an edited merged page, no Red row of its own → fail (R9a), the merged row is skipped",
    () => {
      startBranch();
      commit(
        dir,
        {
          [PRODUCTION]: "export {};\n",
          [MERGED_PAGE]:
            readFileSync(path.join(dir, MERGED_PAGE), "utf8") + "\nA note.\n",
        },
        "Edit the merged page",
      );
      const { exitCode, output } = check();
      expect(exitCode).toBe(1);
      expect(output).toContain(`Red ${mergedRed}: skipped`);
      expect(output).toContain("has no Red row of its own");
    },
    SLOW,
  );

  it(
    "W2: the same, plus an own page with a Red commit on the branch → pass (R10), the merged row is skipped and the own row runs",
    () => {
      startBranch();
      const red = ownRedAndGreen({ redFails: true });
      commit(
        dir,
        {
          [OWN_PAGE]: page({ reds: [red], green: "abcdef1" }),
          [MERGED_PAGE]:
            readFileSync(path.join(dir, MERGED_PAGE), "utf8") + "\nA note.\n",
        },
        "Record the batch",
      );
      const { exitCode, output } = check();
      expect(output).toContain(`Red ${mergedRed}: skipped`);
      expect(output).toContain(
        `Red ${red}: The command fails at the red commit with the stated message.`,
      );
      expect(output).toContain(
        `Red ${red}: The same command passes at the head commit.`,
      );
      expect(exitCode).toBe(0);
    },
    SLOW,
  );

  it("W3: a Red row that no repository has and no page records → fail (R8, P4), the row is named", () => {
    startBranch();
    commit(
      dir,
      {
        [PRODUCTION]: "export {};\n",
        [MERGED_PAGE]: page({ reds: [mergedRed, "1234567"], green: "abcdef1" }),
      },
      "Add a Red row nobody can account for",
    );
    const { exitCode, output } = check();
    expect(exitCode).toBe(1);
    expect(output).toContain(
      "the Red row 1234567 is on neither this branch nor the base",
    );
    expect(output).not.toContain(`the Red row ${mergedRed} is on neither`);
  });

  it("a Red commit that exists but is on no path to the head or the base → fail (R8, P4)", () => {
    startBranch();
    commit(dir, { "other.txt": "x\n" }, "Work on a side branch");
    const stray = git(dir, ["rev-parse", "HEAD"]);
    startBranch();
    commit(
      dir,
      {
        [PRODUCTION]: "export {};\n",
        [OWN_PAGE]: page({ reds: [stray], green: "abcdef1" }),
      },
      "Name a commit of another branch",
    );
    const { exitCode, output } = check();
    expect(exitCode).toBe(1);
    expect(output).toContain(`the Red row ${stray} is on neither`);
  });

  it(
    "W4: a Red row whose commit is on the base, next to a row on the branch → pass (P2, R10), the base row is skipped",
    () => {
      startBranch();
      const red = ownRedAndGreen({ redFails: true });
      commit(
        dir,
        { [OWN_PAGE]: page({ reds: [root, red], green: "abcdef1" }) },
        "Record the batch",
      );
      const { exitCode, output } = check();
      expect(output).toContain(`Red ${root}: skipped`);
      expect(output).toContain(`Red ${red}: The command fails at the red`);
      expect(exitCode).toBe(0);
    },
    SLOW,
  );

  it("W5: a docs-only edit of the merged page → pass (R1), nothing to check", () => {
    startBranch();
    commit(
      dir,
      {
        [MERGED_PAGE]:
          readFileSync(path.join(dir, MERGED_PAGE), "utf8") + "\nA note.\n",
      },
      "Edit the merged page",
    );
    const { exitCode, output } = check();
    expect(exitCode).toBe(0);
    expect(output).toContain("No production code changed");
  });

  it(
    "W6: an own Red commit whose test does not fail → fail, the Red run passed",
    () => {
      startBranch();
      const red = ownRedAndGreen({ redFails: false });
      commit(
        dir,
        { [OWN_PAGE]: page({ reds: [red], green: "abcdef1" }) },
        "Record the batch",
      );
      const { exitCode, output } = check();
      expect(exitCode).toBe(1);
      expect(output).toContain(
        `Red ${red}: The command passed at the red commit`,
      );
    },
    SLOW,
  );

  it("a short row that is only a prefix of a merged Red row is on neither (a prefix is not the same commit)", () => {
    startBranch();
    const prefix = mergedRed.slice(0, 7);
    commit(
      dir,
      {
        [PRODUCTION]: "export {};\n",
        [MERGED_PAGE]: page({ reds: [mergedRed, prefix], green: "abcdef1" }),
      },
      "Add a Red row that is a prefix of the merged one",
    );
    const { exitCode, output } = check();
    expect(output).toContain(`the Red row ${prefix} is on neither`);
    expect(output).not.toContain(`Red ${prefix}: skipped`);
    expect(exitCode).toBe(1);
  });

  it("a short SHA of a commit that is gone, written the same way at the base and at the head → base, skipped", () => {
    startBranch();
    commit(
      dir,
      {
        [PRODUCTION]: "export {};\n",
        [SHORT_PAGE]:
          readFileSync(path.join(dir, SHORT_PAGE), "utf8") + "\nA note.\n",
      },
      "Edit a merged page that uses short SHAs",
    );
    const { exitCode, output } = check();
    expect(output).toContain(`Red ${SHORT_RED}: skipped`);
    expect(output).toContain("has no Red row of its own");
    expect(exitCode).toBe(1);
  });

  it("the base page's short SHA and the branch's full SHA name the same existing commit → base, skipped", () => {
    startBranch();
    commit(
      dir,
      {
        [PRODUCTION]: "export {};\n",
        [SURVIVOR_PAGE]: page({ reds: [survivor], green: "abcdef1" }),
      },
      "Spell a merged batch's Red commit in full",
    );
    const { exitCode, output } = check();
    expect(output).toContain(`Red ${survivor}: skipped`);
    expect(output).not.toContain("is on neither");
    expect(exitCode).toBe(1);
  });

  it("a page that names the exception 'tests for existing behaviour', with production code → pass with a note to review (R6)", () => {
    startBranch();
    commit(
      dir,
      {
        [PRODUCTION]: "export {};\n",
        [OWN_PAGE]: page({ exception: "tests for existing behaviour" }),
      },
      "Characterization tests",
    );
    const { exitCode, output } = check();
    expect(exitCode).toBe(0);
    expect(output).toContain(
      'names the exception "tests for existing behaviour"',
    );
  });

  it("a page that names the exception 'docs only', with production code → fail (R5)", () => {
    startBranch();
    commit(
      dir,
      {
        [PRODUCTION]: "export {};\n",
        [OWN_PAGE]: page({ exception: "docs only" }),
      },
      "Claim docs only",
    );
    const { exitCode, output } = check();
    expect(exitCode).toBe(1);
    expect(output).toContain(
      'names the exception "docs only", which does not allow production code to change',
    );
  });
});

// A machine's own npm configuration can set `allow-scripts`. `npx` and
// `npm run` pass it on as `npm_config_allow_scripts`, and `npm ci` in the
// scratch worktree then stops with EALLOWSCRIPTS (issue #115).
// Equivalence partitioning on the setting: absent (every test above), empty,
// a list of packages.
describe("check-tdd-evidence with an npm allow-scripts setting in the environment — equivalence partitioning (E1–E3)", () => {
  /** @param {Record<string, string>} extraEnv */
  function ownBatchWith(extraEnv) {
    startBranch();
    const red = ownRedAndGreen({ redFails: true });
    commit(
      dir,
      { [OWN_PAGE]: page({ reds: [red], green: "abcdef1" }) },
      "Record the batch",
    );
    return { red, ...check(extraEnv) };
  }

  it(
    "E2: the setting is empty → pass",
    () => {
      const { red, exitCode, output } = ownBatchWith({
        npm_config_allow_scripts: "",
      });
      expect(output).toContain(
        `Red ${red}: The same command passes at the head commit.`,
      );
      expect(exitCode).toBe(0);
    },
    SLOW,
  );

  it(
    "E3: the setting is a list of packages → pass, npm ci does not stop with EALLOWSCRIPTS",
    () => {
      const { red, exitCode, output } = ownBatchWith({
        npm_config_allow_scripts: "esbuild,fsevents",
      });
      expect(output).not.toContain("EALLOWSCRIPTS");
      expect(output).toContain(
        `Red ${red}: The command fails at the red commit with the stated message.`,
      );
      expect(exitCode).toBe(0);
    },
    SLOW,
  );
});
