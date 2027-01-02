import { describe, expect, it } from "vitest";
import { groupRow as rowWith } from "./group-row";
import type { GroupTimes } from "./lesson-times";
import { generateMonthlyPaymentMessage } from "./message";
import type { Group, Settings } from "./types";

/**
 * What a row of the page Groups says — plan batch 10.3, C10. The groups and the
 * prices are invented.
 */

const SETTINGS: Settings = { defaultCurrency: "UAH" };
const JUNE = ["2026-06-08", "2026-06-15", "2026-06-22", "2026-06-29"];
const group: Group = {
  name: "Beginners A",
  price: 250,
  currency: "UAH",
  dates: JUNE,
  monthlyOverrides: { "2026-06": { price: 250, dates: JUNE } },
};
const times: GroupTimes = {
  id: "aaaaaaaa-0000-4000-8000-aaaaaaaaaaa1",
  participants: 4,
  usualTimes: { "1": "17:00" },
  usualMinutes: 90,
};

/** The row of a group whose lessons are all charged in their own month. */
const groupRow = (
  ...[shown, details, settings, month]: [
    Group,
    GroupTimes | null,
    Settings,
    string,
  ]
) =>
  rowWith(
    shown,
    details,
    settings,
    month,
    shown.monthlyOverrides?.[month]?.dates.length ?? 0,
  );

describe("10.4 C24 the lessons of a row are the charged ones — equivalence partitioning", () => {
  it("a lesson that moved into July is still in the row of June", () => {
    expect(rowWith(group, times, SETTINGS, "2026-06", 5)).toMatchObject({
      lessons: 5,
      total: "UAH\u00a01,250.00",
      about: "each person, 5 lessons",
    });
  });
});

describe("10.3 C10 what a row says — decision table testing", () => {
  it("All details, and lessons in the month", () => {
    expect(groupRow(group, times, SETTINGS, "2026-06")).toEqual({
      missing: null,
      lesson: "Mon 17:00 · 90 min",
      people: "4 people",
      price: "UAH\u00a0250.00",
      lessons: 4,
      total: "UAH\u00a01,000.00",
      about: "each person, 4 lessons",
    });
  });

  it("All details, and no lessons in the month", () => {
    expect(groupRow(group, times, SETTINGS, "2026-07")).toMatchObject({
      missing: null,
      lessons: 0,
      total: "No lessons yet",
      about: "in July",
    });
  });

  it.each([
    [
      { participants: null, usualTimes: {} },
      "No number of people, no usual time",
    ],
    [{ participants: null }, "No number of people"],
    [{ usualTimes: {} }, "No usual time"],
  ])("Without %j it says what is missing", (change, missing) => {
    const row = groupRow(group, { ...times, ...change }, SETTINGS, "2026-06");
    expect(row).toMatchObject({
      missing,
      lesson: null,
      people: null,
      price: "UAH\u00a0250.00",
      total: "UAH\u00a01,000.00",
    });
  });

  it("A group with no item has no details", () => {
    expect(groupRow(group, null, SETTINGS, "2026-06").missing).toBe(
      "No number of people, no usual time",
    );
  });

  it("A price set for the month is the price of the row and of the total", () => {
    const row = groupRow(
      {
        ...group,
        monthlyOverrides: { "2026-06": { price: 300, dates: JUNE } },
      },
      times,
      SETTINGS,
      "2026-06",
    );
    expect(row.price).toBe("UAH\u00a0300.00");
    expect(row.total).toBe("UAH\u00a01,200.00");
  });

  it("Another currency stands first too, also one that Intl refuses", () => {
    expect(
      groupRow({ ...group, currency: "EUR" }, times, SETTINGS, "2026-06").total,
    ).toBe("EUR\u00a01,000.00");
    expect(
      groupRow({ ...group, currency: "12" }, times, SETTINGS, "2026-06").total,
    ).toBe("12\u00a01000.00");
  });

  it("One person and one lesson have no s", () => {
    const one = ["2026-06-08"];
    const row = groupRow(
      {
        ...group,
        dates: one,
        monthlyOverrides: { "2026-06": { price: 250, dates: one } },
      },
      { ...times, participants: 1 },
      SETTINGS,
      "2026-06",
    );
    expect(row.people).toBe("1 person");
    expect(row.about).toBe("each person, 1 lesson");
  });

  it("Days with one time share it, and days with two times have their own", () => {
    const lesson = (usualTimes: GroupTimes["usualTimes"]) =>
      groupRow(group, { ...times, usualTimes }, SETTINGS, "2026-06").lesson;
    expect(lesson({ "2": "18:30", "5": "18:30" })).toBe(
      "Tue, Fri 18:30 · 90 min",
    );
    expect(lesson({ "2": "18:30", "5": "17:00" })).toBe(
      "Tue 18:30, Fri 17:00 · 90 min",
    );
  });

  // The risk "the message of the wrong month": the row and the message read the
  // same values.
  it("The row has the number of lessons and the total that the message has", () => {
    for (const month of ["2026-06", "2026-07"]) {
      const row = groupRow(group, times, SETTINGS, month);
      const message = generateMonthlyPaymentMessage(
        "{{lessons}} {{total}}",
        group.monthlyOverrides ?? {},
        month,
        "UAH",
      );
      expect(message).toBe(
        row.lessons === 0 ? "" : `${String(row.lessons)} ${row.total}`,
      );
    }
  });
});
