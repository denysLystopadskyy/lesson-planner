import { showCurrency } from "./format";
import type { GroupTimes } from "./lesson-times";
import { MONTH_NAMES, monthOf, overridesOf, priceForMonth } from "./schedule";
import { currencyOf } from "./storage";
import { counted, usualTimesText } from "./times-draft";
import type { Group, MonthKey, Settings } from "./types";

/** What one row of the page Groups says (batch 10.3). */
export type GroupRow = {
  /** What the group still needs, or null. */
  missing: string | null;
  /** "Mon 17:00 · 90 min", or null while something is missing. */
  lesson: string | null;
  /** "4 people", or null while something is missing. */
  people: string | null;
  /** The price of one lesson in this month, with the code first. */
  price: string;
  lessons: number;
  /** What each person pays for the month, or "No lessons yet". */
  total: string;
  /** "each person, 4 lessons", or "in July". */
  about: string;
};

const missingOf = (times: GroupTimes | null): string | null => {
  const people = (times?.participants ?? null) === null;
  const time = Object.values(times?.usualTimes ?? {}).length === 0;
  if (people && time) return "No number of people, no usual time";
  if (people) return "No number of people";
  return time ? "No usual time" : null;
};

/**
 * **The lessons and the price are those of the payment message**
 * (`paymentMessageOf`): the lessons that are charged in the month, and the price
 * of the month or else of the group. So the total beside **Copy message** is the
 * total in the message.
 */
export const groupRow = (
  group: Group,
  times: GroupTimes | null,
  settings: Settings,
  month: MonthKey,
  /** How many lessons are charged in the month (`chargedLessons`). */
  lessons: number,
): GroupRow => {
  const overrides = overridesOf(group);
  const currency = currencyOf(group, settings);
  const price = priceForMonth(overrides, month, group.price);
  const missing = missingOf(times);
  const complete = missing === null ? times : null;
  const monthName = MONTH_NAMES[monthOf(`${month}-01`).monthIndex] ?? "";
  return {
    missing,
    lesson:
      complete === null
        ? null
        : `${usualTimesText(complete)} · ${String(complete.usualMinutes)} min`,
    people:
      complete === null
        ? null
        : counted(complete.participants ?? 0, "person", "people"),
    price: showCurrency(price, currency),
    lessons,
    total:
      lessons === 0
        ? "No lessons yet"
        : showCurrency(lessons * price, currency),
    about:
      lessons === 0
        ? `in ${monthName}`
        : `each person, ${counted(lessons, "lesson", "lessons")}`,
  };
};
