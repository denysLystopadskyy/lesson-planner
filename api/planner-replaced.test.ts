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
import type { ConflictAnswer } from "../shared/planner/changes.ts";
import type { Planner } from "../shared/planner/types.ts";

import {
  call,
  drop,
  group,
  lesson,
  newUser,
  put,
  readOpen,
  remove,
  replace,
  stubSignIn,
} from "./planner-harness.ts";

/**
 * DEF-059 (batch 8.6c): the server knows that the whole planner was replaced
 * (`planners.replaced_revision`), and refuses the changes of a device that
 * still holds the planner from before.
 *
 * Component integration tests on PGlite with the real migrations. The body
 * of a changes request is written by hand, so that a test names exactly what
 * a device sends; the browser modules against the same server are in
 * `planner-replace-conflict.test.ts`.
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

/** The value `open` answers: the last replacement the server knows. */
const replacedOf = (planner: Planner): unknown =>
  (planner as { replacedRevision?: unknown }).replacedRevision;

/** A changes request as a device sends it; `known` absent: an older tab. */
const change = (token: string, changes: unknown[], known?: number) =>
  call("POST", "/api/planner/changes", token, {
    changes,
    ...(known === undefined ? {} : { replacedRevision: known }),
  });

/** Replaces the planner with one new group, on the stored revision. */
const importOne = async (token: string, name = "From The File") => {
  const { revision } = await readOpen(token);
  const response = await replace(token, {
    revision,
    timeZone: "Europe/Warsaw",
    groups: [group({ name })],
    lessons: [],
    settings: { defaultCurrency: "UAH" },
    template: null,
  });
  expect(response.status).toBe(200);
  return (await response.json()) as Planner;
};

/** The value a planner of batch 8.3 to 8.6b gets from the migration. */
const asMigrated = (sub: string) =>
  db.execute(
    sql`update planners set replaced_revision = 0 where user_id = ${sub}`,
  );

describe("C5 the number of the last replacement — state transition testing", () => {
  it("a new planner starts at a number of its own, with room to count", async () => {
    const starts = [];
    for (let i = 0; i < 5; i += 1) {
      const { token } = await newUser();
      starts.push(replacedOf(await readOpen(token)));
    }

    for (const start of starts) {
      expect(start).toBeGreaterThanOrEqual(1);
      expect(start).toBeLessThanOrEqual(2 ** 30 + 1); // the move adds one
    }
    expect(new Set(starts).size).toBe(starts.length);
  });

  it("open gives the same number every time", async () => {
    const { token } = await newUser();
    const first = replacedOf(await readOpen(token));

    expect(first).toEqual(expect.any(Number));
    expect(replacedOf(await readOpen(token))).toBe(first);
  });

  it("each replacement adds one: an import, its Undo, and Clear All", async () => {
    const { token } = await newUser();
    const start = replacedOf(await readOpen(token)) as number;

    const imported = await importOne(token);
    const undone = await importOne(token, "Undone");
    const { revision } = await readOpen(token);
    const cleared = await replace(token, {
      revision,
      timeZone: "Europe/Warsaw",
      groups: [],
      lessons: [],
      settings: { defaultCurrency: "UAH" },
      template: null,
    });

    expect([
      replacedOf(imported),
      replacedOf(undone),
      replacedOf((await cleared.json()) as Planner),
      replacedOf(await readOpen(token)),
    ]).toEqual([start + 1, start + 2, start + 3, start + 3]);
  });

  it("the first replacement of a planner from before the column gives 1", async () => {
    const { sub, token } = await newUser();
    await asMigrated(sub);

    expect(replacedOf(await importOne(token))).toBe(1);
  });

  it("an ordinary save keeps the number, also when it deletes the last group", async () => {
    const { token } = await newUser();
    const imported = await importOne(token);
    const number = replacedOf(imported) as number;
    const [only] = imported.groups;
    if (only === undefined) throw new Error("expected the imported group");

    const response = await change(
      token,
      [drop("group", only.value.id, only.updatedAt)],
      number,
    );

    expect(response.status).toBe(200);
    const after = await readOpen(token);
    expect(after.groups).toEqual([]);
    expect(after.revision).toBe(imported.revision + 1);
    expect(replacedOf(after)).toBe(number);
  });

  it("a refused replacement keeps the number", async () => {
    const { token } = await newUser();
    const before = await importOne(token);
    const response = await replace(token, {
      revision: before.revision - 1,
      timeZone: "Europe/Warsaw",
      groups: [],
      lessons: [],
      settings: { defaultCurrency: "UAH" },
      template: null,
    });

    expect(response.status).toBe(409);
    expect(replacedOf(await readOpen(token))).toBe(replacedOf(before));
  });
});

describe("C6 what a device knows against what the planner holds — decision table testing", () => {
  /**
   * What the device says, as a distance from what the planner holds:
   * `undefined` is an older tab, which says nothing.
   */
  it.each([
    ["the same number: saved", "counted", 0, 200],
    ["the number before the last replacement: refused", "counted", -1, 409],
    ["a higher number: refused", "counted", 1, 409],
    ["an older tab says nothing: refused", "counted", undefined, 409],
    ["from before the column, the same 0: saved", "migrated", 0, 200],
    ["from before the column, another number: refused", "migrated", 3, 409],
    [
      "from before the column, an older tab says nothing: saved",
      "migrated",
      undefined,
      200,
    ],
  ])("%s", async (_title, kind, distance, status) => {
    const { sub, token } = await newUser();
    await change(token, [put("group", group())]);
    await importOne(token);
    if (kind === "migrated") await asMigrated(sub);
    const before = await readOpen(token);

    const response = await change(
      token,
      [put("group", group({ name: "Mine", position: 5 }))],
      distance === undefined
        ? undefined
        : (replacedOf(before) as number) + distance,
    );

    expect(response.status).toBe(status);
    const after = await readOpen(token);
    if (status === 200) {
      expect(after.groups).toHaveLength(before.groups.length + 1);
      return;
    }
    expect(after).toEqual(before); // nothing written
    const answer = (await response.json()) as ConflictAnswer;
    expect(answer).toEqual({
      revision: before.revision,
      conflicts: [],
      replaced: true,
      // An older tab shows these words, so they must say what to do.
      error: expect.stringContaining("Reload") as unknown,
    });
  });

  it.each([
    ["a template edit", put("template", "Mine")],
    ["the settings", put("settings", { defaultCurrency: "PLN" })],
    ["a lesson of a group that is gone", put("lesson", lesson(group().id))],
  ])(
    "every kind of change is refused in the same way: %s",
    async (_title, item) => {
      const { token } = await newUser();
      const old = replacedOf(await readOpen(token)) as number;
      await importOne(token);
      const before = await readOpen(token);

      const response = await change(token, [item], old);

      expect(response.status).toBe(409);
      expect(await response.json()).toMatchObject({
        conflicts: [],
        replaced: true,
      });
      expect(await readOpen(token)).toEqual(before);
    },
  );
});

/**
 * Review of 8.6c, finding 1. "Delete my account and data" removes the
 * planner row, and the sign-in may stay, so the same user can start again.
 * A tab that still holds the deleted planner must not write it back.
 */
describe("C13 a new start after everything was deleted — state transition testing", () => {
  it.each([
    ["that was never replaced", () => Promise.resolve()],
    ["from before the column", asMigrated],
    [
      "that was replaced",
      async (_sub: string, token: string) => {
        await importOne(token);
      },
    ],
  ])(
    "a tab that holds a deleted planner %s saves nothing into the new one",
    async (_title, prepare) => {
      const { sub, token } = await newUser();
      await prepare(sub, token);
      const old = replacedOf(await readOpen(token)) as number;
      expect((await remove(token)).status).toBe(200);
      const fresh = await readOpen(token);

      const response = await change(
        token,
        [put("group", group({ name: "Deleted, and back" }))],
        old,
      );

      expect(response.status).toBe(409);
      expect(await response.json()).toMatchObject({ replaced: true });
      expect((await readOpen(token)).groups).toEqual([]);
      expect(replacedOf(await readOpen(token))).toBe(replacedOf(fresh));
    },
  );

  it("nor when the new planner was replaced as often as the deleted one", async () => {
    const { token } = await newUser();
    const old = replacedOf(await importOne(token)) as number;
    await remove(token);
    await readOpen(token);
    await importOne(token);

    const response = await change(token, [put("group", group())], old);

    expect(response.status).toBe(409);
  });
});

/**
 * The same tab can also replace: an import, or an Undo that brings the
 * deleted planner back. `PUT` is guarded by the revision, and a new planner
 * starts at revision 0 again, so the revision alone does not tell.
 */
describe("C13 a replacement from a tab with a deleted planner — decision table testing", () => {
  const replaceAs = async (token: string, known: number | undefined) =>
    replace(token, {
      revision: (await readOpen(token)).revision,
      ...(known === undefined ? {} : { replacedRevision: known }),
      timeZone: "Europe/Warsaw",
      groups: [group({ name: "Deleted, and back" })],
      lessons: [],
      settings: { defaultCurrency: "UAH" },
      template: null,
    });

  it("the revision fits by chance, the number does not: 409, and nothing is replaced", async () => {
    const { token } = await newUser();
    const old = replacedOf(await readOpen(token)) as number;
    await remove(token);
    const fresh = await readOpen(token);

    const response = await replaceAs(token, old);

    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({
      revision: fresh.revision,
      conflicts: [],
      error: expect.stringContaining("Reload") as unknown,
    });
    expect(await readOpen(token)).toEqual(fresh);
  });

  it.each([
    ["the number fits too", true],
    ["a tab from before this batch does not say it", false],
  ])("the revision fits, and %s: replaced", async (_title, says) => {
    const { token } = await newUser();
    const number = replacedOf(await readOpen(token)) as number;

    const response = await replaceAs(token, says ? number : undefined);

    expect(response.status).toBe(200);
  });
});

describe("C6 the checks that come before it — error guessing", () => {
  it("a locked planner still answers 503, not a replacement", async () => {
    const { sub, token } = await newUser();
    await importOne(token);
    await db.execute(
      sql`update planners set locked = true where user_id = ${sub}`,
    );

    expect((await change(token, [put("group", group())], 0)).status).toBe(503);
  });

  it("a deleted planner answers that it must be opened first", async () => {
    const { token } = await newUser();
    await importOne(token);
    await remove(token);

    const response = await change(token, [put("group", group())], 1);

    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({
      revision: null,
      conflicts: [],
      error: "Open the planner first.",
    });
  });
});

/**
 * Release steps of 8.6c: the migration goes to production before the code.
 * This shows what happens if it does not, so that the page's claim can be
 * checked. It has a database of its own, because it breaks it.
 */
describe("C15 the code is live before its column — error guessing", () => {
  it("every planner route answers 500 and writes nothing, health still says ok, and the column repairs it", async () => {
    const broken = await createPgliteDb();
    setDb(broken);
    const { token } = await newUser();
    const before = replacedOf(await readOpen(token)) as number;
    await change(token, [put("group", group())], before);
    const { groups } = await readOpen(token);
    await broken.execute(
      sql`alter table planners drop column replaced_revision`,
    );
    vi.spyOn(console, "error").mockImplementation(() => undefined);

    const statuses = {
      open: (
        await call("POST", "/api/planner/open", token, { timeZone: "UTC" })
      ).status,
      changes: (await change(token, [put("group", group())], before)).status,
      replace: (
        await replace(token, {
          revision: 1,
          timeZone: "UTC",
          groups: [],
          lessons: [],
          settings: { defaultCurrency: "UAH" },
          template: null,
        })
      ).status,
      remove: (await remove(token)).status,
    };
    const health = await call("GET", "/api/health", null);

    expect(statuses).toEqual({
      open: 500,
      changes: 500,
      replace: 500,
      remove: 500,
    });
    expect(await health.json()).toMatchObject({ ok: true, db: "ok" });
    await broken.execute(
      sql`alter table planners
          add column replaced_revision integer default 0 not null`,
    );
    expect((await readOpen(token)).groups).toEqual(groups);
    vi.restoreAllMocks();
  });
});
