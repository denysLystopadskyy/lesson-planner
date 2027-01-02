import { describe, expect, it } from "vitest";
import type { GroupItem, LessonItem } from "../../shared/planner/types";
import { calendarLessons, endOnItsDay, hoursToDraw } from "./calendar-lessons";

/**
 * What the calendar draws — plan batch 10.4, test conditions C18, C20 and C25.
 * All names are invented.
 */

const group = (id: string, name: string, over: Partial<GroupItem> = {}) => ({
  id,
  name,
  priceMinor: 25000,
  currency: "UAH",
  participants: 4,
  usualTimes: {},
  usualMinutes: 90,
  position: 0,
  months: {},
  ...over,
});
const lesson = (
  groupId: string,
  localDate: string,
  startTime: string | null = null,
  over: Partial<LessonItem> = {},
): LessonItem => ({
  id: `${groupId}/${localDate}`,
  groupId,
  localDate,
  startTime,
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
const NOBODY: ReadonlySet<string> = new Set();

describe("C18 the order and the words of the lessons — equivalence partitioning", () => {
  // Batch 8.7, C17: the time comes between the date and the name.
  it("by date, then by time with no time last, then by name, then by place", () => {
    const groups = [
      group("a", "Group 10"),
      group("b", "Group 2", { position: 1 }),
      group("c", "Early", { position: 2 }),
      group("d", "Late", { position: 3 }),
      group("e", "Group 2", { position: 4 }),
    ];
    const lessons = [
      lesson("a", "2026-06-16"),
      lesson("e", "2026-06-16"),
      lesson("b", "2026-06-16"),
      lesson("d", "2026-06-16", "18:30"),
      lesson("c", "2026-06-16", "09:05"),
      lesson("d", "2026-06-15"),
    ];
    expect(
      calendarLessons({ groups, lessons }, NOBODY).map((entry) => entry.id),
    ).toEqual([
      "d/2026-06-15",
      "c/2026-06-16",
      "d/2026-06-16",
      "b/2026-06-16",
      "e/2026-06-16",
      "a/2026-06-16",
    ]);
  });

  it("a lesson carries the sign that its group has or will get", () => {
    const groups = [
      group("a", "Teens Club"),
      group("b", "Tango Class", { position: 1, color: 7, letters: "TG" }),
    ];
    const lessons = [lesson("a", "2026-06-15"), lesson("b", "2026-06-16")];
    expect(
      calendarLessons({ groups, lessons }, NOBODY).map((entry) => entry.group),
    ).toEqual([
      { id: "a", name: "Teens Club", color: 1, letters: "TC" },
      { id: "b", name: "Tango Class", color: 7, letters: "TG" },
    ]);
  });

  it.each<[string, Partial<LessonItem>, string | null, string]>([
    ["planned", {}, null, "Teens Club, 17:00, planned"],
    [
      "planned, no time",
      { startTime: null },
      null,
      "Teens Club, no time, planned",
    ],
    ["completed", { status: "completed" }, "Given", "Teens Club, 17:00, given"],
    [
      "cancelled, not paid",
      { status: "cancelled" },
      "Cancelled",
      "Teens Club, 17:00, cancelled",
    ],
    [
      "cancelled, still paid",
      { status: "cancelled", stillPaid: true },
      "Cancelled, still paid",
      "Teens Club, 17:00, cancelled, still paid",
    ],
    [
      "postponed",
      { status: "postponed" },
      "Needs a new date",
      "Teens Club, 17:00, needs a new date",
    ],
    [
      "moved",
      { status: "moved", movedTo: "x" },
      "Moved",
      "Teens Club, 17:00, moved",
    ],
    [
      "written off",
      { status: "written_off" },
      "Did not take place",
      "Teens Club, 17:00, did not take place",
    ],
  ])("%s", (_, over, state, name) => {
    const [drawn] = calendarLessons(
      {
        groups: [group("a", "Teens Club")],
        lessons: [lesson("a", "2026-06-15", "17:00", over)],
      },
      NOBODY,
    );
    expect(drawn).toMatchObject({ state, name });
  });
});

describe("C25 a hidden group — equivalence partitioning", () => {
  const groups = [group("a", "A"), group("b", "B", { position: 1 })];
  const lessons = [lesson("a", "2026-06-15"), lesson("b", "2026-06-15")];
  it.each([
    [[], ["a/2026-06-15", "b/2026-06-15"]],
    [["a"], ["b/2026-06-15"]],
    [["a", "b"], []],
    [["gone"], ["a/2026-06-15", "b/2026-06-15"]],
  ])("hidden %j leaves %j", (hidden, ids) => {
    expect(
      calendarLessons({ groups, lessons }, new Set(hidden)).map((l) => l.id),
    ).toEqual(ids);
  });

  it("the others keep their colours and letters", () => {
    const [b] = calendarLessons({ groups, lessons }, new Set(["a"]));
    expect(b?.group).toMatchObject({ color: 2, letters: "B" });
  });
});

describe("C18 the end that the library gets — 3-value boundary value analysis", () => {
  it.each([
    ["17:00", 90, "18:30:00"],
    ["22:30", 89, "23:59:00"],
    ["22:30", 90, "23:59:59"],
    ["22:30", 91, "23:59:59"],
    ["23:30", 90, "23:59:59"],
    ["00:00", 1440, "23:59:59"],
    ["00:00", 5, "00:05:00"],
  ])("%s for %i minutes ends at %s", (time, minutes, end) => {
    expect(endOnItsDay(time, minutes)).toBe(end);
  });
});

describe("C20 the hours that are drawn — 2-value boundary value analysis", () => {
  const at = (time: string | null, minutes = 60) => ({ time, minutes });

  it.each<[string, "day" | "week", ReturnType<typeof at>[], number, number]>([
    ["no lesson in a week", "week", [], 9, 18],
    ["no lesson on a day", "day", [], 9, 15],
    ["only lessons with no time", "week", [at(null)], 9, 18],
    // At least nine hours: 8 grow to 9, and 9 and 10 stay.
    ["8 hours", "week", [at("09:00"), at("16:00")], 8, 17],
    ["9 hours", "week", [at("09:00"), at("17:00")], 9, 18],
    ["10 hours", "week", [at("09:00"), at("18:00")], 9, 19],
    // At least six on a day.
    ["5 hours", "day", [at("09:00"), at("13:00")], 8, 14],
    ["6 hours", "day", [at("09:00"), at("14:00")], 9, 15],
    ["7 hours", "day", [at("09:00"), at("15:00")], 9, 16],
    // Hours are whole: the one that a lesson only touches is drawn.
    ["an evening lesson", "week", [at("17:30", 90)], 10, 19],
    ["one minute into the next hour", "week", [at("17:30", 91)], 11, 20],
    // The free hours stand before the lessons, and not before 8 if there is room.
    ["an early lesson", "week", [at("08:00")], 8, 17],
    ["a lesson at 00:00", "week", [at("00:00")], 0, 9],
    ["a lesson at 23:30", "week", [at("23:30", 90)], 15, 24],
    ["both", "week", [at("00:00"), at("23:30", 90)], 0, 24],
  ])("%s: %s, from %j", (_, kind, lessons, from, to) => {
    expect(hoursToDraw(lessons, kind)).toEqual({ from, to });
  });
});
