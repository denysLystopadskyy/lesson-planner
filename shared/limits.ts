/**
 * The limits on stored values (batch 8.2), used by the app and by the server.
 * The tables of groups and lessons cannot hold a value that breaks one.
 *
 * **A value that is already stored never blocks a save.** So nothing here says
 * whether a document is valid. It finds the breaks, and `newLimitBreaks` tells
 * which of them a save would add.
 *
 * Code in `shared/` runs in the browser and on the server, so it imports
 * nothing from either side.
 */

const PRICE_MAX = 1_000_000;
const PRICE_RULE = "Prices are from 0 to 1,000,000 with at most two decimals.";
const CURRENCY_RULE = "A currency is three capital letters, for example UAH.";

/** How many colours the design system has for groups. */
export const GROUP_COLORS = 8;

export { PRICE_RULE };

/** One stored value that breaks a limit. */
export type LimitBreak = {
  kind: "price" | "month price" | "currency" | "default currency" | "date";
  value: unknown;
  /** The group it is in; absent for the default currency. */
  group?: string;
  /** The month row it is in, "YYYY-MM"; absent for the group itself. */
  month?: string;
};

/**
 * 0 to 1,000,000 with at most two decimals.
 *
 * "`price * 100` is whole" would refuse 19.99, because the computer gets a hair under 1999.
 * Rounding to two decimals and reading the text back gives the same number
 * exactly when there were at most two.
 */
export const isPrice = (value: unknown): value is number =>
  typeof value === "number" &&
  value >= 0 &&
  value <= PRICE_MAX &&
  Number(value.toFixed(2)) === value;

export const isCurrencyCode = (value: unknown): value is string =>
  typeof value === "string" && /^[A-Z]{3}$/.test(value);

const isWholeFrom = (value: unknown, min: number, max: number): boolean =>
  typeof value === "number" &&
  Number.isInteger(value) &&
  value >= min &&
  value <= max;

/** The number of participants of a group: 1 to 500 (batch 8.7). */
export const isParticipants = (value: unknown): boolean =>
  isWholeFrom(value, 1, 500);

/** The length of a lesson in minutes: 5 to 1440, a whole day (batch 8.7). */
export const isLessonMinutes = (value: unknown): boolean =>
  isWholeFrom(value, 5, 1440);

/** The colour of a group: its place in the design system, 1 to 8 (batch 10.4). */
export const isGroupColor = (value: unknown): value is number =>
  isWholeFrom(value, 1, GROUP_COLORS);

/**
 * The letters of a group: one or two characters, no space (batch 10.4). It
 * counts characters as Postgres does, not units of UTF-16.
 */
export const isGroupLetters = (value: unknown): boolean =>
  typeof value === "string" && /^\S{1,2}$/u.test(value);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Each date that a list holds again. A date held three times is here twice. */
const repeatedDates = (dates: unknown): string[] => {
  if (!Array.isArray(dates)) return [];
  const seen = new Set<string>();
  const again: string[] = [];
  for (const date of dates) {
    if (typeof date !== "string") continue;
    if (seen.has(date)) again.push(date);
    else seen.add(date);
  }
  return again;
};

const monthBreaks = (
  group: string,
  month: string,
  row: unknown,
): LimitBreak[] => {
  if (!isRecord(row)) return [];
  const price = row["price"];
  return [
    ...(isPrice(price)
      ? []
      : [{ kind: "month price" as const, group, month, value: price }]),
    ...repeatedDates(row["dates"]).map((value) => ({
      kind: "date" as const,
      group,
      month,
      value,
    })),
  ];
};

const oneGroupBreaks = (entry: unknown): LimitBreak[] => {
  if (!isRecord(entry)) return [];
  const { name, price, currency, dates, monthlyOverrides } = entry;
  const group = typeof name === "string" ? name : "";
  const found: LimitBreak[] = [];
  if (!isPrice(price)) found.push({ kind: "price", group, value: price });
  // Absent in data written by older versions (DEF-003).
  if (currency !== undefined && !isCurrencyCode(currency)) {
    found.push({ kind: "currency", group, value: currency });
  }
  for (const value of repeatedDates(dates)) {
    found.push({ kind: "date", group, value });
  }
  if (isRecord(monthlyOverrides)) {
    for (const [month, row] of Object.entries(monthlyOverrides)) {
      found.push(...monthBreaks(group, month, row));
    }
  }
  return found;
};

/** The breaks in the `data` document, the list of groups. */
export const groupLimitBreaks = (groups: unknown): LimitBreak[] =>
  Array.isArray(groups) ? groups.flatMap(oneGroupBreaks) : [];

/** The breaks in the `settings` document. */
export const settingsLimitBreaks = (settings: unknown): LimitBreak[] => {
  if (!isRecord(settings)) return [];
  const value = settings["defaultCurrency"];
  return isCurrencyCode(value) ? [] : [{ kind: "default currency", value }];
};

const sameValue = (a: LimitBreak, b: LimitBreak): boolean =>
  a.kind === b.kind &&
  a.month === b.month &&
  JSON.stringify(a.value) === JSON.stringify(b.value);

/**
 * The breaks in `next` that `stored` does not hold.
 *
 * Two breaks are the same by kind, month and value, and each stored one covers
 * one in `next`. The group name is not part of it, so renaming or reordering a
 * group blocks nothing. The same group is matched first, so that a refusal
 * names the group that is new.
 */
export const newLimitBreaks = (
  stored: readonly LimitBreak[],
  next: readonly LimitBreak[],
): LimitBreak[] => {
  const left = [...stored];
  const covered = (matches: (old: LimitBreak) => boolean): boolean => {
    const index = left.findIndex(matches);
    if (index === -1) return false;
    left.splice(index, 1);
    return true;
  };
  return next
    .filter(
      (found) =>
        !covered((old) => old.group === found.group && sameValue(old, found)),
    )
    .filter((found) => !covered((old) => sameValue(old, found)));
};

/** "2026-06" as "June 2026"; a key that is not a month stays as it is. */
const monthName = (month: string): string => {
  const [year, number] = month.split("-");
  const date = new Date(Date.UTC(Number(year), Number(number) - 1, 1));
  return Number.isNaN(date.getTime())
    ? month
    : new Intl.DateTimeFormat("en-US", {
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      }).format(date);
};

const shown = (value: unknown): string =>
  typeof value === "string" || typeof value === "number"
    ? String(value)
    : value === undefined
      ? "nothing"
      : JSON.stringify(value);

/** The refusal for one break: the group, the value and the rule. */
export const describeLimitBreak = ({
  kind,
  value,
  group,
  month,
}: LimitBreak): string => {
  const where =
    `“${group ?? ""}”` + (month === undefined ? "" : `, ${monthName(month)}`);
  switch (kind) {
    case "price":
    case "month price":
      return `${where}: the price ${shown(value)} is not allowed. ${PRICE_RULE}`;
    case "currency":
      return `${where}: the currency "${shown(value)}" is not allowed. ${CURRENCY_RULE}`;
    case "default currency":
      return `The default currency "${shown(value)}" is not allowed. ${CURRENCY_RULE}`;
    case "date":
      return `${where}: the date ${shown(value)} is listed twice. A date can be in a group once.`;
  }
};
