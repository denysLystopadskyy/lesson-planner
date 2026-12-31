import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { createPgliteDb } from "@lesson-planner/db/testing";

import { app, setDb } from "../server/index.ts";

import { mint, rowsIn, stubSignIn } from "./planner-harness.ts";

/**
 * Production answers as today (batch 8.6a, test condition C8; a condition of
 * the planning session).
 *
 * Batch 8.6a adds a read of `planners.moved_at` and a lock to the live
 * documents routes. On production no account had a `planners` row, and until
 * batch 8.6b the deployed application (`app`) had no route that makes one.
 * This file asks the deployed application itself: for an account that has
 * not opened the planner, every documents route answers as it did before
 * 8.6a, no answer is `410`, and no request leaves a `planners` row behind.
 * Since 8.6b the deployed application has `open`, and the last case shows
 * that the first signed-in `open` is what moves an account.
 *
 * A characterization test (testing.md §1.5): it passes on the code before
 * 8.6a (`bebdd2d`) and after it; the page records the run at both commits.
 * Component integration tests on PGlite with the real migrations. Equivalence
 * partitioning over the answers of the three routes: every status each route
 * can give for a well-formed signed-in request.
 */

let db: Awaited<ReturnType<typeof createPgliteDb>>;

beforeAll(async () => {
  db = await createPgliteDb();
});

beforeEach(() => {
  setDb(db);
  stubSignIn();
});

afterEach(() => {
  setDb(null);
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

/** One request to the deployed application. */
const ask = (
  method: string,
  path: string,
  token: string,
  body?: unknown,
): Promise<Response> =>
  Promise.resolve(
    app.request(path, {
      method,
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${token}`,
      },
      body:
        body === undefined
          ? null
          : typeof body === "string"
            ? body
            : JSON.stringify(body),
    }),
  );

const save = (token: string, key: string, body: unknown, base: string | null) =>
  ask("PUT", `/api/documents/${key}`, token, {
    body,
    schemaVersion: 1,
    baseUpdatedAt: base,
  });

const planners = async (sub: string): Promise<number> => {
  const [row] = await rowsIn(
    db,
    sql`select count(*)::int as n from planners where user_id = ${sub}`,
  );
  return Number(row?.["n"]);
};

const GROUPS = [
  { name: "Tuesday Group", price: 250, currency: "UAH", dates: ["2027-01-12"] },
];

describe("C8 an account with no planners row gets today's answers — equivalence partitioning", () => {
  it("GET of an empty account: 200 with three nulls", async () => {
    const sub = randomUUID();
    const token = await mint(sub);

    const response = await ask("GET", "/api/documents", token);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      documents: { data: null, settings: null, template: null },
    });
    expect(await planners(sub)).toBe(0);
  });

  it("PUT: 200 for a first save and for a save on the right base", async () => {
    const sub = randomUUID();
    const token = await mint(sub);

    const first = await save(token, "data", GROUPS, null);
    expect(first.status).toBe(200);
    const { updatedAt } = (await first.json()) as { updatedAt: string };
    expect(updatedAt).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/);
    const second = await save(token, "data", [], updatedAt);
    expect(second.status).toBe(200);
    expect(await planners(sub)).toBe(0);
  });

  it("PUT: 409 with the stored document for an old base", async () => {
    const sub = randomUUID();
    const token = await mint(sub);
    await save(token, "template", "first", null);

    const response = await save(
      token,
      "template",
      "second",
      "2000-01-01T00:00:00.000Z",
    );

    expect(response.status).toBe(409);
    const { document } = (await response.json()) as {
      document: { body: unknown; schemaVersion: number };
    };
    expect(document.body).toBe("first");
    expect(document.schemaVersion).toBe(1);
    expect(await planners(sub)).toBe(0);
  });

  it("PUT: 400 for a body that is not a document, and for an unknown key", async () => {
    const sub = randomUUID();
    const token = await mint(sub);

    expect((await save(token, "data", "not a list", null)).status).toBe(400);
    expect((await save(token, "notes", "x", null)).status).toBe(400);
    expect(await planners(sub)).toBe(0);
  });

  it("PUT: 413 for a body above 256 KB", async () => {
    const sub = randomUUID();
    const token = await mint(sub);

    const response = await save(token, "template", "x".repeat(262_145), null);

    expect(response.status).toBe(413);
    expect(await planners(sub)).toBe(0);
  });

  it("GET after saves: 200 with the bodies as saved", async () => {
    const sub = randomUUID();
    const token = await mint(sub);
    await save(token, "data", GROUPS, null);
    await save(token, "settings", { defaultCurrency: "PLN" }, null);

    const response = await ask("GET", "/api/documents", token);

    expect(response.status).toBe(200);
    const { documents } = (await response.json()) as {
      documents: Record<string, { body: unknown } | null>;
    };
    expect(documents["data"]?.body).toEqual(GROUPS);
    expect(documents["settings"]?.body).toEqual({ defaultCurrency: "PLN" });
    expect(documents["template"]).toBeNull();
    expect(await planners(sub)).toBe(0);
  });

  it("DELETE: 200 with the counts, and the account is empty", async () => {
    const sub = randomUUID();
    const token = await mint(sub);
    const first = await save(token, "data", GROUPS, null);
    const { updatedAt } = (await first.json()) as { updatedAt: string };
    await save(token, "data", [], updatedAt);

    const response = await ask("DELETE", "/api/documents", token);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      deleted: { documents: 1, versions: 1 },
    });
    expect(await planners(sub)).toBe(0);
  });

  it("DELETE of an empty account: 200 with zero counts", async () => {
    const sub = randomUUID();
    const token = await mint(sub);

    const response = await ask("DELETE", "/api/documents", token);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      deleted: { documents: 0, versions: 0 },
    });
    expect(await planners(sub)).toBe(0);
  });

  it("PUT with a base and no row: 409 with a null document", async () => {
    const sub = randomUUID();
    const token = await mint(sub);

    const response = await save(
      token,
      "template",
      "x",
      "2026-01-01T00:00:00.000Z",
    );

    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ document: null });
    expect(await planners(sub)).toBe(0);
  });

  it("PUT of a price out of limits: 400 that names the group", async () => {
    const sub = randomUUID();
    const token = await mint(sub);

    const response = await save(
      token,
      "data",
      [{ name: "Tuesday Group", price: -5, currency: "UAH", dates: [] }],
      null,
    );

    expect(response.status).toBe(400);
    expect(((await response.json()) as { error: string }).error).toContain(
      "Tuesday Group",
    );
    expect(await planners(sub)).toBe(0);
  });

  it("PUT with a declared length above 256 KB: 413 before the body is read", async () => {
    const sub = randomUUID();
    const token = await mint(sub);

    const response = await Promise.resolve(
      app.request("/api/documents/template", {
        method: "PUT",
        headers: {
          "content-type": "application/json",
          "content-length": "300000",
          authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          body: "x",
          schemaVersion: 1,
          baseUpdatedAt: null,
        }),
      }),
    );

    expect(response.status).toBe(413);
    expect(await planners(sub)).toBe(0);
  });

  it("no token: 401 on every route", async () => {
    for (const [method, path] of [
      ["GET", "/api/documents"],
      ["PUT", "/api/documents/data"],
      ["DELETE", "/api/documents"],
    ] as const) {
      const response = await Promise.resolve(
        app.request(path, {
          method,
          headers: { "content-type": "application/json" },
          body: method === "PUT" ? "{}" : null,
        }),
      );
      expect(response.status, `${method} ${path}`).toBe(401);
    }
  });

  // Batch 8.6b, the switch, changed this case on purpose: until 8.6b the
  // deployed application had no route that moves an account (`open` was
  // `404`). Now it has one, and an account keeps today's answers only until
  // its first signed-in `open`.
  it("the deployed application moves an account at its first open, and only then do the old routes answer 410", async () => {
    const sub = randomUUID();
    const token = await mint(sub);
    expect(
      (
        await ask("PUT", "/api/documents/data", token, {
          body: [],
          schemaVersion: 1,
          baseUpdatedAt: null,
        })
      ).status,
    ).toBe(200);
    expect((await ask("GET", "/api/documents", token)).status).toBe(200);
    expect(await planners(sub)).toBe(0);

    const response = await ask("POST", "/api/planner/open", token, {
      timeZone: "Europe/Warsaw",
    });

    expect(response.status).toBe(200);
    expect(await planners(sub)).toBe(1);
    expect((await ask("GET", "/api/documents", token)).status).toBe(410);
  });
});
