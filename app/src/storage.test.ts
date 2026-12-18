import { describe, expect, it } from "vitest";
// `formatCurrency` is imported into a storage test on purpose. It is the only
// way to show what a bad return from `currencyOf` costs the caller — see the
// decision table below.
import { formatCurrency } from "./format";
import {
  currencyOf,
  groupsFromValue,
  lessonCountOf,
  settingsFromValue,
  type LoadResult,
} from "./storage";
import type { Group, Settings } from "./types";

/**
 * Unit tests for the shape checks and the two readings of a group.
 *
 * Until batch 7.5 this file also tested the reads and writes of the three
 * `localStorage` keys, against a fake `Storage`. That code went with the
 * planner that worked signed out; git history has the tests.
 */

const anna: Group = {
  name: "Anna",
  price: 400,
  currency: "UAH",
  dates: ["2026-09-01", "2026-09-08"],
};

/**
 * Two conditions decide the answer: whether the group carries a currency, and
 * what the settings hold. The table:
 *
 * | group.currency  | result                          |
 * | --------------- | ------------------------------- |
 * | a currency code | that code                       |
 * | absent          | `settings.defaultCurrency`      |
 * | an empty string | the empty string                |
 */
describe("The currency a group is shown in (decision table)", () => {
  const settings: Settings = { defaultCurrency: "PLN" };

  it("keeps the currency the group was saved with", () => {
    expect(currencyOf(anna, settings)).toBe("UAH");
  });

  it("falls back to the settings default for a group saved without one", () => {
    // DEF-003 in the legacy app: such a group cannot be opened at all, because
    // `formatCurrency` is called with no fallback and throws. The port does not
    // inherit that. The default comes from the argument, so "PLN" here proves
    // the value is read from the settings and not from a constant.
    const older: Group = { name: "Olena", price: 300, dates: [] };

    expect(currencyOf(older, settings)).toBe("PLN");
  });

  it("passes an empty currency straight through, so the group still breaks", () => {
    // DEF-003 covers a currency that is missing **or is not a currency code**.
    // `??` replaces only `null` and `undefined`, so the second half survives:
    // an empty string is a value, it is returned, and the caller throws.
    const broken: Group = {
      name: "Olena",
      price: 300,
      currency: "",
      dates: [],
    };

    expect(currencyOf(broken, settings)).toBe("");
    expect(() => formatCurrency(100, currencyOf(broken, settings))).toThrow(
      RangeError,
    );
  });
});

/**
 * The partitions are the group's date list: empty, holding dates, and absent
 * from the stored record altogether.
 */
describe("Counting a group's planned lessons (equivalence partitioning)", () => {
  it("counts nothing for a group with no dates", () => {
    const empty: Group = {
      name: "Olena",
      price: 300,
      currency: "UAH",
      dates: [],
    };

    expect(lessonCountOf(empty)).toBe(0);
  });

  it("counts every date, across every month", () => {
    const spread: Group = {
      name: "Anna",
      price: 400,
      currency: "UAH",
      dates: ["2026-09-01", "2026-09-08", "2026-10-06"],
    };

    expect(lessonCountOf(spread)).toBe(3);
  });

  it("ignores the monthly overrides", () => {
    // The count is the length of the top-level list. An override that lists
    // other dates does not change it, even though the month rows are built
    // from the overrides.
    const withOverride: Group = {
      name: "Anna",
      price: 400,
      currency: "UAH",
      dates: ["2026-09-01"],
      monthlyOverrides: {
        "2026-10": { price: 450, dates: ["2026-10-06", "2026-10-13"] },
      },
    };

    expect(lessonCountOf(withOverride)).toBe(1);
  });
});

/**
 * Batch 7.5: the shape checks, through the entry the app still uses.
 *
 * Until batch 7.5 these partitions were tested through `loadGroups` and
 * `loadSettings`, which read `localStorage`. Those readers went with the
 * planner that worked signed out. The checks stay: her account's documents
 * pass through `groupsFromValue` and `settingsFromValue` on the way to the
 * screen (`remote-sync.ts`). So the same partitions are tested here, on the
 * parsed value the server sends.
 */
describe("Groups and settings from her account — equivalence partitioning (DEF-021)", () => {
  /** Reads the repairs a load reported, or an empty list. */
  const repairsFrom = (result: LoadResult<unknown>): string[] =>
    result.ok ? (result.repairs ?? []) : [];

  /** Reads the value out of a load result, or fails the test. */
  const valueOf = <T>(result: LoadResult<T>): T => {
    if (!result.ok) {
      throw new Error(
        `Expected a value, but the check failed: ${result.error}`,
      );
    }
    return result.value;
  };

  /** Reads the failure out of a load result, or fails the test. */
  const refusalFrom = (result: LoadResult<unknown>): string => {
    if (result.ok) {
      throw new Error(
        `Expected a refusal, but the value passed: ${JSON.stringify(result.value)}`,
      );
    }
    return result.error;
  };

  it("passes groups written by the legacy app exactly as they were", () => {
    const legacy: Group[] = [
      {
        name: "Anna",
        price: 400,
        currency: "UAH",
        dates: ["2026-09-01", "2026-10-06"],
        monthlyOverrides: {
          "2026-10": { price: 450, dates: ["2026-10-06"] },
        },
      },
    ];

    const result = groupsFromValue(legacy);

    expect(valueOf(result)).toEqual(legacy);
    expect(repairsFrom(result)).toEqual([]);
  });

  it("passes settings exactly as they were", () => {
    expect(settingsFromValue({ defaultCurrency: "PLN" })).toEqual({
      ok: true,
      value: { defaultCurrency: "PLN" },
    });
  });

  it("refuses null: it is not a list of groups", () => {
    expect(refusalFrom(groupsFromValue(null))).toMatch(/list/i);
  });

  it("refuses an object: there is no group in it to keep", () => {
    expect(refusalFrom(groupsFromValue({ name: "Anna" }))).toMatch(/list/i);
  });

  it("gives an override with no dates array an empty one", () => {
    // The exact shape that used to crash the group dialog: `monthsToRender`
    // reads `.length` of a `dates` that is not there, while rendering.
    const [group] = valueOf(
      groupsFromValue([
        {
          name: "Anna",
          price: 400,
          monthlyOverrides: { "2026-06": { price: 100 } },
        },
      ]),
    );

    expect(group?.monthlyOverrides).toEqual({
      "2026-06": { price: 100, dates: [] },
    });
  });

  it("gives a group with no dates array an empty one, so it counts no lessons", () => {
    const groups = valueOf(groupsFromValue([{ name: "Anna", price: 400 }]));

    expect(groups).toEqual([{ name: "Anna", price: 400, dates: [] }]);
    const [group] = groups;
    if (group === undefined) throw new Error("the group should pass");
    expect(lessonCountOf(group)).toBe(0);
  });

  it("keeps only the string dates of a list with rubbish in it", () => {
    expect(
      valueOf(
        groupsFromValue([
          { name: "Anna", price: 400, dates: ["2026-09-01", 7, null] },
        ]),
      )[0]?.dates,
    ).toEqual(["2026-09-01"]);
  });

  it("turns a price that is not a number into zero, and says so", () => {
    const result = groupsFromValue([
      { name: "Anna", price: "four hundred", dates: [] },
    ]);

    expect(valueOf(result)[0]?.price).toBe(0);
    expect(repairsFrom(result).join(" ")).toMatch(/price/i);
  });

  it("drops a currency that is not a string, so the default applies", () => {
    expect(
      valueOf(
        groupsFromValue([{ name: "Anna", price: 400, currency: 7, dates: [] }]),
      )[0],
    ).not.toHaveProperty("currency");
  });

  it("drops a group with no usable name, and keeps the rest", () => {
    const result = groupsFromValue([
      { price: 1 },
      { name: "Anna", price: 400, dates: [] },
    ]);

    expect(valueOf(result)).toEqual([{ name: "Anna", price: 400, dates: [] }]);
    expect(repairsFrom(result)).toHaveLength(1);
  });

  it("gives settings of the wrong shape the default currency", () => {
    expect(valueOf(settingsFromValue({ defaultCurrency: 7 }))).toEqual({
      defaultCurrency: "UAH",
    });
  });
});
