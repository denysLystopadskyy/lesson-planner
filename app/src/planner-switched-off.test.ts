import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

/**
 * Batch 8.5, test condition C13, changed on purpose by batch 8.6b: the
 * browser side of the new saving **is switched on**, and the old one is off.
 *
 * Batch 8.5 asserted that no app file imported the three new modules. Batch
 * 8.6b wires them in, so this test now says who uses them, and that no file
 * of the app saves or deletes through the old documents routes any more: a
 * moved account answers `410` there (batch 8.6a). Only the screen of a
 * failed move still reads the old documents (`fetchDocuments`), for its
 * backup, because a failed move leaves the account not moved.
 *
 * A static, white-box check (checklist-based testing): it reads the source,
 * it does not run it. The file keeps its name, so its history stays in one
 * place.
 */

const SRC = import.meta.dirname;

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

/** The names a file imports from one module, in `import { … } from`. */
const namesFrom = (file: string, module: string): string[] =>
  [
    ...readFileSync(file, "utf8").matchAll(
      /\bimport\s*(?:type\s*)?\{([^}]*)\}\s*from\s*["']([^"']+)["']/g,
    ),
  ]
    .filter(
      (match) =>
        path.basename(match[2] ?? "").replace(/\.(ts|tsx)$/, "") === module,
    )
    .flatMap((match) =>
      (match[1] ?? "")
        .split(",")
        .map((name) => name.trim().replace(/^type\s+/, ""))
        .filter((name) => name !== ""),
    );

describe("C13 the app saves through the planner routes only — checklist-based testing (white-box)", () => {
  const files = appFiles(SRC);
  const users = (module: string) =>
    files
      .filter((file) => importsOf(file).includes(module))
      .map((file) => path.basename(file))
      .sort();

  it("finds the app's files, so the check reads something", () => {
    expect(files.length).toBeGreaterThan(20);
    expect(files.map((file) => path.basename(file))).toContain("App.tsx");
  });

  it("the gate opens the planner, and the save loop sends it, through planner-api", () => {
    expect(users("planner-api")).toEqual(
      expect.arrayContaining(["RemoteGate.tsx", "planner-save-loop.ts"]),
    );
  });

  it("the store and the save loop work on planner-sync", () => {
    expect(users("planner-sync")).toEqual(
      expect.arrayContaining(["store.ts", "planner-save-loop.ts"]),
    );
  });

  it("the app saves and reads backups through planner-backup", () => {
    expect(users("planner-backup")).toEqual(["App.tsx"]);
  });

  it.each(["putDocument", "deleteAllDocuments"])(
    "no file of the app imports %s, so nothing saves or deletes through /api/documents",
    (name) => {
      expect(
        files
          .filter((file) => namesFrom(file, "documents-api").includes(name))
          .map((file) => path.basename(file)),
      ).toEqual([]);
    },
  );

  it("finds a named import when there is one (the check can fail)", () => {
    expect(
      files
        .filter((file) =>
          namesFrom(file, "documents-api").includes("fetchDocuments"),
        )
        .map((file) => path.basename(file)),
    ).toEqual(["RemoteGate.tsx"]);
  });
});
