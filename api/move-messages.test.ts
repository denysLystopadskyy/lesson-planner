import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import fc from "fast-check";
import { describe, expect, it } from "vitest";

import {
  DEFAULT_TEMPLATE,
  generateMonthlyPaymentMessage,
} from "../app/src/message.ts";
import {
  fromDocument,
  toDocument,
  withCurrencies,
} from "../shared/planner/convert.ts";
import type { Group } from "../shared/planner/types.ts";

import { plannerArb } from "./planner-arbitraries.ts";

/**
 * Every payment message is the same before and after the move, byte for byte
 * (batch 8.6, test condition C4; design, "The payment message": "Right after
 * the move of her data, every message is the same as before").
 *
 * Metamorphic testing. The metamorphic relation: moving a planner (the
 * default currency written into each group that has none, then
 * `fromDocument`, then `toDocument` to show it) changes no message of any
 * group and month. Source test cases: every stored fixture, and random
 * planners (`plannerArb`, as batch 8.3's round trip). Each message is made
 * with two templates: the default one, and one that uses every placeholder
 * twice. Component testing of pure modules.
 *
 * The rehearsal on a Neon branch (`scripts/rehearse-move.mts`) compares the
 * same messages on a copy of production, by hash.
 */

const TEMPLATES = [
  DEFAULT_TEMPLATE,
  "{{month}} {{month}}: {{lessons}}/{{lessons}} = {{total}} ({{total}})",
];

/** The app's currency rule before the move: the group's, or the default. */
const currencyBefore = (group: Group, defaultCurrency: string): string =>
  group.currency ?? defaultCurrency;

/** Every month a group can be asked about: its month rows and its dates. */
const monthsOf = (group: Group): string[] =>
  [
    ...new Set([
      ...Object.keys(group.monthlyOverrides ?? {}),
      ...group.dates.map((date) => date.slice(0, 7)),
    ]),
  ].sort();

/** Every message of every group and month, before the move. */
const before = (data: Group[], defaultCurrency: string): string[] =>
  TEMPLATES.flatMap((template) =>
    data.flatMap((group) =>
      monthsOf(group).map((month) =>
        generateMonthlyPaymentMessage(
          template,
          group.monthlyOverrides ?? {},
          month,
          currencyBefore(group, defaultCurrency),
        ),
      ),
    ),
  );

/** The same messages after the move, from the rows the move writes. */
const after = (data: Group[], defaultCurrency: string): string[] => {
  let id = 0;
  const { groups, lessons } = fromDocument(
    withCurrencies(data, defaultCurrency),
    "Europe/Warsaw",
    () => {
      id += 1;
      return `00000000-0000-4000-8000-${String(id).padStart(12, "0")}`;
    },
  );
  const moved = toDocument(groups, lessons);
  return TEMPLATES.flatMap((template) =>
    data.flatMap((original, index) => {
      const group = moved[index];
      if (group === undefined) throw new Error(`group ${String(index)} lost`);
      return monthsOf(original).map((month) =>
        generateMonthlyPaymentMessage(
          template,
          group.monthlyOverrides ?? {},
          month,
          // After the move the group always has its own currency.
          group.currency ?? "none",
        ),
      );
    }),
  );
};

const FIXTURES = "e2e/fixtures/storage";
const fixtures = readdirSync(FIXTURES)
  .filter((name) => name.endsWith(".json"))
  .map((name) => {
    const values = JSON.parse(
      readFileSync(path.join(FIXTURES, name), "utf8"),
    ) as {
      groupLessonPlannerData: Group[] | null;
      groupLessonPlannerSettings: { defaultCurrency?: string } | null;
    };
    return {
      name,
      data: values.groupLessonPlannerData ?? [],
      defaultCurrency:
        values.groupLessonPlannerSettings?.defaultCurrency ?? "UAH",
    };
  });

describe("C4 every payment message is the same after the move — metamorphic testing", () => {
  it("finds the stored fixtures, and they hold messages", () => {
    expect(fixtures.map(({ name }) => name).sort()).toEqual([
      "empty.json",
      "legacy.json",
      "realistic.json",
    ]);
    const all = fixtures.flatMap(({ data, defaultCurrency }) =>
      before(data, defaultCurrency),
    );
    expect(all.filter((message) => message !== "").length).toBeGreaterThan(0);
  });

  it.each(fixtures)(
    "$name: every message is the same",
    ({ data, defaultCurrency }) => {
      expect(after(data, defaultCurrency)).toEqual(
        before(data, defaultCurrency),
      );
    },
  );

  it("a group with no currency keeps the default's message", () => {
    const data: Group[] = [
      {
        name: "Old Group",
        price: 19.99,
        dates: ["2027-01-05", "2027-01-12", "2027-01-19"],
        monthlyOverrides: {
          "2027-01": {
            price: 19.99,
            dates: ["2027-01-05", "2027-01-12", "2027-01-19"],
          },
        },
      },
    ];

    expect(after(data, "PLN")).toEqual(before(data, "PLN"));
    expect(before(data, "PLN")[1]).toContain("59.97");
  });

  it("random planners: every message is the same", () => {
    fc.assert(
      fc.property(
        plannerArb,
        fc.constantFrom("UAH", "PLN"),
        (data, currency) => {
          expect(after(data, currency)).toEqual(before(data, currency));
        },
      ),
      { numRuns: 300 },
    );
  });
});
