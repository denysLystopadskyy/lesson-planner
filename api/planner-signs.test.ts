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

import { setDb } from "../server/index.ts";
import type { Change, ChangesAnswer } from "../shared/planner/changes.ts";
import type { GroupItem } from "../shared/planner/types.ts";

import {
  group,
  newUser,
  put,
  readOpen,
  replace,
  rowsIn,
  send,
  stubSignIn,
} from "./planner-harness.ts";

/**
 * The colour and the letters of a group on the server — plan batch 10.4, test
 * condition C13 (docs/plan/p10-04-calendar.md).
 *
 * **A save that does not name one of the two fields keeps what is stored.** A
 * tab of the version before this one does not know them, and it must not take
 * them away. Component integration tests on PGlite with the real migrations.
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

type Sign = { color?: unknown; letters?: unknown };
const SEA_AB: Sign = { color: 1, letters: "AB" };
const COPPER_CD: Sign = { color: 2, letters: "CD" };
const NONE: Sign = {};

/** A group item that names the sign, a part of it, or nothing of it. */
const signed = (item: GroupItem, sign: Sign): GroupItem => ({
  ...item,
  ...(sign as Partial<GroupItem>),
});

const saved = async (token: string, changes: Change[]) => {
  const response = await send(token, changes);
  const body: unknown = await response.json();
  expect(response.status, JSON.stringify(body)).toBe(200);
  return body as ChangesAnswer;
};

/** The sign of the one group, as the app reads it, and its version. */
const stored = async (token: string) => {
  const [item] = (await readOpen(token)).groups;
  if (item === undefined) throw new Error("no group is stored");
  const { color, letters } = item.value as Sign;
  return {
    sign: {
      ...(color === undefined ? {} : { color }),
      ...(letters === undefined ? {} : { letters }),
    },
    updatedAt: item.updatedAt,
  };
};

/** A user with one stored group, with or without a sign. */
const withStored = async (sign: Sign) => {
  const { token, sub } = await newUser();
  const item = group({ name: "Before" });
  await saved(token, [put("group", signed(item, sign))]);
  return { token, sub, item };
};

const replaceWith = async (token: string, item: GroupItem) => {
  const { revision, replacedRevision } = await readOpen(token);
  return replace(token, {
    revision,
    replacedRevision,
    timeZone: "Europe/Warsaw",
    groups: [item],
    lessons: [],
    settings: { defaultCurrency: "UAH" },
    template: null,
  });
};

describe("C13 the sign that a save leaves — decision table testing: sent or missing × stored or empty × way of saving", () => {
  it.each<[string, Sign, Sign]>([
    ["sent", SEA_AB, SEA_AB],
    ["missing", NONE, NONE],
  ])("a new group, %s", async (_, sent, expected) => {
    const { token } = await withStored(sent);
    expect((await stored(token)).sign).toEqual(expected);
  });

  const TABLE: [string, Sign, Sign, Sign][] = [
    ["sent, over a stored one", SEA_AB, COPPER_CD, COPPER_CD],
    ["sent, over an empty one", NONE, COPPER_CD, COPPER_CD],
    ["missing, over a stored one", SEA_AB, NONE, SEA_AB],
    ["missing, over an empty one", NONE, NONE, NONE],
    ["only the colour sent", SEA_AB, { color: 2 }, { color: 2, letters: "AB" }],
    [
      "only the letters sent",
      SEA_AB,
      { letters: "CD" },
      { color: 1, letters: "CD" },
    ],
  ];

  it.each(TABLE)("a changed group: %s", async (_, was, sent, expected) => {
    const { token, item } = await withStored(was);
    const { updatedAt } = await stored(token);
    await saved(token, [
      put("group", signed({ ...item, name: "After" }, sent), updatedAt),
    ]);
    expect((await stored(token)).sign).toEqual(expected);
  });

  it.each(TABLE)(
    "a replacement with the same group: %s",
    async (_, was, sent, expected) => {
      const { token, item } = await withStored(was);
      const response = await replaceWith(token, signed(item, sent));
      expect(response.status).toBe(200);
      expect((await stored(token)).sign).toEqual(expected);
    },
  );

  it("a replacement with another group gives it nothing of the old one", async () => {
    const { token } = await withStored(SEA_AB);
    const response = await replaceWith(token, group({ name: "Another" }));
    expect(response.status).toBe(200);
    expect((await stored(token)).sign).toEqual(NONE);
  });
});

describe("C13 a save that is sent again — decision table testing: the fields it names × what is stored", () => {
  it("an old tab, which names neither field, gets no conflict and writes nothing", async () => {
    const { token, item } = await withStored(SEA_AB);
    const before = await stored(token);
    const answer = await saved(token, [put("group", item, null)]);
    expect(answer.written).toBe(false);
    expect(answer.saved).toEqual([
      { kind: "group", id: item.id, updatedAt: before.updatedAt },
    ]);
  });

  it("the same sign again writes nothing", async () => {
    const { token, item } = await withStored(SEA_AB);
    const answer = await saved(token, [
      put("group", signed(item, SEA_AB), null),
    ]);
    expect(answer.written).toBe(false);
  });

  it.each([
    ["another colour", { ...SEA_AB, color: 2 }],
    ["other letters", { ...SEA_AB, letters: "CD" }],
  ])("%s on an old version is a conflict", async (_, sign) => {
    const { token, item } = await withStored(SEA_AB);
    const response = await send(token, [
      put("group", signed(item, sign), "2026-01-01T00:00:00.000Z"),
    ]);
    expect(response.status).toBe(409);
    expect((await stored(token)).sign).toEqual(SEA_AB);
  });

  it("an old tab with another name on an old version is a conflict, as before", async () => {
    const { token, item } = await withStored(SEA_AB);
    const response = await send(token, [
      put("group", { ...item, name: "Other" }, "2026-01-01T00:00:00.000Z"),
    ]);
    expect(response.status).toBe(409);
  });
});

describe("C13 a wrong sign is refused — equivalence partitioning", () => {
  it.each<[string, Sign]>([
    ["colour 0", { ...SEA_AB, color: 0 }],
    ["colour 9", { ...SEA_AB, color: 9 }],
    ["colour 1.5", { ...SEA_AB, color: 1.5 }],
    ["a colour as text", { ...SEA_AB, color: "1" }],
    ["an empty colour", { ...SEA_AB, color: null }],
    ["no letters", { ...SEA_AB, letters: "" }],
    ["three letters", { ...SEA_AB, letters: "ABC" }],
    ["a space", { ...SEA_AB, letters: "A " }],
    ["empty letters", { ...SEA_AB, letters: null }],
    // `isGroupLetters` counts characters only; Postgres cannot store these.
    ["U+0000", { ...SEA_AB, letters: "A\u0000" }],
    ["half of a surrogate pair", { ...SEA_AB, letters: "A\ud800" }],
  ])("%s", async (_, sign) => {
    const { token } = await newUser();
    const response = await send(token, [put("group", signed(group(), sign))]);
    const body = (await response.json()) as { error?: string };
    expect(response.status).toBe(400);
    expect(body.error).not.toContain("not a field the planner holds");
    expect((await readOpen(token)).groups).toEqual([]);
  });
});

describe("C13 the history keeps the sign of before — state transition testing", () => {
  it("a changed sign leaves the old one in the history", async () => {
    const { token, sub, item } = await withStored(SEA_AB);
    const { updatedAt } = await stored(token);
    await saved(token, [put("group", signed(item, COPPER_CD), updatedAt)]);
    const [entry] = await rowsIn(
      db,
      sql`select body->>'color' as color, body->>'letters' as letters
          from row_history where user_id = ${sub} and table_name = 'groups'`,
    );
    expect(entry).toEqual({ color: "1", letters: "AB" });
  });
});
