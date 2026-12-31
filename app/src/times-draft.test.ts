import { describe, expect, it } from "vitest";
import type { GroupItem } from "../../shared/planner/types";
import type { GroupTimes } from "./lesson-times";
import {
  draftOfTimes,
  groupsToSetUp,
  timesOfDraft,
  timesRefusal,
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
    const draft = draftOfTimes(full);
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
      usualMinutes: 60,
    };
    const draft = draftOfTimes(none);
    expect(draft).toEqual({
      participants: "",
      minutes: "60",
      times: EMPTY_WEEK,
    });
    expect(timesOfDraft("a", draft)).toEqual(none);
  });

  it("a new group starts with no number, no times and 90 minutes (owner, 2026-12-31)", () => {
    expect(draftOfTimes(null)).toEqual({
      participants: "",
      minutes: "90",
      times: EMPTY_WEEK,
    });
  });
});

describe("8.7 C11 the first refused field of a group — equivalence partitioning", () => {
  const typed = () => draftOfTimes(full);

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
  const group = (over: Partial<GroupItem>): GroupItem => ({
    ...full,
    name: "A",
    priceMinor: 1,
    currency: "UAH",
    position: 0,
    months: {},
    ...over,
  });

  it.each([
    ["a number and a time", {}, 0],
    ["no number", { participants: null }, 1],
    ["no usual time", { usualTimes: {} }, 1],
    ["neither", { participants: null, usualTimes: {} }, 1],
  ])("a group with %s", (_title, over, count) => {
    expect(groupsToSetUp([group({}), group(over)])).toBe(count);
  });
});
