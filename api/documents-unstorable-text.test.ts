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

import { setDb, validateDocument } from "../server/index.ts";

import { call, mint, stubSignIn } from "./planner-harness.ts";

/**
 * DEF-049: a lone surrogate in a document. A surrogate is one half of a
 * two-part character, such as an emoji. Alone, it is broken text, and
 * Postgres refuses a `jsonb` that holds one, so the route answered `500` and
 * the app repeated the save without end. The route now answers `400`.
 *
 * The request bodies are made with `JSON.stringify`, which writes a lone
 * surrogate as a `\udXXX` escape, as the app does. A raw lone surrogate in a
 * request body would arrive as U+FFFD, which is well-formed text.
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

/** A user of this test alone: the tests share one database. */
const newUser = async (): Promise<{ sub: string; token: string }> => {
  const sub = randomUUID();
  return { sub, token: await mint(sub) };
};

const save = (
  token: string,
  key: string,
  body: unknown,
  baseUpdatedAt: string | null = null,
): Promise<Response> =>
  call("PUT", `/api/documents/${key}`, token, {
    body,
    schemaVersion: 1,
    baseUpdatedAt,
  });

type Stored = { body: unknown; updatedAt: string } | null;

const stored = async (token: string, key: string): Promise<Stored> => {
  const response = await call("GET", "/api/documents", token);
  const { documents } = (await response.json()) as {
    documents: Record<string, Stored>;
  };
  return documents[key] ?? null;
};

const versionCount = async (sub: string): Promise<number> => {
  const { rows } = (await db.execute(
    sql`select count(*)::int as n from document_versions where user_id = ${sub}`,
  )) as unknown as { rows: { n: number }[] };
  return rows[0]?.n ?? 0;
};

const group = (extra: Record<string, unknown>): Record<string, unknown> => ({
  name: "Group",
  price: 100,
  dates: ["2026-07-06"],
  ...extra,
});

const month = (extra: Record<string, unknown>): Record<string, unknown> =>
  group({
    monthlyOverrides: { "2026-07": { price: 100, dates: [], ...extra } },
  });

describe("DEF-049 the pinned request — error guessing", () => {
  it("DEF-049: PUT /api/documents/template with a lone surrogate answers 400", async () => {
    const token = await mint("def-049-user");
    const raw = '{"body":"Hi \\ud800","schemaVersion":1,"baseUpdatedAt":null}';
    const response = await call("PUT", "/api/documents/template", token, raw);
    expect(response.status).toBe(400);
  });
});

/**
 * The code units on both sides of each surrogate range, and one plain letter.
 * High surrogates are U+D800 to U+DBFF, low ones U+DC00 to U+DFFF.
 */
const UNITS = ["a", "\ud7ff", "\ud800", "\udbff", "\udc00", "\udfff", "\ue000"];

/** Every sequence of one, two or three of the units: 7 + 49 + 343. */
const SEQUENCES = UNITS.flatMap((first) => [
  first,
  ...UNITS.flatMap((second) => [
    first + second,
    ...UNITS.map((third) => first + second + third),
  ]),
]);

/**
 * The test oracle. `encodeURIComponent` is the platform's own function that
 * throws for a lone surrogate, and it shares no code with the check.
 */
const isWellFormed = (value: string): boolean => {
  try {
    encodeURIComponent(value);
    return true;
  } catch {
    return false;
  }
};

const hex = (value: string): string =>
  Array.from({ length: value.length }, (_, i) =>
    value.charCodeAt(i).toString(16),
  ).join(" ");

describe("DEF-049 which texts are refused — boundary value analysis", () => {
  it("accepts a text exactly when no surrogate is alone, for all 399 sequences", () => {
    const wrong = SEQUENCES.filter(
      (value) => validateDocument("template", value) !== isWellFormed(value),
    ).map(hex);

    expect(SEQUENCES).toHaveLength(399);
    expect(wrong).toEqual([]);
  });
});

describe("DEF-049 where the broken character is — equivalence partitioning", () => {
  const cases: [string, string, unknown][] = [
    ["a lone low surrogate in the template", "template", "\udc00 Hi"],
    ["a pair in the wrong order", "template", "Hi \ude00\ud83d"],
    ["a lone one after a correct pair", "template", "\ud83d\ude00\ud83d"],
    ["a group name", "data", [group({ name: "Group \ud800" })]],
    ["an extra property name", "data", [group({ "note\udfff": 1 })]],
    ["a value deep in a month", "data", [month({ note: ["\ud83d"] })]],
    ["a property name deep in a month", "data", [month({ "\ude00": 1 })]],
    [
      "an extra setting",
      "settings",
      { defaultCurrency: "PLN", note: "\udbff" },
    ],
  ];

  it.each(cases)("%s → 400, nothing written", async (_, key, body) => {
    const { token } = await newUser();

    const response = await save(token, key, body);

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: `the body is not a valid ${key} document`,
    });
    expect(await stored(token, key)).toBeNull();
  });
});

describe("DEF-049 a stored document — error guessing", () => {
  it("is unchanged after a refused save, and no version is added", async () => {
    const { sub, token } = await newUser();
    expect((await save(token, "template", "Before")).status).toBe(200);
    const before = await stored(token, "template");

    const response = await save(
      token,
      "template",
      "After \ud800",
      before?.updatedAt,
    );

    expect(response.status).toBe(400);
    expect(await stored(token, "template")).toEqual(before);
    expect(await versionCount(sub)).toBe(0);
  });
});

describe("DEF-049 well-formed text is kept — boundary value analysis", () => {
  const cases: [string, string, unknown][] = [
    ["U+D7FF, just below the surrogates", "template", "\ud7ff"],
    ["U+E000, just above them", "template", "\ue000"],
    ["U+10000, the first pair", "template", "\ud800\udc00"],
    ["U+10FFFF, the last pair", "template", "\udbff\udfff"],
    ["an emoji", "template", "Hi \ud83d\ude00"],
    ["an emoji in a group name", "data", [group({ name: "\ud83d\ude00" })]],
    ["an emoji in a property name", "data", [month({ "\ud83d\ude00": 1 })]],
    [
      "an emoji in an extra setting",
      "settings",
      { defaultCurrency: "PLN", note: "\ud83d\ude00" },
    ],
  ];

  it.each(cases)("%s → saved and read back", async (_, key, body) => {
    const { token } = await newUser();

    const response = await save(token, key, body);

    expect(response.status).toBe(200);
    expect((await stored(token, key))?.body).toEqual(body);
  });
});

/**
 * DEF-056, pinned: found by the review of the DEF-049 fix, and older than it.
 * The checks of a body recurse once for each level, so a very deep body
 * overflows the stack and the route answers `500`. Skipped until a fix
 * (Vitest has no `fixme`; testing.md §2.8).
 */
describe("DEF-056 a very deep body — boundary value analysis", () => {
  it.skip("DEF-056: PUT /api/documents/template with 30,000 nested arrays answers 400", async () => {
    const { token } = await newUser();
    const deep = "[".repeat(30_000) + "]".repeat(30_000);
    const raw = `{"body":${deep},"schemaVersion":1,"baseUpdatedAt":null}`;

    const response = await call("PUT", "/api/documents/template", token, raw);

    expect(response.status).toBe(400);
  });
});
