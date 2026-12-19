import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

/**
 * Batch 8.5, test condition C13: the browser side of the new saving is not
 * switched on. No file of the app imports the three new modules; only tests
 * do. Batch 8.6 switches them on and changes this test.
 *
 * A static, white-box check (checklist-based testing): it reads the source,
 * it does not run it. The second proof is on the batch page: the built app
 * has the same file names at `origin/main` and at the head of the branch.
 */

const SRC = import.meta.dirname;
const MODULES = ["planner-api", "planner-sync", "planner-backup"];

/** Every file of the app's source, tests left out. */
const appFiles = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return appFiles(full);
    if (!/\.(ts|tsx)$/.test(entry.name)) return [];
    if (/\.test\.tsx?$/.test(entry.name)) return [];
    return [full];
  });

/**
 * The modules a file imports, by the last part of the path: `import … from`,
 * `export … from`, a bare `import "…"` (found by fault seeding, F24) and
 * `import("…")`.
 */
const importsOf = (file: string): string[] =>
  [
    ...readFileSync(file, "utf8").matchAll(
      /\b(?:import|export)\b[^"';]*?["']([^"']+)["']|\bimport\(\s*["']([^"']+)["']\s*\)/g,
    ),
  ].map((match) =>
    path.basename(match[1] ?? match[2] ?? "").replace(/\.(ts|tsx)$/, ""),
  );

describe("C13 no file of the app imports the new modules — checklist-based testing (white-box)", () => {
  const files = appFiles(SRC);
  const users = (module: string) =>
    files
      .filter((file) => !MODULES.includes(path.basename(file, ".ts")))
      .filter((file) => importsOf(file).includes(module))
      .map((file) => path.relative(SRC, file));

  it("finds the app's files, so the check reads something", () => {
    expect(files.length).toBeGreaterThan(20);
    expect(files.map((file) => path.basename(file))).toContain("App.tsx");
  });

  it("finds an import when there is one (the check can fail)", () => {
    expect(
      files
        .filter((file) => importsOf(file).includes("documents-api"))
        .map((file) => path.basename(file)),
    ).toContain("StoreProvider.tsx");
  });

  it.each(MODULES)("nothing but a test imports %s", (module) => {
    expect(users(module)).toEqual([]);
  });
});
