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
  /**
   * "Earned": lessons that were given, that count as completed, and that are no
   * longer owed (the owner, 2027-01-01: "Yes, it counts").
   */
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
  /**
   * The price × the people; `null` when the number is not known. A free lesson
   * is 0 in both cases.
   */
  valueMinor: number | null;
};

/**
 * The value of one lesson (DM-38), or `null` when it is in no amount: cancelled
 * and not paid, postponed or moved. A free lesson is worth 0 (DM-49), also when
 * the number of people is not known. `amountsOf` adds these values, so the panel
 * of a lesson and the money of the period cannot differ (batch 10.4).
 *
 * A given lesson is worth what was saved on it. A planned one is worth what its
 * group says now, at the price of the month it is charged in.
 */
export const lessonValueOf = (
  group: Pick<GroupItem, "currency" | "months" | "participants" | "priceMinor">,
  lesson: Pick<LessonItem, "chargedMonth" | "earned" | "freeFor" | "status">,
): LessonValue | null => {
  const isFree = lesson.freeFor !== undefined;
  // Exactly the completed, the late cancelled and the written off lessons have
  // `earned` (`lessonProblem`). It holds the values of that moment (DM-5).
  const from =
    lesson.earned ??
    (lesson.status === "planned"
      ? {
          priceMinor: isFree ? 0 : monthPriceMinor(group, lesson.chargedMonth),
          currency: group.currency,
          participants: group.participants,
        }
      : null);
  if (from === null) return null;
  const { priceMinor, currency, participants } = from;
  return {
    priceMinor,
    currency,
    participants,
    valueMinor: isFree
      ? 0
      : participants === null
        ? null
        : priceMinor * participants,
  };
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
    const { localDate } = lesson;
    if (localDate < period.first || localDate > period.last) continue;
    const group = groupOf.get(lesson.groupId);
    if (group === undefined) continue;
    const value = lessonValueOf(group, lesson);
    if (value === null) continue;
    if (value.valueMinor === null) {
      withoutNumber.add(group.id);
      continue;
    }
    const total = totalOf(value.currency);
    total.ifAllGivenMinor += value.valueMinor;
    if (lesson.status === "planned") continue;
    total.givenMinor += value.valueMinor;
    if (lesson.status !== "completed") {
      total.givenNotHeldMinor += value.valueMinor;
    }
  }

  return {
    byCurrency: Object.fromEntries(totals),
    groupsWithoutNumber: planner.groups
      .map((group) => group.id)
      .filter((id) => withoutNumber.has(id)),
  };
};
