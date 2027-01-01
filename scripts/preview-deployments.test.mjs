/**
 * Component tests for the branches that Vercel deploys by itself (plan batch
 * DEF-035b).
 *
 * A Vercel deployment of a branch makes Neon copy production, with the
 * teacher's data (DEF-035). So `git.deploymentEnabled` in `vercel.json` turns
 * automatic deployments off for the branches of our pull requests. It must
 * never turn them off for `main`: then a merge would not reach the teacher.
 *
 * `deploys` below is Vercel's documented rule, not Vercel itself: a branch
 * that no pattern names deploys, and a branch that several patterns name
 * deploys when at least one of them is `true`. That Vercel does the same is
 * read on the batch's own pull request (the batch page, C3).
 */
import { readFileSync } from "node:fs";
import { matchesGlob } from "node:path";

import { describe, expect, it } from "vitest";

/** @type {{ git?: { deploymentEnabled?: Record<string, boolean> } }} */
const config = JSON.parse(
  readFileSync(new URL("../vercel.json", import.meta.url), "utf8"),
);

/**
 * @param {string} branch
 * @returns {boolean} whether a push to the branch makes a deployment
 */
function deploys(branch) {
  const answers = Object.entries(config.git?.deploymentEnabled ?? {})
    .filter(([pattern]) => matchesGlob(branch, pattern))
    .map(([, enabled]) => enabled);
  return answers.length === 0 || answers.includes(true);
}

describe("the branches Vercel deploys by itself — equivalence partitioning", () => {
  it.each([
    "claude/p10-03-three-places-bf92f2",
    "claude/a/nested-name",
    // GitHub's Revert button: revert-<number>-<branch>, with and without a "/".
    "revert-193-claude/p10-03-three-places-bf92f2",
    "revert-12-patch-1",
  ])(
    "a push to %s makes no deployment, so Neon has nothing to copy",
    (branch) => {
      expect(deploys(branch)).toBe(false);
    },
  );

  it("a push to main deploys to the teacher", () => {
    expect(deploys("main")).toBe(true);
  });

  it("a branch with another name still gets a preview, when we ask for one", () => {
    expect(deploys("with-preview/api-packaging")).toBe(true);
  });
});
