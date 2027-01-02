import { describe, expect, it } from "vitest";
import type { GroupTimes } from "./lesson-times";
import {
  counted,
  daysToShow,
  draftOfTimes,
  groupsToSetUp,
  nextToSetUp,
  timesOfDraft,
  timesRefusal,
  type SetupGroup,
} from "./times-draft";

/**
 * What the forms hold while she types, and what they save — plan batch 8.7,
 * test condition C11 (docs/plan/p8-07-lesson-times.md).
 */

const full: GroupTimes = {
  id: "a",
  participants: 4,
  usualTimes: { "1": "17:00", "7": "09:30" },
  usualMinutes: 90,
};

const EMPTY_WEEK = {
  "1": "",
  "2": "",
  "3": "",
  "4": "",
  "5": "",
  "6": "",
  "7": "",
};

describe("8.7 C11 a group in the form and back — equivalence partitioning", () => {
  it("a group with every value", () => {
    const draft = draftOfTimes(full, 90);
    expect(draft).toEqual({
      participants: "4",
      minutes: "90",
      times: { ...EMPTY_WEEK, "1": "17:00", "7": "09:30" },
    });
    expect(timesOfDraft("a", draft)).toEqual(full);
  });

  it("a group with none: empty fields, and empty is never read as 1 or as a time", () => {
    const none: GroupTimes = {
      id: "a",
      participants: null,
      usualTimes: {},
      usualMinutes: 45,
    };
    const draft = draftOfTimes(none, 90);
    expect(draft).toEqual({
      participants: "",
      minutes: "45",
      times: EMPTY_WEEK,
    });
    expect(timesOfDraft("a", draft)).toEqual(none);
  });

  it("a new group starts with no number, no times and 90 minutes (owner, 2026-12-31)", () => {
    expect(draftOfTimes(null, 90)).toEqual({
      participants: "",
      minutes: "90",
      times: EMPTY_WEEK,
    });
  });
});

describe("8.7 C23 the length a form proposes — decision table testing", () => {
  // Until batch 8.7 the conversion wrote 60 on every group, and nobody chose
  // it. The owner decided on 2026-12-31 that the forms propose 90 for it.
  const none = { participants: null, usualTimes: {} };
  it.each<[string, Partial<GroupTimes>, string]>([
    ["60, never set up", { ...none, usualMinutes: 60 }, "90"],
    [
      "60, with participants",
      { ...none, participants: 4, usualMinutes: 60 },
      "60",
    ],
    [
      "60, with a usual time",
      { ...none, usualTimes: { "1": "17:00" }, usualMinutes: 60 },
      "60",
    ],
    ["60, with both", { usualMinutes: 60 }, "60"],
    ["59, never set up", { ...none, usualMinutes: 59 }, "59"],
    ["61, never set up", { ...none, usualMinutes: 61 }, "61"],
  ])("%s", (_title, over, minutes) => {
    expect(draftOfTimes({ ...full, ...over }, 90).minutes).toBe(minutes);
  });
});

describe("10.2 C7 the length a form proposes with a default of her own — decision table testing", () => {
  // 60 on a group that was never set up came from the conversion (8.7 C23). The
  // owner on 2027-01-01, for a default of 60 too: "Keep showing 90".
  const none = { participants: null, usualTimes: {} };
  it.each<[string, Partial<GroupTimes>, number, string]>([
    ["60, never set up, default 60", { ...none, usualMinutes: 60 }, 60, "90"],
    ["60, never set up, default 90", { ...none, usualMinutes: 60 }, 90, "90"],
    // Her default is for groups that she adds later, so it is not proposed.
    ["60, never set up, default 120", { ...none, usualMinutes: 60 }, 120, "90"],
    [
      "120, never set up, default 60",
      { ...none, usualMinutes: 120 },
      60,
      "120",
    ],
    ["60, set up, default 120", { usualMinutes: 60 }, 120, "60"],
  ])("%s", (_title, over, usual, minutes) => {
    expect(draftOfTimes({ ...full, ...over }, usual).minutes).toBe(minutes);
  });

  it.each([5, 60, 120])("a new group starts with a default of %i", (usual) => {
    expect(draftOfTimes(null, usual).minutes).toBe(String(usual));
  });
});

describe("8.7 C11 the first refused field of a group — equivalence partitioning", () => {
  const typed = () => draftOfTimes(full, 90);

  it("nothing to refuse", () => {
    expect(timesRefusal("Kunze", typed(), null)).toBeNull();
  });

  it("the participants", () => {
    expect(
      timesRefusal("Kunze", { ...typed(), participants: "501" }, null),
    ).toMatchObject({ field: "participants" });
  });

  it("the length", () => {
    expect(
      timesRefusal("Kunze", { ...typed(), minutes: "" }, null),
    ).toMatchObject({ field: "minutes" });
  });

  it("a time typed only in part, which the field gives as empty", () => {
    expect(timesRefusal("Kunze", typed(), "3")).toEqual({
      field: "3",
      text: "“Kunze”: the time for Wednesday is not complete. Type a time such as 17:00, or leave it empty.",
    });
  });
});

describe("8.7 C12 how many groups still need values — decision table testing", () => {
  const group = (over: Partial<SetupGroup>): SetupGroup => ({
    ...full,
    name: "A",
    priceMinor: 1,
    currency: "UAH",
    position: 0,
    months: {},
    dates: ["2026-06-15"],
    ...over,
  });

  it.each([
    ["a number and a time", {}, 0],
    ["no number", { participants: null }, 1],
    ["no usual time", { usualTimes: {} }, 1],
    ["neither", { participants: null, usualTimes: {} }, 1],
  ])("a group with %s", (_title, over, count) => {
    expect(groupsToSetUp([group({}), group(over)], "2026-06-15")).toBe(count);
  });

  // The owner, 2026-12-31: "Ignore old groups". Monday 15 June 2026 minus 56
  // days is Monday 20 April, as for the days that the editor shows (C25).
  it.each<[string, string[], number]>([
    ["only 57 days ago", ["2026-04-19"], 0],
    ["56 days ago", ["2026-04-20"], 1],
    ["55 days ago", ["2026-04-21"], 1],
    ["only in the future", ["2027-01-06"], 1],
    ["long ago and lately", ["2025-01-06", "2026-06-08"], 1],
    ["none at all: a new group, not an old one", [], 1],
  ])("C30 a group with no values and lessons %s", (_title, dates, count) => {
    const needy = { participants: null, usualTimes: {}, dates };
    expect(groupsToSetUp([group(needy)], "2026-06-15")).toBe(count);
    expect(groupsToSetUp([group({ dates })], "2026-06-15")).toBe(0);
  });

  it("C30 a group whose last recent date goes stops counting; one whose last date of all goes still counts", () => {
    const needy = { participants: null, dates: ["2025-01-06", "2026-06-15"] };
    const count = (dates: string[]) =>
      groupsToSetUp([group({ ...needy, dates })], "2026-06-15");
    expect(count(needy.dates)).toBe(1);
    expect(count(["2025-01-06"])).toBe(0);
    expect(count([])).toBe(1);
  });
});

describe("8.7 C25 the days the editor shows — 3-value boundary value analysis", () => {
  // Monday 15 June 2026 minus 56 days is Monday 20 April.
  const TODAY = "2026-06-15";
  const days = (
    dates: string[],
    usualTimes: GroupTimes["usualTimes"] = {},
  ): string[] => daysToShow({ dates, usualTimes }, TODAY);

  it.each([
    ["57 days ago", "2026-04-19", []],
    ["56 days ago", "2026-04-20", ["1"]],
    ["55 days ago", "2026-04-21", ["2"]],
    ["later than today", "2027-01-06", ["3"]],
  ])("a lesson %s", (_title, date, shown) => {
    expect(days([date])).toEqual(shown);
  });

  it("two lessons on one weekday are one day", () => {
    expect(days(["2026-06-15", "2026-06-22"])).toEqual(["1"]);
  });

  it("a day with a usual time and no lesson", () => {
    expect(days([], { "5": "17:00" })).toEqual(["5"]);
  });

  it("no lesson and no usual time: no day", () => {
    expect(days([])).toEqual([]);
  });

  it("the days stand from Monday to Sunday, whatever the order of the dates", () => {
    expect(
      days(["2026-06-21", "2026-06-15"], { "4": "09:00", "1": "17:00" }),
    ).toEqual(["1", "4", "7"]);
  });
});

describe("8.7 C26 the next group of the round — equivalence partitioning", () => {
  const item = (
    id: string,
    done: boolean,
    date = "2026-06-15",
  ): SetupGroup => ({
    ...full,
    id,
    dates: [date],
    participants: done ? 4 : null,
    name: id,
    priceMinor: 1,
    currency: "UAH",
    position: 0,
    months: {},
  });
  const groups = [
    item("a", true),
    item("b", false),
    item("c", true),
    item("d", false),
    item("e", false, "2026-04-19"),
  ];

  it.each([
    ["the first that needs details", null, "b"],
    ["after it, without the complete one between", "b", "d"],
    [
      "after the last: none, though b still needs details, and e is an old group",
      "d",
      null,
    ],
    ["after a group that is not there: none", "x", null],
  ])("%s", (_title, after, next) => {
    expect(nextToSetUp(groups, after, "2026-06-15")?.id ?? null).toBe(next);
  });
});

describe("10.3 C10 a number with its word — boundary value analysis", () => {
  it.each([
    [0, "0 lessons"],
    [1, "1 lesson"],
    [2, "2 lessons"],
  ])("%i is %s", (count, words) => {
    expect(counted(count, "lesson", "lessons")).toBe(words);
  });
});
