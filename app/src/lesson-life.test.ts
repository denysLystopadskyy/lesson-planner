import { describe, expect, it } from "vitest";

import {
  lessonProblem,
  lessonSetProblem,
} from "../../shared/planner/changes.ts";
import {
  applyAction,
  isLateCancel,
  type LessonAction,
  type LifePlanner,
  type Refusal,
} from "../../shared/planner/lesson-life.ts";
import type {
  GroupItem,
  LessonItem,
  LessonStatus,
} from "../../shared/planner/types";
import { withLessonTime } from "./lesson-times";

/**
 * The life of a lesson: batch 8.8a (C4, C5) and the cancel rule of batch 8.11
 * (C1 to C4 of its page). The test basis is the design of 2027-01-01, "The
 * states of one lesson" and "Undo"; the expected results are written by hand
 * from it. The pages are docs/plan/p8-08a-lesson-rules.md and
 * docs/plan/p8-11-cancel-rule.md.
 */

const id = (n: number): string =>
  `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

/** Thursday 31 December 2026, 13:00 in Warsaw. */
const NOW = new Date("2026-12-31T12:00:00.000Z");

const G = id(1);
const group: GroupItem = {
  id: G,
  name: "Group A",
  priceMinor: 50000,
  currency: "PLN",
  participants: 4,
  usualTimes: { "1": "17:00" },
  usualMinutes: 90,
  position: 0,
  months: { "2026-12": 45000 },
};
const OTHER = id(2);
const other: GroupItem = { ...group, id: OTHER, position: 1 };

const L = id(10);
const NEW = id(11);
const DAY = "2026-12-28";
const NEW_DAY = "2027-01-04";

const lesson = (overrides: Partial<LessonItem> = {}): LessonItem => ({
  id: L,
  groupId: G,
  localDate: DAY,
  startTime: "18:15",
  minutes: 60,
  timeZone: "Europe/Kyiv",
  status: "planned",
  movedTo: null,
  chargedMonth: "2026-12",
  stillPaid: false,
  closedAt: null,
  earned: null,
  ...overrides,
});

const closed = {
  closedAt: "2026-12-28T18:00:00.000Z",
  earned: { priceMinor: 45000, participants: 4, currency: "PLN" },
};
const newLesson = (overrides: Partial<LessonItem> = {}): LessonItem =>
  lesson({ id: NEW, localDate: NEW_DAY, ...overrides });

/** The free lesson that is due for `L`, on a day of its own. */
const FREE = id(13);
const freeLesson = (overrides: Partial<LessonItem> = {}): LessonItem =>
  lesson({ id: FREE, localDate: "2027-01-07", freeFor: L, ...overrides });

const counted = {
  status: "cancelled",
  stillPaid: true,
  calledOff: "participants-late",
  ...closed,
} satisfies Partial<LessonItem>;

/**
 * The lesson `L` in each state of the design's table, with what the state
 * needs. The states of a lesson that she called off late come three times:
 * its free lesson has no day, has a lesson item, or is written off.
 */
const late = { calledOff: "teacher-late" } satisfies Partial<LessonItem>;
const inState = {
  planned: [lesson()],
  given: [lesson({ status: "completed", ...closed })],
  "counted as completed": [lesson(counted)],
  "cancelled, not paid (old)": [lesson({ status: "cancelled" })],
  waiting: [lesson({ status: "postponed", calledOff: "participants" })],
  moved: [
    lesson({ status: "moved", movedTo: NEW, calledOff: "teacher" }),
    newLesson(),
  ],
  "written off": [
    lesson({ status: "written_off", calledOff: "teacher", ...closed }),
  ],
  "waiting, free lesson due": [lesson({ status: "postponed", ...late })],
  "waiting, free lesson placed": [
    lesson({ status: "postponed", ...late }),
    freeLesson(),
  ],
  "waiting, free lesson written off": [
    lesson({ status: "postponed", ...late, freeWrittenOff: true }),
  ],
  "moved, free lesson due": [
    lesson({ status: "moved", movedTo: NEW, ...late }),
    newLesson(),
  ],
  "moved, free lesson placed": [
    lesson({ status: "moved", movedTo: NEW, ...late }),
    newLesson(),
    freeLesson(),
  ],
  "moved, free lesson written off": [
    lesson({ status: "moved", movedTo: NEW, ...late, freeWrittenOff: true }),
    newLesson(),
  ],
  "written off, free lesson due": [
    lesson({ status: "written_off", ...late, ...closed }),
  ],
  "written off, free lesson placed": [
    lesson({ status: "written_off", ...late, ...closed }),
    freeLesson(),
  ],
  "written off, free lesson written off": [
    lesson({
      status: "written_off",
      ...late,
      freeWrittenOff: true,
      ...closed,
    }),
  ],
} satisfies Record<string, LessonItem[]>;
type State = keyof typeof inState;

/** A rule must never change what it is given. */
const frozen = <T>(value: T): T => {
  if (typeof value === "object" && value !== null) {
    Object.values(value).forEach(frozen);
    Object.freeze(value);
  }
  return value;
};

const planner = (
  lessons: LessonItem[],
  groups: GroupItem[] = [group, other],
): LifePlanner => frozen({ timeZone: "Europe/Warsaw", groups, lessons });

const run = (
  lessons: LessonItem[],
  action: LessonAction,
  { groups = [group, other], on = L, now = NOW } = {},
) => applyAction(planner(lessons, groups), on, action, now);

/** The lessons after a step that must be allowed, each one valid. */
const after = (...args: Parameters<typeof run>): LessonItem[] => {
  const result = run(...args);
  if (!result.ok) throw new Error(`refused: ${result.reason}`);
  expect(result.lessons.map(lessonProblem)).toEqual(
    result.lessons.map(() => null),
  );
  expect(lessonSetProblem(result.lessons)).toBeNull();
  return result.lessons;
};

const refused = (reason: string) => ({ ok: false, reason });

const ANOTHER_DAY = {
  to: "2027-01-11",
  startTime: "17:00",
  newId: id(12),
} as const;

const callOff = (
  who: "participants" | "teacher",
  isLate: boolean,
  newDay: Extract<LessonAction, { type: "callOff" }>["newDay"] = null,
) => ({ type: "callOff", who, late: isLate, newDay }) as const;

const steps = {
  changeTime: { type: "changeTime", startTime: "19:00" },
  complete: { type: "complete" },
  "call off, the day later": callOff("teacher", false),
  "call off, the day now": callOff("teacher", false, ANOTHER_DAY),
  countAsCompleted: { type: "countAsCompleted" },
  giveDay: { type: "giveDay", ...ANOTHER_DAY },
  writeOff: { type: "writeOff" },
  giveFreeLessonDay: { type: "giveFreeLessonDay", ...ANOTHER_DAY },
  writeOffFreeLesson: { type: "writeOffFreeLesson" },
  undoWriteOffFreeLesson: { type: "undoWriteOffFreeLesson" },
  remove: { type: "remove" },
  undo: { type: "undo" },
} satisfies Record<string, LessonAction>;

type Step = keyof typeof steps;

describe("C1 every state and every step — state transition testing, all transitions", () => {
  type Row = Partial<Record<Step, LessonStatus | "gone" | Refusal>>;
  const NO_FREE: Row = {
    giveFreeLessonDay: "no-free-lesson-due",
    writeOffFreeLesson: "no-free-lesson-due",
  };
  const due = (status: LessonStatus): Row => ({
    giveFreeLessonDay: status,
    writeOffFreeLesson: status,
  });
  const PLACED: Row = {
    giveFreeLessonDay: "free-lesson-exists",
    writeOffFreeLesson: "free-lesson-exists",
  };
  const WAITS: Row = {
    giveDay: "moved",
    writeOff: "written_off",
    undo: "planned",
  };
  const MOVED: Row = { undo: "planned" };
  const WRITTEN_OFF: Row = { undo: "postponed" };
  const off = (status: LessonStatus): Row => ({
    ...NO_FREE,
    undoWriteOffFreeLesson: status,
  });

  /** The design's "Every step" and "Undo". What is not here: "not-from-here". */
  const table: Record<State, Row> = {
    planned: {
      ...NO_FREE,
      changeTime: "planned",
      complete: "completed",
      "call off, the day later": "postponed",
      "call off, the day now": "moved",
      countAsCompleted: "cancelled",
      remove: "gone",
    },
    given: { ...NO_FREE, undo: "planned" },
    "counted as completed": { ...NO_FREE, undo: "planned" },
    "cancelled, not paid (old)": { ...NO_FREE, undo: "planned" },
    waiting: { ...NO_FREE, ...WAITS },
    moved: { ...NO_FREE, ...MOVED },
    "written off": { ...NO_FREE, ...WRITTEN_OFF },
    "waiting, free lesson due": { ...WAITS, ...due("postponed") },
    "waiting, free lesson placed": {
      ...WAITS,
      ...PLACED,
      undo: "free-lesson-exists",
    },
    "waiting, free lesson written off": { ...WAITS, ...off("postponed") },
    "moved, free lesson due": { ...MOVED, ...due("moved") },
    "moved, free lesson placed": { ...PLACED, undo: "free-lesson-exists" },
    "moved, free lesson written off": { ...MOVED, ...off("moved") },
    "written off, free lesson due": { ...WRITTEN_OFF, ...due("written_off") },
    "written off, free lesson placed": { ...WRITTEN_OFF, ...PLACED },
    "written off, free lesson written off": {
      ...WRITTEN_OFF,
      ...off("written_off"),
    },
  };
  const cells = (Object.keys(inState) as State[]).flatMap((state) =>
    (Object.keys(steps) as Step[]).map(
      (step) => [state, step, table[state][step] ?? "not-from-here"] as const,
    ),
  );
  const isAllowed = (to: string): boolean =>
    to === "gone" ||
    [
      "planned",
      "completed",
      "cancelled",
      "postponed",
      "moved",
      "written_off",
    ].includes(to);

  it("has 192 cells: 36 allowed and 156 refused", () => {
    const allowed = cells.filter(([, , to]) => isAllowed(to)).length;
    expect([cells.length, allowed]).toEqual([192, 36]);
  });

  it.each(cells)("%s + %s: %s", (state, step, to) => {
    if (!isAllowed(to)) {
      expect(run(inState[state], steps[step])).toEqual(refused(to));
      return;
    }
    const next = after(inState[state], steps[step]);
    expect(next.find((entry) => entry.id === L)?.status ?? "gone").toBe(to);
  });

  it.each(Object.entries(steps))(
    "%s on a lesson that is not there is refused",
    (_step, action) => {
      expect(run([], action)).toEqual(refused("unknown-lesson"));
    },
  );
});

/** The day `date` of the group, held or not held by another lesson. */
const holders = (date: string) =>
  [
    ["a planned lesson", lesson({ id: id(20), localDate: date }), false],
    [
      "a completed lesson",
      lesson({ id: id(20), localDate: date, status: "completed", ...closed }),
      false,
    ],
    [
      "a cancelled lesson",
      lesson({ id: id(20), localDate: date, status: "cancelled" }),
      true,
    ],
    [
      "a postponed lesson",
      lesson({ id: id(20), localDate: date, status: "postponed" }),
      true,
    ],
    [
      "a planned lesson of another group",
      lesson({ id: id(20), localDate: date, groupId: OTHER }),
      true,
    ],
  ] as const;

describe("8.8a C4 add — decision table testing", () => {
  const add = (overrides: Partial<LessonAction & { type: "add" }> = {}) =>
    ({
      type: "add",
      groupId: G,
      on: NEW_DAY,
      startTime: "17:00",
      ...overrides,
    }) as const;

  it("gives a planned lesson, charged in the month of its day", () => {
    expect(after([], add(), { on: NEW })).toEqual([
      {
        id: NEW,
        groupId: G,
        localDate: NEW_DAY,
        startTime: "17:00",
        minutes: 90,
        timeZone: "Europe/Warsaw",
        status: "planned",
        movedTo: null,
        chargedMonth: "2027-01",
        stillPaid: false,
        closedAt: null,
        earned: null,
      },
    ]);
  });

  it.each(holders(NEW_DAY))("a day with %s", (_title, holder, free) => {
    const result = run([holder], add(), { on: NEW });
    if (free) expect(result).toMatchObject({ ok: true });
    else expect(result).toEqual(refused("day-taken"));
  });

  it.each([
    ["an id that is used", [lesson()], add(), L, "id-used"],
    ["no such group", [], add({ groupId: id(9) }), NEW, "unknown-group"],
    ["no such day", [], add({ on: "2027-02-29" }), NEW, "not-a-date"],
  ] as const)("refuses %s", (_title, lessons, action, on, reason) => {
    expect(run([...lessons], action, { on })).toEqual(refused(reason));
  });

  it("a group with no usual time gets a lesson with no time, not one with a time", () => {
    const groups = [{ ...group, usualTimes: {} }];
    expect(run([], add(), { on: NEW, groups })).toEqual(
      refused("no-usual-time"),
    );
    expect(
      after([], add({ startTime: null }), { on: NEW, groups })[0]?.startTime,
    ).toBeNull();
  });
});

describe("8.8a C4 change the start time — decision table testing", () => {
  it.each([["19:00"], [null], ["18:15"]])(
    "to %s: only the time changes",
    (time) => {
      expect(
        after([lesson()], { type: "changeTime", startTime: time }),
      ).toEqual([lesson({ startTime: time })]);
    },
  );

  it("is refused for a group with no usual time (rule of batch 8.7)", () => {
    expect(
      run([lesson()], steps.changeTime, {
        groups: [{ ...group, usualTimes: {} }],
      }),
    ).toEqual(refused("no-usual-time"));
  });

  it.each(Object.entries(inState))(
    "gives what the week's dialog gives for a %s lesson (differential)",
    (_state, lessons) => {
      const items = {
        timeZone: "Europe/Warsaw",
        groups: [group],
        lessons,
        settings: { defaultCurrency: "PLN" },
        template: null,
      };
      const result = run(lessons, steps.changeTime);
      expect(result.ok ? result.lessons : lessons).toEqual(
        withLessonTime(items, L, "19:00").lessons,
      );
    },
  );
});

describe("8.8a C4 complete — 3-value boundary value analysis on the date, decision table testing", () => {
  it.each([
    ["yesterday", "2026-12-30", true],
    ["today", "2026-12-31", true],
    ["tomorrow", "2027-01-01", false],
  ])("a lesson of %s", (_title, localDate, allowed) => {
    const result = run([lesson({ localDate })], { type: "complete" });
    if (allowed) expect(result).toMatchObject({ ok: true });
    else expect(result).toEqual(refused("after-today"));
  });

  it("today is the date in the zone of the account, not in UTC and not in the lesson's zone", () => {
    // 23:30 UTC on 31 December is 00:30 on 1 January in Warsaw.
    const now = new Date("2026-12-31T23:30:00.000Z");
    const tomorrowInUtc = lesson({
      localDate: "2027-01-01",
      timeZone: "America/New_York",
    });
    expect(run([tomorrowInUtc], { type: "complete" }, { now })).toMatchObject({
      ok: true,
    });
  });

  it.each([
    ["the price of its charged month", "2026-12", 45000],
    ["the price of the group, for a month with none", "2027-01", 50000],
  ])("saves %s, the participants and the moment", (_title, month, price) => {
    expect(
      after([lesson({ chargedMonth: month })], { type: "complete" }),
    ).toEqual([
      lesson({
        chargedMonth: month,
        status: "completed",
        closedAt: "2026-12-31T12:00:00.000Z",
        earned: { priceMinor: price, participants: 4, currency: "PLN" },
      }),
    ]);
  });

  it("is refused for a group with no number of participants", () => {
    expect(
      run(
        [lesson()],
        { type: "complete" },
        {
          groups: [{ ...group, participants: null }],
        },
      ),
    ).toEqual(refused("no-participants"));
  });
});

describe("C2 call off: who × late or in time × the new day now or later × an ordinary or a free lesson — decision table testing", () => {
  const unknown = [{ ...group, participants: null }];
  /** A lesson that she called off late: the free lesson `L` is for it. */
  const SOURCE = id(30);
  const source = lesson({
    id: SOURCE,
    localDate: "2026-12-21",
    status: "postponed",
    calledOff: "teacher-late",
  });
  const rules = (["participants", "teacher"] as const).flatMap((who) =>
    [false, true].flatMap((isLate) =>
      [false, true].flatMap((now) =>
        [false, true].map((isFree) => ({ who, isLate, now, isFree })),
      ),
    ),
  );
  const VALUE = {
    "participants false": "participants",
    "participants true": "participants-late",
    "teacher false": "teacher",
    "teacher true": "teacher-late",
  } as const;

  it("has 16 rules", () => {
    expect(rules).toHaveLength(16);
  });

  it.each(rules)(
    "$who, late: $isLate, the new day now: $now, a free lesson: $isFree",
    ({ who, isLate, now, isFree }) => {
      const link = isFree ? { freeFor: SOURCE } : {};
      const before = [lesson(link), ...(isFree ? [source] : [])];
      const calledOff = VALUE[`${who} ${isLate ? "true" : "false"}`];
      const action = callOff(who, isLate, now ? ANOTHER_DAY : null);
      // A call-off saves no money, so it needs no number of people.
      const next = after(before, action, { groups: unknown });

      const rest = isFree ? [source] : [];
      expect(next).toEqual(
        now
          ? [
              lesson({
                ...link,
                status: "moved",
                movedTo: ANOTHER_DAY.newId,
                calledOff,
              }),
              ...rest,
              {
                id: ANOTHER_DAY.newId,
                groupId: G,
                localDate: ANOTHER_DAY.to,
                startTime: ANOTHER_DAY.startTime,
                minutes: 90,
                timeZone: "Europe/Warsaw",
                status: "planned",
                movedTo: null,
                // The month it was first planned for pays for it.
                chargedMonth: "2026-12",
                stillPaid: false,
                closedAt: null,
                earned: null,
                ...link,
              },
            ]
          : [lesson({ ...link, status: "postponed", calledOff }), ...rest],
      );
    },
  );

  it("her answer decides, not the clock: next week can be late, and a past lesson in time", () => {
    const future = lesson({ localDate: "2027-01-08" });
    expect(after([future], callOff("teacher", true))[0]?.calledOff).toBe(
      "teacher-late",
    );
    expect(after([lesson()], callOff("teacher", false))[0]?.calledOff).toBe(
      "teacher",
    );
  });

  it("the participants, late, counted as completed: still paid, with the amount and the moment", () => {
    expect(after([lesson()], { type: "countAsCompleted" })).toEqual([
      lesson({
        status: "cancelled",
        stillPaid: true,
        calledOff: "participants-late",
        closedAt: "2026-12-31T12:00:00.000Z",
        earned: { priceMinor: 45000, participants: 4, currency: "PLN" },
      }),
    ]);
  });

  it.each(["complete", "countAsCompleted", "writeOff"] as const)(
    "%s saves a price of 0 for a free lesson",
    (type) => {
      const waits =
        type === "writeOff"
          ? ({ status: "postponed", calledOff: "teacher" } as const)
          : {};
      const next = after([lesson({ freeFor: SOURCE, ...waits }), source], {
        type,
      });
      expect(next[0]).toMatchObject({
        freeFor: SOURCE,
        earned: { priceMinor: 0, participants: 4, currency: "PLN" },
      });
    },
  );

  it.each([
    ["countAsCompleted", lesson()],
    ["countAsCompleted", lesson({ freeFor: SOURCE })],
    ["complete", lesson({ freeFor: SOURCE })],
    ["writeOff", lesson({ status: "postponed", calledOff: "teacher" })],
    [
      "writeOff",
      lesson({ status: "postponed", calledOff: "teacher", freeFor: SOURCE }),
    ],
  ] as const)("%s needs the number of people of the group", (type, before) => {
    expect(run([before, source], { type }, { groups: unknown })).toEqual(
      refused("no-participants"),
    );
  });
});

describe("C2 the new day of a lesson — decision table testing", () => {
  type Day =
    | typeof ANOTHER_DAY
    | { to: string; startTime: string | null; newId: string };
  const day = (overrides: Partial<Day> = {}) => ({
    to: NEW_DAY,
    startTime: "11:00",
    newId: NEW,
    ...overrides,
  });
  /** The three steps that choose a day, each from a state that allows it. */
  const ways = {
    "call off": {
      before: lesson(),
      step: (to: Partial<Day>): LessonAction =>
        callOff("participants", false, day(to)),
    },
    "give it a day": {
      before: lesson({ status: "postponed", calledOff: "participants" }),
      step: (to: Partial<Day>): LessonAction => ({
        type: "giveDay",
        ...day(to),
      }),
    },
    "give the free lesson a day": {
      before: lesson({ status: "postponed", ...late }),
      step: (to: Partial<Day>): LessonAction => ({
        type: "giveFreeLessonDay",
        ...day(to),
      }),
    },
  };
  const names = Object.keys(ways) as (keyof typeof ways)[];

  it.each(
    names.flatMap((way) =>
      holders(NEW_DAY).map(
        ([title, holder, free]) => [way, title, holder, free] as const,
      ),
    ),
  )("%s: a day with %s", (way, _title, holder, free) => {
    const { before, step } = ways[way];
    const result = run([before, holder], step({}));
    if (free) expect(result).toMatchObject({ ok: true });
    else expect(result).toEqual(refused("day-taken"));
  });

  it.each(
    names.flatMap((way) => [
      [way, "a new id that is used", { newId: L }, "id-used"] as const,
      [way, "no such day", { to: "2027-02-29" }, "not-a-date"] as const,
    ]),
  )("%s: refuses %s", (way, _title, change, reason) => {
    const { before, step } = ways[way];
    expect(run([before], step(change))).toEqual(refused(reason));
  });

  it.each(
    names.flatMap((way) => [
      [way, "its own time", "18:15", true] as const,
      [way, "no time", null, true] as const,
      [way, "another time", "11:00", false] as const,
    ]),
  )(
    "%s in a group with no usual time, to %s (rule of batch 8.7)",
    (way, _title, startTime, allowed) => {
      const { before, step } = ways[way];
      const result = run([before], step({ startTime }), {
        groups: [{ ...group, usualTimes: {} }],
      });
      if (allowed) expect(result).toMatchObject({ ok: true });
      else expect(result).toEqual(refused("no-usual-time"));
    },
  );

  it("a planned lesson cannot be called off to its own day: that is a change of the time", () => {
    expect(run([lesson()], ways["call off"].step({ to: DAY }))).toEqual(
      refused("day-taken"),
    );
  });

  it("a lesson that waits can get its own day again, and keeps who called it off", () => {
    const { before, step } = ways["give it a day"];
    const next = after([before], step({ to: DAY }));
    expect(
      next.map((entry) => [entry.localDate, entry.status, entry.calledOff]),
    ).toEqual([
      [DAY, "moved", "participants"],
      [DAY, "planned", undefined],
    ]);
  });

  it("a lesson that waits from before the rule gets a day, and nobody is named", () => {
    const old = lesson({ status: "postponed" });
    const next = after([old], ways["give it a day"].step({}));
    expect(next[0]).toEqual(lesson({ status: "moved", movedTo: NEW }));
  });

  it("a lesson that is called off twice stays charged in its first month", () => {
    const once = after([lesson()], ways["call off"].step({}));
    const twice = after(
      once,
      callOff("teacher", false, { ...ANOTHER_DAY, to: "2027-02-01" }),
      { on: NEW },
    );
    expect(
      twice.map((entry) => [entry.id, entry.status, entry.chargedMonth]),
    ).toEqual([
      [L, "moved", "2026-12"],
      [NEW, "moved", "2026-12"],
      [id(12), "planned", "2026-12"],
    ]);
  });
});

describe("C3 the free lesson — decision table testing", () => {
  it("is a planned lesson that points to the lesson she called off, in its charged month", () => {
    const before = lesson({ status: "postponed", ...late });
    const next = after([before], steps.giveFreeLessonDay);
    expect(next).toEqual([
      before,
      {
        id: ANOTHER_DAY.newId,
        groupId: G,
        localDate: ANOTHER_DAY.to,
        startTime: ANOTHER_DAY.startTime,
        minutes: 90,
        timeZone: "Europe/Warsaw",
        status: "planned",
        movedTo: null,
        chargedMonth: "2026-12",
        stillPaid: false,
        closedAt: null,
        earned: null,
        freeFor: L,
      },
    ]);
  });

  it.each(["participants", "participants-late", "teacher", undefined] as const)(
    "is not due after a call-off that says %s",
    (calledOff) => {
      const before = lesson({
        status: "postponed",
        ...(calledOff === undefined ? {} : { calledOff }),
      });
      for (const step of ["giveFreeLessonDay", "writeOffFreeLesson"] as const) {
        expect(run([before], steps[step])).toEqual(
          refused("no-free-lesson-due"),
        );
      }
    },
  );

  it("there is one for each late call-off: none, then 1, never 2 for one lesson", () => {
    const due = [lesson({ status: "postponed", ...late })];
    const one = after(due, steps.giveFreeLessonDay);
    expect(one.filter((entry) => entry.freeFor === L)).toHaveLength(1);
    const second = {
      ...steps.giveFreeLessonDay,
      to: "2027-01-18",
      newId: id(40),
    };
    expect(run(one, second)).toEqual(refused("free-lesson-exists"));
  });

  it("a free lesson that she calls off late again brings one more free lesson", () => {
    const placed = after(
      [lesson({ status: "postponed", ...late })],
      steps.giveFreeLessonDay,
    );
    const F = ANOTHER_DAY.newId;
    const again = after(placed, callOff("teacher", true), { on: F });
    const next = after(
      again,
      {
        type: "giveFreeLessonDay",
        to: "2027-01-18",
        startTime: null,
        newId: id(40),
      },
      { on: F },
    );
    expect(next.map((entry) => [entry.id, entry.freeFor])).toEqual([
      [L, undefined],
      [F, L],
      [id(40), F],
    ]);
  });

  it("stays free on every new day", () => {
    const placed = after(
      [lesson({ status: "postponed", ...late })],
      steps.giveFreeLessonDay,
    );
    const moved = after(
      placed,
      callOff("participants", false, {
        to: "2027-02-01",
        startTime: null,
        newId: id(40),
      }),
      { on: ANOTHER_DAY.newId },
    );
    expect(moved.find((entry) => entry.id === id(40))?.freeFor).toBe(L);
  });

  it("its write-off and the undo leave the lesson as it was", () => {
    const before = [lesson({ status: "postponed", ...late })];
    const off = after(before, { type: "writeOffFreeLesson" });
    expect(off).toEqual([
      lesson({ status: "postponed", ...late, freeWrittenOff: true }),
    ]);
    expect(after(off, { type: "undoWriteOffFreeLesson" })).toEqual(before);
  });
});

describe("C4 no longer owed — decision table testing", () => {
  it("saves the price of the charged month, the people of now and the moment", () => {
    expect(after(inState.waiting, { type: "writeOff" })).toEqual([
      lesson({
        status: "written_off",
        calledOff: "participants",
        closedAt: "2026-12-31T12:00:00.000Z",
        earned: { priceMinor: 45000, participants: 4, currency: "PLN" },
      }),
    ]);
  });

  it("a lesson from before the rule can be written off, and nobody is named", () => {
    const [next] = after([lesson({ status: "postponed" })], {
      type: "writeOff",
    });
    expect(next?.status).toBe("written_off");
    expect(next).not.toHaveProperty("calledOff");
  });
});

describe("8.8a C4 remove — decision table testing", () => {
  it("the lesson goes, and the others stay", () => {
    const rest = lesson({ id: id(20), localDate: "2026-12-30" });
    expect(after([lesson(), rest], { type: "remove" })).toEqual([rest]);
  });

  it("a lesson that had moved to it waits again, and keeps who called it off", () => {
    expect(after(inState.moved, { type: "remove" }, { on: NEW })).toEqual([
      lesson({ status: "postponed", calledOff: "teacher" }),
    ]);
  });

  it("a free lesson that goes is owed again: it can get a day again", () => {
    const placed = inState["waiting, free lesson placed"];
    const next = after(placed, { type: "remove" }, { on: FREE });
    expect(next).toEqual(inState["waiting, free lesson due"]);
    expect(run(next, steps.giveFreeLessonDay)).toMatchObject({ ok: true });
  });

  it("a free lesson whose new day goes waits, and stays free", () => {
    const moved = [
      lesson({ status: "postponed", ...late }),
      freeLesson({ status: "moved", movedTo: NEW, calledOff: "teacher" }),
      newLesson({ freeFor: L }),
    ];
    expect(after(moved, { type: "remove" }, { on: NEW })).toEqual([
      moved[0],
      freeLesson({ status: "postponed", calledOff: "teacher" }),
    ]);
  });
});

describe("C4 undo — decision table testing", () => {
  const PLANNED: State[] = [
    "given",
    "counted as completed",
    "cancelled, not paid (old)",
    "waiting",
    "moved",
    "waiting, free lesson due",
    "waiting, free lesson written off",
    "moved, free lesson due",
    "moved, free lesson written off",
  ];
  it.each(PLANNED)(
    "%s: planned again, with no field left of the step",
    (state) => {
      const [next, ...rest] = after(inState[state], { type: "undo" });
      expect(rest).toEqual([]);
      expect(next).toEqual(lesson());
      // `toEqual` takes an `undefined` field for a missing one.
      expect(Object.keys(next ?? {})).toEqual(Object.keys(lesson()));
    },
  );

  it.each([
    ["written off", "waiting", "teacher"],
    [
      "written off, free lesson due",
      "waiting, free lesson due",
      "teacher-late",
    ],
    [
      "written off, free lesson placed",
      "waiting, free lesson placed",
      "teacher-late",
    ],
    [
      "written off, free lesson written off",
      "waiting, free lesson written off",
      "teacher-late",
    ],
  ] as const)("%s: %s again, with who called it off", (from, to, calledOff) => {
    const [first, ...rest] = inState[to];
    expect(after(inState[from], { type: "undo" })).toEqual([
      { ...first, calledOff },
      ...rest,
    ]);
  });

  it.each(
    (
      [
        "counted as completed",
        "cancelled, not paid (old)",
        "waiting",
        "moved",
        "waiting, free lesson due",
      ] as const
    ).flatMap((state) =>
      holders(DAY).map(
        ([title, holder, free]) => [state, title, holder, free] as const,
      ),
    ),
  )("%s, and its day has %s", (state, _title, holder, free) => {
    const result = run([...inState[state], holder], { type: "undo" });
    if (free) expect(result).toMatchObject({ ok: true });
    else expect(result).toEqual(refused("day-taken"));
  });

  it("no longer owed can be undone when another lesson has its day", () => {
    const holder = lesson({ id: id(20) });
    expect(
      run([...inState["written off"], holder], { type: "undo" }),
    ).toMatchObject({ ok: true });
  });

  /** Every state that a free lesson can be in: the design says "in any state". */
  it.each([
    ["planned", freeLesson()],
    [
      "given",
      freeLesson({
        status: "completed",
        ...closed,
        earned: { ...closed.earned, priceMinor: 0 },
      }),
    ],
    [
      "counted as completed",
      freeLesson({ ...counted, earned: { ...closed.earned, priceMinor: 0 } }),
    ],
    ["waiting", freeLesson({ status: "postponed", calledOff: "teacher" })],
    [
      "written off",
      freeLesson({
        status: "written_off",
        calledOff: "teacher",
        ...closed,
        earned: { ...closed.earned, priceMinor: 0 },
      }),
    ],
  ])("a late call-off whose free lesson is %s is refused", (_title, free) => {
    for (const state of [
      "waiting, free lesson due",
      "moved, free lesson due",
    ] as const) {
      expect(run([...inState[state], free], { type: "undo" })).toEqual(
        refused("free-lesson-exists"),
      );
    }
  });

  it.each([
    ["given", newLesson({ status: "completed", ...closed })],
    ["cancelled", newLesson({ status: "cancelled" })],
    ["waiting", newLesson({ status: "postponed", calledOff: "teacher" })],
    ["moved on", newLesson({ status: "moved", movedTo: id(12) })],
    [
      "written off",
      newLesson({ status: "written_off", calledOff: "teacher", ...closed }),
    ],
  ])("a move whose new lesson is %s is refused", (_title, target) => {
    const last = lesson({ id: id(12), localDate: "2027-01-11" });
    expect(
      run([lesson({ status: "moved", movedTo: NEW }), target, last], {
        type: "undo",
      }),
    ).toEqual(refused("new-lesson-not-planned"));
  });

  /** Two or three reasons at once: she hears the one that she must solve first. */
  const LATE_MOVE = lesson({ status: "moved", movedTo: NEW, ...late });
  const GIVEN = newLesson({ status: "completed", ...closed });
  const ON_ITS_DAY = lesson({ id: id(20) });
  it.each<[string, LessonItem[], string]>([
    [
      "the new lesson is given, and the free lesson has a day",
      [LATE_MOVE, GIVEN, freeLesson()],
      "new-lesson-not-planned",
    ],
    [
      "the new lesson is given, and the day is taken",
      [LATE_MOVE, GIVEN, ON_ITS_DAY],
      "new-lesson-not-planned",
    ],
    [
      "the free lesson has a day, and the day is taken",
      [LATE_MOVE, newLesson(), freeLesson(), ON_ITS_DAY],
      "free-lesson-exists",
    ],
    [
      "all three",
      [LATE_MOVE, GIVEN, freeLesson(), ON_ITS_DAY],
      "new-lesson-not-planned",
    ],
  ])("the order of the refusals — %s", (_title, lessons, reason) => {
    expect(run(lessons, { type: "undo" })).toEqual(refused(reason));
  });

  it("a move whose new lesson is not on this screen is refused", () => {
    expect(
      run([lesson({ status: "moved", movedTo: NEW })], { type: "undo" }),
    ).toEqual(refused("new-lesson-not-planned"));
  });

  it("the new lesson of the move does not hold the old day against its own undo", () => {
    const back = [
      lesson({ status: "moved", movedTo: NEW }),
      newLesson({ localDate: DAY }),
    ];
    expect(after(back, { type: "undo" })).toEqual([lesson()]);
  });
});

describe("C4 there and back — state transition testing, round trips", () => {
  const trip = (...path: [LessonAction, string?][]): LessonItem[] =>
    path.reduce(
      (lessons, [action, on = L]) => after(lessons, action, { on }),
      [lesson()],
    );
  const undo: LessonAction = { type: "undo" };
  const off = callOff("teacher", true);
  const giveDay: LessonAction = {
    type: "giveDay",
    to: NEW_DAY,
    startTime: null,
    newId: NEW,
  };

  it.each<[string, [LessonAction, string?][]]>([
    ["call off and undo", [[off], [undo]]],
    ["call off to a day and undo", [[steps["call off, the day now"]], [undo]]],
    [
      "call off, give a day, and undo takes back both",
      [[off], [giveDay], [undo]],
    ],
    [
      "two moves, the last one first",
      [
        [callOff("participants", false, { ...ANOTHER_DAY, newId: NEW })],
        [
          callOff("participants", false, {
            to: "2027-01-18",
            startTime: null,
            newId: id(12),
          }),
          NEW,
        ],
        [undo, NEW],
        [undo],
      ],
    ],
    ["count as completed and undo", [[{ type: "countAsCompleted" }], [undo]]],
    [
      "the free lesson gets a day, loses it, and the late step is undone",
      [
        [off],
        [steps.giveFreeLessonDay],
        [{ type: "remove" }, ANOTHER_DAY.newId],
        [undo],
      ],
    ],
    [
      "no longer owed twice, and all of it undone",
      [
        [off],
        [{ type: "writeOff" }],
        [{ type: "writeOffFreeLesson" }],
        [undo],
        [undo],
      ],
    ],
  ])("%s: the lesson is as it was", (_title, path) => {
    expect(trip(...path)).toEqual([lesson()]);
  });

  it("give a day and take it away: the lesson waits again", () => {
    expect(trip([off], [giveDay], [{ type: "remove" }, NEW])).toEqual(
      trip([off]),
    );
  });

  it("no longer owed and undo: the lesson waits again", () => {
    expect(trip([off], [{ type: "writeOff" }], [undo])).toEqual(trip([off]));
  });
});

describe("8.8a C5 is a cancellation late? — 3-value boundary value analysis", () => {
  const MINUTE = 60_000;
  const HOUR = 60 * MINUTE;
  const at = (localDate: string, timeZone = "Europe/Warsaw") =>
    lesson({ localDate, startTime: "17:00", timeZone });

  /** The start of each lesson, worked out by hand. */
  it.each([
    ["a day like any other", at("2027-01-12"), "2027-01-12T16:00:00.000Z"],
    [
      "the day of the change in spring",
      at("2027-03-28"),
      "2027-03-28T15:00:00.000Z",
    ],
    [
      "the day of the change in autumn",
      at("2027-10-31"),
      "2027-10-31T16:00:00.000Z",
    ],
    [
      "a lesson in another zone than the account",
      at("2027-01-12", "Asia/Tokyo"),
      "2027-01-12T08:00:00.000Z",
    ],
  ])(
    "%s: 24:01 and 24:00 before are not late, 23:59 is",
    (_title, l, start) => {
      const before = (ms: number) => new Date(Date.parse(start) - ms);
      expect([
        isLateCancel(l, before(24 * HOUR + MINUTE)),
        isLateCancel(l, before(24 * HOUR)),
        isLateCancel(l, before(24 * HOUR - MINUTE)),
      ]).toEqual([false, false, true]);
    },
  );

  it("after the start it is late", () => {
    expect(
      isLateCancel(at("2027-01-12"), new Date("2027-01-13T09:00:00.000Z")),
    ).toBe(true);
  });

  it.each([
    ["with no start time", lesson({ startTime: null })],
    ["in a zone this browser does not know", at("2027-01-12", "Mars/Base")],
  ])("a lesson %s has no proposed answer: she chooses", (_title, l) => {
    expect(isLateCancel(l, NOW)).toBeNull();
  });
});
