import { isCurrencyCode, isPrice } from "../limits.ts";
import type {
  DateKey,
  Group,
  GroupItem,
  Id,
  LessonItem,
  MonthOverride,
} from "./types.ts";

/**
 * The conversion between the old `data` document and the planner's rows
 * (batch 8.3). The server uses it to move her data at the first `open`, and
 * the app will use it to load a version 1 backup file (batch 8.5).
 *
 * **A document the tables cannot hold is refused, never changed.**
 * `refusalsOf` names every reason, and `fromDocument` throws when there is
 * one. Nothing here rounds, drops or repairs a value silently.
 *
 * Code in `shared/` runs in the browser and on the server, so it imports
 * nothing from either side. The reasons for each choice are on the batch page,
 * docs/plan/p8-03-tables-and-conversion.md, "The conversion".
 */

/** A new group's usual lesson length (design, "Groups"). */
const USUAL_MINUTES = 60;

const GROUP_FIELDS = new Set([
  "name",
  "price",
  "currency",
  "dates",
  "monthlyOverrides",
]);
const ROW_FIELDS = new Set(["price", "dates"]);

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

/**
 * Does this date exist? The server's shape check accepts `2026-02-30` and
 * `0000-01-01`, and a `date` column refuses both. Arithmetic only: `Date.UTC`
 * reads the years 0 to 99 as 1900 to 1999.
 */
export const isRealDate = (date: string): boolean => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) return false;
  const [year, month, day] = match.slice(1).map(Number) as [
    number,
    number,
    number,
  ];
  if (year < 1 || month < 1 || month > 12 || day < 1) return false;
  const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return day <= (days[month - 1] ?? 0);
};

/** "2026-06-01" is in "2026-06". */
const monthOf = (date: DateKey): string => date.slice(0, 7);

const shown = (value: unknown): string =>
  typeof value === "string"
    ? `"${value}"`
    : value === undefined
      ? "nothing"
      : JSON.stringify(value);

const listOf = (value: unknown): unknown[] =>
  Array.isArray(value) ? (value as unknown[]) : [];

const repeated = (dates: readonly unknown[]): unknown[] => {
  const seen = new Set<unknown>();
  const again = new Set<unknown>();
  for (const date of dates) {
    if (seen.has(date)) again.add(date);
    seen.add(date);
  }
  return [...again];
};

/** The reasons one group cannot be held by the tables. */
const groupRefusals = (group: Group): string[] => {
  const reasons = new Set<string>();
  const record = group as unknown as Record<string, unknown>;

  for (const field of Object.keys(record)) {
    if (!GROUP_FIELDS.has(field)) {
      reasons.add(`the field ${shown(field)} would be lost`);
    }
  }
  if (typeof group.name !== "string" || group.name.trim() === "") {
    reasons.add("the name is blank");
  }
  if (!isPrice(group.price)) {
    reasons.add(`the price ${shown(group.price)} is not allowed`);
  }
  if (group.currency === undefined) {
    reasons.add("it has no currency");
  } else if (!isCurrencyCode(group.currency)) {
    reasons.add(`the currency ${shown(group.currency)} is not allowed`);
  }

  const dates = listOf(group.dates);
  if (!Array.isArray(group.dates)) reasons.add("the dates are not a list");
  const known = new Set(dates);
  const checkDate = (date: unknown) => {
    if (typeof date !== "string" || !isRealDate(date)) {
      reasons.add(`the date ${shown(date)} does not exist`);
    }
  };
  dates.forEach(checkDate);
  for (const date of repeated(dates)) {
    reasons.add(`the date ${shown(date)} is listed twice`);
  }

  const rows = Object.entries(group.monthlyOverrides ?? {});
  const rowMonths = new Set(rows.map(([month]) => month));
  for (const [month, row] of rows) {
    const rowRecord = row as unknown as Record<string, unknown>;
    if (!MONTH.test(month))
      reasons.add(`the month ${shown(month)} does not exist`);
    for (const field of Object.keys(rowRecord)) {
      if (!ROW_FIELDS.has(field)) {
        reasons.add(`the field ${shown(field)} of ${month} would be lost`);
      }
    }
    if (!isPrice(row.price)) {
      reasons.add(`the price ${shown(row.price)} of ${month} is not allowed`);
    }
    const rowDates = listOf(row.dates);
    rowDates.forEach(checkDate);
    for (const date of repeated(rowDates)) {
      reasons.add(`the date ${shown(date)} is listed twice in ${month}`);
    }
    for (const date of rowDates) {
      if (typeof date !== "string") continue;
      if (monthOf(date) !== month) {
        reasons.add(`the date ${shown(date)} is in the row of ${month}`);
      } else if (!known.has(date)) {
        reasons.add(`the date ${shown(date)} of ${month} is not in its dates`);
      }
    }
  }
  for (const date of dates) {
    if (typeof date !== "string") continue;
    const month = monthOf(date);
    const row = group.monthlyOverrides?.[month];
    if (rowMonths.has(month) && row && !listOf(row.dates).includes(date)) {
      reasons.add(
        `the date ${shown(date)} is missing from the row of ${month}`,
      );
    }
  }
  return [...reasons];
};

/**
 * Every reason the tables cannot hold this document, or none. Each names the
 * group by its place and its name, and the value.
 */
export const refusalsOf = (data: Group[]): string[] =>
  data.flatMap((group, index) =>
    groupRefusals(group).map(
      (reason) =>
        `In group ${String(index + 1)} (${shown(group.name)}), ${reason}.`,
    ),
  );

/**
 * The document with the default currency written into each group that has
 * none (DEF-003). Today the app shows such a group in the default currency of
 * the settings; a `groups` row needs a currency of its own. Nothing else
 * changes, and the original is not changed.
 */
export const withCurrencies = (
  data: Group[],
  defaultCurrency: string,
): Group[] =>
  data.map((group) =>
    group.currency === undefined
      ? { ...group, currency: defaultCurrency }
      : group,
  );

/** A price in minor units: 19.99 is 1999, although 19.99 × 100 is not whole. */
const toMinor = (price: number): number => Math.round(price * 100);

/**
 * The rows for a document: one group item per group, in order, and one
 * planned lesson with no time per date. Throws when `refusalsOf` finds a
 * reason. `newId` makes every id (DM-7); the server passes
 * `crypto.randomUUID`.
 */
export const fromDocument = (
  data: Group[],
  timeZone: string,
  newId: () => Id,
): { groups: GroupItem[]; lessons: LessonItem[] } => {
  const reasons = refusalsOf(data);
  if (reasons.length > 0) {
    throw new Error(`The planner cannot be moved. ${reasons.join(" ")}`);
  }
  const groups: GroupItem[] = [];
  const lessons: LessonItem[] = [];
  data.forEach((group, position) => {
    const item: GroupItem = {
      id: newId(),
      name: group.name,
      priceMinor: toMinor(group.price),
      currency: group.currency ?? "",
      participants: null,
      usualTimes: {},
      usualMinutes: USUAL_MINUTES,
      position,
      months: Object.fromEntries(
        Object.entries(group.monthlyOverrides ?? {}).map(([month, row]) => [
          month,
          toMinor(row.price),
        ]),
      ),
    };
    groups.push(item);
    for (const date of [...group.dates].sort()) {
      lessons.push({
        id: newId(),
        groupId: item.id,
        localDate: date,
        startTime: null,
        minutes: USUAL_MINUTES,
        timeZone,
        status: "planned",
        movedTo: null,
        chargedMonth: monthOf(date),
        stillPaid: false,
        closedAt: null,
        earned: null,
      });
    }
  });
  return { groups, lessons };
};

/**
 * The old document made from rows. It holds what the old document can hold:
 * the dates of planned and completed lessons, sorted, and one month row for
 * each month price, holding that month's dates.
 */
export const toDocument = (
  groups: GroupItem[],
  lessons: LessonItem[],
): Group[] => {
  const held = lessons.filter(
    (lesson) => lesson.status === "planned" || lesson.status === "completed",
  );
  return [...groups]
    .sort((a, b) => a.position - b.position)
    .map((group) => {
      const dates = held
        .filter((lesson) => lesson.groupId === group.id)
        .map((lesson) => lesson.localDate)
        .sort();
      const monthlyOverrides: Record<string, MonthOverride> = {};
      for (const [month, minor] of Object.entries(group.months).sort()) {
        monthlyOverrides[month] = {
          price: minor / 100,
          dates: dates.filter((date) => monthOf(date) === month),
        };
      }
      return {
        name: group.name,
        price: group.priceMinor / 100,
        currency: group.currency,
        dates,
        monthlyOverrides,
      };
    });
};

/** A group in the normal form of the design, "Moving her data", step 3. */
const normalGroup = (group: Group) => ({
  name: group.name,
  price: group.price,
  currency: group.currency,
  dates: [...group.dates].sort(),
  months: Object.entries(group.monthlyOverrides ?? {})
    .map(([month, row]) => ({
      month,
      price: row.price,
      dates: [...row.dates].sort(),
    }))
    .sort((a, b) => (a.month < b.month ? -1 : a.month > b.month ? 1 : 0)),
});

/**
 * The first difference between two documents, or `null`. The order of dates
 * does not count, and an absent `monthlyOverrides` is `{}`; everything else
 * counts, the order of groups included.
 */
export const documentDifference = (
  original: Group[],
  rebuilt: Group[],
): string | null => {
  if (original.length !== rebuilt.length) {
    return `The number of groups is ${String(rebuilt.length)}, not ${String(original.length)}.`;
  }
  for (const [index, group] of original.entries()) {
    const before = normalGroup(group);
    const after = normalGroup(rebuilt[index] ?? group);
    const where = `In group ${String(index + 1)} (${shown(group.name)})`;
    for (const field of ["name", "price", "currency", "dates"] as const) {
      if (JSON.stringify(before[field]) !== JSON.stringify(after[field])) {
        return `${where}, the ${field} differ.`;
      }
    }
    if (JSON.stringify(before.months) !== JSON.stringify(after.months)) {
      return `${where}, the month rows differ.`;
    }
  }
  return null;
};
