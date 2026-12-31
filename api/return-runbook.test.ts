import { readFileSync } from "node:fs";
import path from "node:path";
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

import {
  DEFAULT_TEMPLATE,
  generateMonthlyPaymentMessage,
} from "../app/src/message.ts";
import { setDb } from "../server/index.ts";
import type { ChangesAnswer } from "../shared/planner/changes.ts";
import { toDocument } from "../shared/planner/convert.ts";
import type {
  Group,
  GroupItem,
  LessonItem,
  Planner,
} from "../shared/planner/types.ts";

import { normal } from "./planner-arbitraries.ts";
import {
  call,
  completed,
  countsOf,
  drop,
  group,
  lesson,
  mint,
  open,
  put,
  rowsIn,
  send,
  stubSignIn,
} from "./planner-harness.ts";

/**
 * The way back: `db/runbooks/return-to-documents.sql` (batch 8.6, test
 * condition C3; design, "Going back").
 *
 * The test runs **the file**, as `api/planner-history.test.ts` runs
 * `restore-planner.sql`, so the text a maintainer pastes is the text that was
 * tested. Scenario-based testing of the round trip the plan names: move,
 * change, go back, compare, move again. Each step is also a transition of the
 * account (not moved → moved → returned and locked → moved again).
 *
 * Component integration tests on PGlite with the real migrations.
 */

const RUNBOOK = readFileSync(
  path.join(
    import.meta.dirname,
    "..",
    "db",
    "runbooks",
    "return-to-documents.sql",
  ),
  "utf8",
);

/** Part B: the lock is cleared by its own file, never by the return. */
const REOPEN = readFileSync(
  path.join(
    import.meta.dirname,
    "..",
    "db",
    "runbooks",
    "reopen-after-return.sql",
  ),
  "utf8",
);

/** Part A is the return file; part B is the reopen file (review finding 4). */
const part = (name: "A" | "B"): string => (name === "A" ? RUNBOOK : REOPEN);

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

const TEMPLATE = "{{month}}: {{lessons}} lessons, {{total}}.";

const OLD: Group[] = [
  {
    name: "Tuesday Group",
    price: 250,
    currency: "UAH",
    dates: ["2027-01-12", "2027-01-19", "2027-02-02"],
    monthlyOverrides: {
      "2027-01": { price: 250, dates: ["2027-01-12", "2027-01-19"] },
      "2027-02": { price: 19.99, dates: ["2027-02-02"] },
    },
  },
  {
    // No currency: the move writes the default of the settings (DEF-003).
    name: "Friday Group",
    price: 300,
    dates: ["2027-01-15"],
    monthlyOverrides: { "2027-01": { price: 300, dates: ["2027-01-15"] } },
  },
];

const putDocument = async (
  token: string,
  key: string,
  body: unknown,
): Promise<void> => {
  const response = await call("PUT", `/api/documents/${key}`, token, {
    body,
    schemaVersion: 1,
    baseUpdatedAt: null,
  });
  expect(response.status).toBe(200);
};

/** A user with the old documents, then opened: the move ran. */
const movedUser = async () => {
  const sub = randomUUID();
  const token = await mint(sub);
  await putDocument(token, "data", OLD);
  await putDocument(token, "settings", { defaultCurrency: "PLN" });
  await putDocument(token, "template", TEMPLATE);
  const response = await open(token);
  expect(response.status).toBe(200);
  return { sub, token, planner: (await response.json()) as Planner };
};

const planned = async (token: string): Promise<Planner> => {
  const response = await open(token);
  expect(response.status).toBe(200);
  return (await response.json()) as Planner;
};

const documentOf = async (sub: string): Promise<Group[]> => {
  const [row] = await rows(
    sql`select body::text as body from documents
        where user_id = ${sub} and key = 'data'`,
  );
  return JSON.parse(String(row?.["body"])) as Group[];
};

const plannerRow = async (sub: string) =>
  (
    await rows(
      sql`select moved_at is not null as moved, locked from planners
          where user_id = ${sub}`,
    )
  )[0];

/** Every message of every group and month, in order. */
const messagesOf = (data: readonly Group[]): string[] =>
  data.flatMap((item) =>
    Object.keys(item.monthlyOverrides ?? {})
      .sort()
      .map((month) =>
        generateMonthlyPaymentMessage(
          TEMPLATE,
          item.monthlyOverrides ?? {},
          month,
          item.currency ?? "PLN",
        ),
      ),
  );

const versionOf = (answer: ChangesAnswer, id: string): string => {
  const saved = answer.saved.find((entry) => entry.id === id);
  if (!saved?.updatedAt) throw new Error(`no version for ${id}`);
  return saved.updatedAt;
};

/** Every kind of change the app sends after 8.6: rename, price, add, remove. */
const changeEverything = async (token: string, planner: Planner) => {
  const [tuesday, friday] = planner.groups;
  const firstLesson = planner.lessons.find(
    (item) => item.value.groupId === tuesday?.value.id,
  );
  if (!tuesday || !friday || !firstLesson) throw new Error("not moved");
  const added = group({ name: "Added Group", position: 2, months: {} });
  const response = await send(token, [
    put(
      "group",
      {
        ...tuesday.value,
        name: "Tuesday Group, renamed",
        months: { ...tuesday.value.months, "2027-03": 27000 },
      },
      tuesday.updatedAt,
    ),
    put("group", added),
    put(
      "lesson",
      lesson(added.id, { localDate: "2027-03-02", chargedMonth: "2027-03" }),
    ),
    put(
      "lesson",
      lesson(tuesday.value.id, {
        localDate: "2027-03-09",
        chargedMonth: "2027-03",
      }),
    ),
    drop("lesson", firstLesson.value.id, firstLesson.updatedAt),
    drop(
      "group",
      friday.value.id,
      friday.updatedAt,
      planner.lessons
        .filter((item) => item.value.groupId === friday.value.id)
        .map((item) => ({ id: item.value.id, base: item.updatedAt })),
    ),
  ]);
  const body: unknown = await response.json();
  expect(response.status, JSON.stringify(body)).toBe(200);
  versionOf(body as ChangesAnswer, added.id);
  return planned(token);
};

const asDocument = (planner: Planner): Group[] =>
  toDocument(
    planner.groups.map((item) => item.value),
    planner.lessons.map((item) => item.value),
  );

describe("C3 move, change, go back, compare, move again — scenario-based testing", () => {
  it("two files, one transaction each, and one placeholder", () => {
    for (const text of [RUNBOOK, REOPEN]) {
      expect(text.match(/^begin;$/gm)).toHaveLength(1);
      expect(text.match(/^commit;$/gm)).toHaveLength(1);
      expect(new Set(text.match(/\{\{[A-Z_]+\}\}/g))).toEqual(
        new Set(["{{SUB}}"]),
      );
    }
    expect(REOPEN).toContain("locked = false");
    expect(RUNBOOK).not.toContain("locked = false");
  });

  it("the whole return file, run at once, leaves the planner locked", async () => {
    const { sub, token, planner } = await movedUser();
    await changeEverything(token, planner);

    await exec(RUNBOOK.replaceAll("{{SUB}}", sub));

    expect(await plannerRow(sub)).toEqual({ moved: false, locked: true });
    expect((await open(token)).status).toBe(503);
  });

  it("going back writes the old document from the tables, byte for byte in its messages", async () => {
    const { sub, token, planner } = await movedUser();
    const changed = await changeEverything(token, planner);
    const expected = asDocument(changed);

    await exec(part("A").replaceAll("{{SUB}}", sub));

    const document = await documentOf(sub);
    expect(normal(document)).toEqual(normal(expected));
    expect(messagesOf(document)).toEqual(messagesOf(expected));
    expect(document.map((item) => item.name)).toEqual([
      "Tuesday Group, renamed",
      "Added Group",
    ]);
  });

  it("going back keeps the previous data document as a version", async () => {
    const { sub, token, planner } = await movedUser();
    await changeEverything(token, planner);

    await exec(part("A").replaceAll("{{SUB}}", sub));

    const [version] = await rows(
      sql`select body::text as body from document_versions
          where user_id = ${sub} and key = 'data'
          order by saved_at desc, id desc limit 1`,
    );
    expect(normal(JSON.parse(String(version?.["body"])) as Group[])).toEqual(
      normal(OLD),
    );
  });

  it("going back removes the rows, keeps each one in row_history, and locks the planner", async () => {
    const { sub, token, planner } = await movedUser();
    const changed = await changeEverything(token, planner);

    await exec(part("A").replaceAll("{{SUB}}", sub));

    expect(await countsOf(db, sub)).toMatchObject({
      planners: 1,
      groups: 0,
      months: 0,
      lessons: 0,
    });
    const kept = await rows(
      sql`select table_name, row_id from row_history
          where user_id = ${sub} and change = 'delete'`,
    );
    const keptIds = new Set(kept.map((row) => String(row["row_id"])));
    for (const item of [...changed.groups, ...changed.lessons]) {
      expect(keptIds).toContain(item.value.id);
    }
    expect(await plannerRow(sub)).toEqual({ moved: false, locked: true });
  });

  it("returned and locked: open answers 503, and the old routes work", async () => {
    const { sub, token, planner } = await movedUser();
    await changeEverything(token, planner);
    await exec(part("A").replaceAll("{{SUB}}", sub));

    expect((await open(token)).status).toBe(503);
    expect((await call("GET", "/api/documents", token)).status).toBe(200);
  });

  it("move again: part B clears the lock, and the next open moves the same planner", async () => {
    const { sub, token, planner } = await movedUser();
    const changed = await changeEverything(token, planner);
    await exec(part("A").replaceAll("{{SUB}}", sub));

    await exec(part("B").replaceAll("{{SUB}}", sub));
    const again = await planned(token);

    expect(normal(asDocument(again))).toEqual(normal(asDocument(changed)));
    // The rows were made again by a second move, with new ids.
    const ids = (planner: Planner) =>
      planner.groups.map((item) => item.value.id);
    expect(ids(again)).toHaveLength(ids(changed).length);
    expect(ids(again).filter((id) => ids(changed).includes(id))).toEqual([]);
    expect(messagesOf(asDocument(again))).toEqual(
      messagesOf(asDocument(changed)),
    );
    expect(await plannerRow(sub)).toEqual({ moved: true, locked: false });
    // Every item has a new id, as after an import, so the second move is a
    // replacement (batch 8.6c, C10).
    expect(again.replacedRevision).toBe(planner.replacedRevision + 1);
  });

  it("another user's rows are not touched", async () => {
    const mine = await movedUser();
    const other = await movedUser();
    const before = await countsOf(db, other.sub);

    await exec(part("A").replaceAll("{{SUB}}", mine.sub));

    expect(await countsOf(db, other.sub)).toEqual(before);
    expect(await plannerRow(other.sub)).toEqual({ moved: true, locked: false });
  });

  it("the default template message is the same too", async () => {
    const { sub, token, planner } = await movedUser();
    const changed = await changeEverything(token, planner);
    await exec(part("A").replaceAll("{{SUB}}", sub));
    const document = await documentOf(sub);

    const withDefault = (data: readonly Group[]) =>
      data.flatMap((item) =>
        Object.keys(item.monthlyOverrides ?? {}).map((month) =>
          generateMonthlyPaymentMessage(
            DEFAULT_TEMPLATE,
            item.monthlyOverrides ?? {},
            month,
            item.currency ?? "PLN",
          ),
        ),
      );
    expect(withDefault(document)).toEqual(withDefault(asDocument(changed)));
  });
});

describe("C3 the runbook refuses what the old document cannot hold — equivalence partitioning", () => {
  /** Runs part A, expects it to fail, and ends the failed transaction. */
  const refused = async (sub: string): Promise<string> => {
    let message = "";
    try {
      await exec(part("A").replaceAll("{{SUB}}", sub));
    } catch (error) {
      message = error instanceof Error ? error.message : String(error);
    }
    await exec("rollback;");
    return message;
  };

  /** Every lesson field the old document cannot hold, one at a time. */
  const LESSON_CASES: [string, (value: LessonItem) => LessonItem][] = [
    ["a start time", (value) => ({ ...value, startTime: "17:00" })],
    [
      "completed",
      (value) => ({
        ...completed(value.groupId),
        id: value.id,
        localDate: value.localDate,
        chargedMonth: value.chargedMonth,
      }),
    ],
    ["45 minutes", (value) => ({ ...value, minutes: 45 })],
    [
      "charged in another month than its date",
      (value) => ({
        ...value,
        chargedMonth: value.chargedMonth === "2027-01" ? "2027-02" : "2027-01",
      }),
    ],
  ];

  it.each(LESSON_CASES)(
    "a lesson with %s: refused, nothing changed",
    async (_title, change) => {
      const { sub, token, planner } = await movedUser();
      const first = planner.lessons[0];
      if (!first) throw new Error("no lesson");
      const response = await send(token, [
        put("lesson", change(first.value), first.updatedAt),
      ]);
      expect(response.status, await response.clone().text()).toBe(200);
      const before = await countsOf(db, sub);

      expect(await refused(sub)).toMatch(/cannot hold/);
      expect(await countsOf(db, sub)).toEqual(before);
      expect(await plannerRow(sub)).toEqual({ moved: true, locked: false });
    },
  );

  /** Every group field the old document cannot hold, one at a time. */
  const GROUP_CASES: [string, (value: GroupItem) => GroupItem][] = [
    ["a number of participants", (value) => ({ ...value, participants: 4 })],
    ["a usual time", (value) => ({ ...value, usualTimes: { "1": "17:00" } })],
    ["a usual length of 45", (value) => ({ ...value, usualMinutes: 45 })],
  ];

  it.each(GROUP_CASES)(
    "a group with %s: refused, nothing changed",
    async (_title, change) => {
      const { sub, token, planner } = await movedUser();
      const first = planner.groups[0];
      if (!first) throw new Error("no group");
      const response = await send(token, [
        put("group", change(first.value), first.updatedAt),
      ]);
      expect(response.status, await response.clone().text()).toBe(200);
      const before = await countsOf(db, sub);

      expect(await refused(sub)).toMatch(/cannot hold/);
      expect(await countsOf(db, sub)).toEqual(before);
      expect(await plannerRow(sub)).toEqual({ moved: true, locked: false });
    },
  );

  // Batch 8.7, C22. Nobody chose 60 (a move before 8.7) or 90 (a move since):
  // the conversion wrote it, so neither is a loss.
  it("a planner that an earlier build moved, with 60 minutes everywhere: returned", async () => {
    const { sub, token, planner } = await movedUser();
    const response = await send(token, [
      ...planner.groups.map((item) =>
        put("group", { ...item.value, usualMinutes: 60 }, item.updatedAt),
      ),
      ...planner.lessons.map((item) =>
        put("lesson", { ...item.value, minutes: 60 }, item.updatedAt),
      ),
    ]);
    expect(response.status, await response.clone().text()).toBe(200);

    await exec(part("A").replaceAll("{{SUB}}", sub));
    expect(await plannerRow(sub)).toEqual({ moved: false, locked: true });
  });

  it("a refusal does not name the user", async () => {
    const sub = randomUUID();
    const token = await mint(sub);
    await putDocument(token, "data", OLD);

    expect(await refused(sub)).not.toContain(sub);
  });

  it("a planner that has not moved: refused, nothing changed", async () => {
    const sub = randomUUID();
    const token = await mint(sub);
    await putDocument(token, "data", OLD);
    const before = await countsOf(db, sub);

    expect(await refused(sub)).toMatch(/not moved/);
    expect(await countsOf(db, sub)).toEqual(before);
  });
});
