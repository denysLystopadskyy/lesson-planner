import fc from "fast-check";

import type { Group } from "../shared/planner/types.ts";

/**
 * Test data for the planner tests (batch 8.3): random old documents that the
 * tables can hold, and the tests' own normal form, used as the test oracle.
 *
 * Nothing here calls the code under test. It lives in its own file because
 * `planner-convert.test.ts` and `planner-open.test.ts` both use it, and one
 * test file must not import another. Every `.ts` file at the top of `api/`
 * becomes a Vercel function, so `.vercelignore` names this file, and
 * `api/one-function.test.ts` checks that it does.
 */

export const sortedDates = (dates: readonly string[]): string[] =>
  [...dates].sort();

/** The tests' normal form of a document: the test oracle (design, "Moving her data", step 3). */
export const normal = (data: readonly Group[]) =>
  data.map((group) => ({
    name: group.name,
    price: group.price,
    currency: group.currency,
    dates: sortedDates(group.dates),
    monthlyOverrides: Object.fromEntries(
      Object.entries(group.monthlyOverrides ?? {}).map(([month, row]) => [
        month,
        { price: row.price, dates: sortedDates(row.dates) },
      ]),
    ),
  }));

const isLeap = (year: number): boolean =>
  (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
const DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const two = (n: number): string => String(n).padStart(2, "0");

const monthArb = fc
  .record({
    year: fc.integer({ min: 2020, max: 2030 }),
    month: fc.integer({ min: 1, max: 12 }),
  })
  .map(({ year, month }) => `${String(year)}-${two(month)}`);

const dateArb = fc
  .record({
    year: fc.integer({ min: 2020, max: 2030 }),
    month: fc.integer({ min: 1, max: 12 }),
    day: fc.integer({ min: 1, max: 31 }),
  })
  .map(({ year, month, day }) => {
    const last = month === 2 && isLeap(year) ? 29 : (DAYS[month - 1] ?? 31);
    return `${String(year)}-${two(month)}-${two(Math.min(day, last))}`;
  });

/** 0 to 1,000,000 with at most two decimals, made from minor units. */
const priceArb = fc
  .integer({ min: 0, max: 100_000_000 })
  .map((minor) => minor / 100);

const nameArb = fc
  .string({ minLength: 1, maxLength: 16, unit: "grapheme" })
  .filter((name) => name.trim() !== "");

/**
 * One group the tables can hold. Each month row holds exactly the dates of its
 * month, in a shuffled order; some months have a row with no dates; a group
 * may have no `monthlyOverrides` at all, as older versions wrote it.
 */
const groupArb: fc.Arbitrary<Group> = fc
  .record({
    name: nameArb,
    price: priceArb,
    currency: fc.option(fc.constantFrom("UAH", "PLN", "EUR", "USD"), {
      nil: undefined,
    }),
    dates: fc.uniqueArray(dateArb, { maxLength: 24 }),
    extraMonths: fc.uniqueArray(monthArb, { maxLength: 3 }),
    rowPrices: fc.array(priceArb, { minLength: 40, maxLength: 40 }),
    keepRow: fc.array(fc.boolean(), { minLength: 40, maxLength: 40 }),
    noOverrides: fc.boolean(),
  })
  .chain((raw) => {
    const months = [
      ...new Set([
        ...raw.dates.map((date) => date.slice(0, 7)),
        ...raw.extraMonths,
      ]),
    ].filter((_month, index) => raw.keepRow[index] ?? true);
    const rows = months.map((month) =>
      fc
        .shuffledSubarray(
          raw.dates.filter((date) => date.startsWith(month)),
          {
            minLength: raw.dates.filter((date) => date.startsWith(month))
              .length,
          },
        )
        .map((dates) => [month, dates] as const),
    );
    return fc
      .tuple(
        fc.shuffledSubarray(raw.dates, { minLength: raw.dates.length }),
        fc.tuple(...rows),
      )
      .map(([dates, monthRows]): Group => {
        const group: Group = { name: raw.name, price: raw.price, dates };
        if (raw.currency !== undefined) group.currency = raw.currency;
        if (raw.noOverrides && monthRows.length === 0) return group;
        group.monthlyOverrides = Object.fromEntries(
          monthRows.map(([month, rowDates], index) => [
            month,
            { price: raw.rowPrices[index] ?? raw.price, dates: [...rowDates] },
          ]),
        );
        return group;
      });
  });

export const plannerArb = fc.array(groupArb, { maxLength: 6 });
