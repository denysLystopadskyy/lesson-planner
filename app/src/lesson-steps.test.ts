import { describe, expect, it } from "vitest";
import type { GroupItem, LessonItem } from "../../shared/planner/types";
import { addedLesson, changedTime, stepText, undoneStep } from "./lesson-steps";
import { paymentMessageOf } from "./message";
import type { PlannerItems } from "./planner-sync";

/**
 * Add a lesson, change a time, and take either back — plan batch 10.4, test
 * conditions C21, C22, C23 and C24. The rules of a step are `applyAction`'s
 * (batch 8.8a). All names and prices are invented.
 */

const NOW = new Date("2026-06-15T12:00:00.000Z");
const group = (id: string, over: Partial<GroupItem> = {}): GroupItem => ({
  id,
  name: "Beginners A",
  priceMinor: 25000,
  currency: "UAH",
  participants: 4,
  usualTimes: { "3": "17:00" },
  usualMinutes: 90,
  position: 0,
  months: { "2026-06": 20000 },
  color: 1,
  letters: "BA",
  ...over,
});
const lesson = (
  id: string,
  localDate: string,
  over: Partial<LessonItem> = {},
): LessonItem => ({
  id,
  groupId: "g",
  localDate,
  startTime: "17:00",
  minutes: 90,
  timeZone: "Europe/Warsaw",
  status: "planned",
  movedTo: null,
  chargedMonth: localDate.slice(0, 7),
  stillPaid: false,
  closedAt: null,
  earned: null,
  ...over,
});
const planner = (
  lessons: LessonItem[],
  over: Partial<GroupItem> = {},
): PlannerItems => ({
  timeZone: "Europe/Warsaw",
  groups: [group("g", over)],
  lessons,
  settings: { defaultCurrency: "UAH" },
  template: null,
});
const add = (items: PlannerItems, date: string) =>
  addedLesson(items, { groupId: "g", date, id: "new" }, NOW);
const added = (items: PlannerItems, date: string) => {
  const result = add(items, date);
  if ("refused" in result) throw new Error(result.refused);
  return result;
};

describe("C21 Add lesson — decision table testing: the day × the usual times", () => {
  it("a free day with a usual time: planned, at the usual time and length, charged in its month", () => {
    const { items } = added(planner([]), "2026-06-17");
    expect(items.lessons).toEqual([lesson("new", "2026-06-17")]);
  });

  it.each([
    ["a weekday with no usual time", {}, "2026-06-18"],
    ["a group with no usual times", { usualTimes: {} }, "2026-06-17"],
  ])("%s: a lesson with no time", (_, over, date) => {
    const { items } = added(planner([], over), date);
    expect(items.lessons[0]?.startTime).toBeNull();
  });

  it.each([
    ["planned", {}],
    ["completed", { status: "completed" as const }],
  ])("a day with a %s lesson of the group is refused", (_, over) => {
    const items = planner([lesson("old", "2026-06-17", over)]);
    expect(add(items, "2026-06-17")).toEqual({
      refused:
        "Beginners A has a lesson on Wed 17 Jun already. Choose another day.",
    });
  });

  it("a lesson that is off this day does not take it", () => {
    const items = planner([
      lesson("old", "2026-06-17", { status: "postponed" }),
    ]);
    expect(added(items, "2026-06-17").items.lessons).toHaveLength(2);
  });

  it.each(["2026-02-30", "", "1999-12-31", "2101-01-01"])(
    "the day %j does not exist here",
    (date) => {
      expect(add(planner([]), date)).toEqual({
        refused: "Choose a day from 2000 to 2100.",
      });
    },
  );

  it("a group that went on another device is refused", () => {
    const items = { ...planner([]), groups: [] };
    expect(add(items, "2026-06-17")).toEqual({
      refused: "This group is not there any more.",
    });
  });
});

describe("C24 the price of the month of an added lesson — equivalence partitioning", () => {
  it("a month with a price of its own keeps it", () => {
    const { items } = added(planner([]), "2026-06-17");
    expect(items.groups[0]?.months).toEqual({ "2026-06": 20000 });
  });

  it("a month with none gets the price of the group, as Lesson dates gives it", () => {
    const { items } = added(planner([]), "2026-07-01");
    expect(items.groups[0]?.months).toEqual({
      "2026-06": 20000,
      "2026-07": 25000,
    });
    expect(
      paymentMessageOf(
        "{{month}}: {{lessons}}, {{total}}",
        items.groups[0] ?? group("g"),
        items.lessons,
        "2026-07",
      ),
    ).toBe("July: 1, UAH\u00a0250.00");
  });
});

describe("C22 a new start time — equivalence partitioning", () => {
  const items = planner([lesson("a", "2026-06-17"), lesson("b", "2026-06-24")]);

  it.each(["18:15", null])("to %j: that lesson only", (to) => {
    expect(changedTime(items, "a", to)?.items.lessons).toEqual([
      lesson("a", "2026-06-17", { startTime: to }),
      lesson("b", "2026-06-24"),
    ]);
  });

  it("the same time is no step", () => {
    expect(changedTime(items, "a", "17:00")).toBeNull();
  });
});

describe("C23 taking a step back — state transition testing", () => {
  it("an added lesson goes, and every other value is as before", () => {
    const before = planner([lesson("a", "2026-06-10")]);
    const { items, step } = added(before, "2026-07-01");
    expect(undoneStep(items, step, NOW)).toEqual(before);
  });

  it("the price of the month stays when another lesson is in it by now", () => {
    const { items, step } = added(planner([]), "2026-07-01");
    const later = {
      ...items,
      lessons: [...items.lessons, lesson("c", "2026-07-08")],
    };
    const back = undoneStep(later, step, NOW);
    expect(back?.lessons.map((entry) => entry.id)).toEqual(["c"]);
    expect(back?.groups[0]?.months["2026-07"]).toBe(25000);
  });

  it("a month that had its price before keeps it", () => {
    const before = planner([]);
    const { items, step } = added(before, "2026-06-17");
    expect(undoneStep(items, step, NOW)?.groups).toEqual(before.groups);
  });

  it.each([
    ["17:00", "18:15"],
    ["17:00", null],
    [null, "18:15"],
  ])("a time %j that became %j comes back", (from, to) => {
    const before = planner([lesson("a", "2026-06-17", { startTime: from })]);
    const result = changedTime(before, "a", to);
    if (result === null) throw new Error("no step");
    expect(undoneStep(result.items, result.step, NOW)).toEqual(before);
  });

  it("a lesson that is gone, or that has another time by now, has no way back", () => {
    const before = planner([lesson("a", "2026-06-17")]);
    const result = changedTime(before, "a", "18:15");
    if (result === null) throw new Error("no step");
    expect(undoneStep({ ...before, lessons: [] }, result.step, NOW)).toBeNull();
    expect(undoneStep(before, result.step, NOW)).toBeNull();
  });
});

describe("C23 what the bar says — equivalence partitioning", () => {
  it("an added lesson, a new time, and no time", () => {
    const before = planner([lesson("a", "2026-06-17")]);
    const plus = added(before, "2026-06-24");
    expect(stepText(plus.items, plus.step)).toBe(
      "Beginners A: lesson added on Wed 24 Jun, 17:00.",
    );
    const noTime = added(planner([], { usualTimes: {} }), "2026-06-24");
    expect(stepText(noTime.items, noTime.step)).toBe(
      "Beginners A: lesson added on Wed 24 Jun, no time.",
    );
    const moved = changedTime(before, "a", "18:15");
    const empty = changedTime(before, "a", null);
    if (moved === null || empty === null) throw new Error("no step");
    expect(stepText(moved.items, moved.step)).toBe(
      "Beginners A, Wed 17 Jun: now at 18:15.",
    );
    expect(stepText(empty.items, empty.step)).toBe(
      "Beginners A, Wed 17 Jun: now with no time.",
    );
  });

  it("nothing for a lesson that is gone", () => {
    const { items, step } = added(planner([]), "2026-06-17");
    expect(stepText({ ...items, lessons: [] }, step)).toBeNull();
  });
});
