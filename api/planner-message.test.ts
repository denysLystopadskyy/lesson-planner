import fc from "fast-check";
import { describe, expect, it } from "vitest";

import {
  generateMonthlyPaymentMessage,
  paymentMessageOf,
} from "../app/src/message.ts";
import { screenGroupsOf } from "../app/src/planner-screen.ts";
import { fromDocument, withCurrencies } from "../shared/planner/convert.ts";
import type { Group, GroupItem, LessonItem } from "../shared/planner/types.ts";

import { plannerArb } from "./planner-arbitraries.ts";

/**
 * Batch 8.8a, C1: the payment message of a planner that holds only planned
 * lessons is the text of today, byte for byte.
 *
 * Written before the message code changed, as characterization tests: they
 * pass on `e41744a`. The way they were shown to find a defect is on the batch
 * page, docs/plan/p8-08a-lesson-rules.md, "Fault seeding".
 *
 * The template is this file's own (the personal data rule).
 */

fc.configureGlobal({ seed: 88, numRuns: 200 });

const TEMPLATE = "{{month}}: {{lessons}} x, {{total}}.\n{{total}} / {{month}}";

const counter = () => {
  let next = 0;
  return () => {
    next += 1;
    return `00000000-0000-4000-8000-${String(next).padStart(12, "0")}`;
  };
};

const movedItems = (data: Group[]) =>
  fromDocument(withCurrencies(data, "UAH"), "Europe/Warsaw", counter());

type Items = { groups: GroupItem[]; lessons: LessonItem[] };

/** The message as the app makes it today, for one group and one month. */
const shownMessage = (items: Items, groupId: string, month: string): string => {
  const group = screenGroupsOf(items).find((entry) => entry.id === groupId);
  if (group === undefined) throw new Error("expected the group");
  return generateMonthlyPaymentMessage(
    TEMPLATE,
    group.monthlyOverrides ?? {},
    month,
    group.currency ?? "UAH",
  );
};

/**
 * The message worked out from the stored rows alone, without any code of the
 * app: the test oracle. It is what the app of `e41744a` does.
 */
const expectedMessage = (
  group: GroupItem,
  lessons: readonly LessonItem[],
  month: string,
): string => {
  const minor = group.months[month];
  const count = lessons.filter(
    (lesson) =>
      lesson.groupId === group.id && lesson.localDate.slice(0, 7) === month,
  ).length;
  if (minor === undefined || count === 0) return "";
  const total = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: group.currency,
  }).format((minor / 100) * count);
  const name = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ][Number(month.slice(5)) - 1];
  return `${String(name)}: ${String(count)} x, ${total}.\n${total} / ${String(name)}`;
};

/** The months to ask about: with a price, with a lesson, and one with neither. */
const monthsOf = (group: GroupItem, lessons: readonly LessonItem[]) => [
  ...new Set([
    ...Object.keys(group.months),
    ...lessons
      .filter((lesson) => lesson.groupId === group.id)
      .map((lesson) => lesson.localDate.slice(0, 7)),
    "1999-01",
  ]),
];

const example = movedItems([
  {
    name: "Group A",
    price: 500,
    currency: "UAH",
    dates: [
      ...["04", "06", "11", "13", "18", "20", "25", "27"].map(
        (day) => `2027-01-${day}`,
      ),
      "2027-02-01",
    ],
    monthlyOverrides: {
      "2027-01": {
        price: 500,
        dates: ["04", "06", "11", "13", "18", "20", "25", "27"].map(
          (day) => `2027-01-${day}`,
        ),
      },
      "2027-02": { price: 19.99, dates: ["2027-02-01"] },
      "2027-03": { price: 500, dates: [] },
    },
  },
]);

describe("C1 the message of a planner with only planned lessons — equivalence partitioning, characterization", () => {
  const groupId = example.groups[0]?.id ?? "";
  it.each([
    [
      "a month with eight lessons",
      "2027-01",
      "January: 8 x, UAH\u00A04,000.00.\nUAH\u00A04,000.00 / January",
    ],
    [
      "a month with a price of its own and one lesson",
      "2027-02",
      "February: 1 x, UAH\u00A019.99.\nUAH\u00A019.99 / February",
    ],
    ["a month with a price and no lesson", "2027-03", ""],
    ["a month with nothing", "2027-04", ""],
  ])("%s", (_title, month, text) => {
    expect(shownMessage(example, groupId, month)).toBe(text);
  });
});

describe("C1 the message on random planners — differential testing, characterization", () => {
  it("equals the text worked out from the stored rows, for every group and month", () => {
    fc.assert(
      fc.property(plannerArb, (data) => {
        const items = movedItems(data);
        for (const group of items.groups) {
          for (const month of monthsOf(group, items.lessons)) {
            expect(shownMessage(items, group.id, month)).toBe(
              expectedMessage(group, items.lessons, month),
            );
          }
        }
      }),
    );
  });
});

/**
 * C1 for the message of batch 8.8b: `paymentMessageOf` writes it from the
 * stored lessons, and the app of 8.8b will call it. For a planner with only
 * planned lessons it must be today's text. **One difference, on purpose:** a
 * month that has lessons and no price of its own has no message today, because
 * the old shape has no row for it. The calendar never leaves such a month; the
 * redesign's "Add lesson" can. The new message takes the price of the group.
 */
describe("C1 the message from the stored lessons is today's message — differential testing", () => {
  it("for every group and every month that has a price of its own", () => {
    let compared = 0;
    fc.assert(
      fc.property(plannerArb, (data) => {
        const items = movedItems(data);
        for (const group of items.groups) {
          for (const month of Object.keys(group.months)) {
            const today = shownMessage(items, group.id, month);
            expect(
              paymentMessageOf(TEMPLATE, group, items.lessons, month),
            ).toBe(today);
            if (today !== "") compared += 1;
          }
        }
      }),
    );
    expect(compared).toBeGreaterThan(1000);
  });
});
