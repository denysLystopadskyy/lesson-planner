/**
 * Static tests of `.github/workflows/rehearse-move.yml` (batch 8.6d, test
 * condition C16). The file is parsed as YAML (the parser of Prettier's YAML
 * plugin, already a dependency) and its parsed values are checked: the
 * trigger, the permissions, the pins, the order of the steps, their `if:`
 * conditions, and that the key reaches only the helper. GitHub never runs this
 * file before the merge, so these checks and the review are the evidence for
 * the configuration (testing.md §1.5, "configuration only", for the rest).
 */
import { readFileSync } from "node:fs";

import * as yamlPlugin from "prettier/plugins/yaml";
import { beforeAll, describe, expect, it } from "vitest";

/**
 * A YAML node of Prettier's YAML syntax tree, as much as this file needs.
 *
 * @typedef {{ type: string, value?: unknown, children?: (YamlNode | null)[] }} YamlNode
 */

/**
 * The plain value of a YAML node: mappings, sequences and scalars. Anchors,
 * tags and flow collections are not used in the workflow, so they fail.
 *
 * @param {YamlNode | null | undefined} node
 * @returns {unknown}
 */
function valueOf(node) {
  if (node === null || node === undefined) return null;
  const children = node.children ?? [];
  switch (node.type) {
    case "root":
    case "document":
    case "documentBody":
    case "mappingKey":
    case "mappingValue":
    case "sequenceItem":
      return valueOf(
        children.find(
          (child) => child !== null && child.type !== "documentHead",
        ),
      );
    case "mapping": {
      /** @type {Record<string, unknown>} */
      const result = {};
      for (const item of children) {
        const [key, value] = item?.children ?? [];
        result[String(valueOf(key))] = valueOf(value);
      }
      return result;
    }
    case "sequence":
      return children.map((child) => valueOf(child));
    case "plain":
    case "quoteDouble":
    case "quoteSingle":
    case "blockLiteral":
    case "blockFolded": {
      const text = String(node.value);
      if (node.type !== "plain") return text;
      if (/^-?[0-9]+$/.test(text)) return Number(text);
      if (text === "true" || text === "false") return text === "true";
      return text;
    }
    default:
      throw new Error(`a YAML node this test does not read: ${node.type}`);
  }
}

/**
 * @typedef {{ name?: string, uses?: string, run?: string, if?: string,
 *   env?: Record<string, string>, with?: Record<string, unknown>,
 *   "timeout-minutes"?: number }} Step
 * @typedef {{ on: Record<string, any>, permissions: unknown, concurrency: unknown,
 *   jobs: Record<string, Record<string, any>> }} Workflow
 */

/** The file as text, comments included. */
let source = "";
/** @type {Workflow} */
let workflow;
/** @type {Record<string, any>} */
let job;
/** @type {Step[]} */
let steps;

const HELPER =
  /^(?:exec )?node trusted\/scripts\/rehearsal-workflow\.mjs ([a-z-]+)$/;

/** @param {Step} step */
const commandOf = (step) => HELPER.exec((step.run ?? "").trim())?.[1];

/** @param {string} command */
const indexOfCommand = (command) =>
  steps.findIndex((step) => commandOf(step) === command);

beforeAll(async () => {
  const text = readFileSync(
    new URL("../.github/workflows/rehearse-move.yml", import.meta.url),
    "utf8",
  );
  source = text;
  const parser = yamlPlugin.parsers["yaml"];
  if (parser === undefined) throw new Error("Prettier has no YAML parser");
  workflow = /** @type {Workflow} */ (
    valueOf(
      await parser.parse(
        text,
        /** @type {import("prettier").ParserOptions} */ ({}),
      ),
    )
  );
  const jobs = Object.values(workflow.jobs);
  expect(jobs).toHaveLength(1);
  job = jobs[0] ?? {};
  steps = /** @type {Step[]} */ (job["steps"]);
});

describe("C16 the workflow file, parsed — static testing (review of the parsed values)", () => {
  it("W1 the only trigger is workflow_dispatch, with ref, sha and snapshot", () => {
    expect(Object.keys(workflow.on)).toEqual(["workflow_dispatch"]);
    const inputs = workflow.on["workflow_dispatch"].inputs;
    expect(Object.keys(inputs).sort()).toEqual(["ref", "sha", "snapshot"]);
    expect(inputs.ref).toMatchObject({ required: true, default: "main" });
    expect(inputs.sha).toMatchObject({ required: true, type: "string" });
    expect(inputs.sha.default).toBeUndefined();
    expect(inputs.snapshot).toMatchObject({
      type: "choice",
      default: "no",
      options: ["no", "yes"],
    });
  });

  it("W2 read-only permissions, the environment, no GitHub-run container", () => {
    // actions: read is for the check of the environment's rules.
    expect(workflow.permissions).toEqual({
      contents: "read",
      actions: "read",
    });
    expect(job["permissions"]).toBeUndefined();
    expect(job["environment"]).toBe("neon-rehearsal");
    expect(job["container"]).toBeUndefined();
    expect(job["services"]).toBeUndefined();
  });

  it("W3 every action is pinned to a commit SHA, never docker://, and no checkout keeps a token", () => {
    const uses = steps.filter((step) => step.uses !== undefined);
    expect(uses.length).toBeGreaterThan(0);
    for (const step of uses) {
      expect(step.uses).toMatch(/^[a-z-]+\/[a-z-]+@[0-9a-f]{40}$/);
      if (step.uses?.startsWith("actions/checkout@")) {
        expect(step.with?.["persist-credentials"]).toBe(false);
      }
    }
  });

  it("W4 every run step calls the helper and nothing else", () => {
    for (const step of steps.filter((s) => s.run !== undefined)) {
      expect(commandOf(step), step.name).toBeDefined();
    }
  });

  it("W5 the two secrets reach only the rehearse, clean-up and snapshot steps, by env", () => {
    for (const step of steps) {
      const env = step.env ?? {};
      const secretNames = Object.entries(env)
        .filter(([, value]) => String(value).includes("secrets."))
        .map(([name]) => name);
      const command = commandOf(step);
      if (
        command === "rehearse" ||
        command === "cleanup" ||
        command === "snapshot"
      ) {
        expect(env["NEON_API_KEY"]).toBe(
          "${{ secrets.NEON_REHEARSAL_API_KEY }}",
        );
        expect(env["NEON_PROJECT_ID"]).toBe(
          "${{ secrets.NEON_REHEARSAL_PROJECT_ID }}",
        );
        expect(secretNames.sort()).toEqual(["NEON_API_KEY", "NEON_PROJECT_ID"]);
      } else {
        expect(secretNames, step.name).toEqual([]);
      }
      expect(JSON.stringify(step.with ?? {})).not.toContain("secrets.");
      expect(JSON.stringify(step)).not.toContain("vars.");
    }
  });

  it("W6 the order: helper, the environment's rules, inputs, chosen branch, commit, install, rehearse, clean-up, snapshot", () => {
    const helper = steps.findIndex((s) => s.with?.["path"] === "trusted");
    const chosen = steps.findIndex((s) => s.with?.["path"] === "chosen");
    const order = [
      helper,
      indexOfCommand("check-environment"),
      indexOfCommand("check-inputs"),
      chosen,
      indexOfCommand("check-commit"),
      indexOfCommand("install"),
      indexOfCommand("rehearse"),
      indexOfCommand("cleanup"),
      indexOfCommand("snapshot"),
    ];
    expect(order.every((index) => index >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it("W7 the clean-up runs always; the snapshot only after success and when asked", () => {
    expect(steps[indexOfCommand("cleanup")]?.if).toBe("always()");
    expect(steps[indexOfCommand("snapshot")]?.if).toBe(
      "success() && inputs.snapshot == 'yes'",
    );
    for (const command of [
      "check-environment",
      "check-inputs",
      "check-commit",
      "install",
      "rehearse",
    ]) {
      expect(steps[indexOfCommand(command)]?.if, command).toBeUndefined();
    }
  });

  it("W8 the rehearse step has its own time-out, shorter than the job's", () => {
    const own = steps[indexOfCommand("rehearse")]?.["timeout-minutes"];
    expect(typeof own).toBe("number");
    expect(own).toBeLessThan(Number(job["timeout-minutes"]));
  });

  it("W10 the rehearse step runs the helper with exec, so a cancel's SIGINT reaches node, not bash", () => {
    expect(steps[indexOfCommand("rehearse")]?.run?.trim()).toBe(
      "exec node trusted/scripts/rehearsal-workflow.mjs rehearse",
    );
  });

  it("W11 no other key anywhere: nothing at workflow or job level can reach every step", () => {
    // `env:` here would give the key to the install step; `defaults:` could
    // change the shell; `continue-on-error:` would let the snapshot run after
    // a failed rehearsal, because success() would then be true.
    expect(Object.keys(workflow).sort()).toEqual(
      ["name", "on", "permissions", "concurrency", "jobs"].sort(),
    );
    expect(Object.keys(job).sort()).toEqual(
      ["name", "runs-on", "timeout-minutes", "environment", "steps"].sort(),
    );
    for (const step of steps) {
      for (const key of Object.keys(step)) {
        expect(
          ["name", "uses", "with", "env", "run", "if", "timeout-minutes"],
          step.name,
        ).toContain(key);
      }
    }
  });

  it("W13 exactly these steps: every name, action, input, condition, command and environment value", () => {
    // The whole list, not a search for bad words: one more variable
    // (NODE_OPTIONS, BASH_ENV), another repository, github.token, a step that
    // uploads the work folder: each would open a way around the containers.
    const secrets = {
      NEON_API_KEY: "${{ secrets.NEON_REHEARSAL_API_KEY }}",
      NEON_PROJECT_ID: "${{ secrets.NEON_REHEARSAL_PROJECT_ID }}",
    };
    const chosen = "${{ github.workspace }}/chosen";
    const checkout =
      "actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1";
    const helper = "node trusted/scripts/rehearsal-workflow.mjs";
    expect(steps).toStrictEqual([
      {
        name: "Check out the helper of this workflow",
        uses: checkout,
        with: {
          path: "trusted",
          "persist-credentials": false,
          "sparse-checkout": "scripts",
        },
      },
      {
        name: "Set up Node",
        uses: "actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce",
        with: { "node-version": "24", "package-manager-cache": false },
      },
      {
        name: "The environment asks a reviewer",
        env: { GITHUB_TOKEN: "${{ github.token }}" },
        run: `${helper} check-environment`,
      },
      {
        name: "The branch and the commit are well formed",
        env: { REF: "${{ inputs.ref }}", SHA: "${{ inputs.sha }}" },
        run: `${helper} check-inputs`,
      },
      {
        name: "Check out the chosen branch",
        uses: checkout,
        with: {
          ref: "refs/heads/${{ inputs.ref }}",
          path: "chosen",
          "persist-credentials": false,
        },
      },
      {
        name: "The branch is at the commit named",
        env: { SHA: "${{ inputs.sha }}", REHEARSAL_DIR: chosen },
        run: `${helper} check-commit`,
      },
      {
        name: "Install the chosen branch's packages, in a container",
        env: { REHEARSAL_DIR: chosen },
        run: `${helper} install`,
      },
      {
        name: "Rehearse the move on a new Neon branch",
        "timeout-minutes": 20,
        env: {
          ...secrets,
          REF: "${{ inputs.ref }}",
          SHA: "${{ inputs.sha }}",
          REHEARSAL_DIR: chosen,
        },
        run: `exec ${helper} rehearse`,
      },
      {
        name: "Delete the Neon branch of this run",
        if: "always()",
        env: secrets,
        run: `${helper} cleanup`,
      },
      {
        name: "One snapshot of production, if asked",
        if: "success() && inputs.snapshot == 'yes'",
        env: { ...secrets, SNAPSHOT: "${{ inputs.snapshot }}" },
        run: `${helper} snapshot`,
      },
    ]);
  });

  it("W14 the file names no secret but this workflow's own two, and no variable", () => {
    // The repository has a secret NEON_API_KEY and a variable NEON_PROJECT_ID
    // (made by Neon's GitHub integration). GitHub falls back to a repository
    // secret when the environment has none of that name, without an approval.
    const named = [...source.matchAll(/secrets\s*[.[]\s*['"]?(\w+)/g)].map(
      (match) => match[1],
    );
    expect([...new Set(named)].sort()).toEqual([
      "NEON_REHEARSAL_API_KEY",
      "NEON_REHEARSAL_PROJECT_ID",
    ]);
    expect(source).not.toMatch(/secrets\.NEON_(API_KEY|PROJECT_ID)/);
    expect(source).not.toMatch(/\bvars\s*[.[]/);
  });

  it("W12 a GitHub-hosted runner, and one run at a time that is never cancelled by the next", () => {
    expect(job["runs-on"]).toBe("ubuntu-24.04");
    expect(workflow.concurrency).toEqual({
      group: "rehearse-move",
      "cancel-in-progress": false,
    });
  });

  it("W9 the helper comes from the workflow's own commit; the chosen branch by name", () => {
    const helper = steps.find((s) => s.with?.["path"] === "trusted");
    const chosen = steps.find((s) => s.with?.["path"] === "chosen");
    expect(helper?.with?.["ref"]).toBeUndefined();
    expect(chosen?.with?.["ref"]).toBe("refs/heads/${{ inputs.ref }}");
  });
});
