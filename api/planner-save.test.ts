import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import fc from "fast-check";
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
import type { Db, DbExecutor } from "../server/db.ts";
import {
  CHANGES_MAX_BYTES,
  CHANGES_MAX_ITEMS,
  REPLACE_MAX_BYTES,
  type Change,
  type ChangesAnswer,
  type ConflictAnswer,
} from "../shared/planner/changes.ts";
import type {
  GroupItem,
  LessonItem,
  Planner,
} from "../shared/planner/types.ts";

import {
  STRANGER,
  call,
  completed,
  countsOf,
  drop,
  group,
  lesson,
  mint,
  newUser,
  put,
  readOpen,
  remove,
  replace,
  revisionOf,
  send,
  stubSignIn,
} from "./planner-harness.ts";

/**
 * The saving routes (batch 8.4): `POST /api/planner/changes`, `PUT
 * /api/planner` and `DELETE /api/planner`, test conditions C4 to C12, C14 and
 * C18 to C22, C25.
 *
 * Component integration tests: the Hono app made by `createApp({ planner:
 * true })`, a real PGlite database with the real migrations, and real EdDSA
 * tokens. One database for the file; each test makes its own users, so no test
 * sees another's rows.
 *
 * **"The other device"** is the same user sending its own request first. The
 * server cannot tell two devices apart, and does not need to: a conflict is
 * about versions, not about who sent them.
 */

/**
 * C10 puts one fault into the checks: with `fault.skipMoves`, the DEF-046
 * check passes everything, so a request can reach a rule of the database.
 * Every other test runs the real module.
 */
const fault = vi.hoisted(() => ({ skipMoves: false }));

vi.mock("../shared/planner/changes.ts", async (importOriginal) => {
  const real =
    await importOriginal<typeof import("../shared/planner/changes.ts")>();
  return {
    ...real,
    movesProblem: (...args: Parameters<typeof real.movesProblem>) =>
      fault.skipMoves ? null : real.movesProblem(...args),
  };
});

let db: Awaited<ReturnType<typeof createPgliteDb>>;

beforeAll(async () => {
  db = await createPgliteDb();
});

beforeEach(() => {
  fault.skipMoves = false;
  setDb(db);
  stubSignIn();
});

afterEach(() => {
  setDb(null);
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

/** A save that must answer 200; its answer. */
const saved = async (
  token: string,
  changes: Change[],
): Promise<ChangesAnswer> => {
  const response = await send(token, changes);
  const body: unknown = await response.json();
  expect(response.status, JSON.stringify(body)).toBe(200);
  return body as ChangesAnswer;
};

/** A save that must answer 409; its answer. */
const refused = async (
  token: string,
  changes: Change[],
): Promise<ConflictAnswer> => {
  const response = await send(token, changes);
  const body: unknown = await response.json();
  expect(response.status, JSON.stringify(body)).toBe(409);
  return body as ConflictAnswer;
};

const versionOf = (answer: ChangesAnswer, id: string): string => {
  const item = answer.saved.find((entry) => entry.id === id);
  if (!item?.updatedAt) throw new Error(`no version for ${id}`);
  return item.updatedAt;
};

const groupIn = (planner: Planner, id: string) =>
  planner.groups.find((item) => item.value.id === id);
const lessonIn = (planner: Planner, id: string) =>
  planner.lessons.find((item) => item.value.id === id);

/** A user with one saved group; its version. */
const withGroup = async (overrides: Partial<GroupItem> = {}) => {
  const user = await newUser();
  const item = group(overrides);
  const answer = await saved(user.token, [put("group", item)]);
  return { ...user, group: item, version: versionOf(answer, item.id) };
};

describe("C21 the caller and the state of the planner decide the answer — state transition testing", () => {
  const routes = [
    ["POST", "/api/planner/changes", { changes: [] }],
    ["PUT", "/api/planner", { revision: 0 }],
    ["DELETE", "/api/planner", undefined],
  ] as const;

  it.each(routes)("%s %s with no token → 401", async (method, path, body) => {
    expect((await call(method, path, null, body)).status).toBe(401);
  });

  it.each(routes)(
    "%s %s for a user not on the allowlist → 403",
    async (method, path, body) => {
      const token = await mint(randomUUID(), STRANGER);
      expect((await call(method, path, token, body)).status).toBe(403);
    },
  );

  it("changes before the first open → 409, and no planner is made", async () => {
    const sub = randomUUID();
    const token = await mint(sub);
    const answer = await refused(token, [put("group", group())]);
    expect(answer.conflicts).toEqual([]);
    expect(answer.error).toEqual(expect.any(String));
    expect((await countsOf(db, sub))?.["planners"]).toBe(0);
  });

  it("PUT before the first open → 409", async () => {
    const token = await mint(randomUUID());
    const response = await replace(token, {
      revision: 0,
      timeZone: "Europe/Warsaw",
      groups: [],
      lessons: [],
      settings: { defaultCurrency: "UAH" },
      template: null,
    });
    expect(response.status).toBe(409);
  });

  it("changes when the old document is not moved (moved_at empty) → 409", async () => {
    const { sub, token } = await newUser();
    await db.execute(
      sql`update planners set moved_at = null where user_id = ${sub}`,
    );
    expect((await send(token, [put("group", group())])).status).toBe(409);
  });

  it("changes and PUT when the planner is locked → 503; DELETE still works", async () => {
    const { sub, token } = await newUser();
    await db.execute(
      sql`update planners set locked = true where user_id = ${sub}`,
    );
    expect((await send(token, [put("group", group())])).status).toBe(503);
    expect(
      (
        await replace(token, {
          revision: 0,
          timeZone: "Europe/Warsaw",
          groups: [],
          lessons: [],
          settings: { defaultCurrency: "UAH" },
          template: null,
        })
      ).status,
    ).toBe(503);
    expect((await remove(token)).status).toBe(200);
    expect((await countsOf(db, sub))?.["planners"]).toBe(0);
  });
});

describe("C4 bodies the server cannot hold are a 400 — error guessing", () => {
  it.each([
    ["not JSON", "{changes:"],
    ["a group name with U+0000", null],
  ])("changes with %s → 400", async (_title, raw) => {
    const { token } = await newUser();
    const body =
      raw ??
      JSON.stringify({ changes: [put("group", group({ name: "A\u0000" }))] });
    expect(
      (await call("POST", "/api/planner/changes", token, body)).status,
    ).toBe(400);
  });

  it("a group name with a lone surrogate → 400 with the change named", async () => {
    const { token } = await newUser();
    const raw = `{"changes":[${JSON.stringify(put("group", group())).replace('"Tuesday Group"', '"Tuesday \\ud800"')}]}`;
    const response = await call("POST", "/api/planner/changes", token, raw);
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: expect.stringContaining("change 1") as unknown,
    });
  });

  it("a value nested 5,000 levels deep → 400, not a stack overflow", async () => {
    const { token } = await newUser();
    const deep = `${"[".repeat(5000)}${"]".repeat(5000)}`;
    const raw = `{"changes":[${JSON.stringify(put("group", group())).replace('"Tuesday Group"', deep)}]}`;
    const response = await call("POST", "/api/planner/changes", token, raw);
    expect(response.status).toBe(400);
  });

  it("a position of 2,147,483,648 → 400, not an integer overflow", async () => {
    const { token } = await newUser();
    expect(
      (await send(token, [put("group", group({ position: 2_147_483_648 }))]))
        .status,
    ).toBe(400);
  });

  it("a lesson on 0000-01-01 → 400, not a date error", async () => {
    const { token } = await newUser();
    const item = group();
    expect(
      (
        await send(token, [
          put("group", item),
          put("lesson", lesson(item.id, { localDate: "0000-01-01" })),
        ])
      ).status,
    ).toBe(400);
  });

  it("a request whose lessons hold one day twice → 400", async () => {
    const { token } = await newUser();
    const item = group();
    const response = await send(token, [
      put("group", item),
      put("lesson", lesson(item.id)),
      put("lesson", lesson(item.id)),
    ]);
    expect(response.status).toBe(400);
  });

  it("a lesson in a group that the same request deletes → 400", async () => {
    const { token, group: item, version } = await withGroup();
    const response = await send(token, [
      drop("group", item.id, version),
      put("lesson", lesson(item.id)),
    ]);
    expect(response.status).toBe(400);
  });

  it("a lesson that moves to another group → 400", async () => {
    const { token, group: first } = await withGroup();
    const second = group({ position: 1 });
    const item = lesson(first.id);
    const answer = await saved(token, [
      put("group", second),
      put("lesson", item),
    ]);
    const response = await send(token, [
      put(
        "lesson",
        { ...item, groupId: second.id },
        versionOf(answer, item.id),
      ),
    ]);
    expect(response.status).toBe(400);
  });
});

describe("C5 no body ever answers 500 — random testing", () => {
  it("answers 200, 400, 409 or 413 to 150 random bodies (seed fixed)", async () => {
    const { token, group: item, version } = await withGroup();
    const valid = put("group", { ...item, name: "Changed" }, version);
    const field = fc.constantFrom(
      "kind",
      "id",
      "base",
      "value",
      "name",
      "priceMinor",
      "currency",
      "participants",
      "usualTimes",
      "usualMinutes",
      "position",
      "months",
    );
    const mutated = fc
      .tuple(field, fc.jsonValue())
      .map(([key, value]): unknown => {
        const change = structuredClone(valid) as Record<string, unknown>;
        if (key in change) change[key] = value;
        else (change["value"] as Record<string, unknown>)[key] = value;
        return { changes: [change] };
      });
    const body = fc.oneof(
      fc.jsonValue(),
      fc.record({ changes: fc.array(fc.jsonValue(), { maxLength: 3 }) }),
      mutated,
    );

    await fc.assert(
      fc.asyncProperty(body, async (value) => {
        const response = await call(
          "POST",
          "/api/planner/changes",
          token,
          JSON.stringify(value),
        );
        expect([200, 400, 409, 413]).toContain(response.status);
      }),
      { seed: 84, numRuns: 150 },
    );
  });
});

describe("C6 the size limits — 2-value BVA", () => {
  it(`${String(CHANGES_MAX_ITEMS)} changes → 200; one more → 413`, async () => {
    const { token } = await newUser();
    const many = (count: number) =>
      Array.from({ length: count }, (_, index) =>
        put("group", group({ position: index })),
      );
    expect((await send(token, many(CHANGES_MAX_ITEMS))).status).toBe(200);
    expect((await send(token, many(CHANGES_MAX_ITEMS + 1))).status).toBe(413);
  });

  /** A changes body of exactly `size` bytes: one template change, padded. */
  const templateBody = (size: number, replacedRevision: number): string => {
    const shell = JSON.stringify({
      changes: [{ kind: "template", id: "template", base: null, value: "" }],
      replacedRevision,
    });
    return shell.replace(
      '"value":""',
      `"value":"${"x".repeat(size - shell.length)}"`,
    );
  };

  it(`a body of ${String(CHANGES_MAX_BYTES)} bytes → 200; one byte more → 413`, async () => {
    const { token } = await newUser();
    const { replacedRevision } = await readOpen(token);
    const exact = templateBody(CHANGES_MAX_BYTES, replacedRevision);
    expect(exact.length).toBe(CHANGES_MAX_BYTES);
    expect(
      (await call("POST", "/api/planner/changes", token, exact)).status,
    ).toBe(200);
    const over = templateBody(CHANGES_MAX_BYTES + 1, replacedRevision);
    expect(
      (await call("POST", "/api/planner/changes", token, over)).status,
    ).toBe(413);
  });

  it(`a PUT body of ${String(REPLACE_MAX_BYTES)} bytes → 200; one byte more → 413`, async () => {
    const { token } = await newUser();
    const body = (size: number): string => {
      const shell = JSON.stringify({
        revision: 0,
        timeZone: "Europe/Warsaw",
        groups: [],
        lessons: [],
        settings: { defaultCurrency: "UAH" },
        template: "",
      });
      return shell.replace(
        '"template":""',
        `"template":"${"x".repeat(size - shell.length)}"`,
      );
    };
    expect(
      (await call("PUT", "/api/planner", token, body(REPLACE_MAX_BYTES)))
        .status,
    ).toBe(200);
    expect(
      (await call("PUT", "/api/planner", token, body(REPLACE_MAX_BYTES + 1)))
        .status,
    ).toBe(413);
  });
});

describe("C7 two devices: the four cases × keep mine or use saved — decision table testing", () => {
  /** The same item changed on the other device. */
  const changedElsewhere = async () => {
    const start = await withGroup({ name: "Before" });
    const theirs = { ...start.group, name: "Theirs" };
    const other = await saved(start.token, [
      put("group", theirs, start.version),
    ]);
    const mine = { ...start.group, name: "Mine" };
    const answer = await refused(start.token, [
      put("group", mine, start.version),
    ]);
    return {
      ...start,
      theirs,
      mine,
      theirVersion: versionOf(other, theirs.id),
      answer,
    };
  };

  it("R1 changed elsewhere: the 409 names the item and holds the saved version", async () => {
    const { answer, theirs, theirVersion } = await changedElsewhere();
    expect(answer.conflicts).toEqual([
      {
        kind: "group",
        id: theirs.id,
        reason: "newer",
        current: { value: theirs, updatedAt: theirVersion },
      },
    ]);
  });

  it("R1 keep mine: sent again on the saved version, my version replaces it", async () => {
    const { token, mine, theirVersion } = await changedElsewhere();
    await saved(token, [put("group", mine, theirVersion)]);
    expect(groupIn(await readOpen(token), mine.id)?.value).toEqual(mine);
  });

  it("R2 use saved: nothing of mine was saved", async () => {
    const { token, theirs, theirVersion } = await changedElsewhere();
    expect(groupIn(await readOpen(token), theirs.id)).toEqual({
      value: theirs,
      updatedAt: theirVersion,
    });
  });

  /** The item deleted on the other device. */
  const deletedElsewhere = async () => {
    const start = await withGroup({ name: "Before" });
    await saved(start.token, [drop("group", start.group.id, start.version)]);
    const mine = { ...start.group, name: "Mine" };
    const answer = await refused(start.token, [
      put("group", mine, start.version),
    ]);
    return { ...start, mine, answer };
  };

  it("R3 deleted elsewhere: the 409 says deleted, with nothing current", async () => {
    const { answer, mine } = await deletedElsewhere();
    expect(answer.conflicts).toEqual([
      { kind: "group", id: mine.id, reason: "deleted", current: null },
    ]);
  });

  it("R3 keep mine: sent again with no base, the item is created again", async () => {
    const { token, mine } = await deletedElsewhere();
    await saved(token, [put("group", mine, null)]);
    expect(groupIn(await readOpen(token), mine.id)?.value).toEqual(mine);
  });

  it("R4 use saved: the item stays deleted", async () => {
    const { token, mine } = await deletedElsewhere();
    expect(groupIn(await readOpen(token), mine.id)).toBeUndefined();
  });

  /** A lesson for the same group and day added on the other device. */
  const dayTakenElsewhere = async () => {
    const start = await withGroup();
    const theirs = lesson(start.group.id, {
      localDate: "2027-02-02",
      chargedMonth: "2027-02",
    });
    const other = await saved(start.token, [put("lesson", theirs)]);
    const mine = lesson(start.group.id, {
      localDate: "2027-02-02",
      chargedMonth: "2027-02",
      startTime: "17:00",
      minutes: 90,
    });
    const answer = await refused(start.token, [put("lesson", mine)]);
    return {
      ...start,
      theirs,
      mine,
      theirVersion: versionOf(other, theirs.id),
      answer,
    };
  };

  it("R5 day taken elsewhere: the 409 names my lesson and holds the saved one", async () => {
    const { answer, theirs, mine, theirVersion } = await dayTakenElsewhere();
    expect(answer.conflicts).toEqual([
      {
        kind: "lesson",
        id: mine.id,
        reason: "day-taken",
        current: { value: theirs, updatedAt: theirVersion },
      },
    ]);
  });

  it("R5 keep mine: the saved lesson takes my values and keeps its id", async () => {
    const { token, theirs, mine, theirVersion } = await dayTakenElsewhere();
    const merged = { ...mine, id: theirs.id };
    await saved(token, [put("lesson", merged, theirVersion)]);
    const after = await readOpen(token);
    expect(lessonIn(after, theirs.id)?.value).toEqual(merged);
    expect(lessonIn(after, mine.id)).toBeUndefined();
  });

  it("R6 use saved: my lesson is not saved, theirs is unchanged", async () => {
    const { token, theirs, mine } = await dayTakenElsewhere();
    const after = await readOpen(token);
    expect(lessonIn(after, theirs.id)?.value).toEqual(theirs);
    expect(lessonIn(after, mine.id)).toBeUndefined();
  });

  /** The group deleted on the other device while I added a lesson to it. */
  const groupDeletedElsewhere = async () => {
    const start = await withGroup({ months: { "2027-02": 30000 } });
    await saved(start.token, [drop("group", start.group.id, start.version)]);
    const mine = lesson(start.group.id);
    const answer = await refused(start.token, [put("lesson", mine)]);
    return { ...start, mine, answer };
  };

  it("R7 group deleted elsewhere: the 409 says group-deleted for my lesson", async () => {
    const { answer, mine } = await groupDeletedElsewhere();
    expect(answer.conflicts).toEqual([
      { kind: "lesson", id: mine.id, reason: "group-deleted", current: null },
    ]);
  });

  it("R7 keep mine: the group is created again as on my screen, with my lesson", async () => {
    const { token, group: item, mine } = await groupDeletedElsewhere();
    await saved(token, [put("group", item, null), put("lesson", mine, null)]);
    const after = await readOpen(token);
    expect(groupIn(after, item.id)?.value).toEqual(item);
    expect(lessonIn(after, mine.id)?.value).toEqual(mine);
  });

  it("R8 use saved: the group and my lesson are gone", async () => {
    const { token, group: item, mine } = await groupDeletedElsewhere();
    const after = await readOpen(token);
    expect(groupIn(after, item.id)).toBeUndefined();
    expect(lessonIn(after, mine.id)).toBeUndefined();
  });

  it("a lesson of a deleted group with an old base says group-deleted, not deleted", async () => {
    const start = await withGroup();
    const item = lesson(start.group.id);
    const first = await saved(start.token, [put("lesson", item)]);
    await saved(start.token, [
      drop("group", start.group.id, start.version, [
        { id: item.id, base: versionOf(first, item.id) },
      ]),
    ]);
    const answer = await refused(start.token, [
      put("lesson", { ...item, startTime: "18:00" }, versionOf(first, item.id)),
    ]);
    expect(answer.conflicts.map((conflict) => conflict.reason)).toEqual([
      "group-deleted",
    ]);
  });

  it("a deletion of an item changed elsewhere is a conflict too", async () => {
    const start = await withGroup();
    await saved(start.token, [
      put("group", { ...start.group, name: "Theirs" }, start.version),
    ]);
    const answer = await refused(start.token, [
      drop("group", start.group.id, start.version),
    ]);
    expect(answer.conflicts.map((conflict) => conflict.reason)).toEqual([
      "newer",
    ]);
  });

  it("the time zone and the settings get newer conflicts with their saved values", async () => {
    const { token } = await newUser();
    const opened = await readOpen(token);
    await saved(token, [
      put("timeZone", "America/New_York", opened.timeZone.updatedAt),
      put("settings", { defaultCurrency: "PLN" }, null),
    ]);
    const answer = await refused(token, [
      put("timeZone", "Asia/Tokyo", opened.timeZone.updatedAt),
      put("settings", { defaultCurrency: "EUR" }, null),
    ]);
    expect(answer.conflicts).toEqual([
      expect.objectContaining({
        kind: "timeZone",
        reason: "newer",
        current: expect.objectContaining({
          value: "America/New_York",
        }) as unknown,
      }),
      expect.objectContaining({
        kind: "settings",
        reason: "newer",
        current: expect.objectContaining({
          value: { defaultCurrency: "PLN" },
        }) as unknown,
      }),
    ]);
  });
});

describe("C8 all or nothing — equivalence partitioning", () => {
  it("one conflict: the 409 lists it, and the other changes are not saved", async () => {
    const start = await withGroup();
    await saved(start.token, [
      put("group", { ...start.group, name: "Theirs" }, start.version),
    ]);
    const before = await countsOf(db, start.sub);
    const revision = await revisionOf(db, start.sub);
    const fresh = [group({ position: 1 }), group({ position: 2 })];

    const answer = await refused(start.token, [
      put("group", fresh[0]),
      put("group", { ...start.group, name: "Mine" }, start.version),
      put("group", fresh[1]),
    ]);

    expect(answer.conflicts).toHaveLength(1);
    expect(answer.revision).toBe(revision);
    expect(await countsOf(db, start.sub)).toEqual(before);
    expect(await revisionOf(db, start.sub)).toBe(revision);
  });

  it("a refusal inside the transaction (a new settings value out of limits): nothing is saved", async () => {
    const { token, sub } = await newUser();
    await saved(token, [put("settings", { defaultCurrency: "UAH" }, null)]);
    const opened = await readOpen(token);
    const before = await countsOf(db, sub);

    const response = await send(token, [
      put("group", group()),
      put(
        "settings",
        { defaultCurrency: "zł" },
        opened.settings?.updatedAt ?? null,
      ),
    ]);

    expect(response.status).toBe(400);
    expect(await countsOf(db, sub)).toEqual(before);
  });
});

describe("C9 the same change sent twice is saved once — equivalence partitioning", () => {
  /**
   * Sends `changes` twice; the second answer must equal the first, except
   * that it wrote nothing (`written`, batch 8.5).
   */
  const twice = async (token: string, sub: string, changes: Change[]) => {
    const first = await saved(token, changes);
    const counts = await countsOf(db, sub);
    const second = await saved(token, changes);
    expect(second).toEqual({ ...first, written: false });
    expect(await countsOf(db, sub)).toEqual(counts);
    expect(await revisionOf(db, sub)).toBe(first.revision);
  };

  it("a new group", async () => {
    const { token, sub } = await newUser();
    await twice(token, sub, [
      put("group", group({ months: { "2027-03": 0 } })),
    ]);
  });

  it("a changed lesson", async () => {
    const start = await withGroup();
    const item = completed(start.group.id);
    const first = await saved(start.token, [
      put("lesson", lesson(start.group.id, { id: item.id })),
    ]);
    await twice(start.token, start.sub, [
      put("lesson", item, versionOf(first, item.id)),
    ]);
  });

  it("a deleted lesson: the repeat answers it saved with no version", async () => {
    const start = await withGroup();
    const item = lesson(start.group.id);
    const first = await saved(start.token, [put("lesson", item)]);
    const deletion = [drop("lesson", item.id, versionOf(first, item.id))];
    await twice(start.token, start.sub, deletion);
    expect((await saved(start.token, deletion)).saved).toEqual([
      { kind: "lesson", id: item.id, updatedAt: null },
    ]);
  });

  it("the settings and the template", async () => {
    const { token, sub } = await newUser();
    await twice(token, sub, [
      put("settings", { defaultCurrency: "PLN" }, null),
      put("template", "Lessons: {{lessons}}", null),
    ]);
  });

  it("the time zone", async () => {
    const { token, sub } = await newUser();
    const opened = await readOpen(token);
    await twice(token, sub, [
      put("timeZone", "America/New_York", opened.timeZone.updatedAt),
    ]);
  });
});

describe("C10 a rule of the database that refuses is a 409, never a 500 — fault injection", () => {
  it("a deleted lesson that a saved lesson still moves to: 409 names the link, nothing is saved", async () => {
    const start = await withGroup();
    const target = lesson(start.group.id, {
      localDate: "2027-03-02",
      chargedMonth: "2027-03",
    });
    const first = await saved(start.token, [
      put("lesson", target),
      put(
        "lesson",
        lesson(start.group.id, {
          localDate: "2027-03-01",
          chargedMonth: "2027-03",
          status: "moved",
          movedTo: target.id,
        }),
      ),
    ]);
    const before = await countsOf(db, start.sub);
    const revision = await revisionOf(db, start.sub);
    fault.skipMoves = true;

    const answer = await refused(start.token, [
      drop("lesson", target.id, versionOf(first, target.id)),
    ]);

    expect(answer.conflicts).toEqual([]);
    expect(answer.error).toContain("lessons_moved_to_fk");
    expect(answer.revision).toBe(revision);
    expect(await countsOf(db, start.sub)).toEqual(before);
  });
});

describe("C11 the writes go in an order the database accepts — scenario-based testing", () => {
  const day = (date: string) => ({
    localDate: date,
    chargedMonth: date.slice(0, 7),
  });

  it("a move: the new lesson exists before the old one points to it", async () => {
    const start = await withGroup();
    const a = lesson(start.group.id, day("2027-04-06"));
    const first = await saved(start.token, [put("lesson", a)]);
    const b = lesson(start.group.id, day("2027-04-08"));
    await saved(start.token, [
      put(
        "lesson",
        { ...a, status: "moved", movedTo: b.id },
        versionOf(first, a.id),
      ),
      put("lesson", b),
    ]);
    const after = await readOpen(start.token);
    expect(lessonIn(after, a.id)?.value.movedTo).toBe(b.id);
  });

  it("the undo of a move: the link is cleared before the new lesson is deleted", async () => {
    const start = await withGroup();
    const a = lesson(start.group.id, day("2027-04-06"));
    const b = lesson(start.group.id, day("2027-04-08"));
    const moved = { ...a, status: "moved" as const, movedTo: b.id };
    const first = await saved(start.token, [
      put("lesson", b),
      put("lesson", moved),
    ]);
    await saved(start.token, [
      put("lesson", a, versionOf(first, a.id)),
      drop("lesson", b.id, versionOf(first, b.id)),
    ]);
    const after = await readOpen(start.token);
    expect(lessonIn(after, a.id)?.value).toEqual(a);
    expect(lessonIn(after, b.id)).toBeUndefined();
  });

  it("a moved lesson moved again: new target first, old target deleted last", async () => {
    const start = await withGroup();
    const a = lesson(start.group.id, day("2027-04-06"));
    const b = lesson(start.group.id, day("2027-04-08"));
    const first = await saved(start.token, [
      put("lesson", b),
      put("lesson", { ...a, status: "moved", movedTo: b.id }),
    ]);
    const c = lesson(start.group.id, day("2027-04-09"));
    await saved(start.token, [
      put("lesson", c),
      put(
        "lesson",
        { ...a, status: "moved", movedTo: c.id },
        versionOf(first, a.id),
      ),
      drop("lesson", b.id, versionOf(first, b.id)),
    ]);
    const after = await readOpen(start.token);
    expect(lessonIn(after, a.id)?.value.movedTo).toBe(c.id);
    expect(lessonIn(after, b.id)).toBeUndefined();
  });

  it("a cancelled lesson frees its day for a new lesson in the same request", async () => {
    const start = await withGroup();
    const a = lesson(start.group.id, day("2027-04-13"));
    const first = await saved(start.token, [put("lesson", a)]);
    const c = lesson(start.group.id, day("2027-04-13"));
    await saved(start.token, [
      put("lesson", c),
      put("lesson", { ...a, status: "cancelled" }, versionOf(first, a.id)),
    ]);
    expect(lessonIn(await readOpen(start.token), c.id)).toBeDefined();
  });

  it("a deleted lesson frees its day for a new lesson in the same request", async () => {
    const start = await withGroup();
    const a = lesson(start.group.id, day("2027-04-13"));
    const first = await saved(start.token, [put("lesson", a)]);
    const c = lesson(start.group.id, day("2027-04-13"));
    await saved(start.token, [
      put("lesson", c),
      drop("lesson", a.id, versionOf(first, a.id)),
    ]);
    const after = await readOpen(start.token);
    expect(lessonIn(after, c.id)).toBeDefined();
    expect(lessonIn(after, a.id)).toBeUndefined();
  });

  it("a moved lesson frees its day for a new lesson in the same request", async () => {
    const start = await withGroup();
    const a = lesson(start.group.id, day("2027-04-13"));
    const first = await saved(start.token, [put("lesson", a)]);
    const b = lesson(start.group.id, day("2027-04-15"));
    const c = lesson(start.group.id, day("2027-04-13"));
    await saved(start.token, [
      put("lesson", c),
      put("lesson", b),
      put(
        "lesson",
        { ...a, status: "moved", movedTo: b.id },
        versionOf(first, a.id),
      ),
    ]);
    const after = await readOpen(start.token);
    expect(lessonIn(after, c.id)).toBeDefined();
    expect(lessonIn(after, a.id)?.value.status).toBe("moved");
  });

  it("two moves in one request, each into the day the other leaves", async () => {
    const start = await withGroup();
    const x = lesson(start.group.id, day("2027-03-02"));
    const a = lesson(start.group.id, day("2027-03-01"));
    const first = await saved(start.token, [
      put("lesson", x),
      put("lesson", a),
    ]);
    // X moves from the 2nd to the 3rd; A moves from the 1st into the 2nd.
    const xTarget = lesson(start.group.id, day("2027-03-03"));
    const aTarget = lesson(start.group.id, day("2027-03-02"));
    await saved(start.token, [
      put(
        "lesson",
        { ...x, status: "moved", movedTo: xTarget.id },
        versionOf(first, x.id),
      ),
      put("lesson", xTarget),
      put(
        "lesson",
        { ...a, status: "moved", movedTo: aTarget.id },
        versionOf(first, a.id),
      ),
      put("lesson", aTarget),
    ]);
    const after = await readOpen(start.token);
    expect(lessonIn(after, aTarget.id)?.value.localDate).toBe("2027-03-02");
  });

  it("the undo of a move and a new move into the same day", async () => {
    const start = await withGroup();
    const y = lesson(start.group.id, day("2027-04-09"));
    const x = lesson(start.group.id, {
      ...day("2027-04-06"),
      status: "moved",
      movedTo: y.id,
    });
    const first = await saved(start.token, [
      put("lesson", y),
      put("lesson", x),
    ]);
    const z = lesson(start.group.id, {
      ...day("2027-04-09"),
      startTime: "18:00",
    });
    await saved(start.token, [
      drop("lesson", y.id, versionOf(first, y.id)),
      put("lesson", z),
      put("lesson", { ...x, movedTo: z.id }, versionOf(first, x.id)),
    ]);
    const after = await readOpen(start.token);
    expect(lessonIn(after, x.id)?.value.movedTo).toBe(z.id);
    expect(lessonIn(after, y.id)).toBeUndefined();
  });

  it("the undo of a move and the undo of a cancel on the new lesson's day", async () => {
    const start = await withGroup();
    const y = lesson(start.group.id, day("2027-04-09"));
    const x = lesson(start.group.id, {
      ...day("2027-04-06"),
      status: "moved",
      movedTo: y.id,
    });
    const c = lesson(start.group.id, {
      ...day("2027-04-09"),
      status: "cancelled",
    });
    const first = await saved(start.token, [
      put("lesson", y),
      put("lesson", x),
      put("lesson", c),
    ]);
    await saved(start.token, [
      put(
        "lesson",
        { ...x, status: "planned", movedTo: null },
        versionOf(first, x.id),
      ),
      drop("lesson", y.id, versionOf(first, y.id)),
      put("lesson", { ...c, status: "planned" }, versionOf(first, c.id)),
    ]);
    const after = await readOpen(start.token);
    expect(lessonIn(after, c.id)?.value.status).toBe("planned");
    expect(lessonIn(after, y.id)).toBeUndefined();
  });

  it("two active lessons that trade days", async () => {
    const start = await withGroup();
    const a = lesson(start.group.id, day("2027-04-13"));
    const b = lesson(start.group.id, day("2027-04-14"));
    const first = await saved(start.token, [
      put("lesson", a),
      put("lesson", b),
    ]);
    await saved(start.token, [
      put("lesson", { ...a, ...day("2027-04-14") }, versionOf(first, a.id)),
      put("lesson", { ...b, ...day("2027-04-13") }, versionOf(first, b.id)),
    ]);
    const after = await readOpen(start.token);
    expect(lessonIn(after, a.id)?.value.localDate).toBe("2027-04-14");
  });
});

describe("C12 deleting a group deletes its lessons and month prices — equivalence partitioning", () => {
  it("one request deletes the group, its month prices and its lessons, a moved one included", async () => {
    const start = await withGroup({
      months: { "2027-05": 30000, "2027-06": 31000 },
    });
    const a = lesson(start.group.id, {
      localDate: "2027-05-04",
      chargedMonth: "2027-05",
    });
    const b = lesson(start.group.id, {
      localDate: "2027-05-06",
      chargedMonth: "2027-05",
    });
    const c = completed(start.group.id, {
      localDate: "2027-05-11",
      chargedMonth: "2027-05",
    });
    const first = await saved(start.token, [
      put("lesson", b),
      put("lesson", { ...a, status: "moved", movedTo: b.id }),
      put("lesson", c),
    ]);

    const answer = await saved(start.token, [
      drop(
        "group",
        start.group.id,
        start.version,
        [a, b, c].map((item) => ({
          id: item.id,
          base: versionOf(first, item.id),
        })),
      ),
    ]);

    expect(answer.saved).toEqual([
      { kind: "group", id: start.group.id, updatedAt: null },
    ]);
    const counts = await countsOf(db, start.sub);
    expect([
      counts?.["groups"],
      counts?.["months"],
      counts?.["lessons"],
    ]).toEqual([0, 0, 0]);
  });
});

/**
 * Batch 8.5, test condition C2: the fifth case of "Two devices", decided by
 * the owner on 2026-12-19 ("Make it a conflict"). A group deletion lists the
 * lessons it knows with their versions; a stored lesson that is not in the
 * list, or is there with another version, makes the deletion a conflict.
 */
describe("8.5 C2 a group deletion meets lessons it did not know — decision table testing", () => {
  /** A group with one saved lesson; what the deleting device knows. */
  const withLesson = async (groupOverrides: Partial<GroupItem> = {}) => {
    const start = await withGroup(groupOverrides);
    const known = lesson(start.group.id, { localDate: "2027-03-02" });
    const first = await saved(start.token, [put("lesson", known)]);
    return {
      ...start,
      known,
      knownList: [{ id: known.id, base: versionOf(first, known.id) }],
    };
  };

  /** The other device adds a lesson; the older screen deletes the group. */
  const addedElsewhere = async () => {
    const start = await withLesson();
    const added = lesson(start.group.id, { localDate: "2027-03-09" });
    const other = await saved(start.token, [put("lesson", added)]);
    const revision = await revisionOf(db, start.sub);
    const answer = await refused(start.token, [
      drop("group", start.group.id, start.version, start.knownList),
    ]);
    return {
      ...start,
      added,
      addedVersion: versionOf(other, added.id),
      revision,
      answer,
    };
  };

  it("R1 every stored lesson known at its version: the group and its lessons are deleted", async () => {
    const start = await withLesson();
    await saved(start.token, [
      drop("group", start.group.id, start.version, start.knownList),
    ]);
    const after = await readOpen(start.token);
    expect(groupIn(after, start.group.id)).toBeUndefined();
    expect(lessonIn(after, start.known.id)).toBeUndefined();
  });

  it("R2 a lesson added elsewhere: 409 lessons-changed with the group and every stored lesson", async () => {
    const {
      answer,
      group: item,
      version,
      known,
      knownList,
      added,
      addedVersion,
    } = await addedElsewhere();
    expect(answer.conflicts).toEqual([
      {
        kind: "group",
        id: item.id,
        reason: "lessons-changed",
        current: { value: item, updatedAt: version },
        lessons: expect.arrayContaining([
          { value: known, updatedAt: knownList[0]?.base },
          { value: added, updatedAt: addedVersion },
        ]) as unknown,
      },
    ]);
    const [conflict] = answer.conflicts;
    expect(
      conflict && "lessons" in conflict ? conflict.lessons : [],
    ).toHaveLength(2);
  });

  it("R2 nothing is deleted, and the revision does not rise", async () => {
    const {
      token,
      sub,
      group: item,
      known,
      added,
      revision,
    } = await addedElsewhere();
    const after = await readOpen(token);
    expect(groupIn(after, item.id)?.value).toEqual(item);
    expect(lessonIn(after, known.id)?.value).toEqual(known);
    expect(lessonIn(after, added.id)?.value).toEqual(added);
    expect(await revisionOf(db, sub)).toBe(revision);
  });

  it("R3 keep mine: sent again with the stored versions, the group goes with every lesson", async () => {
    const { token, sub, answer, group: item } = await addedElsewhere();
    const [conflict] = answer.conflicts;
    if (!conflict || conflict.reason !== "lessons-changed") {
      throw new Error("expected a lessons-changed conflict");
    }
    await saved(token, [
      drop(
        "group",
        item.id,
        conflict.current.updatedAt,
        conflict.lessons.map((entry) => ({
          id: entry.value.id,
          base: entry.updatedAt,
        })),
      ),
    ]);
    const counts = await countsOf(db, sub);
    expect([counts?.["groups"], counts?.["lessons"]]).toEqual([0, 0]);
  });

  it("R4 use saved: nothing is sent, and the group stays with the new lesson", async () => {
    const { token, group: item, added } = await addedElsewhere();
    const after = await readOpen(token);
    expect(groupIn(after, item.id)).toBeDefined();
    expect(lessonIn(after, added.id)?.value).toEqual(added);
  });

  it("R5 a known lesson changed elsewhere (completed) counts like an added one", async () => {
    const start = await withLesson();
    await saved(start.token, [
      put(
        "lesson",
        completed(start.group.id, {
          id: start.known.id,
          localDate: start.known.localDate,
          chargedMonth: start.known.chargedMonth,
        }),
        start.knownList[0]?.base ?? null,
      ),
    ]);
    const answer = await refused(start.token, [
      drop("group", start.group.id, start.version, start.knownList),
    ]);
    expect(answer.conflicts.map((conflict) => conflict.reason)).toEqual([
      "lessons-changed",
    ]);
  });

  it("R6 a known lesson deleted elsewhere is not a conflict: both want it gone", async () => {
    const start = await withLesson();
    await saved(start.token, [
      drop("lesson", start.known.id, start.knownList[0]?.base ?? null),
    ]);
    await saved(start.token, [
      drop("group", start.group.id, start.version, start.knownList),
    ]);
    const after = await readOpen(start.token);
    expect(groupIn(after, start.group.id)).toBeUndefined();
  });

  it("R7 the group renamed and a lesson added elsewhere: one conflict, lessons-changed, with the new name", async () => {
    const start = await withLesson({ name: "Before" });
    const renamed = { ...start.group, name: "Theirs" };
    await saved(start.token, [
      put("group", renamed, start.version),
      put("lesson", lesson(start.group.id, { localDate: "2027-03-16" })),
    ]);
    const answer = await refused(start.token, [
      drop("group", start.group.id, start.version, start.knownList),
    ]);
    expect(answer.conflicts).toEqual([
      expect.objectContaining({
        reason: "lessons-changed",
        current: expect.objectContaining({ value: renamed }) as unknown,
      }),
    ]);
  });

  it("R8 the group renamed elsewhere, every lesson known: newer, as in 8.4", async () => {
    const start = await withLesson();
    await saved(start.token, [
      put("group", { ...start.group, name: "Theirs" }, start.version),
    ]);
    const answer = await refused(start.token, [
      drop("group", start.group.id, start.version, start.knownList),
    ]);
    expect(answer.conflicts.map((conflict) => conflict.reason)).toEqual([
      "newer",
    ]);
  });

  it("R9 a deletion of a group that is already gone is saved, whatever it lists", async () => {
    const start = await withLesson();
    await saved(start.token, [
      drop("group", start.group.id, start.version, start.knownList),
    ]);
    const answer = await saved(start.token, [
      drop("group", start.group.id, start.version, [
        { id: randomUUID(), base: start.version },
      ]),
    ]);
    expect(answer.saved).toEqual([
      { kind: "group", id: start.group.id, updatedAt: null },
    ]);
  });
});

/**
 * Batch 8.5, final review finding 4: the answer says whether the request
 * wrote anything, so the browser can tell its own save from another
 * device's.
 */
describe("8.5 C15 the answer says whether the request wrote — equivalence partitioning", () => {
  it("a request that writes: written, and the revision rises by one", async () => {
    const { token, sub } = await newUser();
    const before = await revisionOf(db, sub);
    const answer = await saved(token, [put("group", group())]);
    expect([answer.written, answer.revision]).toEqual([true, before + 1]);
  });

  it("the same request again: not written, and the revision stays", async () => {
    const { token } = await newUser();
    const item = group();
    const first = await saved(token, [put("group", item)]);
    const again = await saved(token, [put("group", item)]);
    expect([again.written, again.revision]).toEqual([false, first.revision]);
  });

  it("a deletion of an item that is already gone: not written", async () => {
    const { token } = await newUser();
    const answer = await saved(token, [drop("lesson", randomUUID(), null)]);
    expect(answer.written).toBe(false);
  });
});

describe("C14 versions and the revision move forward — state transition testing", () => {
  it("an update gets a later version, and each save that writes raises the revision by one", async () => {
    const start = await withGroup();
    const revision = await revisionOf(db, start.sub);
    const answer = await saved(start.token, [
      put("group", { ...start.group, name: "Later" }, start.version),
    ]);
    expect(versionOf(answer, start.group.id) > start.version).toBe(true);
    expect(answer.revision).toBe(revision + 1);
    expect(await revisionOf(db, start.sub)).toBe(revision + 1);
  });

  it("a request that writes nothing does not raise the revision", async () => {
    const { token, sub } = await newUser();
    const revision = await revisionOf(db, sub);
    expect((await saved(token, [])).revision).toBe(revision);
  });

  it("a version from a clock ahead of this one still moves forward", async () => {
    // A transaction that waited for the lock, or another server's clock, may
    // have written a later stamp than the clock reads now.
    const start = await withGroup();
    await db.execute(
      sql`update groups set updated_at = updated_at + interval '1 hour'
          where user_id = ${start.sub} and id = ${start.group.id}`,
    );
    const ahead = groupIn(
      await readOpen(start.token),
      start.group.id,
    )?.updatedAt;
    if (ahead === undefined) throw new Error("the group is gone");
    const answer = await saved(start.token, [
      put("group", { ...start.group, name: "After" }, ahead),
    ]);
    expect(versionOf(answer, start.group.id) > ahead).toBe(true);
  });

  it("raising the revision does not change the version of the time zone", async () => {
    const { token } = await newUser();
    const before = await readOpen(token);
    await saved(token, [put("group", group())]);
    const after = await readOpen(token);
    expect(after.timeZone).toEqual(before.timeZone);
    expect(after.revision).toBe(before.revision + 1);
  });
});

describe("C18 user B can never read or change user A's rows — equivalence partitioning", () => {
  /** User A with a group of two lessons, one moved to the other; and user B. */
  const twoUsers = async () => {
    const a = await withGroup({
      name: "A's group",
      months: { "2027-07": 40000 },
    });
    const target = lesson(a.group.id, {
      localDate: "2027-07-08",
      chargedMonth: "2027-07",
    });
    const moved = lesson(a.group.id, {
      localDate: "2027-07-06",
      chargedMonth: "2027-07",
      status: "moved",
      movedTo: target.id,
    });
    const answer = await saved(a.token, [
      put("lesson", target),
      put("lesson", moved),
    ]);
    const b = await newUser();
    const before = await readOpen(a.token);
    return { a, b, target, moved, answer, before };
  };

  /** A's planner is exactly as before, and B's answer holds nothing of A's. */
  const untouched = async (
    a: { token: string },
    before: Planner,
    answer: unknown,
  ) => {
    expect(await readOpen(a.token)).toEqual(before);
    const text = JSON.stringify(answer);
    expect(text).not.toContain("A's group");
    expect(text).not.toContain("40000");
  };

  it("B changes A's group, naming A's version: 409 deleted with nothing current", async () => {
    const { a, b, before } = await twoUsers();
    const answer = await refused(b.token, [
      put("group", { ...a.group, name: "B's" }, a.version),
    ]);
    expect(answer.conflicts).toEqual([
      { kind: "group", id: a.group.id, reason: "deleted", current: null },
    ]);
    await untouched(a, before, answer);
  });

  it("B deletes A's lesson: saved as already gone, and A's lesson stays", async () => {
    const { a, b, target, answer: first, before } = await twoUsers();
    const answer = await saved(b.token, [
      drop("lesson", target.id, versionOf(first, target.id)),
    ]);
    expect(answer.saved).toEqual([
      { kind: "lesson", id: target.id, updatedAt: null },
    ]);
    await untouched(a, before, answer);
  });

  it("B adds a lesson to A's group: 409 group-deleted", async () => {
    const { a, b, before } = await twoUsers();
    const answer = await refused(b.token, [put("lesson", lesson(a.group.id))]);
    expect(answer.conflicts.map((conflict) => conflict.reason)).toEqual([
      "group-deleted",
    ]);
    await untouched(a, before, answer);
  });

  it("B moves a lesson to A's lesson: 400", async () => {
    const { a, b, target, before } = await twoUsers();
    const own = group();
    const response = await send(b.token, [
      put("group", own),
      put("lesson", lesson(own.id, { status: "moved", movedTo: target.id })),
    ]);
    expect(response.status).toBe(400);
    await untouched(a, before, await response.json());
  });

  it("B creates a group with A's group id: B gets its own row, A's is unchanged", async () => {
    const { a, b, before } = await twoUsers();
    const answer = await saved(b.token, [
      put("group", { ...a.group, name: "B's" }),
    ]);
    expect(groupIn(await readOpen(b.token), a.group.id)?.value.name).toBe(
      "B's",
    );
    await untouched(a, before, answer);
  });

  it("B replaces and deletes its planner: A's rows stay", async () => {
    const { a, b, before } = await twoUsers();
    const response = await replace(b.token, {
      revision: (await readOpen(b.token)).revision,
      timeZone: "Europe/Warsaw",
      groups: [],
      lessons: [],
      settings: { defaultCurrency: "UAH" },
      template: null,
    });
    expect(response.status).toBe(200);
    await untouched(a, before, await response.json());
    const deleted = await remove(b.token);
    expect(deleted.status).toBe(200);
    await untouched(a, before, await deleted.json());
  });
});

describe("C19 PUT replaces everything, or nothing with an old revision — state transition testing", () => {
  const body = (
    revision: number,
    groups: GroupItem[],
    lessons: LessonItem[],
  ) => ({
    revision,
    timeZone: "America/New_York",
    groups,
    lessons,
    settings: { defaultCurrency: "PLN" },
    template: "Hello {{lessons}}",
  });

  it("the right revision: every item is replaced with a new version, the old rows go to history", async () => {
    const start = await withGroup({ months: { "2027-08": 1000 } });
    await saved(start.token, [put("lesson", lesson(start.group.id))]);
    const before = await readOpen(start.token);
    const historyBefore = Number((await countsOf(db, start.sub))?.["history"]);
    const fresh = group({
      name: "Fresh",
      position: 1,
      months: { "2027-09": 2000 },
    });
    const freshLessons = [
      completed(fresh.id, { localDate: "2027-09-07", chargedMonth: "2027-09" }),
      lesson(fresh.id, { localDate: "2027-09-14", chargedMonth: "2027-09" }),
    ];
    const kept = { ...start.group, name: "Kept" };

    const response = await replace(
      start.token,
      body(before.revision, [kept, fresh], freshLessons),
    );
    expect(response.status).toBe(200);
    const answer = (await response.json()) as Planner;

    expect(answer.revision).toBe(before.revision + 1);
    expect(answer.groups.map((item) => item.value)).toEqual([kept, fresh]);
    expect(answer.lessons.map((item) => item.value)).toEqual(freshLessons);
    expect(answer.timeZone.value).toBe("America/New_York");
    expect(answer.settings?.value).toEqual({ defaultCurrency: "PLN" });
    expect(answer.template?.value).toBe("Hello {{lessons}}");
    expect(groupIn(answer, kept.id)?.updatedAt).not.toBe(start.version);
    expect(answer).toEqual(await readOpen(start.token));
    // The old group (with its months) and the old lesson, and the time zone.
    const history = Number((await countsOf(db, start.sub))?.["history"]);
    expect(history - historyBefore).toBe(3);
  });

  it("Clear All: an empty body leaves no group and no lesson", async () => {
    const start = await withGroup();
    const before = await readOpen(start.token);
    const response = await replace(start.token, body(before.revision, [], []));
    expect(response.status).toBe(200);
    const counts = await countsOf(db, start.sub);
    expect([counts?.["groups"], counts?.["lessons"]]).toEqual([0, 0]);
  });

  it("an old revision: 409, and nothing is replaced", async () => {
    const start = await withGroup();
    const before = await readOpen(start.token);
    await saved(start.token, [put("group", group({ position: 1 }))]);
    const after = await readOpen(start.token);

    const response = await replace(start.token, body(before.revision, [], []));

    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({
      revision: after.revision,
      conflicts: [],
      error: expect.any(String) as unknown,
    });
    expect(await readOpen(start.token)).toEqual(after);
  });

  it("a body that contradicts itself: 400, and nothing is replaced", async () => {
    const start = await withGroup();
    const before = await readOpen(start.token);
    const response = await replace(
      start.token,
      body(before.revision, [], [lesson(randomUUID())]),
    );
    expect(response.status).toBe(400);
    expect(await readOpen(start.token)).toEqual(before);
  });

  it("new settings out of limits: 400, and nothing is replaced", async () => {
    const start = await withGroup();
    const before = await readOpen(start.token);
    const response = await replace(start.token, {
      ...body(before.revision, [], []),
      settings: { defaultCurrency: "zł" },
    });
    expect(response.status).toBe(400);
    expect(await readOpen(start.token)).toEqual(before);
  });
});

describe("C20 DELETE removes everything, and open then starts empty — state transition testing", () => {
  it("deletes every row of the caller in the seven tables, and the old document does not come back", async () => {
    const sub = randomUUID();
    const token = await mint(sub);
    await db.execute(
      sql`insert into documents (user_id, key, body, schema_version, updated_at)
          values (${sub}, 'data', ${JSON.stringify([{ name: "Old", price: 10, currency: "UAH", dates: ["2027-01-05"] }])}::jsonb, 1, now()),
                 (${sub}, 'settings', '{"defaultCurrency":"UAH"}'::jsonb, 1, now())`,
    );
    const opened = await readOpen(token);
    const [moved] = opened.groups;
    if (!moved) throw new Error("the move made no group");
    await saved(token, [
      put("group", { ...moved.value, name: "Renamed" }, moved.updatedAt),
      put(
        "settings",
        { defaultCurrency: "PLN" },
        opened.settings?.updatedAt ?? null,
      ),
    ]);

    const response = await remove(token);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      deleted: {
        history: 1,
        lessons: 1,
        months: 0,
        groups: 1,
        planners: 1,
        versions: 1,
        documents: 2,
      },
    });
    expect(await countsOf(db, sub)).toEqual({
      planners: 0,
      groups: 0,
      months: 0,
      lessons: 0,
      history: 0,
      documents: 0,
      versions: 0,
    });
    const reopened = await readOpen(token);
    expect(reopened.groups).toEqual([]);
    expect(reopened.lessons).toEqual([]);
    expect(reopened.settings).toBeNull();
  });

  it("with nothing to delete: 200 with zero counts", async () => {
    const token = await mint(randomUUID());
    const response = await remove(token);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      deleted: {
        history: 0,
        lessons: 0,
        months: 0,
        groups: 0,
        planners: 0,
        versions: 0,
        documents: 0,
      },
    });
  });
});

describe("C22 every route takes the planner row lock first — checklist-based testing (white-box)", () => {
  const dialect = new PgDialect();

  /** The same database, recording the text of each statement run in a transaction. */
  const recording = (log: string[]): Db => ({
    execute: (query) => db.execute(query),
    transaction: (run) =>
      db.transaction((tx) =>
        run({
          execute: (query) => {
            log.push(dialect.sqlToQuery(query).sql.replace(/\s+/g, " "));
            return (tx as DbExecutor).execute(query);
          },
        }),
      ),
  });

  const FIRST = /^select .* from planners where user_id = \$1 for update$/;
  const MAKES_ROW =
    /^insert into planners .* on conflict \(user_id\) do nothing/;

  it.each([
    ["changes", (token: string) => send(token, [put("group", group())])],
    [
      "PUT",
      (token: string, revision: number) =>
        replace(token, {
          revision,
          timeZone: "Europe/Warsaw",
          groups: [],
          lessons: [],
          settings: { defaultCurrency: "UAH" },
          template: null,
        }),
    ],
    ["DELETE", (token: string) => remove(token)],
  ])(
    "%s: the first statement is select … from planners … for update",
    async (_title, request) => {
      const { token } = await newUser();
      const { revision } = await readOpen(token);
      const log: string[] = [];
      setDb(recording(log));
      const response = await request(token, revision);
      expect(response.status).toBe(200);
      // DELETE may first make the row, so that it has one to lock.
      const first = log.find((text) => !MAKES_ROW.test(text));
      expect(first).toMatch(FIRST);
      expect(log.indexOf(first ?? "")).toBeLessThanOrEqual(1);
    },
  );

  it("DELETE for an account that never opened: makes the row, locks it, and deletes it", async () => {
    const token = await mint(randomUUID());
    const log: string[] = [];
    setDb(recording(log));
    const response = await remove(token);
    expect(response.status).toBe(200);
    expect(log[0]).toMatch(MAKES_ROW);
    expect(log[1]).toMatch(FIRST);
    expect(await response.json()).toEqual({
      deleted: expect.objectContaining({ planners: 0 }) as unknown,
    });
  });
});

describe("C25 a move points to one lesson of the same group (DEF-046) — equivalence partitioning", () => {
  it("a move to a lesson of another group → 400", async () => {
    const start = await withGroup();
    const other = group({ position: 1 });
    const there = lesson(other.id);
    await saved(start.token, [put("group", other), put("lesson", there)]);
    const response = await send(start.token, [
      put(
        "lesson",
        lesson(start.group.id, { status: "moved", movedTo: there.id }),
      ),
    ]);
    expect(response.status).toBe(400);
  });

  it("two lessons of one request moved to one lesson → 400", async () => {
    const start = await withGroup();
    const target = lesson(start.group.id, {
      localDate: "2027-10-05",
      chargedMonth: "2027-10",
    });
    const response = await send(start.token, [
      put("lesson", target),
      put(
        "lesson",
        lesson(start.group.id, {
          localDate: "2027-10-01",
          chargedMonth: "2027-10",
          status: "moved",
          movedTo: target.id,
        }),
      ),
      put(
        "lesson",
        lesson(start.group.id, {
          localDate: "2027-10-02",
          chargedMonth: "2027-10",
          status: "moved",
          movedTo: target.id,
        }),
      ),
    ]);
    expect(response.status).toBe(400);
  });

  it("a move to a lesson that a saved lesson already moved to → 400", async () => {
    const start = await withGroup();
    const target = lesson(start.group.id, {
      localDate: "2027-10-05",
      chargedMonth: "2027-10",
    });
    await saved(start.token, [
      put("lesson", target),
      put(
        "lesson",
        lesson(start.group.id, {
          localDate: "2027-10-01",
          chargedMonth: "2027-10",
          status: "moved",
          movedTo: target.id,
        }),
      ),
    ]);
    const response = await send(start.token, [
      put(
        "lesson",
        lesson(start.group.id, {
          localDate: "2027-10-02",
          chargedMonth: "2027-10",
          status: "moved",
          movedTo: target.id,
        }),
      ),
    ]);
    expect(response.status).toBe(400);
  });
});

describe("10.2 C12 the defaults for new groups on the server — equivalence partitioning", () => {
  const defaults = {
    defaultCurrency: "PLN",
    defaultPriceMinor: 4550,
    defaultMinutes: 120,
  };

  it("a save keeps the price and the length, and the next open gives them back", async () => {
    const { token } = await newUser();
    await saved(token, [put("settings", defaults, null)]);
    expect((await readOpen(token)).settings?.value).toEqual(defaults);
  });

  it("a replacement keeps them too", async () => {
    const { token } = await newUser();
    const { revision } = await readOpen(token);
    const response = await replace(token, {
      revision,
      timeZone: "Europe/Warsaw",
      groups: [],
      lessons: [],
      settings: defaults,
      template: null,
    });
    expect(response.status).toBe(200);
    expect((await readOpen(token)).settings?.value).toEqual(defaults);
  });
});

/**
 * Batch 8.11, C18. Written before the fields of the cancel rule, as a
 * characterization test: a planner in which nothing was called off must look
 * the same in every answer, or an open tab and a backup file of before would
 * see a field that they do not know.
 */
describe("8.11 C18 a planner in which nothing was called off looks as before — regression testing, equivalence partitioning on the states of before", () => {
  const G = "00000000-0000-4000-8000-0000000000a1";
  const id = (n: number): string =>
    `00000000-0000-4000-8000-0000000000b${String(n)}`;
  const closed = {
    closedAt: "2027-01-12T18:00:00.000Z",
    earned: { priceMinor: 25000, participants: 4, currency: "UAH" },
  };
  const day = (n: number) => `2027-01-0${String(n)}`;
  const LESSONS = [
    lesson(G, { id: id(1), localDate: day(1) }),
    completed(G, { id: id(2), localDate: day(2), startTime: "17:00" }),
    lesson(G, { id: id(3), localDate: day(3), status: "cancelled" }),
    lesson(G, {
      id: id(4),
      localDate: day(4),
      status: "cancelled",
      stillPaid: true,
      ...closed,
    }),
    lesson(G, { id: id(5), localDate: day(5), status: "postponed" }),
    lesson(G, {
      id: id(6),
      localDate: day(6),
      status: "moved",
      movedTo: id(1),
    }),
  ];
  /** The lessons of an answer as the server of batch 10.4 wrote them. */
  const text = (n: number, rest: string): string =>
    `{"id":"${id(n)}","groupId":"${G}","localDate":"${day(n)}",${rest}}`;
  const COMMON = '"minutes":60,"timeZone":"Europe/Warsaw"';
  const CLOSED =
    '"closedAt":"2027-01-12T18:00:00.000Z","earned":{"priceMinor":25000,"participants":4,"currency":"UAH"}';
  const open = (status: string, movedTo = "null") =>
    `"startTime":null,${COMMON},"status":"${status}","movedTo":${movedTo},"chargedMonth":"2027-01","stillPaid":false,"closedAt":null,"earned":null`;
  const AS_BEFORE = [
    text(1, open("planned")),
    text(
      2,
      `"startTime":"17:00",${COMMON},"status":"completed","movedTo":null,"chargedMonth":"2027-01","stillPaid":false,${CLOSED}`,
    ),
    text(3, open("cancelled")),
    text(
      4,
      `"startTime":null,${COMMON},"status":"cancelled","movedTo":null,"chargedMonth":"2027-01","stillPaid":true,${CLOSED}`,
    ),
    text(5, open("postponed")),
    text(6, open("moved", `"${id(1)}"`)),
  ];
  const textOf = (planner: Planner): string[] =>
    planner.lessons.map((item) => JSON.stringify(item.value));

  it("the answer of `open` and of a replacement: the same text for each lesson", async () => {
    const { token } = await newUser();
    await saved(token, [
      put("group", group({ id: G })),
      ...LESSONS.map((item) => put("lesson", item)),
    ]);
    const opened = await readOpen(token);
    expect(textOf(opened)).toEqual(AS_BEFORE);

    const response = await replace(token, {
      revision: opened.revision,
      timeZone: "Europe/Warsaw",
      groups: [group({ id: G })],
      lessons: LESSONS,
      settings: { defaultCurrency: "UAH" },
      template: null,
    });
    expect(response.status).toBe(200);
    expect(textOf((await response.json()) as Planner)).toEqual(AS_BEFORE);
  });
});
