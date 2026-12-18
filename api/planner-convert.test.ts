import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import fc from "fast-check";
import { describe, expect, it } from "vitest";

import {
  documentDifference,
  fromDocument,
  refusalsOf,
  toDocument,
  withCurrencies,
} from "../shared/planner/convert.ts";
import type {
  Group,
  GroupItem,
  LessonItem,
  LessonStatus,
} from "../shared/planner/types.ts";

import { normal, plannerArb } from "./planner-arbitraries.ts";

/**
 * The conversion between the old `data` document and rows (batch 8.3, test
 * conditions C1 to C5 and C18). Component tests of the pure module in
 * `shared/planner/convert.ts`.
 *
 * **The oracle is the tests' own normal form**, `normal()` in
 * `planner-arbitraries.ts`, and not
 * `documentDifference`: that function is under test too (C5), and a round trip
 * judged by the code it checks would pass with both wrong in the same way.
 * The normal form is the design's ("Moving her data", step 3): the order of
 * dates does not count, and an absent `monthlyOverrides` is `{}`.
 *
 * The random planners come from a generator that calls nothing in the module
 * under test. The seed is fixed, so a run is the same on every machine.
 */

const SEED = 20261218;
const ZONE = "Europe/Warsaw";

/**
 * Ids in a fixed order: "00000000-0000-4000-8000-a00000000001" and so on. The
 * letter keeps the last part from being a long run of digits, which
 * `npm run check:pii` refuses.
 */
const counter = (prefix = "0"): (() => string) => {
  let next = 0;
  return () => {
    next += 1;
    return `${prefix.repeat(8)}-0000-4000-8000-a${String(next).padStart(11, "0")}`;
  };
};

const roundTrip = (data: Group[]): Group[] => {
  const { groups, lessons } = fromDocument(data, ZONE, counter());
  return toDocument(groups, lessons);
};

const FIXTURES = "e2e/fixtures/storage";
const fixtures = readdirSync(FIXTURES)
  .filter((name) => name.endsWith(".json"))
  .map((name) => {
    const values = JSON.parse(
      readFileSync(path.join(FIXTURES, name), "utf8"),
    ) as { groupLessonPlannerData: Group[] | null };
    return { name, data: values.groupLessonPlannerData ?? [] };
  });

describe("C1 the round trip on every stored fixture — metamorphic testing", () => {
  it("finds the three stored fixtures", () => {
    expect(fixtures.map(({ name }) => name).sort()).toEqual([
      "empty.json",
      "legacy.json",
      "realistic.json",
    ]);
  });

  it.each(fixtures)(
    "$name: toDocument(fromDocument(x)) equals x",
    ({ data }) => {
      const x = withCurrencies(data, "PLN");

      expect(refusalsOf(x)).toEqual([]);
      expect(normal(roundTrip(x))).toEqual(normal(x));
    },
  );

  it("realistic.json: every row holds what the plan names", () => {
    const realistic = fixtures.find(({ name }) => name === "realistic.json");
    const { groups, lessons } = fromDocument(
      realistic?.data ?? [],
      ZONE,
      counter(),
    );

    expect(groups[0]).toEqual({
      id: "00000000-0000-4000-8000-a00000000001",
      name: "Monday Beginners",
      priceMinor: 25000,
      currency: "UAH",
      participants: null,
      usualTimes: {},
      usualMinutes: 60,
      position: 0,
      months: { "2026-07": 25000, "2026-08": 30000 },
    });
    expect(groups.map((group) => group.position)).toEqual([0, 1, 2]);
    expect(lessons).toHaveLength(4);
    expect(lessons[0]).toEqual({
      id: expect.any(String) as string,
      groupId: groups[0]?.id,
      localDate: "2026-07-06",
      startTime: null,
      minutes: 60,
      timeZone: ZONE,
      status: "planned",
      movedTo: null,
      chargedMonth: "2026-07",
      stillPaid: false,
      closedAt: null,
      earned: null,
    });
    // Every id is new, and none is used twice.
    const ids = [...groups, ...lessons].map((item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("withCurrencies fills in only an absent currency", () => {
    const legacy: Group[] = [
      { name: "Old", price: 150, dates: ["2026-07-06"] },
      { name: "New", price: 150, currency: "UAH", dates: [] },
    ];

    expect(withCurrencies(legacy, "PLN")).toEqual([
      { name: "Old", price: 150, currency: "PLN", dates: ["2026-07-06"] },
      { name: "New", price: 150, currency: "UAH", dates: [] },
    ]);
    // The original is not changed.
    expect(legacy[0]?.currency).toBeUndefined();
  });
});

const RUNS = { seed: SEED, numRuns: 200 };

describe("C2 the round trip on random planners — metamorphic testing with random testing", () => {
  it("MR1: toDocument(fromDocument(x)) equals x", () => {
    fc.assert(
      fc.property(plannerArb, (data) => {
        const x = withCurrencies(data, "UAH");
        expect(refusalsOf(x)).toEqual([]);
        expect(normal(roundTrip(x))).toEqual(normal(x));
      }),
      RUNS,
    );
  });

  it("MR2: other ids give the same document and the same rows", () => {
    const withoutIds = (rows: {
      groups: GroupItem[];
      lessons: LessonItem[];
    }) => {
      const place = new Map(
        rows.groups.map((group) => [group.id, group.position]),
      );
      return {
        groups: rows.groups.map((group) => ({ ...group, id: "" })),
        lessons: rows.lessons.map((lesson) => ({
          ...lesson,
          id: "",
          groupId: String(place.get(lesson.groupId)),
        })),
      };
    };
    fc.assert(
      fc.property(plannerArb, (data) => {
        const x = withCurrencies(data, "UAH");
        const first = fromDocument(x, ZONE, counter("a"));
        const second = fromDocument(x, ZONE, counter("b"));

        expect(withoutIds(second)).toEqual(withoutIds(first));
        expect(toDocument(second.groups, second.lessons)).toEqual(
          toDocument(first.groups, first.lessons),
        );
      }),
      RUNS,
    );
  });

  it("MR3: the order of dates in x does not change the document made back", () => {
    fc.assert(
      fc.property(plannerArb, fc.integer(), (data, salt) => {
        const x = withCurrencies(data, "UAH");
        const reversed = x.map((group) => ({
          ...group,
          dates: salt % 2 === 0 ? [...group.dates].reverse() : group.dates,
        }));

        expect(roundTrip(reversed)).toEqual(roundTrip(x));
      }),
      RUNS,
    );
  });
});

describe("C3 money is exact — 3-value boundary value analysis", () => {
  it.each([
    [0, 0],
    [0.01, 1],
    [19.99, 1999],
    [999_999.99, 99_999_999],
    [1_000_000, 100_000_000],
  ])(
    "the price %d is %d minor units and comes back the same",
    (price, minor) => {
      const data: Group[] = [
        {
          name: "Money",
          price,
          currency: "UAH",
          dates: ["2026-06-01"],
          monthlyOverrides: { "2026-06": { price, dates: ["2026-06-01"] } },
        },
      ];
      const { groups } = fromDocument(data, ZONE, counter());

      expect(groups[0]?.priceMinor).toBe(minor);
      expect(groups[0]?.months).toEqual({ "2026-06": minor });
      expect(toDocument(groups, [])[0]?.price).toBe(price);
    },
  );
});

/** A group the tables can hold, changed one way per refusal. */
const valid = (): Group => ({
  name: "Valid",
  price: 250,
  currency: "UAH",
  dates: ["2026-06-01", "2026-06-08"],
  monthlyOverrides: {
    "2026-06": { price: 250, dates: ["2026-06-01", "2026-06-08"] },
  },
});

describe("C4 a document the tables cannot hold is refused with a reason — equivalence partitioning", () => {
  it("the valid partition has no reason", () => {
    expect(refusalsOf([valid()])).toEqual([]);
  });

  const cases: [string, (group: Group) => Group, RegExp][] = [
    ["1 a group price below 0", (g) => ({ ...g, price: -0.01 }), /-0\.01/],
    [
      "1 a group price above 1,000,000",
      (g) => ({ ...g, price: 1_000_000.01 }),
      /1000000\.01/,
    ],
    [
      "1 a group price with three decimals",
      (g) => ({ ...g, price: 19.999 }),
      /19\.999/,
    ],
    [
      "2 a month price that breaks the rule",
      (g) => ({
        ...g,
        monthlyOverrides: {
          "2026-06": { price: -5, dates: ["2026-06-01", "2026-06-08"] },
        },
      }),
      /-5/,
    ],
    [
      "3 a currency that is not three capitals",
      (g) => ({ ...g, currency: "uah" }),
      /uah/,
    ],
    [
      "4 a date that does not exist",
      (g) => ({ ...g, dates: ["2026-02-30"], monthlyOverrides: {} }),
      /2026-02-30/,
    ],
    [
      "4 the year 0000",
      (g) => ({ ...g, dates: ["0000-01-01"], monthlyOverrides: {} }),
      /0000-01-01/,
    ],
    [
      "5 a date twice in dates",
      (g) => ({
        ...g,
        dates: ["2026-06-01", "2026-06-01"],
        monthlyOverrides: {},
      }),
      /2026-06-01/,
    ],
    [
      "5 a date twice in one month row",
      (g) => ({
        ...g,
        dates: ["2026-06-01"],
        monthlyOverrides: {
          "2026-06": { price: 250, dates: ["2026-06-01", "2026-06-01"] },
        },
      }),
      /2026-06-01/,
    ],
    [
      "6 a date in the row of another month",
      (g) => ({
        ...g,
        dates: ["2026-07-06"],
        monthlyOverrides: { "2026-06": { price: 250, dates: ["2026-07-06"] } },
      }),
      /2026-07-06/,
    ],
    [
      "7 a date in a row that is not in dates",
      (g) => ({
        ...g,
        dates: ["2026-06-01"],
        monthlyOverrides: {
          "2026-06": { price: 250, dates: ["2026-06-01", "2026-06-08"] },
        },
      }),
      /2026-06-08/,
    ],
    [
      "8 a date in dates that its month row does not list",
      (g) => ({
        ...g,
        dates: ["2026-06-01", "2026-06-08"],
        monthlyOverrides: { "2026-06": { price: 250, dates: ["2026-06-01"] } },
      }),
      /2026-06-08/,
    ],
    [
      "9 a field on a group that the tables do not hold",
      (g) => ({ ...g, colour: "red" }) as Group,
      /colour/,
    ],
    [
      "9 a field on a month row that the tables do not hold",
      (g) =>
        ({
          ...g,
          monthlyOverrides: {
            "2026-06": {
              price: 250,
              dates: ["2026-06-01", "2026-06-08"],
              note: "x",
            },
          },
        }) as Group,
      /note/,
    ],
    ["10 a blank name", (g) => ({ ...g, name: "  " }), /name/],
  ];

  it.each(cases)("refusal %s", (_title, change, value) => {
    const reasons = refusalsOf([valid(), change(valid())]);

    expect(reasons).toHaveLength(1);
    // It names the group by its place, and the value.
    expect(reasons[0]).toMatch(/group 2/);
    expect(reasons[0]).toMatch(value);
    expect(() =>
      fromDocument([valid(), change(valid())], ZONE, counter()),
    ).toThrow(reasons[0]);
  });
});

describe("C5 the comparison counts what matters — decision table testing", () => {
  const changed: [string, (group: Group) => Group][] = [
    ["a lost date", (g) => ({ ...g, dates: ["2026-06-01"] })],
    ["a price off by 0.01", (g) => ({ ...g, price: 250.01 })],
    ["a month without its price", (g) => ({ ...g, monthlyOverrides: {} })],
    [
      "an extra month row",
      (g) => ({
        ...g,
        monthlyOverrides: {
          ...g.monthlyOverrides,
          "2026-07": { price: 250, dates: [] },
        },
      }),
    ],
    ["another currency", (g) => ({ ...g, currency: "PLN" })],
    ["another name", (g) => ({ ...g, name: "Other" })],
  ];

  it.each(changed)("rule: %s is a difference", (_title, change) => {
    expect(documentDifference([valid()], [change(valid())])).toEqual(
      expect.stringContaining("group 1"),
    );
  });

  it("rule: another order of groups is a difference", () => {
    const second = { ...valid(), name: "Second" };

    expect(
      documentDifference([valid(), second], [second, valid()]),
    ).not.toBeNull();
  });

  it("rule: another order of dates is no difference", () => {
    const shuffled = {
      ...valid(),
      dates: ["2026-06-08", "2026-06-01"],
      monthlyOverrides: {
        "2026-06": { price: 250, dates: ["2026-06-08", "2026-06-01"] },
      },
    };

    expect(documentDifference([valid()], [shuffled])).toBeNull();
  });

  it("rule: an absent monthlyOverrides and {} are no difference", () => {
    const { name, price, currency, dates } = valid();
    const absent: Group = { name, price, currency, dates };

    expect(
      documentDifference([absent], [{ ...valid(), monthlyOverrides: {} }]),
    ).toBeNull();
  });
});

describe("C18 the old document holds planned and completed lessons only — equivalence partitioning", () => {
  const GROUP: GroupItem = {
    id: "00000000-0000-4000-8000-a00000000001",
    name: "Statuses",
    priceMinor: 25000,
    currency: "UAH",
    participants: 4,
    usualTimes: {},
    usualMinutes: 60,
    position: 0,
    months: {},
  };
  const lesson = (status: LessonStatus, day: string): LessonItem => ({
    id: `00000000-0000-4000-8000-a000000001${day}`,
    groupId: GROUP.id,
    localDate: `2026-06-${day}`,
    startTime: null,
    minutes: 60,
    timeZone: ZONE,
    status,
    movedTo: null,
    chargedMonth: "2026-06",
    stillPaid: false,
    closedAt: null,
    earned: null,
  });

  it("keeps planned and completed, and leaves out cancelled, postponed and moved", () => {
    const [group] = toDocument(
      [GROUP],
      [
        lesson("moved", "05"),
        lesson("planned", "01"),
        lesson("completed", "02"),
        lesson("cancelled", "03"),
        lesson("postponed", "04"),
      ],
    );

    expect(group?.dates).toEqual(["2026-06-01", "2026-06-02"]);
  });
});
