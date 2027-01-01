import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";

import {
  CHANGES_MAX_ITEMS,
  groupProblem,
  isTimeZone,
  lessonProblem,
  lessonSetProblem,
  parseChanges,
  parseReplace,
  sameValue,
} from "../shared/planner/changes.ts";

import type { LessonItem } from "../shared/planner/types.ts";

import { completed, group, lesson } from "./planner-harness.ts";

/**
 * The checks of `shared/planner/changes.ts` (batch 8.4, test conditions C1 to
 * C4). Component tests: the functions are pure, and batch 8.5 runs the same
 * ones in the browser. The route tests in `planner-save.test.ts` show that a
 * refusal here is a `400`.
 *
 * The oracle for each limit is the `check` of the table in `db/schema.ts`: a
 * value accepted here must be accepted there, and a value the database would
 * refuse with an error that is not a rule (SQLSTATE class 22) must be refused
 * here (C4).
 */

const G = group();

/** Each row of a table with "accepted" or "refused" for its title. */
const labelled = <T>(rows: [string, T, boolean][]) =>
  rows.map(
    ([title, value, accepted]) =>
      [title, accepted ? "accepted" : "refused", value, accepted] as const,
  );
const GID = G.id;

describe("C1 the form of a changes body — equivalence partitioning, 2-value BVA for the known replacement", () => {
  const valid = [
    ["a new group", { kind: "group", id: GID, base: null, value: G }],
    [
      "a lesson with a base",
      {
        kind: "lesson",
        id: "0b9a3c84-5b0e-4c1e-9a55-3f1d1c2b7a10",
        base: "2026-12-18T10:00:00.000Z",
        value: lesson(GID, { id: "0b9a3c84-5b0e-4c1e-9a55-3f1d1c2b7a10" }),
      },
    ],
    [
      "the settings",
      {
        kind: "settings",
        id: "settings",
        base: null,
        value: { defaultCurrency: "PLN" },
      },
    ],
    [
      "a template of null",
      { kind: "template", id: "template", base: null, value: null },
    ],
    [
      "the time zone",
      {
        kind: "timeZone",
        id: "timeZone",
        base: "2026-12-18T10:00:00.000Z",
        value: "America/New_York",
      },
    ],
    [
      "a deleted group",
      {
        kind: "group",
        id: GID,
        base: "2026-12-18T10:00:00.000Z",
        deleted: true,
        lessons: [],
      },
    ],
  ] as const;

  it.each(valid)("accepts %s", (_title, change) => {
    const parsed = parseChanges({ changes: [change] });
    expect(parsed).toEqual({ request: { changes: [change] } });
  });

  it("accepts an empty list", () => {
    expect(parseChanges({ changes: [] })).toEqual({ request: { changes: [] } });
  });

  // Batch 8.6c, C7: the last replacement the device knows. An older tab does
  // not send it (the cases above).
  it.each([0, 1, 2_147_483_647])(
    "accepts a known replacement of %i",
    (replacedRevision) => {
      expect(parseChanges({ changes: [], replacedRevision })).toEqual({
        request: { changes: [], replacedRevision },
      });
    },
  );

  it.each([[-1], [2_147_483_648], [1.5], ["3"], [null]])(
    "refuses a known replacement of %j, by its name",
    (replacedRevision) => {
      expect(parseChanges({ changes: [], replacedRevision })).toEqual({
        error: "replacedRevision must be a whole number, 0 or more",
      });
    },
  );

  const invalid: [string, unknown][] = [
    ["not an object", [1]],
    ["no changes list", {}],
    ["a field beside changes", { changes: [], revision: 1 }],
    ["a change that is not an object", { changes: [7] }],
    [
      "an unknown kind",
      { changes: [{ kind: "month", id: "x", base: null, value: 1 }] },
    ],
    [
      "an id in capitals",
      {
        changes: [
          {
            kind: "group",
            id: GID.toUpperCase(),
            base: null,
            value: { ...G, id: GID.toUpperCase() },
          },
        ],
      },
    ],
    [
      "an id that is not a UUID",
      {
        changes: [
          { kind: "group", id: "g1", base: null, value: { ...G, id: "g1" } },
        ],
      },
    ],
    [
      "an id that is not the value's id",
      { changes: [{ kind: "group", id: randomUUID(), base: null, value: G }] },
    ],
    [
      "a settings id that is not its kind",
      {
        changes: [
          {
            kind: "settings",
            id: "s",
            base: null,
            value: { defaultCurrency: "PLN" },
          },
        ],
      },
    ],
    [
      "a base that is not the server's form",
      {
        changes: [
          { kind: "group", id: GID, base: "2026-12-18 10:00", value: G },
        ],
      },
    ],
    [
      "a base without milliseconds",
      {
        changes: [
          { kind: "group", id: GID, base: "2026-12-18T10:00:00Z", value: G },
        ],
      },
    ],
    ["no base field", { changes: [{ kind: "group", id: GID, value: G }] }],
    [
      "a value and deleted together",
      {
        changes: [
          { kind: "group", id: GID, base: null, value: G, deleted: true },
        ],
      },
    ],
    [
      "neither a value nor deleted",
      { changes: [{ kind: "group", id: GID, base: null }] },
    ],
    [
      "deleted that is not true",
      { changes: [{ kind: "group", id: GID, base: null, deleted: 1 }] },
    ],
    [
      "a deleted time zone",
      {
        changes: [
          { kind: "timeZone", id: "timeZone", base: null, deleted: true },
        ],
      },
    ],
    [
      "a deleted template",
      {
        changes: [
          { kind: "template", id: "template", base: null, deleted: true },
        ],
      },
    ],
    [
      "an unknown field on a change",
      {
        changes: [{ kind: "group", id: GID, base: null, value: G, note: "x" }],
      },
    ],
    [
      "the same item twice",
      {
        changes: [
          { kind: "group", id: GID, base: null, value: G },
          {
            kind: "group",
            id: GID,
            base: "2026-12-18T10:00:00.000Z",
            deleted: true,
          },
        ],
      },
    ],
    [
      "settings the documents refuse",
      {
        changes: [
          {
            kind: "settings",
            id: "settings",
            base: null,
            value: { defaultCurrency: "" },
          },
        ],
      },
    ],
    [
      "a template that is a number",
      { changes: [{ kind: "template", id: "template", base: null, value: 5 }] },
    ],
    [
      "a time zone that is an offset",
      {
        changes: [
          { kind: "timeZone", id: "timeZone", base: null, value: "+01:00" },
        ],
      },
    ],
    [
      "a group that breaks a limit",
      {
        changes: [
          {
            kind: "group",
            id: GID,
            base: null,
            value: { ...G, priceMinor: -1 },
          },
        ],
      },
    ],
  ];

  it.each(invalid)("refuses %s", (_title, body) => {
    expect(parseChanges(body)).toHaveProperty("error");
  });

  it(`refuses more than ${String(CHANGES_MAX_ITEMS)} changes`, () => {
    const many = Array.from({ length: CHANGES_MAX_ITEMS + 1 }, () => {
      const item = group();
      return { kind: "group", id: item.id, base: null, value: item };
    });
    expect(parseChanges({ changes: many })).toHaveProperty("error");
  });

  it("names the change it refused, by its place in the list", () => {
    const parsed = parseChanges({
      changes: [
        { kind: "group", id: GID, base: null, value: G },
        { kind: "group", id: "g1", base: null, value: { ...G, id: "g1" } },
      ],
    });
    expect(parsed).toEqual({
      error: expect.stringContaining("change 2") as unknown,
    });
  });
});

describe("C2 the limits of a group — 3-value BVA and equivalence partitioning", () => {
  const cases: [string, Partial<Record<keyof typeof G, unknown>>, boolean][] = [
    ["price -1", { priceMinor: -1 }, false],
    ["price 0", { priceMinor: 0 }, true],
    ["price 1", { priceMinor: 1 }, true],
    ["price 99,999,999", { priceMinor: 99_999_999 }, true],
    ["price 100,000,000", { priceMinor: 100_000_000 }, true],
    ["price 100,000,001", { priceMinor: 100_000_001 }, false],
    ["price 1.5 (not whole)", { priceMinor: 1.5 }, false],
    ["price as text", { priceMinor: "100" }, false],
    ["participants null", { participants: null }, true],
    ["participants 0", { participants: 0 }, false],
    ["participants 1", { participants: 1 }, true],
    ["participants 2", { participants: 2 }, true],
    ["participants 499", { participants: 499 }, true],
    ["participants 500", { participants: 500 }, true],
    ["participants 501", { participants: 501 }, false],
    ["usual minutes 4", { usualMinutes: 4 }, false],
    ["usual minutes 5", { usualMinutes: 5 }, true],
    ["usual minutes 6", { usualMinutes: 6 }, true],
    ["usual minutes 1439", { usualMinutes: 1439 }, true],
    ["usual minutes 1440", { usualMinutes: 1440 }, true],
    ["usual minutes 1441", { usualMinutes: 1441 }, false],
    ["position -1", { position: -1 }, false],
    ["position 0", { position: 0 }, true],
    ["position 2,147,483,647", { position: 2_147_483_647 }, true],
    ["position 2,147,483,648", { position: 2_147_483_648 }, false],
    ["currency PLN", { currency: "PLN" }, true],
    ["currency pln", { currency: "pln" }, false],
    ["currency zł", { currency: "zł" }, false],
    ["currency PLNX", { currency: "PLNX" }, false],
    ["name blank", { name: "  " }, false],
    ["name a tab only", { name: "\t" }, false],
    ["name with spaces around", { name: " Group " }, true],
    ["name not text", { name: 5 }, false],
    ["usual times Monday 17:00", { usualTimes: { "1": "17:00" } }, true],
    [
      "usual times Sunday 00:00 and 23:59",
      { usualTimes: { "7": "00:00", "6": "23:59" } },
      true,
    ],
    ["usual times day 0", { usualTimes: { "0": "17:00" } }, false],
    ["usual times day 8", { usualTimes: { "8": "17:00" } }, false],
    ["usual times 24:00", { usualTimes: { "1": "24:00" } }, false],
    ["usual times 7:00", { usualTimes: { "1": "7:00" } }, false],
    ["usual times an array", { usualTimes: { "1": ["17:00"] } }, false],
    ["usual times a list", { usualTimes: ["17:00"] }, false],
    ["months 2027-01 at 0", { months: { "2027-01": 0 } }, true],
    ["months 2027-13", { months: { "2027-13": 100 } }, false],
    ["months 2027-1", { months: { "2027-1": 100 } }, false],
    ["months price 100,000,001", { months: { "2027-01": 100_000_001 } }, false],
    ["months price -1", { months: { "2027-01": -1 } }, false],
    ["months a list", { months: [] }, false],
    ["id not a UUID", { id: "g1" }, false],
  ];

  it.each(labelled(cases))("%s → %s", (_title, _label, overrides, accepted) => {
    const problem = groupProblem({ ...G, ...overrides });
    if (accepted) expect(problem).toBeNull();
    else expect(problem).toEqual(expect.any(String));
  });

  it("refuses a field the tables do not hold", () => {
    expect(groupProblem({ ...G, colour: "red" })).toEqual(expect.any(String));
  });

  it("refuses a group with a field missing", () => {
    const missing: Record<string, unknown> = { ...G };
    delete missing["participants"];
    expect(groupProblem(missing)).toEqual(expect.any(String));
  });
});

describe("C3 the rules of a lesson — decision table testing", () => {
  const L = lesson(GID);
  const closed = {
    closedAt: "2027-01-12T18:00:00.000Z",
    earned: { priceMinor: 25000, participants: 4, currency: "UAH" },
  };
  const target = randomUUID();

  // Status × still paid × closed and earned × moved to: the rules of
  // lessons_still_paid_check, lessons_closed_check and lessons_moved_to_check.
  const table: [string, Partial<Record<keyof typeof L, unknown>>, boolean][] = [
    ["R1 planned, open", { status: "planned" }, true],
    ["R2 planned, closed", { status: "planned", ...closed }, false],
    ["R3 planned, still paid", { status: "planned", stillPaid: true }, false],
    ["R4 completed, closed", { status: "completed", ...closed }, true],
    ["R5 completed, open", { status: "completed" }, false],
    [
      "R6 completed, still paid",
      { status: "completed", stillPaid: true, ...closed },
      false,
    ],
    ["R7 cancelled, open", { status: "cancelled" }, true],
    [
      "R8 cancelled late, still paid and closed",
      { status: "cancelled", stillPaid: true, ...closed },
      true,
    ],
    [
      "R9 cancelled, still paid, open",
      { status: "cancelled", stillPaid: true },
      false,
    ],
    [
      "R10 cancelled, closed, not paid",
      { status: "cancelled", ...closed },
      false,
    ],
    ["R11 postponed, open", { status: "postponed" }, true],
    ["R12 postponed, closed", { status: "postponed", ...closed }, false],
    ["R13 moved, with a target", { status: "moved", movedTo: target }, true],
    ["R14 moved, no target", { status: "moved" }, false],
    [
      "R15 planned, with a target",
      { status: "planned", movedTo: target },
      false,
    ],
    ["R16 moved to itself", { status: "moved", movedTo: L.id }, false],
    [
      "R17 a closed time without earned",
      { status: "completed", closedAt: closed.closedAt },
      false,
    ],
  ];

  it.each(labelled(table))("%s → %s", (_title, _label, overrides, accepted) => {
    const problem = lessonProblem({ ...L, ...overrides });
    if (accepted) expect(problem).toBeNull();
    else expect(problem).toEqual(expect.any(String));
  });
});

/**
 * Batch 8.11, C12: the three optional fields and the status `written_off`. The
 * oracle is "The database checks" of the design of 2027-01-01, and "A field is
 * there only when it says something".
 */
describe("8.11 C12 the fields of the cancel rule — decision table testing and equivalence partitioning", () => {
  const L = lesson(GID);
  const other = randomUUID();
  const closed = {
    closedAt: "2027-01-12T18:00:00.000Z",
    earned: { priceMinor: 25000, participants: 4, currency: "UAH" },
  };
  const states = {
    planned: {},
    completed: { status: "completed", ...closed },
    "cancelled, not paid": { status: "cancelled" },
    "cancelled, still paid": {
      status: "cancelled",
      stillPaid: true,
      ...closed,
    },
    postponed: { status: "postponed" },
    moved: { status: "moved", movedTo: other },
    "written off": { status: "written_off", ...closed },
  };
  type State = keyof typeof states;
  const VALUES = [
    "participants",
    "participants-late",
    "teacher",
    "teacher-late",
  ];
  /** The states that take each value of `calledOff`. */
  const ANY: State[] = ["postponed", "moved", "written off"];
  const takes: Record<string, State[]> = {
    participants: ANY,
    "participants-late": [...ANY, "cancelled, still paid"],
    teacher: ANY,
    "teacher-late": ANY,
  };
  const names = Object.keys(states) as State[];

  it.each(names)("%s, with none of the fields: accepted", (state) => {
    expect(lessonProblem({ ...L, ...states[state] })).toBeNull();
  });

  it.each(
    names.flatMap((state) =>
      VALUES.map(
        (value) =>
          [
            state,
            value,
            (takes[value] ?? []).includes(state) ? "accepted" : "refused",
          ] as const,
      ),
    ),
  )("%s, called off: %s → %s", (state, calledOff, expected) => {
    const problem = lessonProblem({ ...L, ...states[state], calledOff });
    if (expected === "accepted") expect(problem).toBeNull();
    else expect(problem).toEqual(expect.any(String));
  });

  it.each(
    names.flatMap((state) =>
      [undefined, ...VALUES].map((value) => [state, value] as const),
    ),
  )(
    "%s, called off: %s, the free lesson written off: only after a late call-off by her",
    (state, value) => {
      const problem = lessonProblem({
        ...L,
        ...states[state],
        ...(value === undefined ? {} : { calledOff: value }),
        freeWrittenOff: true,
      });
      if (value === "teacher-late" && ANY.includes(state)) {
        expect(problem).toBeNull();
      } else expect(problem).toEqual(expect.any(String));
    },
  );

  const earnedAt = (priceMinor: number) => ({
    closedAt: closed.closedAt,
    earned: { ...closed.earned, priceMinor },
  });
  const values: [string, Record<string, unknown>, boolean][] = [
    ["a free lesson, planned", { freeFor: other }, true],
    [
      "a free lesson, given at 0",
      { freeFor: other, status: "completed", ...earnedAt(0) },
      true,
    ],
    [
      "a free lesson, given at 1",
      { freeFor: other, status: "completed", ...earnedAt(1) },
      false,
    ],
    [
      "a free lesson, written off at 1",
      { freeFor: other, status: "written_off", ...earnedAt(1) },
      false,
    ],
    ["a free lesson for itself", { freeFor: L.id }, false],
    ["free for no UUID", { freeFor: "l2" }, false],
    ["free for a UUID in capitals", { freeFor: other.toUpperCase() }, false],
    // A field is there only when it says something.
    ["free for null", { freeFor: null }, false],
    ["called off null", { status: "postponed", calledOff: null }, false],
    ["called off empty", { status: "postponed", calledOff: "" }, false],
    [
      "called off by nobody known",
      { status: "postponed", calledOff: "student" },
      false,
    ],
    [
      "the free lesson not written off",
      { status: "postponed", calledOff: "teacher-late", freeWrittenOff: false },
      false,
    ],
    [
      "the free lesson written off: null",
      { status: "postponed", calledOff: "teacher-late", freeWrittenOff: null },
      false,
    ],
    ["written off, open", { status: "written_off" }, false],
    [
      "written off, still paid",
      { status: "written_off", stillPaid: true, ...closed },
      false,
    ],
    [
      "written off, moved",
      { status: "written_off", movedTo: other, ...closed },
      false,
    ],
  ];

  it.each(labelled(values))("%s → %s", (_title, _label, fields, accepted) => {
    const problem = lessonProblem({ ...L, ...fields });
    if (accepted) expect(problem).toBeNull();
    else expect(problem).toEqual(expect.any(String));
  });
});

describe("8.11 C13 a free lesson and its lesson, in a whole set — decision table testing", () => {
  const source = lesson(GID, {
    localDate: "2027-01-05",
    status: "postponed",
    calledOff: "teacher-late",
  });
  const free = (overrides: Partial<LessonItem> = {}): LessonItem =>
    lesson(GID, {
      localDate: "2027-01-19",
      freeFor: source.id,
      ...overrides,
    });
  const onward = free({ localDate: "2027-01-26" });
  const ordinary = lesson(GID, { localDate: "2027-01-26" });
  const elsewhere = group({ position: 1 });
  const NOT_DUE =
    "a free lesson points to a lesson that has no free lesson due";
  const TWICE = "a lesson has two free lessons";
  const LOST = "a lesson and its new lesson are not free for the same lesson";

  const cases: [string, LessonItem[], string | null][] = [
    ["one free lesson", [source, free()], null],
    ["the order does not count", [free(), source], null],
    [
      "the free lesson moved on, and its new lesson is free too",
      [source, free({ status: "moved", movedTo: onward.id }), onward],
      null,
    ],
    [
      "the source moved on",
      [{ ...source, status: "moved", movedTo: ordinary.id }, ordinary, free()],
      null,
    ],
    ["its lesson is not there", [free()], NOT_DUE],
    [
      "its lesson is in another group",
      [{ ...source, groupId: elsewhere.id }, free()],
      NOT_DUE,
    ],
    ...(["participants", "participants-late", "teacher"] as const).map(
      (calledOff): [string, LessonItem[], string] => [
        `its lesson was called off: ${calledOff}`,
        [{ ...source, calledOff }, free()],
        NOT_DUE,
      ],
    ),
    [
      "its lesson is planned again",
      [lesson(GID, { id: source.id, localDate: "2027-01-05" }), free()],
      NOT_DUE,
    ],
    [
      "its lesson says that the free one is written off",
      [{ ...source, freeWrittenOff: true }, free()],
      NOT_DUE,
    ],
    [
      "two free lessons for one lesson",
      [source, free(), free({ localDate: "2027-01-20" })],
      TWICE,
    ],
    [
      "a second one, also when the first is written off",
      [
        source,
        free({
          status: "written_off",
          closedAt: "2027-01-12T18:00:00.000Z",
          earned: { priceMinor: 0, participants: 4, currency: "UAH" },
        }),
        free({ localDate: "2027-01-20" }),
      ],
      TWICE,
    ],
    [
      "the free lesson moved on to a lesson that is charged",
      [source, free({ status: "moved", movedTo: ordinary.id }), ordinary],
      LOST,
    ],
    [
      "a paid lesson moved on to a free one",
      [
        source,
        lesson(GID, {
          localDate: "2027-01-21",
          status: "moved",
          movedTo: onward.id,
        }),
        onward,
      ],
      LOST,
    ],
  ];

  it.each(cases)("%s", (_title, lessons, problem) => {
    for (const entry of lessons) expect(lessonProblem(entry)).toBeNull();
    expect(lessonSetProblem(lessons)).toBe(problem);
    const body = {
      revision: 3,
      timeZone: "Europe/Warsaw",
      groups: [G, elsewhere],
      lessons,
      settings: { defaultCurrency: "UAH" },
      template: null,
    };
    expect(parseReplace(body)).toEqual(
      problem === null ? { request: body } : { error: problem },
    );
  });
});

describe("C3 the limits of a lesson — 3-value BVA and equivalence partitioning", () => {
  const L = lesson(GID);
  const cases: [string, Partial<Record<keyof typeof L, unknown>>, boolean][] = [
    ["minutes 4", { minutes: 4 }, false],
    ["minutes 5", { minutes: 5 }, true],
    ["minutes 1440", { minutes: 1440 }, true],
    ["minutes 1441", { minutes: 1441 }, false],
    ["start time null", { startTime: null }, true],
    ["start time 00:00", { startTime: "00:00" }, true],
    ["start time 23:59", { startTime: "23:59" }, true],
    ["start time 24:00", { startTime: "24:00" }, false],
    ["start time 17:60", { startTime: "17:60" }, false],
    ["date 2028-02-29", { localDate: "2028-02-29" }, true],
    ["date 2027-02-29", { localDate: "2027-02-29" }, false],
    ["date 2027-1-5", { localDate: "2027-1-5" }, false],
    ["charged month 2027-12", { chargedMonth: "2027-12" }, true],
    ["charged month 2027-13", { chargedMonth: "2027-13" }, false],
    ["status unknown", { status: "done" }, false],
    ["time zone UTC", { timeZone: "UTC" }, true],
    ["time zone unknown", { timeZone: "Mars/Olympus" }, false],
    ["time zone blank", { timeZone: "" }, false],
    ["group id not a UUID", { groupId: "g1" }, false],
    ["moved to not a UUID", { status: "moved", movedTo: "l2" }, false],
    ["still paid not a boolean", { stillPaid: "no" }, false],
  ];

  it.each(labelled(cases))("%s → %s", (_title, _label, overrides, accepted) => {
    const problem = lessonProblem({ ...L, ...overrides });
    if (accepted) expect(problem).toBeNull();
    else expect(problem).toEqual(expect.any(String));
  });

  const earned: [string, unknown, boolean][] = [
    [
      "earned price 100,000,000",
      { priceMinor: 100_000_000, participants: 1, currency: "UAH" },
      true,
    ],
    [
      "earned price 100,000,001",
      { priceMinor: 100_000_001, participants: 1, currency: "UAH" },
      false,
    ],
    [
      "earned participants 500",
      { priceMinor: 1, participants: 500, currency: "UAH" },
      true,
    ],
    [
      "earned participants 501",
      { priceMinor: 1, participants: 501, currency: "UAH" },
      false,
    ],
    [
      "earned participants 0",
      { priceMinor: 1, participants: 0, currency: "UAH" },
      false,
    ],
    [
      "earned currency uah",
      { priceMinor: 1, participants: 1, currency: "uah" },
      false,
    ],
    [
      "earned with an extra field",
      { priceMinor: 1, participants: 1, currency: "UAH", tip: 1 },
      false,
    ],
  ];

  it.each(labelled(earned))("%s → %s", (_title, _label, value, accepted) => {
    const problem = lessonProblem(completed(GID, { earned: value as never }));
    if (accepted) expect(problem).toBeNull();
    else expect(problem).toEqual(expect.any(String));
  });

  it("refuses a field the tables do not hold", () => {
    expect(lessonProblem({ ...L, note: "x" })).toEqual(expect.any(String));
  });
});

describe("C4 what the database cannot hold is refused — error guessing", () => {
  const cases: [string, unknown][] = [
    ["U+0000 in a group name", { ...G, name: "Group\u0000" }],
    ["a lone surrogate in a group name", { ...G, name: "Group \ud800" }],
    ["a lone low surrogate in a group name", { ...G, name: "\udc00 Group" }],
    [
      "a price of 1e400 (Infinity)",
      { ...G, priceMinor: Number.POSITIVE_INFINITY },
    ],
    ["a price that is NaN", { ...G, priceMinor: Number.NaN }],
  ];

  it.each(cases)("refuses a group with %s", (_title, value) => {
    expect(groupProblem(value)).toEqual(expect.any(String));
  });

  const lessons: [string, unknown][] = [
    ["the date 0000-01-01", lesson(GID, { localDate: "0000-01-01" })],
    [
      "a closed time in the year 0000",
      completed(GID, { closedAt: "0000-01-12T18:00:00.000Z" }),
    ],
    [
      "a closed time that is not the server's form",
      completed(GID, { closedAt: "2027-01-12T18:00:00Z" }),
    ],
    [
      "a closed time that does not exist",
      completed(GID, { closedAt: "2027-02-30T18:00:00.000Z" }),
    ],
    ["U+0000 in a time zone", lesson(GID, { timeZone: "UTC\u0000" })],
  ];

  it.each(lessons)("refuses a lesson with %s", (_title, value) => {
    expect(lessonProblem(value)).toEqual(expect.any(String));
  });

  it("refuses a value nested 5,000 levels deep, and does not throw", () => {
    let deep: unknown = "x";
    for (let level = 0; level < 5000; level += 1) deep = [deep];
    expect(groupProblem({ ...G, name: deep })).toEqual(expect.any(String));
    expect(lessonProblem({ ...lesson(GID), earned: deep })).toEqual(
      expect.any(String),
    );
  });

  it("keeps a name with an emoji (a pair of surrogates)", () => {
    expect(groupProblem({ ...G, name: "Group 🎹" })).toBeNull();
  });

  it("refuses a template with U+0000 or a lone surrogate", () => {
    for (const value of ["Hi\u0000", "Hi \ud83c"]) {
      expect(
        parseChanges({
          changes: [{ kind: "template", id: "template", base: null, value }],
        }),
      ).toHaveProperty("error");
    }
  });
});

describe("isTimeZone — equivalence partitioning", () => {
  it.each([
    ["Europe/Warsaw", true],
    ["UTC", true],
    ["America/Argentina/Buenos_Aires", true],
    ["+01:00", false],
    ["Mars/Olympus", false],
    ["", false],
    [5, false],
  ])("%s → %s", (value, expected) => {
    expect(isTimeZone(value)).toBe(expected);
  });
});

describe("parseReplace — equivalence partitioning", () => {
  const body = {
    revision: 3,
    timeZone: "Europe/Warsaw",
    groups: [G],
    lessons: [lesson(GID)],
    settings: { defaultCurrency: "UAH" },
    template: null,
  };

  it("accepts a complete body", () => {
    expect(parseReplace(body)).toEqual({ request: body });
  });

  // Batch 8.6c, C7: the last replacement the device knows, as in `changes`.
  it("accepts a known replacement, and refuses one that is not a number", () => {
    const told = { ...body, replacedRevision: 7 };
    expect(parseReplace(told)).toEqual({ request: told });
    expect(parseReplace({ ...body, replacedRevision: -1 })).toEqual({
      error: "replacedRevision must be a whole number, 0 or more",
    });
  });

  it("accepts Clear All: no groups and no lessons", () => {
    const empty = { ...body, groups: [], lessons: [] };
    expect(parseReplace(empty)).toEqual({ request: empty });
  });

  const other = group();
  const first = lesson(GID);
  const invalid: [string, unknown][] = [
    ["no revision", { ...body, revision: undefined }],
    ["a revision of -1", { ...body, revision: -1 }],
    ["a revision of 1.5", { ...body, revision: 1.5 }],
    ["an unknown field", { ...body, extra: true }],
    ["a bad time zone", { ...body, timeZone: "+01:00" }],
    ["a group id twice", { ...body, groups: [G, { ...G, name: "Again" }] }],
    [
      "a lesson id twice",
      {
        ...body,
        lessons: [
          first,
          { ...first, localDate: "2027-01-19", chargedMonth: "2027-01" },
        ],
      },
    ],
    [
      "a lesson in a group not in the body",
      { ...body, lessons: [lesson(randomUUID())] },
    ],
    [
      "two active lessons of one group on one day",
      { ...body, lessons: [lesson(GID), lesson(GID)] },
    ],
    [
      "a group that breaks a limit",
      { ...body, groups: [{ ...G, usualMinutes: 2 }] },
    ],
    [
      "a lesson that breaks a rule",
      { ...body, lessons: [lesson(GID, { status: "moved" })] },
    ],
    [
      "settings the documents refuse",
      { ...body, settings: { defaultCurrency: 5 } },
    ],
    [
      "a move to a lesson of another group (DEF-046)",
      (() => {
        const there = lesson(other.id, { localDate: "2027-01-19" });
        return {
          ...body,
          groups: [G, { ...other, position: 1 }],
          lessons: [lesson(GID, { status: "moved", movedTo: there.id }), there],
        };
      })(),
    ],
    [
      "two lessons moved to one lesson (DEF-046)",
      (() => {
        const there = lesson(GID, { localDate: "2027-01-26" });
        return {
          ...body,
          lessons: [
            lesson(GID, { status: "moved", movedTo: there.id }),
            lesson(GID, {
              localDate: "2027-01-19",
              status: "moved",
              movedTo: there.id,
            }),
            there,
          ],
        };
      })(),
    ],
    [
      "a move to a lesson not in the body",
      {
        ...body,
        lessons: [lesson(GID, { status: "moved", movedTo: randomUUID() })],
      },
    ],
  ];

  it.each(invalid)("refuses %s", (_title, value) => {
    expect(parseReplace(value)).toHaveProperty("error");
  });
});

describe("sameValue — equivalence partitioning", () => {
  it("ignores the order of keys, at every depth", () => {
    expect(
      sameValue(
        { a: 1, b: { c: [1, 2], d: "x" } },
        { b: { d: "x", c: [1, 2] }, a: 1 },
      ),
    ).toBe(true);
  });

  it("counts the order of a list", () => {
    expect(sameValue([1, 2], [2, 1])).toBe(false);
  });

  it("tells null from a missing key and from 0", () => {
    expect(sameValue({ a: null }, {})).toBe(false);
    expect(sameValue({ a: null }, { a: 0 })).toBe(false);
  });

  it("tells a different value", () => {
    expect(sameValue(G, { ...G, priceMinor: G.priceMinor + 1 })).toBe(false);
    expect(sameValue(G, { ...G })).toBe(true);
  });
});

/**
 * Batch 8.5, test condition C1: a group deletion lists every lesson of the
 * group that the browser knows, with the version it knows. The server's rule
 * that uses the list is in `planner-save.test.ts` (8.5 C2).
 */
describe("8.5 C1 the lessons of a group deletion — equivalence partitioning", () => {
  const AT = "2026-12-19T10:00:00.000Z";
  const deletion = (extra: Record<string, unknown>) => ({
    changes: [{ kind: "group", id: GID, base: AT, deleted: true, ...extra }],
  });
  const known = () => ({ id: randomUUID(), base: AT });

  const valid: [string, unknown[]][] = [
    ["an empty list", []],
    ["one known lesson", [known()]],
    ["three known lessons", [known(), known(), known()]],
  ];

  it.each(valid)("accepts %s", (_title, lessons) => {
    const body = deletion({ lessons });
    expect(parseChanges(body)).toEqual({ request: body });
  });

  const invalid: [string, unknown][] = [
    ["no lessons on a group deletion", deletion({})],
    ["lessons that is not a list", deletion({ lessons: {} })],
    ["an entry that is not an object", deletion({ lessons: ["x"] })],
    [
      "an id that is not a UUID",
      deletion({ lessons: [{ id: "lesson-1", base: AT }] }),
    ],
    [
      "an id in capitals",
      deletion({ lessons: [{ id: randomUUID().toUpperCase(), base: AT }] }),
    ],
    [
      "a base of null",
      deletion({ lessons: [{ id: randomUUID(), base: null }] }),
    ],
    [
      "a base that is not the server's form",
      deletion({ lessons: [{ id: randomUUID(), base: "2026-12-19T10:00Z" }] }),
    ],
    [
      "an entry without its base",
      deletion({ lessons: [{ id: randomUUID() }] }),
    ],
    [
      "an entry with a field more",
      deletion({ lessons: [{ ...known(), status: "completed" }] }),
    ],
    [
      "the same lesson twice",
      (() => {
        const twice = known();
        return deletion({ lessons: [twice, { ...twice }] });
      })(),
    ],
    [
      "lessons on a lesson deletion",
      {
        changes: [
          {
            kind: "lesson",
            id: randomUUID(),
            base: AT,
            deleted: true,
            lessons: [],
          },
        ],
      },
    ],
    [
      "lessons on a group value",
      {
        changes: [
          { kind: "group", id: GID, base: null, value: G, lessons: [] },
        ],
      },
    ],
  ];

  it.each(invalid)("refuses %s", (_title, body) => {
    const parsed = parseChanges(body);
    expect(parsed).toHaveProperty("error");
    expect((parsed as { error: string }).error).toMatch(/^change 1: /);
  });
});

describe("10.2 C1 and C2 the defaults for new groups, as the server takes them — boundary value analysis, 3-value, and equivalence partitioning", () => {
  const LENGTH = "the default length must be 5 to 1440 minutes";
  const PRICE = "the default price must be a whole number, 0 to 100000000";
  const rows: [string, Record<string, unknown>, string | null][] = [
    ["neither value", {}, null],
    ["4 minutes", { defaultMinutes: 4 }, LENGTH],
    ["5 minutes", { defaultMinutes: 5 }, null],
    ["6 minutes", { defaultMinutes: 6 }, null],
    ["1439 minutes", { defaultMinutes: 1439 }, null],
    ["1440 minutes", { defaultMinutes: 1440 }, null],
    ["1441 minutes", { defaultMinutes: 1441 }, LENGTH],
    ["90.5 minutes", { defaultMinutes: 90.5 }, LENGTH],
    ["a length that is text", { defaultMinutes: "90" }, LENGTH],
    ["a length of null", { defaultMinutes: null }, LENGTH],
    ["a price of -1", { defaultPriceMinor: -1 }, PRICE],
    ["a price of 0", { defaultPriceMinor: 0 }, null],
    ["a price of 1", { defaultPriceMinor: 1 }, null],
    ["a price of 99999999", { defaultPriceMinor: 99_999_999 }, null],
    ["a price of 100000000", { defaultPriceMinor: 100_000_000 }, null],
    ["a price of 100000001", { defaultPriceMinor: 100_000_001 }, PRICE],
    ["a price of 0.5", { defaultPriceMinor: 0.5 }, PRICE],
    ["a price that is text", { defaultPriceMinor: "300" }, PRICE],
    ["a price of null", { defaultPriceMinor: null }, PRICE],
  ];

  it.each(rows)("a save with %s", (_title, more, error) => {
    const value = { defaultCurrency: "UAH", ...more };
    const change = { kind: "settings", id: "settings", base: null, value };
    const answer = parseChanges({ changes: [change] });
    if (error === null)
      expect(answer).toEqual({ request: { changes: [change] } });
    else
      expect(answer).toEqual({
        error: expect.stringContaining(error) as string,
      });
  });

  it.each(rows)("a replacement with %s", (_title, more, error) => {
    const body = {
      revision: 3,
      timeZone: "Europe/Warsaw",
      groups: [],
      lessons: [],
      settings: { defaultCurrency: "UAH", ...more },
      template: null,
    };
    expect(parseReplace(body)).toEqual(
      error === null ? { request: body } : { error },
    );
  });
});
