import { describe, expect, it } from "vitest";

import { amountsOf } from "../../shared/planner/amounts.ts";
import {
  lessonProblem,
  lessonSetProblem,
} from "../../shared/planner/changes.ts";
import {
  applyAction,
  type LessonAction,
  type LifePlanner,
  type Refusal,
} from "../../shared/planner/lesson-life.ts";
import {
  completeAll,
  groupDeletionOf,
  hasEnded,
  lessonLists,
  type LessonStep,
  lockedDays,
  owedOf,
  startOfConfirming,
  stepsOf,
} from "../../shared/planner/lesson-lists.ts";
import type { GroupItem, LessonItem } from "../../shared/planner/types";

/**
 * The lists to confirm (batch 8.8b, rules), and what a group is owed (batch
 * 8.11, C8). The expected values are written by hand from the specs and the
 * approved demo; the pages are docs/plan/p8-08b-lists.md and
 * docs/plan/p8-11-cancel-rule.md, which name the source of each rule.
 */

const id = (n: number): string =>
  `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

const at = (moment: string): Date => new Date(moment);

/** Wednesday 13 January 2027, 13:00 in Warsaw. Its Monday is the 11th. */
const NOW = at("2027-01-13T12:00:00.000Z");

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
const H = id(2);
const euros: GroupItem = {
  ...group,
  id: H,
  name: "Group B",
  priceMinor: 1999,
  currency: "EUR",
  participants: 2,
  position: 1,
  months: {},
};
const N = id(3);
const noNumber: GroupItem = {
  ...group,
  id: N,
  name: "Group C",
  participants: null,
  position: 2,
};

const lesson = (
  n: number,
  localDate: string,
  overrides: Partial<LessonItem> = {},
): LessonItem => ({
  id: id(n),
  groupId: G,
  localDate,
  startTime: "18:00",
  minutes: 90,
  timeZone: "Europe/Warsaw",
  status: "planned",
  movedTo: null,
  chargedMonth: localDate.slice(0, 7),
  stillPaid: false,
  closedAt: null,
  earned: null,
  ...overrides,
});

const closed = (
  priceMinor = 45000,
  participants = 4,
  currency = "PLN",
): Partial<LessonItem> => ({
  closedAt: "2026-12-28T18:00:00.000Z",
  earned: { priceMinor, participants, currency },
});

/** The states that a lesson can be in. */
const STATES = {
  planned: {},
  completed: { status: "completed", ...closed() },
  cancelled: { status: "cancelled" },
  "counted as completed": {
    status: "cancelled",
    stillPaid: true,
    calledOff: "participants-late",
    ...closed(),
  },
  postponed: { status: "postponed", calledOff: "participants" },
  moved: { status: "moved", movedTo: id(999), calledOff: "teacher" },
  "written off": {
    status: "written_off",
    calledOff: "teacher",
    ...closed(),
  },
} satisfies Record<string, Partial<LessonItem>>;
type State = keyof typeof STATES;
const STATE_NAMES = Object.keys(STATES) as State[];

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
  groups: GroupItem[] = [group, euros, noNumber],
  timeZone = "Europe/Warsaw",
): LifePlanner => frozen({ timeZone, groups, lessons });

const ids = (lessons: readonly LessonItem[]): string[] =>
  lessons.map((entry) => entry.id);

const FAR = at("2099-06-01T12:00:00.000Z");

describe("C1 which list a lesson is in — decision table testing", () => {
  const FROM = "2027-01-11";
  /** Before the start of confirming, from it on, and not yet over. */
  const DATES = {
    earlier: "2027-01-08",
    listed: "2027-01-12",
    "still to come": "2027-01-20",
  };
  type When = keyof typeof DATES;
  type List = "toConfirm" | "earlier" | "toReschedule" | null;

  const table: Record<State, Record<When, List>> = {
    planned: {
      earlier: "earlier",
      listed: "toConfirm",
      "still to come": null,
    },
    completed: { earlier: null, listed: null, "still to come": null },
    cancelled: { earlier: null, listed: null, "still to come": null },
    "counted as completed": {
      earlier: null,
      listed: null,
      "still to come": null,
    },
    postponed: {
      earlier: "toReschedule",
      listed: "toReschedule",
      "still to come": "toReschedule",
    },
    moved: { earlier: null, listed: null, "still to come": null },
    "written off": { earlier: null, listed: null, "still to come": null },
  };

  const cells = STATE_NAMES.flatMap((state) =>
    (Object.keys(DATES) as When[]).map((when) => ({
      state,
      when,
      list: table[state][when],
    })),
  );

  it.each(cells)("$state, $when: $list", ({ state, when, list }) => {
    const entry = lesson(10, DATES[when], STATES[state]);
    const lists = lessonLists(planner([entry]), FROM, NOW);
    expect(lists).toEqual({
      toConfirm: list === "toConfirm" ? [entry] : [],
      earlier: list === "earlier" ? [entry] : [],
      toReschedule: list === "toReschedule" ? [entry] : [],
      freeWithoutDay: [],
    });
  });

  it("has 21 cells", () => {
    expect(cells).toHaveLength(21);
  });

  it("keeps a lesson of a group with no number of people in its list", () => {
    const entries = [
      lesson(10, "2027-01-08", { groupId: N }),
      lesson(11, "2027-01-12", { groupId: N }),
    ];
    const lists = lessonLists(planner(entries), FROM, NOW);
    expect(ids(lists.earlier)).toEqual([id(10)]);
    expect(ids(lists.toConfirm)).toEqual([id(11)]);
  });

  it("leaves out a lesson whose group is not there", () => {
    const entries = [
      lesson(10, "2027-01-08", { groupId: id(77) }),
      lesson(11, "2027-01-12", { groupId: id(77) }),
      lesson(12, "2027-01-12", { groupId: id(77), status: "postponed" }),
    ];
    expect(lessonLists(planner(entries), FROM, NOW)).toEqual({
      toConfirm: [],
      earlier: [],
      toReschedule: [],
      freeWithoutDay: [],
    });
  });

  it("keeps two lessons of one group on one day", () => {
    const entries = [
      lesson(10, "2027-01-12"),
      lesson(11, "2027-01-12", { status: "postponed" }),
      lesson(12, "2027-01-12", { status: "postponed" }),
    ];
    const lists = lessonLists(planner(entries), FROM, NOW);
    expect(ids(lists.toConfirm)).toEqual([id(10)]);
    expect(ids(lists.toReschedule)).toEqual([id(11), id(12)]);
  });

  it("counts an earlier lesson only once it has ended", () => {
    // The Sunday before the start, 23:00, for a whole day.
    const entry = lesson(10, "2027-01-10", {
      startTime: "23:00",
      minutes: 1440,
    });
    const during = at("2027-01-11T11:00:00.000Z");
    const after = at("2027-01-11T22:00:00.001Z");
    expect(lessonLists(planner([entry]), FROM, during)).toEqual({
      toConfirm: [],
      earlier: [],
      toReschedule: [],
      freeWithoutDay: [],
    });
    expect(lessonLists(planner([entry]), FROM, after).earlier).toEqual([entry]);
  });

  it("counts every earlier lesson, also from years ago", () => {
    const entries = [
      lesson(10, "2001-03-05"),
      lesson(11, "2019-07-01"),
      lesson(12, "2027-01-10"),
    ];
    expect(lessonLists(planner(entries), FROM, NOW).earlier).toHaveLength(3);
  });
});

describe("C2 whether a lesson has ended — boundary value analysis, 3-value", () => {
  type Lesson = Parameters<typeof hasEnded>[0];
  const timed = (
    localDate: string,
    startTime: string,
    minutes: number,
    timeZone = "Europe/Warsaw",
  ): Lesson => ({ localDate, startTime, minutes, timeZone });
  const untimed = (localDate: string, timeZone: string): Lesson => ({
    localDate,
    startTime: null,
    minutes: 90,
    timeZone,
  });

  /** The last moment at which the lesson has not ended. */
  const ends: [string, Lesson, string][] = [
    [
      "90 minutes",
      timed("2027-01-12", "18:00", 90),
      "2027-01-12T18:30:00.000Z",
    ],
    ["5 minutes", timed("2027-01-12", "18:00", 5), "2027-01-12T17:05:00.000Z"],
    [
      "1440 minutes",
      timed("2027-01-12", "18:00", 1440),
      "2027-01-13T17:00:00.000Z",
    ],
    [
      "over midnight",
      timed("2027-01-12", "23:00", 90),
      "2027-01-12T23:30:00.000Z",
    ],
    [
      "in summer time",
      timed("2027-07-12", "18:00", 60),
      "2027-07-12T17:00:00.000Z",
    ],
    [
      "over the spring change: hours that pass",
      timed("2027-03-27", "23:30", 240),
      "2027-03-28T02:30:00.000Z",
    ],
    [
      "over the autumn change: hours that pass",
      timed("2027-10-31", "01:30", 120),
      "2027-10-31T01:30:00.000Z",
    ],
    [
      "in the zone of the lesson, New York",
      timed("2027-01-12", "18:00", 60, "America/New_York"),
      "2027-01-13T00:00:00.000Z",
    ],
    [
      "in the zone of the lesson, Auckland",
      timed("2027-01-12", "18:00", 60, "Pacific/Auckland"),
      "2027-01-12T06:00:00.000Z",
    ],
    [
      "no start time, Warsaw: the last moment of its day",
      untimed("2027-01-12", "Europe/Warsaw"),
      "2027-01-12T22:59:59.999Z",
    ],
    [
      "no start time, Los Angeles: the last moment of its day",
      untimed("2027-01-12", "America/Los_Angeles"),
      "2027-01-13T07:59:59.999Z",
    ],
  ];

  it.each(ends)("%s", (_, entry, last) => {
    const edge = at(last).getTime();
    expect(hasEnded(entry, new Date(edge - 1))).toBe(false);
    expect(hasEnded(entry, new Date(edge))).toBe(false);
    expect(hasEnded(entry, new Date(edge + 1))).toBe(true);
  });

  it("has ended long ago, and has not begun far ahead", () => {
    expect(hasEnded(timed("2001-03-05", "18:00", 90), NOW)).toBe(true);
    expect(hasEnded(untimed("2001-03-05", "Europe/Warsaw"), NOW)).toBe(true);
    expect(hasEnded(timed("2099-03-05", "18:00", 90), NOW)).toBe(false);
    expect(hasEnded(untimed("2099-03-05", "Europe/Warsaw"), NOW)).toBe(false);
  });

  it("waits for the end of the day when the zone is not known", () => {
    const morning = at("2026-06-15T09:00:00.000Z");
    const unknown = "Mars/Olympus_Mons";
    expect(hasEnded(timed("2026-06-15", "00:00", 5, unknown), morning)).toBe(
      false,
    );
    expect(hasEnded(timed("2026-06-12", "00:00", 5, unknown), morning)).toBe(
      true,
    );
  });

  it("keeps a lesson with no time out of the list until its own day ends", () => {
    // 05:00 UTC: 12 January in Los Angeles, and already the 13th in Warsaw.
    const now = at("2027-01-13T05:00:00.000Z");
    const entry = lesson(10, "2027-01-12", {
      startTime: null,
      timeZone: "America/Los_Angeles",
    });
    expect(lessonLists(planner([entry]), "2027-01-11", now)).toEqual({
      toConfirm: [],
      earlier: [],
      toReschedule: [],
      freeWithoutDay: [],
    });
  });

  it("puts a lesson in the list by its own zone, not the zone of the account", () => {
    // 18:00 to 19:00 in New York is 00:00 to 01:00 of the 13th in Warsaw.
    const entry = lesson(10, "2027-01-12", {
      minutes: 60,
      timeZone: "America/New_York",
    });
    const before = at("2027-01-13T00:00:00.000Z");
    const after = at("2027-01-13T00:00:00.001Z");
    expect(
      lessonLists(planner([entry]), "2027-01-11", before).toConfirm,
    ).toEqual([]);
    expect(
      lessonLists(planner([entry]), "2027-01-11", after).toConfirm,
    ).toEqual([entry]);
  });
});

describe("C3 the start of confirming — boundary value analysis, 3-value", () => {
  /** The first moment of a Monday in a zone, and that Monday and the one before. */
  const mondays: [string, string, string, string][] = [
    ["Europe/Warsaw", "2027-01-10T23:00:00.000Z", "2027-01-11", "2027-01-04"],
    [
      "Pacific/Auckland",
      "2027-01-10T11:00:00.000Z",
      "2027-01-11",
      "2027-01-04",
    ],
    [
      "America/Los_Angeles",
      "2027-01-11T08:00:00.000Z",
      "2027-01-11",
      "2027-01-04",
    ],
    // The week of the spring change, and of the turn of a year.
    ["Europe/Warsaw", "2027-03-28T22:00:00.000Z", "2027-03-29", "2027-03-22"],
    ["Europe/Warsaw", "2026-12-27T23:00:00.000Z", "2026-12-28", "2026-12-21"],
  ];

  it.each(mondays)("%s, from %s", (zone, first, monday, before) => {
    const edge = at(first).getTime();
    expect(startOfConfirming(null, new Date(edge - 1), zone)).toBe(before);
    expect(startOfConfirming(null, new Date(edge), zone)).toBe(monday);
    expect(startOfConfirming(null, new Date(edge + 1), zone)).toBe(monday);
  });

  it.each([
    ["2027-01-01T12:00:00.000Z", "2026-12-28"],
    ["2001-05-17T12:00:00.000Z", "2001-05-14"],
    ["2099-12-31T12:00:00.000Z", "2099-12-28"],
  ])("is the Monday of the week of %s", (now, monday) => {
    expect(startOfConfirming(null, at(now), "Europe/Warsaw")).toBe(monday);
  });

  it("never changes after it was saved", () => {
    expect(startOfConfirming("2026-06-08", FAR, "Europe/Warsaw")).toBe(
      "2026-06-08",
    );
  });

  it("uses a saved start as it is, also in the middle of a week", () => {
    // 10 June 2026 is a Wednesday, and the server accepts any real date.
    expect(startOfConfirming("2026-06-10", FAR, "Europe/Warsaw")).toBe(
      "2026-06-10",
    );
    const entries = [lesson(10, "2026-06-09"), lesson(11, "2026-06-10")];
    const lists = lessonLists(planner(entries), "2026-06-10", FAR);
    expect(ids(lists.earlier)).toEqual([id(10)]);
    expect(ids(lists.toConfirm)).toEqual([id(11)]);
  });

  it.each([
    ["2027-01-10", "earlier"],
    ["2027-01-11", "toConfirm"],
    ["2027-01-12", "toConfirm"],
  ] as const)("a lesson of %s is in %s", (date, list) => {
    const entry = lesson(10, date);
    expect(lessonLists(planner([entry]), "2027-01-11", NOW)[list]).toEqual([
      entry,
    ]);
  });

  it("is this week's Monday in the account's zone while none is saved", () => {
    const entries = [lesson(10, "2027-01-10"), lesson(11, "2027-01-11")];
    const lists = lessonLists(planner(entries), null, NOW);
    expect(ids(lists.earlier)).toEqual([id(10)]);
    expect(ids(lists.toConfirm)).toEqual([id(11)]);
  });

  it("takes that Monday in the zone of the account, not another", () => {
    // Monday 11 January in Auckland, still Sunday the 10th in Warsaw.
    const now = at("2027-01-10T12:00:00.000Z");
    const entry = lesson(10, "2027-01-08");
    const there = planner([entry], [group], "Pacific/Auckland");
    expect(lessonLists(there, null, now).earlier).toEqual([entry]);
    expect(lessonLists(planner([entry]), null, now).toConfirm).toEqual([entry]);
  });

  it("goes by the moment that it is given", () => {
    const ahead = planner([lesson(10, "2098-03-05")]);
    expect(ids(lessonLists(ahead, null, FAR).earlier)).toEqual([id(10)]);
    const behind = planner([lesson(10, "2001-03-05")]);
    const before = at("2001-03-01T12:00:00.000Z");
    expect(lessonLists(behind, null, before)).toEqual({
      toConfirm: [],
      earlier: [],
      toReschedule: [],
      freeWithoutDay: [],
    });
  });

  it("splits by the saved date, not by this week", () => {
    const entries = [lesson(10, "2026-06-07"), lesson(11, "2026-06-08")];
    const lists = lessonLists(planner(entries), "2026-06-08", FAR);
    expect(ids(lists.earlier)).toEqual([id(10)]);
    expect(ids(lists.toConfirm)).toEqual([id(11)]);
  });
});

describe("C4 the order of a list — equivalence partitioning of the ties", () => {
  const named = (n: number, name: string, position: number): GroupItem => ({
    ...group,
    id: id(n),
    name,
    position,
  });
  const groups = [
    named(1, "Group 10", 0),
    named(2, "Group 2", 1),
    named(3, "group 3", 3),
    named(4, "Group 3", 2),
    named(5, "Twin", 4),
    named(6, "Twin", 4),
  ];
  const on = (
    n: number,
    groupNumber: number,
    date: string,
    startTime: string | null = "18:00",
  ): LessonItem => lesson(n, date, { groupId: id(groupNumber), startTime });

  /** Each pair is in the order that the list must show. */
  const pairs: [string, LessonItem, LessonItem][] = [
    ["the older day", on(20, 1, "2026-12-31"), on(21, 2, "2027-01-04")],
    [
      "no start time before a time",
      on(20, 1, "2027-01-04", null),
      on(21, 2, "2027-01-04", "00:00"),
    ],
    [
      "the earlier time",
      on(20, 1, "2027-01-04", "09:00"),
      on(21, 2, "2027-01-04", "17:00"),
    ],
    ["numbers in names", on(20, 2, "2027-01-04"), on(21, 1, "2027-01-04")],
    [
      "the position, whatever the case",
      on(21, 4, "2027-01-04"),
      on(20, 3, "2027-01-04"),
    ],
    [
      "the day before the time",
      on(21, 2, "2027-01-04", "19:00"),
      on(20, 1, "2027-01-05", "08:00"),
    ],
    ["the id at last", on(20, 6, "2027-01-04"), on(21, 5, "2027-01-04")],
  ];

  it.each(pairs)("%s", (_, first, second) => {
    for (const status of ["planned", "postponed"] as const) {
      const entries = [second, first].map((entry) => ({ ...entry, status }));
      for (const input of [entries, [...entries].reverse()]) {
        const lists = lessonLists(planner(input, groups), "2026-01-05", NOW);
        const list =
          status === "planned" ? lists.toConfirm : lists.toReschedule;
        expect(ids(list)).toEqual([first.id, second.id]);
      }
    }
  });

  it("orders the earlier lessons in the same way", () => {
    const entries = [on(21, 2, "2027-01-04"), on(20, 1, "2026-12-31")];
    expect(
      ids(lessonLists(planner(entries, groups), "2027-01-11", NOW).earlier),
    ).toEqual([id(20), id(21)]);
  });
});

describe("C5 mark all as completed — state transition testing", () => {
  const entries = [
    // December has its own price.
    lesson(10, "2026-12-28"),
    lesson(11, "2027-01-11"),
    // Moved here from December: December pays for it.
    lesson(12, "2027-01-12", { chargedMonth: "2026-12" }),
    lesson(13, "2027-01-11", { groupId: H }),
    lesson(14, "2027-01-11", { groupId: N }),
    lesson(15, "2027-01-04", { status: "completed", ...closed() }),
    lesson(16, "2027-01-14"),
    lesson(17, "2027-01-05", { groupId: id(77) }),
  ];
  const asked = [...ids(entries), id(404)];
  const run = () => completeAll(planner(entries), asked, NOW);

  it("completes each lesson that the rules allow", () => {
    expect(run().completed).toEqual([id(10), id(11), id(12), id(13)]);
  });

  it("reports each lesson that the rules refuse, and why", () => {
    expect(run().refused).toEqual([
      { lessonId: id(14), reason: "no-participants" },
      { lessonId: id(15), reason: "not-from-here" },
      { lessonId: id(16), reason: "after-today" },
      { lessonId: id(17), reason: "unknown-group" },
      { lessonId: id(404), reason: "unknown-lesson" },
    ]);
  });

  it("saves the price of the charged month on each one", () => {
    const { lessons } = run();
    const saved = (priceMinor: number, currency = "PLN", participants = 4) => ({
      status: "completed",
      closedAt: NOW.toISOString(),
      earned: { priceMinor, participants, currency },
    });
    expect(lessons.slice(0, 4)).toMatchObject([
      saved(45000),
      saved(50000),
      saved(45000),
      saved(1999, "EUR", 2),
    ]);
    expect(lessons.slice(4)).toEqual(entries.slice(4));
    expect(lessons.map(lessonProblem).slice(0, 4)).toEqual([
      null,
      null,
      null,
      null,
    ]);
    expect(lessonSetProblem(lessons)).toBeNull();
  });

  it("sums what they are worth, for each currency", () => {
    // 45,000 × 4 + 50,000 × 4 + 45,000 × 4, and 1,999 × 2.
    expect(run().sums).toEqual({ PLN: 560000, EUR: 3998 });
  });

  it("sums what 'Given' of every lesson rises by", () => {
    const given = (lessons: LessonItem[]) =>
      amountsOf(
        { groups: [group, euros, noNumber], lessons },
        { first: "2000-01-01", last: "2100-12-31" },
      ).byCurrency;
    const { lessons, sums } = run();
    for (const currency of ["PLN", "EUR"]) {
      expect(
        (given(lessons)[currency]?.givenMinor ?? 0) -
          (given(entries)[currency]?.givenMinor ?? 0),
      ).toBe(sums[currency]);
    }
  });

  it("completes nothing a second time: a double click counts once", () => {
    const first = run();
    const second = completeAll(planner(first.lessons), asked, NOW);
    expect(second.completed).toEqual([]);
    expect(second.sums).toEqual({});
    expect(second.lessons).toEqual(first.lessons);
    expect(second.refused.map((entry) => entry.reason)).toEqual([
      "not-from-here",
      "not-from-here",
      "not-from-here",
      "not-from-here",
      "no-participants",
      "not-from-here",
      "after-today",
      "unknown-group",
      "unknown-lesson",
    ]);
  });

  it("changes nothing for an empty list", () => {
    expect(completeAll(planner(entries), [], NOW)).toEqual({
      lessons: entries,
      completed: [],
      refused: [],
      sums: {},
    });
  });

  it("completes only the lessons that it was given", () => {
    const result = completeAll(planner(entries), [id(11)], NOW);
    expect(result.completed).toEqual([id(11)]);
    expect(result.sums).toEqual({ PLN: 200000 });
    expect(result.lessons.filter((entry) => entry.id !== id(11))).toEqual(
      entries.filter((entry) => entry.id !== id(11)),
    );
  });

  it("empties the list of all but the refused lessons", () => {
    const list = (lessons: LessonItem[]) =>
      ids(lessonLists(planner(lessons), "2027-01-11", NOW).toConfirm);
    const { lessons } = completeAll(planner(entries), list(entries), NOW);
    expect(list(lessons)).toEqual([id(14)]);
  });

  it("reports a listed lesson whose day is still to come for the account", () => {
    // 05:00 UTC: 12 January in Los Angeles, 13 January in Auckland.
    const now = at("2027-01-13T05:00:00.000Z");
    const entry = lesson(10, "2027-01-13", {
      startTime: "10:00",
      timeZone: "Pacific/Auckland",
    });
    const there = planner([entry], [group], "America/Los_Angeles");
    const listed = ids(lessonLists(there, "2027-01-11", now).toConfirm);
    expect(listed).toEqual([id(10)]);
    expect(completeAll(there, listed, now).refused).toEqual([
      { lessonId: id(10), reason: "after-today" },
    ]);
  });
});

describe("C6 the steps of one lesson — decision table testing", () => {
  const STEPS: LessonStep[] = [
    "complete",
    "callOff",
    "countAsCompleted",
    "giveDay",
    "writeOff",
    "giveFreeLessonDay",
    "writeOffFreeLesson",
    "undoWriteOffFreeLesson",
    "changeTime",
    "remove",
    "undo",
  ];
  type Steps = Record<LessonStep, Refusal | null>;
  const every = (reason: Refusal | null): Steps =>
    Object.fromEntries(STEPS.map((step) => [step, reason])) as Steps;
  const NONE: Steps = {
    ...every("not-from-here"),
    giveFreeLessonDay: "no-free-lesson-due",
    writeOffFreeLesson: "no-free-lesson-due",
  };
  const only = (allowed: LessonStep[]): Steps => ({
    ...NONE,
    ...Object.fromEntries(allowed.map((step) => [step, null])),
  });
  const PLANNED = only([
    "complete",
    "callOff",
    "countAsCompleted",
    "changeTime",
    "remove",
  ]);
  const WAITS = only(["giveDay", "writeOff", "undo"]);

  const L = id(10);
  const DAY = "2027-01-11";
  const mine = (overrides: Partial<LessonItem> = {}): LessonItem =>
    lesson(10, DAY, overrides);
  /** The new lesson of a move from `mine`. */
  const target = (overrides: Partial<LessonItem> = {}): LessonItem =>
    lesson(999, "2027-01-15", overrides);
  /** Another active lesson of the group on the day of `mine`. */
  const other = lesson(11, DAY);
  const noTimes: GroupItem = { ...group, usualTimes: {} };
  const lateByHer = { status: "postponed", calledOff: "teacher-late" } as const;

  type Case = {
    name: string;
    lessons: LessonItem[];
    groups?: GroupItem[];
    now?: Date;
    steps: Steps;
  };
  const cases: Case[] = [
    { name: "planned", lessons: [mine()], steps: PLANNED },
    {
      name: "completed",
      lessons: [mine(STATES.completed)],
      steps: only(["undo"]),
    },
    {
      name: "cancelled, from before the rule",
      lessons: [mine(STATES.cancelled)],
      steps: only(["undo"]),
    },
    {
      name: "counted as completed",
      lessons: [mine(STATES["counted as completed"])],
      steps: only(["undo"]),
    },
    { name: "postponed", lessons: [mine(STATES.postponed)], steps: WAITS },
    {
      name: "written off",
      lessons: [mine(STATES["written off"])],
      steps: only(["undo"]),
    },
    {
      name: "called off by her late",
      lessons: [mine(lateByHer)],
      steps: only([
        "giveDay",
        "writeOff",
        "undo",
        "giveFreeLessonDay",
        "writeOffFreeLesson",
      ]),
    },
    {
      name: "called off by her late, and the free lesson is on 1 January 2000",
      lessons: [mine(lateByHer), lesson(12, "2000-01-01", { freeFor: L })],
      steps: {
        ...WAITS,
        giveFreeLessonDay: "free-lesson-exists",
        writeOffFreeLesson: "free-lesson-exists",
        undo: "free-lesson-exists",
      },
    },
    {
      name: "called off by her late, with another lesson on 1 January 2000",
      lessons: [mine(lateByHer), lesson(12, "2000-01-01")],
      steps: only([
        "giveDay",
        "writeOff",
        "undo",
        "giveFreeLessonDay",
        "writeOffFreeLesson",
      ]),
    },
    {
      name: "called off by her late, and the free lesson is written off",
      lessons: [mine({ ...lateByHer, freeWrittenOff: true })],
      steps: only(["giveDay", "writeOff", "undo", "undoWriteOffFreeLesson"]),
    },
    {
      name: "moved, the new lesson planned",
      lessons: [mine(STATES.moved), target()],
      steps: only(["undo"]),
    },
    {
      name: "moved, the new lesson given",
      lessons: [mine(STATES.moved), target(STATES.completed)],
      steps: { ...NONE, undo: "new-lesson-not-planned" },
    },
    {
      name: "moved, the old day taken",
      lessons: [mine(STATES.moved), target(), other],
      steps: { ...NONE, undo: "day-taken" },
    },
    {
      name: "counted as completed, the day taken",
      lessons: [mine(STATES["counted as completed"]), other],
      steps: { ...NONE, undo: "day-taken" },
    },
    {
      name: "postponed, the day taken: another day can still be chosen",
      lessons: [mine(STATES.postponed), other],
      steps: { ...WAITS, undo: "day-taken" },
    },
    {
      name: "planned, no number of people",
      lessons: [mine()],
      groups: [{ ...group, participants: null }],
      steps: {
        ...PLANNED,
        complete: "no-participants",
        countAsCompleted: "no-participants",
      },
    },
    {
      name: "postponed, no number of people",
      lessons: [mine(STATES.postponed)],
      groups: [{ ...group, participants: null }],
      steps: { ...WAITS, writeOff: "no-participants" },
    },
    {
      name: "planned, no usual times",
      lessons: [mine()],
      groups: [noTimes],
      steps: { ...PLANNED, changeTime: "no-usual-time" },
    },
    {
      name: "planned with no time, no usual times",
      lessons: [mine({ startTime: null })],
      groups: [noTimes],
      steps: { ...PLANNED, changeTime: "no-usual-time" },
    },
    {
      name: "planned for today",
      lessons: [lesson(10, "2027-01-13")],
      steps: PLANNED,
    },
    {
      name: "planned for tomorrow",
      lessons: [lesson(10, "2027-01-14")],
      steps: { ...PLANNED, complete: "after-today" },
    },
    {
      name: "postponed on 1 January 2000",
      lessons: [lesson(10, "2000-01-01", STATES.postponed)],
      steps: WAITS,
    },
    {
      name: "postponed, with a lesson on 1 January 2000",
      lessons: [mine(STATES.postponed), lesson(11, "2000-01-01")],
      steps: WAITS,
    },
    {
      name: "planned in 2098, asked in 2099",
      lessons: [lesson(10, "2098-03-05")],
      now: FAR,
      steps: PLANNED,
    },
    {
      name: "planned in 2099, asked in 2027",
      lessons: [lesson(10, "2099-03-05")],
      steps: { ...PLANNED, complete: "after-today" },
    },
    {
      name: "no such lesson",
      lessons: [other],
      steps: every("unknown-lesson"),
    },
    {
      name: "no such group",
      lessons: [mine({ groupId: id(77) })],
      steps: every("unknown-group"),
    },
  ];

  it.each(cases)("$name", ({ lessons, groups = [group], now = NOW, steps }) => {
    expect(stepsOf(planner(lessons, groups), L, now)).toEqual(steps);
  });

  const newDay = { to: "2027-02-01", startTime: null, newId: id(500) };
  /** The real steps of each kind, as a screen would send them. */
  const real = (step: LessonStep): LessonAction[] => {
    switch (step) {
      case "callOff":
        return (["participants", "teacher"] as const).flatMap((who) =>
          [false, true].flatMap((late) =>
            [null, newDay].map((chosen) => ({
              type: "callOff" as const,
              who,
              late,
              newDay: chosen,
            })),
          ),
        );
      case "giveDay":
      case "giveFreeLessonDay":
        return [{ type: step, ...newDay }];
      case "changeTime":
        return [{ type: "changeTime", startTime: "19:00" }];
      default:
        return [{ type: step }];
    }
  };

  it.each(cases)(
    "agrees with the step itself — $name",
    ({ lessons, groups = [group], now = NOW }) => {
      const given = planner(lessons, groups);
      const steps = stepsOf(given, L, now);
      for (const step of STEPS) {
        for (const action of real(step)) {
          const result = applyAction(given, L, action, now);
          expect([step, result.ok ? null : result.reason]).toEqual([
            step,
            steps[step],
          ]);
        }
      }
    },
  );
});

describe("C7 the locked days of Lesson dates — decision table testing", () => {
  const MONTH = "2027-01";

  it.each(STATE_NAMES)("a %s lesson", (state) => {
    const entry = lesson(10, "2027-01-12", STATES[state]);
    expect(lockedDays([entry], G, MONTH)).toEqual(
      state === "completed" ? ["2027-01-12"] : [],
    );
  });

  it("locks exactly the ticked days that cannot be removed", () => {
    const entries = STATE_NAMES.map((state, index) =>
      lesson(10 + index, `2027-01-0${String(index + 1)}`, STATES[state]),
    );
    const ticked = entries.filter(
      (entry) => entry.status === "planned" || entry.status === "completed",
    );
    const cannot = ticked.filter(
      (entry) =>
        !applyAction(planner(entries), entry.id, { type: "remove" }, NOW).ok,
    );
    expect(lockedDays(entries, G, MONTH)).toEqual(
      cannot.map((entry) => entry.localDate),
    );
  });

  const given = (
    n: number,
    date: string,
    overrides: Partial<LessonItem> = {},
  ): LessonItem => lesson(n, date, { ...STATES.completed, ...overrides });

  it("takes the days of the month, by the day of the lesson, in order", () => {
    const entries = [
      given(10, "2027-01-31"),
      given(11, "2026-12-31"),
      given(12, "2027-02-01"),
      // Moved into January: it is on a January day.
      given(13, "2027-01-12", { chargedMonth: "2026-12" }),
      // Moved out of January: it is not.
      given(14, "2027-02-03", { chargedMonth: "2027-01" }),
      given(15, "2027-01-01"),
      given(16, "2026-01-15"),
    ];
    expect(lockedDays(entries, G, MONTH)).toEqual([
      "2027-01-01",
      "2027-01-12",
      "2027-01-31",
    ]);
  });

  it("takes the days of the group only", () => {
    const entries = [
      given(10, "2027-01-11", { groupId: H }),
      given(11, "2027-01-12"),
    ];
    expect(lockedDays(entries, G, MONTH)).toEqual(["2027-01-12"]);
    expect(lockedDays(entries, H, MONTH)).toEqual(["2027-01-11"]);
  });

  it("is empty for a month with no lessons", () => {
    expect(lockedDays([], G, MONTH)).toEqual([]);
    expect(lockedDays([given(10, "2027-01-12")], G, "2099-01")).toEqual([]);
  });
});

describe("C8 the question before a group is deleted — equivalence partitioning", () => {
  const of = (lessons: LessonItem[], groupId = G) =>
    groupDeletionOf(planner(lessons), groupId);
  const entries = [
    lesson(10, "2001-03-05", { status: "completed", ...closed() }),
    // Given in the currency that the group had then, and in another year.
    lesson(11, "2099-03-05", {
      status: "completed",
      ...closed(1000, 3, "EUR"),
    }),
    lesson(12, "2027-01-04", STATES["counted as completed"]),
    lesson(13, "2027-01-05"),
    lesson(14, "2027-01-06", STATES.cancelled),
    lesson(15, "2027-01-07", STATES.postponed),
    lesson(16, "2027-01-08", STATES.moved),
    lesson(999, "2027-01-15"),
    lesson(17, "2027-01-11", STATES["written off"]),
    lesson(20, "2027-01-04", {
      groupId: H,
      status: "completed",
      ...closed(1999, 2, "EUR"),
    }),
  ];

  it("names every lesson item, and what 'Given' loses", () => {
    // EUR: 1,000 × 3.
    expect(of(entries)).toEqual({
      lessons: 9,
      given: 2,
      cancelledStillPaid: 1,
      // One waits, and one is on its new day.
      owed: 2,
      // PLN: 45,000 × 4 three times, one of them written off.
      lostByCurrency: { PLN: 540000, EUR: 3000 },
    });
  });

  it("counts the lessons of that group only", () => {
    expect(of(entries, H)).toEqual({
      lessons: 1,
      given: 1,
      cancelledStillPaid: 0,
      owed: 0,
      lostByCurrency: { EUR: 3998 },
    });
  });

  it("loses no money when nothing was given or paid", () => {
    expect(
      of([
        lesson(10, "2027-01-05"),
        lesson(11, "2027-01-06", STATES.cancelled),
      ]),
    ).toEqual({
      lessons: 2,
      given: 0,
      cancelledStillPaid: 0,
      owed: 0,
      lostByCurrency: {},
    });
  });

  it("loses the money of a lesson cancelled late, with nothing given", () => {
    expect(
      of([lesson(12, "2027-01-04", STATES["counted as completed"])]),
    ).toEqual({
      lessons: 1,
      given: 0,
      cancelledStillPaid: 1,
      owed: 0,
      lostByCurrency: { PLN: 180000 },
    });
  });

  it("names the currency of a given lesson at price 0", () => {
    const free = lesson(10, "2027-01-04", {
      status: "completed",
      ...closed(0),
    });
    expect(of([free])).toMatchObject({
      given: 1,
      lostByCurrency: { PLN: 0 },
    });
  });

  it("counts two lessons of one day", () => {
    const sameDay = [
      lesson(10, "2027-01-04", { status: "completed", ...closed() }),
      lesson(12, "2027-01-04", STATES["counted as completed"]),
    ];
    expect(of(sameDay)).toEqual({
      lessons: 2,
      given: 1,
      cancelledStillPaid: 1,
      owed: 0,
      lostByCurrency: { PLN: 360000 },
    });
  });

  it("is all zeros for a group with no lessons", () => {
    expect(of([])).toEqual({
      lessons: 0,
      given: 0,
      cancelledStillPaid: 0,
      owed: 0,
      lostByCurrency: {},
    });
  });
});

describe("8.11 C8 what a group is owed — decision table testing", () => {
  const X = id(10);
  const waits = lesson(10, "2027-01-08", STATES.postponed);
  const lateByHer = lesson(10, "2027-01-08", {
    status: "postponed",
    calledOff: "teacher-late",
  });
  const movedLate = {
    ...lateByHer,
    status: "moved",
    movedTo: id(999),
  } as const;
  const free = (overrides: Partial<LessonItem> = {}): LessonItem =>
    lesson(12, "2027-01-20", { freeFor: X, ...overrides });
  const newLesson = lesson(999, "2027-01-15");
  const owed = (withDay: number, withoutDay: number) => ({
    lessons: withDay + withoutDay,
    withDay,
    withoutDay,
  });
  const nothing = owed(0, 0);

  /** The lessons, what is owed, and how many lines each list shows. */
  const cases: [string, LessonItem[], ReturnType<typeof owed>][] = [
    ["no lessons", [], nothing],
    ["a planned lesson", [lesson(10, "2027-01-08")], nothing],
    ["a given lesson", [lesson(10, "2027-01-08", STATES.completed)], nothing],
    [
      "counted as completed",
      [lesson(10, "2027-01-08", STATES["counted as completed"])],
      nothing,
    ],
    [
      "cancelled and not paid, from before the rule",
      [lesson(10, "2027-01-08", STATES.cancelled)],
      nothing,
    ],
    ["a lesson that waits", [waits], owed(0, 1)],
    [
      "a lesson that waits from before the rule",
      [lesson(10, "2027-01-08", { status: "postponed" })],
      owed(0, 1),
    ],
    ["written off", [lesson(10, "2027-01-08", STATES["written off"])], nothing],
    [
      "on a new day",
      [lesson(10, "2027-01-08", STATES.moved), newLesson],
      owed(1, 0),
    ],
    [
      "given on the new day",
      [
        lesson(10, "2027-01-08", STATES.moved),
        { ...newLesson, ...STATES.completed },
      ],
      nothing,
    ],
    ["called off by her late", [lateByHer], owed(0, 2)],
    [
      "called off by her late, with the new day now",
      [movedLate, newLesson],
      owed(1, 1),
    ],
    ["both have a day", [movedLate, newLesson, free()], owed(2, 0)],
    [
      "the free lesson moved: it counts once",
      [
        movedLate,
        newLesson,
        free({ status: "moved", movedTo: id(13), calledOff: "teacher" }),
        lesson(13, "2027-01-21", { freeFor: X }),
      ],
      owed(2, 0),
    ],
    [
      "the free lesson waits",
      [
        movedLate,
        newLesson,
        free({ status: "postponed", calledOff: "teacher" }),
      ],
      owed(1, 1),
    ],
    [
      "the free lesson was called off by her late again: one more",
      [
        movedLate,
        newLesson,
        free({ status: "postponed", calledOff: "teacher-late" }),
      ],
      owed(1, 2),
    ],
    [
      "the free lesson is given",
      [lateByHer, free({ ...STATES.completed, ...closed(0) })],
      owed(0, 1),
    ],
    [
      "the free lesson with no day is no longer owed",
      [{ ...lateByHer, freeWrittenOff: true }],
      owed(0, 1),
    ],
    [
      "the lesson is no longer owed, its free lesson is",
      [{ ...lateByHer, status: "written_off", ...closed() }],
      owed(0, 1),
    ],
  ];

  it.each(cases)("%s", (_title, lessons, expected) => {
    expect(owedOf(frozen(lessons), G)).toEqual(expected);
  });

  it.each(cases)(
    "the two lists show what has no day — %s",
    (_title, lessons, expected) => {
      const lists = lessonLists(planner(lessons), "2027-01-01", NOW);
      expect(lists.toReschedule.length + lists.freeWithoutDay.length).toBe(
        expected.withoutDay,
      );
    },
  );

  it("counts the lessons of that group only", () => {
    const others = { ...lateByHer, id: id(30), groupId: H };
    expect(owedOf([waits, others], G)).toEqual(owed(0, 1));
    expect(owedOf([waits, others], H)).toEqual(owed(0, 2));
  });

  it("lists the lesson that a free lesson is due for, oldest first, and not of a group that is not there", () => {
    const entries = [
      lateByHer,
      { ...lateByHer, id: id(31), localDate: "2026-12-07" },
      { ...lateByHer, id: id(32), groupId: id(77) },
    ];
    const lists = lessonLists(planner(entries), null, NOW);
    expect(ids(lists.freeWithoutDay)).toEqual([id(31), id(10)]);
  });
});

describe("the lessons of these tests — equivalence partitioning", () => {
  it.each(STATE_NAMES)("a %s lesson is one the tables can hold", (state) => {
    expect(lessonProblem(lesson(10, "2027-01-12", STATES[state]))).toBeNull();
  });
});
