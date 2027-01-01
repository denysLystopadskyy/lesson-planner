import { type LifePlanner, monthPriceMinor } from "./lesson-life.ts";
import type { DateKey, GroupItem, Id, LessonItem } from "./types.ts";

/**
 * The money of a day, a week or a month (batch 8.9a): "Given" and "If every
 * lesson is given". The rules are "The money" of the design of 2026-12-31 and
 * "The amounts" of the design of 2026-12-17; docs/plan/p8-09a-amounts.md names
 * the source of each one.
 *
 * **No screen uses them yet.** The first is batch 10.4 (issue #179).
 *
 * Amounts are calculated when they are shown and never stored (DM-4). They are
 * whole minor units in a plain `number`: one lesson is at most 50,000,000,000,
 * so a sum is exact up to about 180,000 of the dearest lessons (DM-37).
 */

export type PeriodKind = "day" | "week" | "month";

/** Both days belong to the period. */
export type Period = { first: DateKey; last: DateKey };

export type Amounts = {
  /** "Given": completed lessons, and those cancelled late. */
  givenMinor: number;
  /** The part of `givenMinor` from lessons that did not take place. */
  givenNotHeldMinor: number;
  /** "If every lesson is given": `givenMinor` and every planned lesson. */
  ifAllGivenMinor: number;
};

export type PeriodAmounts = {
  /**
   * By currency code; amounts of two currencies are never added (DM-14). A
   * currency is here when a lesson in it counts, also at price 0.
   */
  byCurrency: Record<string, Amounts>;
  /**
   * The groups with no number of people that have a planned lesson in the
   * period. That lesson is in no amount, so the figure is too low.
   */
  groupsWithoutNumber: Id[];
};

/** A day of a month that may be 0 or 32: the calendar goes on. */
const dateKey = (year: number, month: number, day: number): DateKey =>
  new Date(Date.UTC(year, month - 1, day)).toISOString().slice(0, 10);

/**
 * The day, the week (from Monday) or the month that holds a date. The date of
 * today is `todayIn(now, planner.timeZone)`, never the date of the device.
 *
 * All calculation is in UTC, which has no clock changes, so each day is there
 * once.
 */
export const periodOf = (kind: PeriodKind, on: DateKey): Period => {
  const [year = 0, month = 0, day = 0] = on.split("-").map(Number);
  switch (kind) {
    case "day":
      return { first: on, last: on };
    case "week": {
      const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
      const monday = day - ((weekday + 6) % 7);
      return {
        first: dateKey(year, month, monday),
        last: dateKey(year, month, monday + 6),
      };
    }
    case "month":
      return {
        first: dateKey(year, month, 1),
        last: dateKey(year, month + 1, 0),
      };
  }
};

/** What one lesson is worth, and what the amount is made of. */
export type LessonValue = {
  priceMinor: number;
  currency: string;
  /** `null`: the number of people of the group is not known. */
  participants: number | null;
  /** The price × the people; `null` when the number is not known. */
  valueMinor: number | null;
};

export const lessonValueOf = (
  _group: Pick<
    GroupItem,
    "currency" | "months" | "participants" | "priceMinor"
  >,
  _lesson: Pick<LessonItem, "chargedMonth" | "earned" | "status">,
): LessonValue | null => {
  throw new Error("not implemented");
};

/**
 * The amounts of the lessons whose own date is in the period. Nothing is
 * converted between time zones, and nothing depends on the time now: a planned
 * lesson counts the same before and after it ends.
 *
 * Only the lessons of the groups in `planner.groups` count, so a caller hides
 * a group by leaving it out.
 */
export const amountsOf = (
  planner: Pick<LifePlanner, "groups" | "lessons">,
  period: Period,
): PeriodAmounts => {
  const groupOf = new Map(planner.groups.map((group) => [group.id, group]));
  const totals = new Map<string, Amounts>();
  const withoutNumber = new Set<Id>();

  const totalOf = (currency: string): Amounts => {
    const total = totals.get(currency) ?? {
      givenMinor: 0,
      givenNotHeldMinor: 0,
      ifAllGivenMinor: 0,
    };
    totals.set(currency, total);
    return total;
  };

  for (const lesson of planner.lessons) {
    const { localDate, earned } = lesson;
    if (localDate < period.first || localDate > period.last) continue;
    const group = groupOf.get(lesson.groupId);
    if (group === undefined) continue;

    // Exactly the completed and the late cancelled lessons have `earned`
    // (`lessonProblem`). It holds the values of that moment (DM-5).
    if (earned !== null) {
      const value = earned.priceMinor * earned.participants;
      const total = totalOf(earned.currency);
      total.givenMinor += value;
      total.ifAllGivenMinor += value;
      if (lesson.status === "cancelled") total.givenNotHeldMinor += value;
    } else if (lesson.status === "planned") {
      if (group.participants === null) {
        withoutNumber.add(group.id);
        continue;
      }
      totalOf(group.currency).ifAllGivenMinor +=
        monthPriceMinor(group, lesson.chargedMonth) * group.participants;
    }
  }

  return {
    byCurrency: Object.fromEntries(totals),
    groupsWithoutNumber: planner.groups
      .map((group) => group.id)
      .filter((id) => withoutNumber.has(id)),
  };
};
