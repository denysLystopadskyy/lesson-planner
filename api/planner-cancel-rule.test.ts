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
import type { LessonItem, Planner } from "../shared/planner/types.ts";

import {
  drop,
  group,
  lesson,
  newUser,
  put,
  readOpen,
  replace,
  rowsIn,
  send,
  stubSignIn,
} from "./planner-harness.ts";

/**
 * The cancel rule on the server (batch 8.11, C16 and C17): the three fields and
 * the status `written_off` are saved, read, changed and deleted, and a request
 * whose free lesson does not fit its lesson is refused. Component integration
 * tests on PGlite with the real migrations. The page is
 * docs/plan/p8-11-cancel-rule.md.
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

const closedAt = (priceMinor: number): Partial<LessonItem> => ({
  closedAt: "2027-01-12T18:00:00.000Z",
  earned: { priceMinor, participants: 4, currency: "UAH" },
});
const day = (n: number): string => `2027-01-${String(n).padStart(2, "0")}`;

const values = (planner: Planner): LessonItem[] =>
  planner.lessons.map((item) => item.value);

/** Saves the lessons as they shall be, each with the version stored now. */
const change = async (
  token: string,
  lessons: LessonItem[],
  gone: LessonItem[] = [],
): Promise<Response> => {
  const stored = await readOpen(token);
  const base = (id: string): string | null =>
    stored.lessons.find((item) => item.value.id === id)?.updatedAt ?? null;
  const changes: Change[] = [
    ...lessons.map((item) => put("lesson", item, base(item.id))),
    ...gone.map((item) => drop("lesson", item.id, base(item.id))),
  ];
  return send(token, changes);
};

const saved = async (response: Response): Promise<ChangesAnswer> => {
  const body: unknown = await response.json();
  expect(response.status, JSON.stringify(body)).toBe(200);
  return body as ChangesAnswer;
};

/** A user with one group and some saved lessons. */
const withLessons = async (make: (groupId: string) => LessonItem[]) => {
  const user = await newUser();
  const g = group();
  const lessons = make(g.id);
  await saved(
    await send(user.token, [
      put("group", g),
      ...lessons.map((item) => put("lesson", item)),
    ]),
  );
  return { ...user, g, lessons };
};

/** A lesson that she called off late, in each state, and its free lesson. */
const pair = (groupId: string) => {
  const source = lesson(groupId, {
    localDate: day(5),
    status: "postponed",
    calledOff: "teacher-late",
  });
  const free = lesson(groupId, { localDate: day(19), freeFor: source.id });
  return { source, free };
};

describe("8.11 C16 the fields of the cancel rule are saved and read — CRUD testing", () => {
  /** Every field and the new status, in lessons that fit together. */
  const everyKind = (groupId: string): LessonItem[] => {
    const { source, free } = pair(groupId);
    const moved = lesson(groupId, { localDate: day(21), freeFor: source.id });
    return [
      source,
      { ...free, status: "moved", movedTo: moved.id, calledOff: "teacher" },
      moved,
      lesson(groupId, {
        localDate: day(6),
        status: "postponed",
        calledOff: "participants",
      }),
      lesson(groupId, {
        localDate: day(7),
        status: "cancelled",
        stillPaid: true,
        calledOff: "participants-late",
        ...closedAt(25000),
      }),
      lesson(groupId, {
        localDate: day(8),
        status: "written_off",
        calledOff: "teacher-late",
        freeWrittenOff: true,
        ...closedAt(25000),
      }),
    ];
  };
  const sorted = (lessons: LessonItem[]): LessonItem[] =>
    [...lessons].sort((a, b) => a.localDate.localeCompare(b.localDate));

  it("create: a save and the next `open` give the same lessons, with no field more", async () => {
    const { token, lessons } = await withLessons(everyKind);
    const read = values(await readOpen(token));
    // `toStrictEqual` tells a missing field from an undefined one.
    expect(read).toStrictEqual(sorted(lessons));
  });

  it("create: a replacement of the whole planner keeps them too", async () => {
    const { token } = await newUser();
    const g = group();
    const lessons = everyKind(g.id);
    const { revision } = await readOpen(token);
    const response = await replace(token, {
      revision,
      timeZone: "Europe/Warsaw",
      groups: [g],
      lessons,
      settings: { defaultCurrency: "UAH" },
      template: null,
    });
    expect(response.status).toBe(200);
    expect(values((await response.json()) as Planner)).toStrictEqual(
      sorted(lessons),
    );
  });

  it("update: a lesson that is planned again has none of them left", async () => {
    const { token, lessons } = await withLessons((groupId) => [
      { ...pair(groupId).source, freeWrittenOff: true },
    ]);
    const [source] = lessons;
    if (!source) throw new Error("expected a lesson");
    const back = lesson(source.groupId, { id: source.id, localDate: day(5) });
    await saved(await change(token, [back]));
    expect(values(await readOpen(token))).toStrictEqual([back]);
  });

  it("update: the free lesson goes and the late step is undone in one request", async () => {
    const { token, lessons } = await withLessons((groupId) =>
      Object.values(pair(groupId)),
    );
    const [source, free] = lessons;
    if (!source || !free) throw new Error("expected two lessons");
    const back = lesson(source.groupId, { id: source.id, localDate: day(5) });
    await saved(await change(token, [back], [free]));
    expect(values(await readOpen(token))).toStrictEqual([back]);
  });

  it("update: a free lesson and its lesson change in one request", async () => {
    const { token, lessons } = await withLessons((groupId) =>
      Object.values(pair(groupId)),
    );
    const [source, free] = lessons;
    if (!source || !free) throw new Error("expected two lessons");
    const next = lesson(source.groupId, { localDate: day(26) });
    const after: LessonItem[] = [
      { ...source, status: "moved", movedTo: next.id },
      { ...free, status: "completed", ...closedAt(0) },
      next,
    ];
    await saved(await change(token, after));
    expect(values(await readOpen(token))).toStrictEqual(sorted(after));
  });

  it("update: a lesson that is called off, and then its free lesson is no longer owed", async () => {
    const { token, lessons } = await withLessons((groupId) => [
      lesson(groupId, { localDate: day(5) }),
    ]);
    const [planned] = lessons;
    if (!planned) throw new Error("expected a lesson");
    const off: LessonItem = {
      ...planned,
      status: "postponed",
      calledOff: "teacher-late",
    };
    await saved(await change(token, [off]));
    expect(values(await readOpen(token))).toStrictEqual([off]);
    const writtenOff = { ...off, freeWrittenOff: true as const };
    await saved(await change(token, [writtenOff]));
    expect(values(await readOpen(token))).toStrictEqual([writtenOff]);
  });

  it("delete: a lesson goes in the request in which its free lesson becomes an ordinary one", async () => {
    const { token, lessons } = await withLessons((groupId) =>
      Object.values(pair(groupId)),
    );
    const [source, free] = lessons;
    if (!source || !free) throw new Error("expected two lessons");
    const ordinary = lesson(free.groupId, { id: free.id, localDate: day(19) });
    await saved(await change(token, [ordinary], [source]));
    expect(values(await readOpen(token))).toStrictEqual([ordinary]);
  });

  it("delete: a group goes with a free lesson and its lesson, and the history keeps the fields", async () => {
    const { token, sub, g } = await withLessons((groupId) =>
      Object.values(pair(groupId)),
    );
    const stored = await readOpen(token);
    await saved(
      await send(token, [
        drop(
          "group",
          g.id,
          stored.groups[0]?.updatedAt ?? null,
          stored.lessons.map((item) => ({
            id: item.value.id,
            base: item.updatedAt,
          })),
        ),
      ]),
    );
    expect(values(await readOpen(token))).toEqual([]);
    const history = await rowsIn(
      db,
      sql`select body ->> 'called_off' as called_off,
            body ->> 'free_written_off' as free_written_off,
            body ->> 'free_for' is not null as is_free
          from row_history
          where user_id = ${sub} and table_name = 'lessons'
          order by body ->> 'local_date'`,
    );
    expect(history).toEqual([
      { called_off: "teacher-late", free_written_off: "false", is_free: false },
      { called_off: null, free_written_off: "false", is_free: true },
    ]);
  });
});

describe("8.11 C17 a free lesson that does not fit its lesson is a 400, and nothing is saved — decision table testing", () => {
  type Pair = ReturnType<typeof pair>;
  /** What the other device saved, and what this one sends after it. */
  const cases: [
    string,
    (p: Pair) => LessonItem[],
    (p: Pair) => { lessons?: LessonItem[]; gone?: LessonItem[] },
    string,
  ][] = [
    [
      // The first of the three cases of two devices in the design.
      "the phone gives the free lesson a day, the laptop undoes the late step",
      ({ source, free }) => [source, free],
      ({ source }) => ({
        lessons: [lesson(source.groupId, { id: source.id, localDate: day(5) })],
      }),
      "a free lesson points to a lesson that has no free lesson due",
    ],
    [
      "the phone gives it a day, the laptop says that it is no longer owed",
      ({ source, free }) => [source, free],
      ({ source }) => ({ lessons: [{ ...source, freeWrittenOff: true }] }),
      "a free lesson points to a lesson that has no free lesson due",
    ],
    [
      "both devices give it a day",
      ({ source, free }) => [source, free],
      ({ source, free }) => ({
        lessons: [
          lesson(free.groupId, { localDate: day(20), freeFor: source.id }),
        ],
      }),
      "a lesson has two free lessons",
    ],
    [
      "a lesson is deleted, and its free lesson is there",
      ({ source, free }) => [source, free],
      ({ source }) => ({ gone: [source] }),
      "a free lesson points to a lesson that has no free lesson due",
    ],
    [
      "a free lesson for a lesson that the server never had",
      () => [],
      ({ free }) => ({ lessons: [free] }),
      "a free lesson points to a lesson that has no free lesson due",
    ],
    [
      "a free lesson moves on to a lesson that is charged",
      ({ source, free }) => [source, free],
      ({ free }) => {
        const next = lesson(free.groupId, { localDate: day(26) });
        return {
          lessons: [{ ...free, status: "moved", movedTo: next.id }, next],
        };
      },
      "a lesson and its new lesson are not free for the same lesson",
    ],
  ];

  it.each(cases)("%s", async (_title, before, after, error) => {
    let made: Pair | undefined;
    const { token } = await withLessons((groupId) => {
      made = pair(groupId);
      return before(made);
    });
    if (!made) throw new Error("expected a pair");
    const stored = await readOpen(token);
    const { lessons = [], gone = [] } = after(made);

    const response = await change(token, lessons, gone);

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error });
    expect(await readOpen(token)).toEqual(stored);
  });

  it("a free lesson for a lesson of another group", async () => {
    const { token, lessons } = await withLessons((groupId) => [
      pair(groupId).source,
    ]);
    const other = group({ position: 1 });
    const response = await send(token, [
      put("group", other),
      put("lesson", lesson(other.id, { freeFor: lessons[0]?.id ?? "" })),
    ]);
    expect(response.status).toBe(400);
  });
});
