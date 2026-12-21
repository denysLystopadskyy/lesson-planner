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

describe("C5 the last replacement is kept with the planner — state transition testing", () => {
  it("a new planner was never replaced", async () => {
    const { token } = await newUser();

    expect(replacedOf(await readOpen(token))).toBe(0);
  });

  it("a replacement answers its own revision, and open gives the same value", async () => {
    const { token } = await newUser();
    await change(token, [put("group", group())]);

    const answer = await importOne(token);

    expect(answer.revision).toBe(2);
    expect(replacedOf(answer)).toBe(2);
    expect(replacedOf(await readOpen(token))).toBe(2);
  });

  it("each replacement raises the value: an import, then its Undo", async () => {
    const { token } = await newUser();
    const first = await importOne(token);

    const second = await importOne(token, "Undone");

    expect(replacedOf(second)).toBe(second.revision);
    expect(second.revision).toBe(first.revision + 1);
  });

  it("Clear All is a replacement too", async () => {
    const { token } = await newUser();
    const { revision } = await readOpen(token);
    const response = await replace(token, {
      revision,
      timeZone: "Europe/Warsaw",
      groups: [],
      lessons: [],
      settings: { defaultCurrency: "UAH" },
      template: null,
    });

    expect(replacedOf((await response.json()) as Planner)).toBe(revision + 1);
  });

  it("an ordinary save keeps the value, also when it deletes the last group", async () => {
    const { token } = await newUser();
    const imported = await importOne(token);
    const known = replacedOf(imported) as number;
    const [only] = imported.groups;
    if (only === undefined) throw new Error("expected the imported group");

    const response = await change(
      token,
      [drop("group", only.value.id, only.updatedAt)],
      known,
    );

    expect(response.status).toBe(200);
    const after = await readOpen(token);
    expect(after.groups).toEqual([]);
    expect(after.revision).toBe(imported.revision + 1);
    expect(replacedOf(after)).toBe(known);
  });

  it("a refused replacement keeps the value", async () => {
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
    expect(replacedOf(await readOpen(token))).toBe(before.revision);
  });
});

describe("C6 what a device knows against what the planner holds — decision table testing", () => {
  /** A planner that was replaced once, at revision 3. */
  const replacedOnce = async () => {
    const user = await newUser();
    await change(user.token, [put("group", group())]);
    await change(user.token, [put("group", group({ position: 1 }))]);
    const planner = await importOne(user.token);
    expect(planner.revision).toBe(3);
    return user;
  };

  it.each([
    ["never replaced, the device says never: saved", false, 0, 200],
    ["never replaced, an older tab says nothing: saved", false, undefined, 200],
    ["replaced, and the device knows it: saved", true, 3, 200],
    ["replaced, the device knows an older state: refused", true, 0, 409],
    ["replaced, the device knows another replacement: refused", true, 2, 409],
    ["replaced, an older tab says nothing: refused", true, undefined, 409],
    [
      // Her account was deleted and opened again while a device kept its
      // planner: the count starts at 0 again, below what the device knows.
      "never replaced, the device knows a replacement: refused",
      false,
      3,
      409,
    ],
  ])("%s", async (_title, replaced, known, status) => {
    const { token } = replaced ? await replacedOnce() : await newUser();
    const before = await readOpen(token);

    const response = await change(
      token,
      [put("group", group({ name: "Mine", position: 5 }))],
      known,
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
      const { token } = await replacedOnce();
      const before = await readOpen(token);

      const response = await change(token, [item], 0);

      expect(response.status).toBe(409);
      expect(await response.json()).toMatchObject({
        conflicts: [],
        replaced: true,
      });
      expect(await readOpen(token)).toEqual(before);
    },
  );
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
