import { describe, expect, it } from "vitest";
import type { GroupItem, LessonItem } from "../../shared/planner/types";
import { moneyOfPeriod } from "./money-of-period";
import type { Shown } from "./period";

/**
 * The money of the period in words — plan batch 10.4, test conditions C15 and
 * C25. Which lesson counts is `amountsOf` (batch 8.9a). All values are
 * invented.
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
const lesson = (groupId: string, localDate: string): LessonItem => ({
  id: `${groupId}/${localDate}`,
  groupId,
  localDate,
  startTime: null,
  minutes: 90,
  timeZone: "Europe/Warsaw",
  status: "planned",
  movedTo: null,
  chargedMonth: localDate.slice(0, 7),
  stillPaid: false,
  closedAt: null,
  earned: null,
});
const a = group("a", "Beginners A");
const b = group("b", "Conversation", { currency: "PLN", priceMinor: 6000 });
const c = group("c", "Exam Prep", { participants: null });
const d = group("d", "Duo", { participants: null });
const WEEK = { kind: "week", date: "2026-06-15" } as const;
const money = (
  groups: GroupItem[],
  lessons: LessonItem[],
  {
    hidden = [],
    currency = "UAH",
    shown = WEEK,
  }: { hidden?: string[]; currency?: string; shown?: Shown } = {},
) =>
  moneyOfPeriod(
    { groups, lessons, settings: { defaultCurrency: currency } },
    new Set(hidden),
    shown,
  );
const onMonday = (...ids: string[]) =>
  ids.map((id) => lesson(id, "2026-06-15"));

describe("C15 the amounts — equivalence partitioning", () => {
  it("one line for each currency, hers first", () => {
    const items = [[a, b], onMonday("a", "b")] as const;
    expect(money([...items[0]], [...items[1]]).amounts).toEqual([
      "UAH\u00a01,000.00",
      "PLN\u00a0240.00",
    ]);
    expect(
      money([...items[0]], [...items[1]], { currency: "PLN" }).amounts,
    ).toEqual(["PLN\u00a0240.00", "UAH\u00a01,000.00"]);
  });

  it("the other currencies stand in the order of their codes", () => {
    const groups = ["USD", "EUR", "UAH"].map((currency, at) =>
      group(currency, currency, { currency, position: at }),
    );
    expect(
      money(groups, onMonday("USD", "EUR", "UAH")).amounts.map((text) =>
        text.slice(0, 3),
      ),
    ).toEqual(["UAH", "EUR", "USD"]);
  });

  it("a period with no lesson is 0 in her currency", () => {
    expect(money([a, b], [], { currency: "PLN" }).amounts).toEqual([
      "PLN\u00a00.00",
    ]);
  });
});

describe("C15 a number of people that is not known — equivalence partitioning", () => {
  it("every group knows it: no line", () => {
    expect(money([a, c], onMonday("a")).withoutNumber).toBeNull();
  });

  it("one group does not: it is named, and the amount has the others", () => {
    expect(money([a, c], onMonday("a", "c"))).toMatchObject({
      amounts: ["UAH\u00a01,000.00"],
      withoutNumber: {
        text: "Exam Prep has no number of people",
        why: ", so it is not in this amount",
        groups: ["c"],
      },
    });
  });

  it("only such groups: words, and no amount of 0", () => {
    expect(money([a, c], onMonday("c")).amounts).toEqual([]);
  });

  it("two groups are counted, in the order of the list of groups", () => {
    expect(money([c, d], onMonday("c", "d")).withoutNumber).toEqual({
      text: "2 groups have no number of people",
      why: ", so they are not in this amount",
      groups: ["d", "c"],
    });
  });
});

describe("C25 the title, with hidden groups — boundary value analysis", () => {
  it.each([
    [[], "Money, 15–21 Jun"],
    [["a"], "Money, 15–21 Jun, 2 of 3 groups"],
    [["a", "b", "c"], "Money, 15–21 Jun, 0 of 3 groups"],
    // A group that is gone hides nothing.
    [["gone"], "Money, 15–21 Jun"],
  ])("hidden %j: %s", (hidden, title) => {
    expect(money([a, b, c], [], { hidden }).title).toBe(title);
  });

  it("the money leaves a hidden group out", () => {
    const shown = money([a, b, c], onMonday("a", "b", "c"), {
      hidden: ["a", "c"],
    });
    expect(shown.amounts).toEqual(["PLN\u00a0240.00"]);
    expect(shown.withoutNumber).toBeNull();
  });
});

describe("C15 the month leaves out the days of other months — boundary value analysis", () => {
  it("31 May and 1 July are drawn with June and do not count", () => {
    const lessons = [
      "2026-05-31",
      "2026-06-01",
      "2026-06-30",
      "2026-07-01",
    ].map((date) => lesson("a", date));
    expect(
      money([a], lessons, { shown: { kind: "month", date: "2026-06-15" } }),
    ).toMatchObject({
      title: "Money, June",
      amounts: ["UAH\u00a02,000.00"],
    });
  });
});
