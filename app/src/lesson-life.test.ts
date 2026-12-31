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
} from "../../shared/planner/lesson-life.ts";
import type {
  GroupItem,
  LessonItem,
  LessonStatus,
} from "../../shared/planner/types";
import { withLessonTime } from "./lesson-times";

/**
 * The life of a lesson (batch 8.8a, C3 to C5 and C11). The test basis is the
 * table "The life of a lesson" of the design of 2026-12-17; the expected
 * results are written by hand from it. The page is
 * docs/plan/p8-08a-lesson-rules.md.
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

/** The lesson `L` in each state, with what the state needs. */
const inState: Record<LessonStatus, LessonItem[]> = {
  planned: [lesson()],
  completed: [lesson({ status: "completed", ...closed })],
  cancelled: [lesson({ status: "cancelled" })],
  postponed: [lesson({ status: "postponed" })],
  moved: [lesson({ status: "moved", movedTo: NEW }), newLesson()],
};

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

const steps = {
  changeTime: { type: "changeTime", startTime: "19:00" },
  complete: { type: "complete" },
  "cancel in time": { type: "cancel", stillPaid: false },
  "cancel late": { type: "cancel", stillPaid: true },
  postpone: { type: "postpone" },
  move: { type: "move", to: "2027-01-11", startTime: "17:00", newId: id(12) },
  remove: { type: "remove" },
  undo: { type: "undo" },
} satisfies Record<string, LessonAction>;

type Step = keyof typeof steps;

describe("C3 every state and every step — state transition testing, all transitions", () => {
  /** What the life table allows; a pair that is not here is refused. */
  const allowed: Record<
    LessonStatus,
    Partial<Record<Step, LessonStatus | "gone">>
  > = {
    planned: {
      changeTime: "planned",
      complete: "completed",
      "cancel in time": "cancelled",
      "cancel late": "cancelled",
      postpone: "postponed",
      move: "moved",
      remove: "gone",
    },
    completed: { undo: "planned" },
    cancelled: { undo: "planned" },
    postponed: { move: "moved", undo: "planned" },
    moved: { undo: "planned" },
  };
  const cells = (Object.keys(inState) as LessonStatus[]).flatMap((state) =>
    (Object.keys(steps) as Step[]).map(
      (step) => [state, step, allowed[state][step] ?? "refused"] as const,
    ),
  );

  it("has 40 cells: 12 allowed and 28 refused", () => {
    const count = cells.filter(([, , to]) => to === "refused").length;
    expect([cells.length, count]).toEqual([40, 28]);
  });

  it.each(cells)("%s + %s: %s", (state, step, to) => {
    if (to === "refused") {
      expect(run(inState[state], steps[step])).toEqual(
        refused("not-from-here"),
      );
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

describe("C4 add — decision table testing", () => {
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

describe("C4 change the start time — decision table testing", () => {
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

describe("C4 complete — 3-value boundary value analysis on the date, decision table testing", () => {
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

describe("C4 cancel and postpone, who pays — decision table testing", () => {
  const unknown = [{ ...group, participants: null }];

  it("the participants, late: still paid, with the amount and the moment", () => {
    expect(after([lesson()], steps["cancel late"])).toEqual([
      lesson({
        status: "cancelled",
        stillPaid: true,
        closedAt: "2026-12-31T12:00:00.000Z",
        earned: { priceMinor: 45000, participants: 4, currency: "PLN" },
      }),
    ]);
  });

  it("the participants, late, with no number of participants: refused", () => {
    expect(run([lesson()], steps["cancel late"], { groups: unknown })).toEqual(
      refused("no-participants"),
    );
  });

  it.each([
    ["with a number of participants", [group]],
    ["with no number of participants", unknown],
  ])("the participants, in time, %s: not paid, nothing saved", (_t, groups) => {
    expect(after([lesson()], steps["cancel in time"], { groups })).toEqual([
      lesson({ status: "cancelled" }),
    ]);
  });

  it.each([
    ["with a number of participants", [group]],
    ["with no number of participants", unknown],
  ])("the teacher, %s: postponed, charged in its month", (_t, groups) => {
    expect(after([lesson()], steps.postpone, { groups })).toEqual([
      lesson({ status: "postponed" }),
    ]);
  });

  it("her answer decides, not the clock: a lesson of next week can be cancelled late, and a past one in time", () => {
    const future = lesson({ localDate: "2027-01-08" });
    expect(after([future], steps["cancel late"])[0]?.stillPaid).toBe(true);
    expect(after([lesson()], steps["cancel in time"])[0]?.stillPaid).toBe(
      false,
    );
  });
});

describe("C4 move — decision table testing", () => {
  const move = (overrides: Partial<LessonAction & { type: "move" }> = {}) =>
    ({
      type: "move",
      to: NEW_DAY,
      startTime: "11:00",
      newId: NEW,
      ...overrides,
    }) as const;

  it.each(["planned", "postponed"] as const)(
    "a %s lesson: it is moved, and the new one is planned at the passed time and charged in the month of the old one",
    (status) => {
      expect(after([lesson({ status })], move())).toEqual([
        lesson({ status: "moved", movedTo: NEW }),
        {
          id: NEW,
          groupId: G,
          localDate: NEW_DAY,
          startTime: "11:00",
          minutes: 90,
          timeZone: "Europe/Warsaw",
          status: "planned",
          movedTo: null,
          chargedMonth: "2026-12",
          stillPaid: false,
          closedAt: null,
          earned: null,
        },
      ]);
    },
  );

  it.each(
    (["planned", "postponed"] as const).flatMap((status) =>
      holders(NEW_DAY).map(
        ([title, holder, free]) => [status, title, holder, free] as const,
      ),
    ),
  )("a %s lesson to a day with %s", (status, _title, holder, free) => {
    const result = run([lesson({ status }), holder], move());
    if (free) expect(result).toMatchObject({ ok: true });
    else expect(result).toEqual(refused("day-taken"));
  });

  it("a planned lesson cannot move to its own day: that is a change of the time", () => {
    expect(run([lesson()], move({ to: DAY }))).toEqual(refused("day-taken"));
  });

  it("a postponed lesson can get its own day again", () => {
    const next = after([lesson({ status: "postponed" })], move({ to: DAY }));
    expect(next.map((entry) => [entry.localDate, entry.status])).toEqual([
      [DAY, "moved"],
      [DAY, "planned"],
    ]);
  });

  it("a lesson that moves twice stays charged in its first month", () => {
    const once = after([lesson()], move());
    const twice = after(once, move({ to: "2027-02-01", newId: id(12) }), {
      on: NEW,
    });
    expect(
      twice.map((entry) => [entry.id, entry.status, entry.chargedMonth]),
    ).toEqual([
      [L, "moved", "2026-12"],
      [NEW, "moved", "2026-12"],
      [id(12), "planned", "2026-12"],
    ]);
  });

  it.each([
    ["a new id that is used", move({ newId: L }), "id-used"],
    ["no such day", move({ to: "2027-02-29" }), "not-a-date"],
  ])("refuses %s", (_title, action, reason) => {
    expect(run([lesson()], action)).toEqual(refused(reason));
  });

  it.each([
    ["its own time", "18:15", true],
    ["no time", null, true],
    ["another time", "11:00", false],
  ])(
    "in a group with no usual time, to %s (rule of batch 8.7)",
    (_title, startTime, allowed) => {
      const result = run([lesson()], move({ startTime }), {
        groups: [{ ...group, usualTimes: {} }],
      });
      if (allowed) expect(result).toMatchObject({ ok: true });
      else expect(result).toEqual(refused("no-usual-time"));
    },
  );
});

describe("C4 remove — decision table testing", () => {
  it("the lesson goes, and the others stay", () => {
    const rest = lesson({ id: id(20), localDate: "2026-12-30" });
    expect(after([lesson(), rest], { type: "remove" })).toEqual([rest]);
  });

  it("a lesson that had moved to it is postponed: it still has to take place", () => {
    expect(after(inState.moved, { type: "remove" }, { on: NEW })).toEqual([
      lesson({ status: "postponed" }),
    ]);
  });
});

describe("C4 undo — decision table testing", () => {
  const late = lesson({ status: "cancelled", stillPaid: true, ...closed });

  it.each([
    ["completed", inState.completed],
    ["cancelled in time", inState.cancelled],
    ["cancelled late", [late]],
    ["postponed", inState.postponed],
    ["moved", inState.moved],
  ])(
    "a %s lesson is planned again, with nothing left of the step",
    (_t, lessons) => {
      expect(after(lessons, { type: "undo" })).toEqual([lesson()]);
    },
  );

  it.each(
    (
      [
        ["cancelled", inState.cancelled],
        ["postponed", inState.postponed],
        ["moved", inState.moved],
      ] as const
    ).flatMap(([state, lessons]) =>
      holders(DAY).map(
        ([title, holder, free]) =>
          [state, title, lessons, holder, free] as const,
      ),
    ),
  )("a %s lesson whose day has %s", (_state, _title, lessons, holder, free) => {
    const result = run([...lessons, holder], { type: "undo" });
    if (free) expect(result).toMatchObject({ ok: true });
    else expect(result).toEqual(refused("day-taken"));
  });

  it.each([
    ["completed", newLesson({ status: "completed", ...closed })],
    ["cancelled", newLesson({ status: "cancelled" })],
    ["postponed", newLesson({ status: "postponed" })],
    ["moved on", newLesson({ status: "moved", movedTo: id(12) })],
  ])("a move whose new lesson is %s is refused", (_title, target) => {
    const last = lesson({ id: id(12), localDate: "2027-01-11" });
    expect(
      run([lesson({ status: "moved", movedTo: NEW }), target, last], {
        type: "undo",
      }),
    ).toEqual(refused("new-lesson-not-planned"));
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

  it("two moves are undone one after the other, the last one first", () => {
    const chain = after(
      inState.moved,
      { type: "move", to: "2027-01-11", startTime: null, newId: id(12) },
      { on: NEW },
    );
    const once = after(chain, { type: "undo" }, { on: NEW });
    expect(after(once, { type: "undo" })).toEqual([lesson()]);
  });

  it("a move of a postponed lesson is undone to planned, as the table says", () => {
    const moved = after([lesson({ status: "postponed" })], steps.move);
    expect(after(moved, { type: "undo" })).toEqual([lesson()]);
  });
});

describe("C5 is a cancellation late? — 3-value boundary value analysis", () => {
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
