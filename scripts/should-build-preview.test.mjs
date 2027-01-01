/**
 * Component tests for the preview guard (plan batch DEF-035a).
 *
 * Vercel runs `scripts/should-build-preview.mjs` as the Ignored Build Step.
 * A preview deployment gets a Neon branch that copies production's rows
 * (DEF-035), so a change that cannot alter the deployed app must not build
 * one. Only the pure functions are tested here. The git layer in `main()` is
 * exercised by Vercel itself, on this batch's pull request and the next.
 */
import { describe, expect, it } from "vitest";

import { decide, isBuildRelevant, repoUrl } from "./should-build-preview.mjs";

describe("isBuildRelevant — equivalence partitioning", () => {
  it.each([
    "app/src/App.tsx",
    "app/index.html",
    "app/vite.config.ts",
    "api/[...all].ts",
    "api/package.json",
    "db/schema.ts",
    // Batch 7.4: the server source and the code the app shares with it.
    "server/app.ts",
    "server/documents/routes.ts",
    "shared/documents.ts",
    // Batch DEF-035b: Vercel's build command (`build:app`) runs this script.
    "scripts/build-api.mjs",
    "package.json",
    "package-lock.json",
    "vercel.json",
    ".vercelignore",
    ".npmrc",
    "neon.ts",
  ])("%s can change the deployment", (path) => {
    expect(isBuildRelevant(path)).toBe(true);
  });

  it.each([
    "docs/plan/README.md",
    "CLAUDE.md",
    "README.md",
    ".claude/context/testing.md",
    ".github/workflows/ci.yml",
    "e2e/features/sign-in.spec.ts",
    "scripts/check-tdd-evidence.mjs",
    "scripts/should-build-preview.mjs",
    "scripts/build-api.test.mjs",
    "playwright.config.ts",
    "appendix/app/notes.md",
    "vercel.json.bak",
  ])("%s cannot change the deployment", (path) => {
    expect(isBuildRelevant(path)).toBe(false);
  });
});

describe("decide — decision table testing", () => {
  it("D1: production always builds, even for docs only", () => {
    expect(
      decide({ vercelEnv: "production", changedFiles: ["docs/plan/README.md"] })
        .result,
    ).toBe("build");
  });

  it("D2: a preview whose changes are unknown builds (fail safe)", () => {
    expect(decide({ vercelEnv: "preview", changedFiles: null }).result).toBe(
      "build",
    );
  });

  it("D3: a preview with an empty change list builds (fail safe)", () => {
    expect(decide({ vercelEnv: "preview", changedFiles: [] }).result).toBe(
      "build",
    );
  });

  it("D4: a preview that changes one deployed file builds", () => {
    expect(
      decide({
        vercelEnv: "preview",
        changedFiles: ["docs/plan/README.md", "app/src/App.tsx"],
      }).result,
    ).toBe("build");
  });

  it("D5: a preview that changes only docs is skipped", () => {
    expect(
      decide({
        vercelEnv: "preview",
        changedFiles: ["docs/plan/README.md", "CLAUDE.md", "e2e/a.spec.ts"],
      }).result,
    ).toBe("skip");
  });

  it("D6: an unknown environment follows the preview rules", () => {
    expect(
      decide({ vercelEnv: undefined, changedFiles: ["CLAUDE.md"] }).result,
    ).toBe("skip");
  });

  it("every decision gives a reason", () => {
    expect(
      decide({ vercelEnv: "preview", changedFiles: ["CLAUDE.md"] }).reason,
    ).toMatch(/\S/);
  });
});

describe("repoUrl — equivalence partitioning", () => {
  it("builds the public GitHub URL from Vercel's system variables", () => {
    expect(
      repoUrl({
        VERCEL_GIT_PROVIDER: "github",
        VERCEL_GIT_REPO_OWNER: "owner",
        VERCEL_GIT_REPO_SLUG: "repo",
      }),
    ).toBe("https://github.com/owner/repo.git");
  });

  it.each([
    [{ VERCEL_GIT_REPO_OWNER: "owner", VERCEL_GIT_REPO_SLUG: "repo" }],
    [{ VERCEL_GIT_PROVIDER: "github", VERCEL_GIT_REPO_SLUG: "repo" }],
    [{ VERCEL_GIT_PROVIDER: "github", VERCEL_GIT_REPO_OWNER: "owner" }],
    [
      {
        VERCEL_GIT_PROVIDER: "gitlab",
        VERCEL_GIT_REPO_OWNER: "owner",
        VERCEL_GIT_REPO_SLUG: "repo",
      },
    ],
  ])("returns null when a variable is missing or not GitHub: %o", (env) => {
    expect(repoUrl(env)).toBeNull();
  });
});
