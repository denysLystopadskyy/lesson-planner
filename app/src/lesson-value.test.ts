import { describe, expect, it } from "vitest";

import {
  amountsOf,
  type LessonValue,
  lessonValueOf,
} from "../../shared/planner/amounts.ts";
import { lessonProblem } from "../../shared/planner/changes.ts";
import type { GroupItem, LessonItem } from "../../shared/planner/types";

/**
 * The value of one lesson (batch 10.4, C1 and C2): what the panel of a lesson
 * shows as "price × people". The rule is DM-38. The expected amounts are worked
 * out by hand, in minor units. The page is docs/plan/p10-04-calendar.md.
 */

const id = (n: number): string =>
  `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

/** Four people. 500 each, and 450 in December 2026. */
const group: GroupItem = {
  id: id(1),
  name: "Group A",
  priceMinor: 50_000,
  currency: "UAH",
  participants: 4,
  usualTimes: { "1": "17:00" },
  usualMinutes: 90,
  position: 0,
  months: { "2026-12": 45_000 },
};

const lesson = (overrides: Partial<LessonItem> = {}): LessonItem => {
  const made: LessonItem = {
    id: id(10),
    groupId: group.id,
    localDate: "2027-01-13",
    startTime: "17:00",
    minutes: 90,
    timeZone: "Europe/Warsaw",
    status: "planned",
    movedTo: null,
    chargedMonth: "2027-01",
    stillPaid: false,
    closedAt: null,
    earned: null,
    ...overrides,
  };
  // Only lessons that the planner can really hold.
  expect(lessonProblem(made)).toBeNull();
  return made;
};

/** Saved when the lesson was closed: 3 people at 400 zlotys. */
const closed = {
  closedAt: "2027-01-13T18:00:00.000Z",
  earned: { priceMinor: 40_000, participants: 3, currency: "PLN" },
};

const NOW: LessonValue = {
  priceMinor: 50_000,
  currency: "UAH",
  participants: 4,
  valueMinor: 200_000,
};
const THEN: LessonValue = {
  priceMinor: 40_000,
  currency: "PLN",
  participants: 3,
  valueMinor: 120_000,
};

describe("C1 the value of one lesson — decision table testing: state × number of people known", () => {
  const unknown: GroupItem = { ...group, participants: null };
  /** Batch 8.11, C9: the same with and without a number of people. */
  const freeClosed = {
    ...closed,
    earned: { ...closed.earned, priceMinor: 0 },
  };
  const nothing: LessonValue = { ...THEN, priceMinor: 0, valueMinor: 0 };
  const sinceTheCancelRule: [
    string,
    Partial<LessonItem>,
    LessonValue | null,
  ][] = [
    ["written off", { status: "written_off", ...closed }, THEN],
    [
      "a free lesson, given",
      { status: "completed", freeFor: id(12), ...freeClosed },
      nothing,
    ],
    [
      "a free lesson, written off",
      { status: "written_off", freeFor: id(12), ...freeClosed },
      nothing,
    ],
    [
      "a free lesson, postponed",
      { status: "postponed", freeFor: id(12) },
      null,
    ],
  ];

  it.each<[string, Partial<LessonItem>, LessonValue | null]>([
    ["planned", {}, NOW],
    ["completed", { status: "completed", ...closed }, THEN],
    [
      "cancelled, still paid",
      { status: "cancelled", stillPaid: true, ...closed },
      THEN,
    ],
    ["cancelled, not paid", { status: "cancelled" }, null],
    ["postponed", { status: "postponed" }, null],
    ["moved", { status: "moved", movedTo: id(11) }, null],
    ...sinceTheCancelRule,
  ])("%s, the number is known", (_state, overrides, expected) => {
    expect(lessonValueOf(group, lesson(overrides))).toEqual(expected);
  });

  it.each<[string, Partial<LessonItem>, LessonValue | null]>([
    // The price is known, so the panel can show it. The number is never 1.
    ["planned", {}, { ...NOW, participants: null, valueMinor: null }],
    ["completed", { status: "completed", ...closed }, THEN],
    [
      "cancelled, still paid",
      { status: "cancelled", stillPaid: true, ...closed },
      THEN,
    ],
    ["cancelled, not paid", { status: "cancelled" }, null],
    ["postponed", { status: "postponed" }, null],
    ["moved", { status: "moved", movedTo: id(11) }, null],
    ...sinceTheCancelRule,
    [
      "a free lesson, planned",
      { freeFor: id(12) },
      { ...NOW, priceMinor: 0, participants: null, valueMinor: 0 },
    ],
  ])("%s, the number is not known", (_state, overrides, expected) => {
    expect(lessonValueOf(unknown, lesson(overrides))).toEqual(expected);
  });

  it("a planned free lesson is worth 0, with the people of its group", () => {
    expect(lessonValueOf(group, lesson({ freeFor: id(12) }))).toEqual({
      ...NOW,
      priceMinor: 0,
      valueMinor: 0,
    });
  });

  it("takes the price of the month that the lesson is charged in", () => {
    // Planned for December (450), moved to January (500).
    expect(lessonValueOf(group, lesson({ chargedMonth: "2026-12" }))).toEqual({
      ...NOW,
      priceMinor: 45_000,
      valueMinor: 180_000,
    });
  });

  it("is a value of 0, not nothing, when the lesson is free", () => {
    expect(lessonValueOf({ ...group, priceMinor: 0 }, lesson())).toEqual({
      ...NOW,
      priceMinor: 0,
      valueMinor: 0,
    });
  });

  it("is exact for the dearest lesson", () => {
    // 1,000,000.00 × 500 people, above what 32 bits can hold.
    const dearest = { ...group, priceMinor: 100_000_000, participants: 500 };
    expect(lessonValueOf(dearest, lesson())?.valueMinor).toBe(50_000_000_000);
  });
});

describe("C2 the value of one lesson is its part of the period — metamorphic testing", () => {
  const DAY = { first: "2027-01-13", last: "2027-01-13" };

  it.each<[string, GroupItem, LessonItem]>([
    ["planned", group, lesson()],
    ["charged in another month", group, lesson({ chargedMonth: "2026-12" })],
    ["completed", group, lesson({ status: "completed", ...closed })],
    [
      "cancelled, still paid",
      group,
      lesson({ status: "cancelled", stillPaid: true, ...closed }),
    ],
    ["written off", group, lesson({ status: "written_off", ...closed })],
    ["a free lesson, planned", group, lesson({ freeFor: id(12) })],
    [
      "a free lesson, planned, the number is not known",
      { ...group, participants: null },
      lesson({ freeFor: id(12) }),
    ],
  ])("%s: the same amount in the same currency", (_state, of, one) => {
    const value = lessonValueOf(of, one);
    const { byCurrency } = amountsOf({ groups: [of], lessons: [one] }, DAY);
    expect(Object.keys(byCurrency)).toEqual([value?.currency]);
    expect(byCurrency[value?.currency ?? ""]?.ifAllGivenMinor).toBe(
      value?.valueMinor,
    );
  });
});
