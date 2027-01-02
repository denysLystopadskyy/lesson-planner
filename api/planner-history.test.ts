import { readFileSync } from "node:fs";
import path from "node:path";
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
import { saveChanges } from "../server/planner/save.ts";
import type { Change, ChangesAnswer } from "../shared/planner/changes.ts";
import type { Planner } from "../shared/planner/types.ts";

import {
  completed,
  countsOf,
  drop,
  group,
  lesson,
  newUser,
  put,
  readOpen,
  replace,
  revisionOf,
  rowsIn,
  send,
  stubSignIn,
} from "./planner-harness.ts";

/**
 * The history of planner rows and its runbook (batch 8.4, test conditions
 * C13, C15, C23 and C24).
 *
 * Component integration tests on PGlite with the real migrations. The runbook
 * test runs **the file** `db/runbooks/restore-planner.sql`, as
 * `restore-runbook.test.ts` does for the documents, so the text a maintainer
 * pastes into Neon has been run by a database first.
 */

const RUNBOOK = readFileSync(
  path.join(import.meta.dirname, "..", "db", "runbooks", "restore-planner.sql"),
  "utf8",
);

/** One part of the runbook: from its marker to the next one. */
const part = (name: "A" | "B"): string => {
  const start = RUNBOOK.indexOf(`-- PART ${name}`);
  if (start < 0) throw new Error(`the runbook has no part ${name}`);
  const next = RUNBOOK.indexOf("-- PART ", start + 1);
  return RUNBOOK.slice(start, next < 0 ? undefined : next);
};

let db: Awaited<ReturnType<typeof createPgliteDb>>;
const rows = (query: ReturnType<typeof sql>) => rowsIn(db, query);
const exec = (text: string): Promise<unknown> =>
  (
    db as unknown as { $client: { exec: (s: string) => Promise<unknown> } }
  ).$client.exec(text);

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

const saved = async (token: string, changes: Change[]) => {
  const response = await send(token, changes);
  const body: unknown = await response.json();
  expect(response.status, JSON.stringify(body)).toBe(200);
  return body as ChangesAnswer;
};

const versionOf = (answer: ChangesAnswer, id: string): string => {
  const item = answer.saved.find((entry) => entry.id === id);
  if (!item?.updatedAt) throw new Error(`no version for ${id}`);
  return item.updatedAt;
};

const historyOf = (sub: string) =>
  rows(
    sql`select table_name, row_id, change, body
        from row_history where user_id = ${sub} order by id`,
  );

/**
 * The signs of a user's groups (batch 10.4). The routes do not save them yet,
 * so these tests write and read the columns themselves.
 */
const giveSign = (sub: string, id: string, color: number, letters: string) =>
  rows(
    sql`update groups set color = ${color}, letters = ${letters}
        where user_id = ${sub} and id = ${id} returning id`,
  );
const signsOf = async (sub: string) =>
  Object.fromEntries(
    (
      await rows(sql`select name, color, letters from groups
                     where user_id = ${sub}`)
    ).map(({ name, color, letters }) => [name, [color, letters]]),
  ) as Record<string, unknown[]>;
/** Makes the history one from before the columns: its bodies lack them. */
const ageHistory = (sub: string) =>
  rows(
    sql`update row_history set body = body - 'color' - 'letters'
        where user_id = ${sub} returning id`,
  );

/** The same for the columns of the cancel rule (batch 8.11). */
const ageLessons = (sub: string) =>
  rows(
    sql`update row_history
        set body = body - 'called_off' - 'free_for' - 'free_written_off'
        where user_id = ${sub} and table_name = 'lessons' returning id`,
  );
/** A lesson that she called off late, and its free lesson. */
const freePair = (groupId: string) => {
  const source = lesson(groupId, {
    localDate: "2027-01-05",
    status: "postponed",
    calledOff: "teacher-late",
  });
  return {
    source,
    free: lesson(groupId, { localDate: "2027-01-19", freeFor: source.id }),
  };
};

/** What a planner holds, without the versions. */
const valuesOf = (planner: Planner) => ({
  timeZone: planner.timeZone.value,
  groups: planner.groups.map((item) => item.value),
  lessons: planner.lessons.map((item) => item.value),
});

describe("C13 every update and deletion keeps the old row — equivalence partitioning", () => {
  it("a new group and a new lesson write no history", async () => {
    const { token, sub } = await newUser();
    const item = group();
    await saved(token, [put("group", item), put("lesson", lesson(item.id))]);
    expect(await historyOf(sub)).toEqual([]);
  });

  it("a group update keeps the old group with its month prices", async () => {
    const { token, sub } = await newUser();
    const item = group({ name: "Old", months: { "2027-01": 30000 } });
    const first = await saved(token, [put("group", item)]);
    await saved(token, [
      put(
        "group",
        { ...item, name: "New", months: {} },
        versionOf(first, item.id),
      ),
    ]);
    const [entry] = await historyOf(sub);
    expect(entry).toEqual({
      table_name: "groups",
      row_id: item.id,
      change: "update",
      body: expect.objectContaining({
        id: item.id,
        name: "Old",
        price_minor: item.priceMinor,
        months: { "2027-01": 30000 },
      }) as unknown,
    });
  });

  it("a lesson update and a lesson deletion keep the old lesson each time", async () => {
    const { token, sub } = await newUser();
    const item = group();
    const l = lesson(item.id);
    const first = await saved(token, [put("group", item), put("lesson", l)]);
    const done = completed(item.id, { id: l.id });
    const second = await saved(token, [
      put("lesson", done, versionOf(first, l.id)),
    ]);
    await saved(token, [drop("lesson", l.id, versionOf(second, l.id))]);
    const entries = await historyOf(sub);
    expect(
      entries.map((entry) => [entry["table_name"], entry["change"]]),
    ).toEqual([
      ["lessons", "update"],
      ["lessons", "delete"],
    ]);
    expect(entries[0]?.["body"]).toEqual(
      expect.objectContaining({ id: l.id, status: "planned" }),
    );
    expect(entries[1]?.["body"]).toEqual(
      expect.objectContaining({ id: l.id, status: "completed" }),
    );
  });

  it("a group deletion keeps the group, its months and each of its lessons", async () => {
    const { token, sub } = await newUser();
    const item = group({ months: { "2027-02": 1 } });
    const lessons = [
      lesson(item.id, { localDate: "2027-02-02", chargedMonth: "2027-02" }),
      lesson(item.id, { localDate: "2027-02-09", chargedMonth: "2027-02" }),
    ];
    const first = await saved(token, [
      put("group", item),
      ...lessons.map((l) => put("lesson", l)),
    ]);
    await saved(token, [
      drop(
        "group",
        item.id,
        versionOf(first, item.id),
        lessons.map((l) => ({ id: l.id, base: versionOf(first, l.id) })),
      ),
    ]);
    const entries = await historyOf(sub);
    expect(
      entries.map((entry) => [
        entry["table_name"],
        entry["row_id"],
        entry["change"],
      ]),
    ).toEqual(
      expect.arrayContaining([
        ["groups", item.id, "delete"],
        ["lessons", lessons[0]?.id, "delete"],
        ["lessons", lessons[1]?.id, "delete"],
      ]),
    );
    expect(entries).toHaveLength(3);
    expect(
      entries.find((entry) => entry["table_name"] === "groups")?.["body"],
    ).toEqual(expect.objectContaining({ months: { "2027-02": 1 } }));
  });

  it("a time zone change keeps the planner row; a save without one keeps none", async () => {
    const { token, sub } = await newUser();
    const opened = await readOpen(token);
    await saved(token, [put("group", group())]);
    expect(await historyOf(sub)).toEqual([]);
    await saved(token, [
      put("timeZone", "Asia/Tokyo", opened.timeZone.updatedAt),
    ]);
    const [entry] = await historyOf(sub);
    expect(entry).toEqual({
      table_name: "planners",
      row_id: sub,
      change: "update",
      body: expect.objectContaining({ time_zone: "Europe/Warsaw" }) as unknown,
    });
  });

  it("a settings change keeps the old settings in document_versions", async () => {
    const { token, sub } = await newUser();
    await saved(token, [put("settings", { defaultCurrency: "UAH" }, null)]);
    const opened = await readOpen(token);
    await saved(token, [
      put(
        "settings",
        { defaultCurrency: "PLN" },
        opened.settings?.updatedAt ?? null,
      ),
    ]);
    const versions = await rows(
      sql`select body from document_versions where user_id = ${sub} and key = 'settings'`,
    );
    expect(versions).toEqual([{ body: { defaultCurrency: "UAH" } }]);
  });
});

// Batch 10.4, C11: what the routes of before the columns do to a sign. A tab
// that stays open from before the new version sends such a save.
describe("C11 a save that knows no colour and no letters — equivalence partitioning", () => {
  it("a changed group keeps its sign", async () => {
    const { token, sub } = await newUser();
    const item = group({ name: "Before" });
    const first = await saved(token, [put("group", item)]);
    await giveSign(sub, item.id, 3, "BE");

    await saved(token, [
      put("group", { ...item, name: "After" }, versionOf(first, item.id)),
    ]);

    expect(await signsOf(sub)).toEqual({ After: [3, "BE"] });
  });

  it("a replacement of the whole planner leaves its groups without one", async () => {
    const { token, sub } = await newUser();
    const item = group({ name: "Before" });
    await saved(token, [put("group", item)]);
    await giveSign(sub, item.id, 3, "BE");
    const { revision, replacedRevision } = await readOpen(token);

    const response = await replace(token, {
      revision,
      replacedRevision,
      timeZone: "Europe/Warsaw",
      groups: [item],
      lessons: [],
      settings: { defaultCurrency: "UAH" },
      template: null,
    });

    expect(response.status).toBe(200);
    expect(await signsOf(sub)).toEqual({ Before: [null, null] });
  });
});

describe("C15 history older than 90 days is removed on a save — 3-value BVA", () => {
  const DAY = 86_400_000;

  it("keeps 89 days and exactly 90 days; removes 90 days and 1 ms, and 91 days; keeps another user's", async () => {
    const { sub, token } = await newUser();
    const { replacedRevision } = await readOpen(token);
    const other = await newUser();
    const now = new Date();
    const ago = (ms: number) => new Date(now.getTime() - ms).toISOString();
    const seeded = [
      ["89 days", ago(89 * DAY)],
      ["90 days", ago(90 * DAY)],
      ["90 days and 1 ms", ago(90 * DAY + 1)],
      ["91 days", ago(91 * DAY)],
    ] as const;
    for (const [label, at] of seeded) {
      await db.execute(
        sql`insert into row_history (user_id, table_name, row_id, body, change, changed_at)
            values (${sub}, 'lessons', ${label}, '{}'::jsonb, 'update', ${at}::timestamptz)`,
      );
    }
    await db.execute(
      sql`insert into row_history (user_id, table_name, row_id, body, change, changed_at)
          values (${other.sub}, 'lessons', 'theirs', '{}'::jsonb, 'update', ${ago(120 * DAY)}::timestamptz)`,
    );

    const outcome = await saveChanges(
      db,
      sub,
      { changes: [put("group", group())], replacedRevision },
      now,
    );
    expect(outcome.status).toBe(200);

    const left = await rows(
      sql`select row_id from row_history where user_id = ${sub} order by changed_at`,
    );
    expect(left.map((row) => row["row_id"])).toEqual(["90 days", "89 days"]);
    expect((await countsOf(db, other.sub))?.["history"]).toBe(1);
  });

  it("a save that writes nothing removes nothing", async () => {
    const { sub, token } = await newUser();
    const { replacedRevision } = await readOpen(token);
    const now = new Date();
    await db.execute(
      sql`insert into row_history (user_id, table_name, row_id, body, change, changed_at)
          values (${sub}, 'lessons', 'old', '{}'::jsonb, 'update',
                  ${new Date(now.getTime() - 100 * DAY).toISOString()}::timestamptz)`,
    );
    const request = { changes: [], replacedRevision };
    expect((await saveChanges(db, sub, request, now)).status).toBe(200);
    expect((await countsOf(db, sub))?.["history"]).toBe(1);
  });
});

describe("restore-planner.sql — the file", () => {
  it("has two parts, each one transaction, and only the named placeholders", () => {
    for (const name of ["A", "B"] as const) {
      const text = part(name);
      expect(text.match(/^begin;$/gm)).toHaveLength(1);
      expect(text.match(/^commit;$/gm)).toHaveLength(1);
    }
    expect(part("A")).toContain("{{HISTORY_ID}}");
    expect(part("B")).toContain("{{AT}}");
    // Each part first locks the planner row, as every saving route does, so
    // that no save commits between keeping a row and replacing it.
    for (const name of ["A", "B"] as const) {
      const statements = part(name)
        .split("\n")
        .filter((line) => line.trim() !== "" && !line.startsWith("--"));
      expect(statements[0]).toBe("begin;");
      expect(statements[1]).toBe(
        "select 1 from planners where user_id = '{{SUB}}' for update;",
      );
    }
    const names = new Set(RUNBOOK.match(/\{\{[A-Z_]+\}\}/g));
    expect([...names].sort()).toEqual(["{{AT}}", "{{HISTORY_ID}}", "{{SUB}}"]);
  });
});

describe("C23 the runbook restores one row — state transition testing", () => {
  const restoreRow = (sub: string, historyId: number) =>
    exec(
      part("A")
        .replaceAll("{{SUB}}", sub)
        .replaceAll("{{HISTORY_ID}}", String(historyId)),
    );

  const historyId = async (sub: string, rowId: string): Promise<number> => {
    const [row] = await rows(
      sql`select id from row_history where user_id = ${sub} and row_id = ${rowId}
          order by id limit 1`,
    );
    return Number(row?.["id"]);
  };

  it("an updated lesson goes back, its newer version is kept, its version moves forward and the revision rises", async () => {
    const { token, sub } = await newUser();
    const item = group();
    const l = lesson(item.id, { startTime: "17:00" });
    const first = await saved(token, [put("group", item), put("lesson", l)]);
    const second = await saved(token, [
      put("lesson", { ...l, startTime: "18:30" }, versionOf(first, l.id)),
    ]);
    const revision = await revisionOf(db, sub);
    const { replacedRevision } = await readOpen(token);

    await restoreRow(sub, await historyId(sub, l.id));

    const after = await readOpen(token);
    const restored = after.lessons.find((entry) => entry.value.id === l.id);
    expect(restored?.value).toEqual(l);
    expect(restored && restored.updatedAt > versionOf(second, l.id)).toBe(true);
    expect(after.revision).toBe(revision + 1);
    // One row back is not a replacement (batch 8.6c, C10).
    expect(after.replacedRevision).toBe(replacedRevision);
    const entries = await historyOf(sub);
    expect(entries.at(-1)).toEqual(
      expect.objectContaining({
        row_id: l.id,
        body: expect.objectContaining({ start_time: "18:30" }) as unknown,
      }),
    );
  });

  it("a deleted lesson comes back", async () => {
    const { token, sub } = await newUser();
    const item = group();
    const l = lesson(item.id);
    const first = await saved(token, [put("group", item), put("lesson", l)]);
    await saved(token, [drop("lesson", l.id, versionOf(first, l.id))]);

    await restoreRow(sub, await historyId(sub, l.id));

    const after = await readOpen(token);
    expect(after.lessons.map((entry) => entry.value)).toEqual([l]);
  });

  it("a group comes back with its month prices", async () => {
    const { token, sub } = await newUser();
    const item = group({
      name: "Before",
      months: { "2027-03": 5000, "2027-04": 6000 },
    });
    const first = await saved(token, [put("group", item)]);
    await saved(token, [
      put(
        "group",
        { ...item, name: "After", months: { "2027-05": 1 } },
        versionOf(first, item.id),
      ),
    ]);

    await restoreRow(sub, await historyId(sub, item.id));

    const after = await readOpen(token);
    expect(after.groups.map((entry) => entry.value)).toEqual([item]);
  });

  // Batch 10.4, C12.
  it("a group comes back with the colour and the letters it had", async () => {
    const { token, sub } = await newUser();
    const item = group({ name: "Before" });
    const first = await saved(token, [put("group", item)]);
    await giveSign(sub, item.id, 3, "BE");
    await saved(token, [
      put("group", { ...item, name: "After" }, versionOf(first, item.id)),
    ]);
    await giveSign(sub, item.id, 5, "AF");

    await restoreRow(sub, await historyId(sub, item.id));

    expect(await signsOf(sub)).toEqual({ Before: [3, "BE"] });
  });

  it("a version from before the columns leaves the group its colour and letters", async () => {
    const { token, sub } = await newUser();
    const item = group({ name: "Before" });
    const first = await saved(token, [put("group", item)]);
    await saved(token, [
      put("group", { ...item, name: "After" }, versionOf(first, item.id)),
    ]);
    await ageHistory(sub);
    await giveSign(sub, item.id, 5, "AF");

    await restoreRow(sub, await historyId(sub, item.id));

    expect(await signsOf(sub)).toEqual({ Before: [5, "AF"] });
  });

  // Batch 8.11, C19.
  it("a lesson that was called off comes back with who and late, and a free lesson with its link", async () => {
    const { token, sub } = await newUser();
    const item = group();
    const { source, free } = freePair(item.id);
    const writtenOff = { ...source, freeWrittenOff: true as const };
    const other = lesson(item.id, { localDate: "2027-01-06" });
    const first = await saved(token, [
      put("group", item),
      put("lesson", writtenOff),
      put("lesson", other),
    ]);
    const second = await saved(token, [
      put(
        "lesson",
        lesson(item.id, { id: source.id, localDate: source.localDate }),
        versionOf(first, source.id),
      ),
    ]);

    await restoreRow(sub, await historyId(sub, source.id));

    const after = await readOpen(token);
    expect(after.lessons[0]?.value).toStrictEqual(writtenOff);
    expect(
      (after.lessons[0]?.updatedAt ?? "") > versionOf(second, source.id),
    ).toBe(true);

    // The free lesson: deleted, and put back.
    const due = await saved(token, [
      put("lesson", source, after.lessons[0]?.updatedAt ?? null),
      put("lesson", free),
    ]);
    await saved(token, [drop("lesson", free.id, versionOf(due, free.id))]);
    await restoreRow(sub, await historyId(sub, free.id));
    expect((await readOpen(token)).lessons.at(-1)?.value).toStrictEqual(free);
  });

  it("a version from before the columns of the cancel rule comes back: nobody is named", async () => {
    const { token, sub } = await newUser();
    const item = group();
    const old = lesson(item.id, { status: "postponed" });
    const first = await saved(token, [put("group", item), put("lesson", old)]);
    await saved(token, [
      put(
        "lesson",
        { ...old, calledOff: "teacher-late", freeWrittenOff: true },
        versionOf(first, old.id),
      ),
    ]);
    await ageLessons(sub);

    await restoreRow(sub, await historyId(sub, old.id));

    expect((await readOpen(token)).lessons[0]?.value).toStrictEqual(old);
  });

  it("a history id of another user restores nothing and changes nothing", async () => {
    const a = await newUser();
    const b = await newUser();
    const item = group({ name: "Theirs" });
    const first = await saved(a.token, [put("group", item)]);
    await saved(a.token, [
      put(
        "group",
        { ...item, name: "Theirs, later" },
        versionOf(first, item.id),
      ),
    ]);
    const before = await readOpen(b.token);
    const aBefore = await readOpen(a.token);
    const history = await countsOf(db, b.sub);

    await restoreRow(b.sub, await historyId(a.sub, item.id));

    expect(await readOpen(b.token)).toEqual(before);
    expect(await readOpen(a.token)).toEqual(aBefore);
    expect(await countsOf(db, b.sub)).toEqual(history);
  });
});

describe("C24 the runbook restores everything at a moment — state transition testing", () => {
  const restoreAt = (sub: string, at: string) =>
    exec(part("B").replaceAll("{{SUB}}", sub).replaceAll("{{AT}}", at));

  /** The database clock, then a pause, so that the moment falls between two saves. */
  const moment = async (): Promise<string> => {
    const [row] = await rows(
      sql`select to_char(clock_timestamp() at time zone 'UTC',
                 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') as at`,
    );
    await new Promise((resolve) => setTimeout(resolve, 5));
    return String(row?.["at"]);
  };

  it("updated, deleted and created rows and the time zone are as they were; another user is untouched", async () => {
    const { token, sub } = await newUser();
    const other = await newUser();
    const otherGroup = group({ name: "Other's" });
    await saved(other.token, [put("group", otherGroup)]);
    const otherBefore = await readOpen(other.token);

    const kept = group({ name: "Kept", months: { "2027-06": 7000 } });
    const changed = group({ name: "Changed", position: 1 });
    const gone = lesson(kept.id, {
      localDate: "2027-06-01",
      chargedMonth: "2027-06",
    });
    const edited = lesson(changed.id, {
      localDate: "2027-06-02",
      chargedMonth: "2027-06",
    });
    const first = await saved(token, [
      put("group", kept),
      put("group", changed),
      put("lesson", gone),
      put("lesson", edited),
    ]);
    const then = await readOpen(token);
    const at = await moment();

    const later = group({ name: "Added later", position: 2 });
    const laterLesson = lesson(later.id);
    await saved(token, [
      put(
        "group",
        { ...changed, name: "Changed later", months: { "2027-07": 1 } },
        versionOf(first, changed.id),
      ),
      put("group", { ...kept, months: {} }, versionOf(first, kept.id)),
      drop("lesson", gone.id, versionOf(first, gone.id)),
      put(
        "lesson",
        completed(changed.id, {
          id: edited.id,
          localDate: "2027-06-02",
          chargedMonth: "2027-06",
        }),
        versionOf(first, edited.id),
      ),
      put("group", later),
      put("lesson", laterLesson),
      put("timeZone", "Asia/Tokyo", then.timeZone.updatedAt),
    ]);
    // A group and a lesson made after the moment and then changed: each history row holds
    // a body made after the moment too, and must not come back.
    const answer = await readOpen(token);
    const laterVersion = answer.groups.find(
      (entry) => entry.value.id === later.id,
    )?.updatedAt;
    const laterLessonVersion = answer.lessons.find(
      (entry) => entry.value.id === laterLesson.id,
    )?.updatedAt;
    await saved(token, [
      put("group", { ...later, name: "Renamed later" }, laterVersion ?? null),
      put(
        "lesson",
        { ...laterLesson, startTime: "19:00" },
        laterLessonVersion ?? null,
      ),
    ]);
    const revision = await revisionOf(db, sub);

    await restoreAt(sub, at);

    const after = await readOpen(token);
    expect(valuesOf(after)).toEqual(valuesOf(then));
    expect(after.revision).toBe(revision + 1);
    // Everything at a moment is a replacement: a device that still holds the
    // planner from before is refused (batch 8.6c, C10).
    expect(after.replacedRevision).toBe(then.replacedRevision + 1);
    expect(await readOpen(other.token)).toEqual(otherBefore);
    // Every row as it was before the restore is kept in the history.
    const entries = await historyOf(sub);
    expect(
      entries.filter(
        (entry) => entry["row_id"] === later.id && entry["change"] === "delete",
      ),
    ).toHaveLength(1);
  });

  // Batch 10.4, C12. "Changed" has a version from after the moment, "Kept" has
  // none, and "Gone" was deleted after it.
  it.each([
    ["signs that the history holds", false, [2, "CH"], [3, "GO"]],
    ["a history from before the columns", true, [7, "NW"], [null, null]],
  ])(
    "the colours and the letters are as they were: %s",
    async (_what, isOld, changedSign, goneSign) => {
      const { token, sub } = await newUser();
      const kept = group({ name: "Kept" });
      const changed = group({ name: "Changed", position: 1 });
      const gone = group({ name: "Gone", position: 2 });
      const first = await saved(token, [
        put("group", kept),
        put("group", changed),
        put("group", gone),
      ]);
      await giveSign(sub, kept.id, 1, "KE");
      await giveSign(sub, changed.id, 2, "CH");
      await giveSign(sub, gone.id, 3, "GO");
      const at = await moment();
      await saved(token, [
        put(
          "group",
          { ...changed, name: "Changed later" },
          versionOf(first, changed.id),
        ),
        drop("group", gone.id, versionOf(first, gone.id)),
      ]);
      await giveSign(sub, changed.id, 7, "NW");
      if (isOld) await ageHistory(sub);

      await restoreAt(sub, at);

      expect(await signsOf(sub)).toEqual({
        Kept: [1, "KE"],
        Changed: changedSign,
        Gone: goneSign,
      });
    },
  );

  // Batch 8.11, C19. The free lesson was deleted after the moment, its lesson
  // was changed, and a third lesson has no version from after it.
  it.each([
    ["a history that holds the columns", false],
    ["a history from before the columns", true],
  ])(
    "lessons that were called off and a free lesson are as they were: %s",
    async (_what, isOld) => {
      const { token, sub } = await newUser();
      const item = group();
      const pair = freePair(item.id);
      const { source } = pair;
      // No version from before the columns can hold a free lesson.
      const free = isOld
        ? lesson(item.id, { localDate: pair.free.localDate })
        : pair.free;
      const kept = lesson(item.id, {
        localDate: "2027-01-07",
        status: "postponed",
        calledOff: "participants",
      });
      const first = await saved(token, [
        put("group", item),
        ...[source, free, kept].map((l) => put("lesson", l)),
      ]);
      const then = await readOpen(token);
      const at = await moment();
      await saved(token, [
        put(
          "lesson",
          lesson(item.id, { id: source.id, localDate: source.localDate }),
          versionOf(first, source.id),
        ),
        drop("lesson", free.id, versionOf(first, free.id)),
      ]);
      if (isOld) await ageLessons(sub);

      await restoreAt(sub, at);

      const lessons = (await readOpen(token)).lessons.map(({ value }) => value);
      if (!isOld) {
        expect(lessons).toStrictEqual(then.lessons.map(({ value }) => value));
        return;
      }
      // Such a body does not say who called the lesson off.
      expect(lessons).toStrictEqual([
        lesson(item.id, {
          id: source.id,
          localDate: source.localDate,
          status: "postponed",
        }),
        kept,
        free,
      ]);
    },
  );

  // Batch 8.7, C18: from then on this runbook is the way to undo a wrong save.
  it("participants, usual times and length, and lesson times and lengths are as they were", async () => {
    const { token, sub } = await newUser();
    const item = group({
      participants: 4,
      usualTimes: { "1": "17:00", "7": "09:30" },
      usualMinutes: 90,
    });
    const timed = lesson(item.id, { startTime: "17:00", minutes: 90 });
    const first = await saved(token, [
      put("group", item),
      put("lesson", timed),
    ]);
    const then = await readOpen(token);
    const at = await moment();
    await saved(token, [
      put(
        "group",
        {
          ...item,
          participants: null,
          usualTimes: { "1": "18:00" },
          usualMinutes: 45,
        },
        versionOf(first, item.id),
      ),
      put(
        "lesson",
        { ...timed, startTime: null, minutes: 45 },
        versionOf(first, timed.id),
      ),
    ]);

    await restoreAt(sub, at);

    expect(valuesOf(await readOpen(token))).toEqual(valuesOf(then));
  });

  it("a restore can be undone: a group restored after its deletion is gone again at a moment between the two", async () => {
    const { token, sub } = await newUser();
    const item = group();
    const first = await saved(token, [put("group", item)]);
    await saved(token, [drop("group", item.id, versionOf(first, item.id))]);
    const between = await moment();
    const [deletion] = await rows(
      sql`select id from row_history
          where user_id = ${sub} and row_id = ${item.id} and change = 'delete'`,
    );
    await exec(
      part("A")
        .replaceAll("{{SUB}}", sub)
        .replaceAll("{{HISTORY_ID}}", String(deletion?.["id"])),
    );
    expect((await readOpen(token)).groups).toHaveLength(1);

    await restoreAt(sub, between);

    expect((await readOpen(token)).groups).toEqual([]);
  });

  it.each([
    ["without an offset", (at: string) => at.replace("Z", "")],
    [
      "older than 90 days",
      () => new Date(Date.now() - 91 * 86_400_000).toISOString(),
    ],
  ])("a moment %s is refused, and nothing changes", async (_title, shape) => {
    const { token, sub } = await newUser();
    await saved(token, [put("group", group())]);
    const before = await readOpen(token);

    await expect(restoreAt(sub, shape(await moment()))).rejects.toThrow();
    await exec("rollback;").catch(() => undefined);

    expect(await readOpen(token)).toEqual(before);
  });

  it("a moment before the first save gives an empty planner", async () => {
    const { token, sub } = await newUser();
    const at = await moment();
    const item = group();
    await saved(token, [put("group", item), put("lesson", lesson(item.id))]);

    await restoreAt(sub, at);

    const after = await readOpen(token);
    expect(after.groups).toEqual([]);
    expect(after.lessons).toEqual([]);
  });

  it("moved lessons come back with their links", async () => {
    const { token, sub } = await newUser();
    const item = group();
    const target = lesson(item.id, {
      localDate: "2027-08-05",
      chargedMonth: "2027-08",
    });
    const moved = lesson(item.id, {
      localDate: "2027-08-03",
      chargedMonth: "2027-08",
      status: "moved",
      movedTo: target.id,
    });
    const first = await saved(token, [
      put("group", item),
      put("lesson", target),
      put("lesson", moved),
    ]);
    const then = await readOpen(token);
    const at = await moment();
    await saved(token, [
      drop(
        "group",
        item.id,
        versionOf(first, item.id),
        [target, moved].map((l) => ({
          id: l.id,
          base: versionOf(first, l.id),
        })),
      ),
    ]);

    await restoreAt(sub, at);

    expect(valuesOf(await readOpen(token))).toEqual(valuesOf(then));
  });
});
