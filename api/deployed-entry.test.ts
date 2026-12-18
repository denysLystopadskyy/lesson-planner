import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";
import { afterAll, describe, expect, it, vi } from "vitest";

import { buildEntry } from "../scripts/build-api.mjs";

/**
 * The one file Vercel deploys, and every suite below is about it.
 *
 * Since batch 7.4 it is **built**, not written: `npm run build:api` bundles
 * `server/` and `shared/` into it with every npm package left as a bare
 * import, and the result is committed. So Vercel receives one file that
 * imports published packages only — the shape production has run since batch
 * 5.1b. Lessons 26 and 31 are why that shape matters: a relative import and a
 * workspace package both passed every local check and failed on the
 * deployment, because Vercel compiles traced TypeScript per file, rewrites no
 * specifier, and ships no TypeScript from `node_modules`.
 */
const ENTRY = "api/[...all].js";

/**
 * C1. The committed entry is exactly what the source builds to.
 *
 * A stale bundle is the new way to deploy the wrong code: the source and its
 * tests say one thing, and the function runs another. `build:app` runs the
 * same comparison on Vercel, so a stale bundle also fails the deployment
 * rather than reaching the teacher (CI is advisory).
 */
describe("the committed entry is fresh — equivalence partitioning: fresh / stale", () => {
  const outDir = mkdtempSync(
    path.join(process.cwd(), "node_modules", ".api-build-test-"),
  );

  afterAll(() => {
    rmSync(outDir, { recursive: true, force: true });
  });

  it("is byte for byte what build:api makes from server/ and shared/", async () => {
    const fresh = path.join(outDir, "[...all].js");
    await buildEntry(fresh);

    expect(existsSync(ENTRY)).toBe(true);
    expect(readFileSync(ENTRY, "utf8")).toBe(readFileSync(fresh, "utf8"));
  }, 60_000);
});

/**
 * C2. The entry, loaded alone, has the shape Vercel reads and answers.
 *
 * It is copied into an empty folder under `node_modules`, with `api/package.json`
 * beside it as on the deployment. From there nothing of this repository is
 * reachable by a relative path, and npm packages still resolve — which is what
 * the deployed function has. A bundle that still needed a project file would
 * fail to load here, not on Vercel.
 *
 * The export shape is asserted, not only the behaviour (lesson 27): a bare
 * function is read by Vercel as a Node.js `(request, response)` handler, and
 * every request then hangs. Calling `entry.fetch()` from a test passes under
 * either export.
 */
describe("the entry, loaded alone, answers — equivalence partitioning: shallow / deep route", () => {
  const isolated = mkdtempSync(
    path.join(process.cwd(), "node_modules", ".api-entry-test-"),
  );

  afterAll(() => {
    rmSync(isolated, { recursive: true, force: true });
    vi.unstubAllEnvs();
  });

  type Entry = { fetch: (request: Request) => Promise<Response> };

  const loadEntry = async (): Promise<unknown> => {
    expect(existsSync(ENTRY)).toBe(true);
    cpSync(ENTRY, path.join(isolated, "[...all].js"));
    cpSync("api/package.json", path.join(isolated, "package.json"));
    // `import()` of a path only known at run time is `any`. Land it in
    // `unknown` first, so each assertion has to earn the property it reads.
    const imported: unknown = await import(path.join(isolated, "[...all].js"));
    return (imported as { default: unknown }).default;
  };

  it("exports the shape Vercel reads as a Web-standard handler", async () => {
    const entry = await loadEntry();

    expect(typeof entry).not.toBe("function");
    expect(typeof (entry as { fetch?: unknown }).fetch).toBe("function");
  });

  it("answers GET /api/health with 200", async () => {
    const entry = (await loadEntry()) as Entry;

    const response = await entry.fetch(
      new Request("https://example.test/api/health"),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ ok: true });
  });

  it("answers GET /api/documents with no token with 401 and Hono's JSON", async () => {
    vi.stubEnv("NEON_AUTH_BASE_URL", "https://auth.example.test/neondb/auth");
    const entry = (await loadEntry()) as Entry;

    const response = await entry.fetch(
      new Request("https://example.test/api/documents"),
    );

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "no token" });
  });

  /**
   * Batch 8.3, test condition C16: her data must not move before batch 8.6.
   * The deployed entry is built with `createApp({ planner: false })`, so no
   * planner route exists in production. Asked with and without a token, the
   * route must be absent, not only refused: a `401` would mean the route is
   * there and a signed-in request could move her data. Batch 8.6 changes the
   * entry and this test together.
   */
  it.each([
    ["with no token", {}],
    ["with a token header", { authorization: "Bearer any.token.here" }],
  ])("answers POST /api/planner/open %s with 404", async (_title, headers) => {
    vi.stubEnv("NEON_AUTH_BASE_URL", "https://auth.example.test/neondb/auth");
    const entry = (await loadEntry()) as Entry;

    const response = await entry.fetch(
      new Request("https://example.test/api/planner/open", {
        method: "POST",
        headers: { "content-type": "application/json", ...headers },
        body: JSON.stringify({ timeZone: "Europe/Warsaw" }),
      }),
    );

    expect(response.status).toBe(404);
  });

  /**
   * Batch 8.4, test condition C16: the saving routes are off too. Each route
   * is asked with and without a token header; each must be absent (`404`),
   * not refused (`401`).
   */
  const TOKEN_CASES: [string, Record<string, string>][] = [
    ["with no token", {}],
    ["with a token header", { authorization: "Bearer any.token.here" }],
  ];
  const SAVING_ROUTES = [
    ["POST", "/api/planner/changes", { changes: [] }],
    ["PUT", "/api/planner", { revision: 0 }],
    ["DELETE", "/api/planner", null],
  ] as const;
  it.each(
    SAVING_ROUTES.flatMap(([method, path, body]) =>
      TOKEN_CASES.map(
        ([title, headers]) => [method, path, title, headers, body] as const,
      ),
    ),
  )(
    "answers %s %s %s with 404",
    async (method, path, _title, headers, body) => {
      vi.stubEnv("NEON_AUTH_BASE_URL", "https://auth.example.test/neondb/auth");
      const entry = (await loadEntry()) as Entry;

      const response = await entry.fetch(
        new Request(`https://example.test${path}`, {
          method,
          headers: { "content-type": "application/json", ...headers },
          body: body === null ? null : JSON.stringify(body),
        }),
      );

      expect(response.status).toBe(404);
    },
  );
});

/** Every `import … from "…"` and `export … from "…"` in a module's text. */
const importsOf = (source: string): string[] =>
  [
    ...source.matchAll(/^(?:import|export)\s[^"';]*?from\s*["']([^"']+)["']/gm),
    ...source.matchAll(/^import\s*["']([^"']+)["']/gm),
    ...source.matchAll(/\bimport\(\s*["']([^"']+)["']\s*\)/g),
  ].map((match) => match[1] as string);

/** `@scope/name/sub` is `@scope/name`; `name/sub` is `name`. */
const packageOf = (specifier: string): string => {
  const parts = specifier.split("/");
  return specifier.startsWith("@")
    ? `${parts[0] ?? ""}/${parts[1] ?? ""}`
    : (parts[0] ?? "");
};

/**
 * C3. Every import in the entry is a production npm package or a Node builtin.
 *
 * Three ways an import has failed or could fail on the deployment, each a
 * rule here:
 *
 * - a relative path (lesson 26): the bundle should have inlined it;
 * - a specifier that resolves to TypeScript (lesson 31): Vercel ships no
 *   TypeScript from `node_modules`;
 * - a package that is only a devDependency (lesson 30): it is absent from the
 *   deployment, and an ESM import fails when the module loads, on any branch.
 */
describe("every import in the entry is a production package — checklist-based testing", () => {
  const source = existsSync(ENTRY) ? readFileSync(ENTRY, "utf8") : "";
  const specifiers = importsOf(source);
  const pkg = JSON.parse(readFileSync("package.json", "utf8")) as {
    dependencies: Record<string, string>;
  };

  it("found imports to check", () => {
    // A guard that inspected nothing would pass silently, so prove it looked.
    expect(specifiers.length).toBeGreaterThan(0);
  });

  it("names no relative path", () => {
    expect(
      specifiers.filter((s) => s.startsWith(".") || s.startsWith("/")),
    ).toEqual([]);
  });

  it("names only Node builtins and the production dependencies", () => {
    const outside = specifiers
      .filter((s) => !s.startsWith("node:"))
      .filter((s) => !(packageOf(s) in pkg.dependencies));

    expect(outside).toEqual([]);
  });

  it("names nothing that only exists as TypeScript", () => {
    const offenders = specifiers
      .filter((s) => !s.startsWith("node:"))
      .map((s) => `${s} -> ${import.meta.resolve(s)}`)
      .filter((line) => /\.(ts|tsx|mts|cts)$/.test(line));

    expect(offenders).toEqual([]);
  });
});

/**
 * C4. Nothing that only tests and local runs may have reaches the deployment.
 *
 * PGlite is a devDependency (lesson 30). The local test sign-in and the
 * test-token mint answer under `/__neon-auth` on a laptop only, and production
 * must keep answering 404 there. A bundle that pulled in one of them by a
 * stray import would carry its text, so the text is what is searched.
 */
describe("the entry holds no test-only code — error guessing", () => {
  const source = existsSync(ENTRY) ? readFileSync(ENTRY, "utf8") : "";

  it("was read", () => {
    expect(source.length).toBeGreaterThan(0);
  });

  it.each(["pglite", "__neon-auth", "__test/mint", "planner-e2e@example.test"])(
    "does not contain %s",
    (name) => {
      expect(source.toLowerCase()).not.toContain(name.toLowerCase());
    },
  );
});
