import { describe, expect, it } from "vitest";

import {
  describeLimitBreak,
  groupLimitBreaks,
  isCurrencyCode,
  isPrice,
  newLimitBreaks,
  settingsLimitBreaks,
} from "../../shared/limits";
import {
  checkPrice,
  currencyRefusal,
  importedDefaultCurrency,
  importRefusal,
  messageRefusal,
  minutesRefusal,
  participantsRefusal,
  priceRefusal,
  scheduleRefusal,
} from "./limits";
import type { Group } from "./types";

const group = (over: Partial<Group> = {}): Group => ({
  name: "Kunze",
  price: 100,
  currency: "UAH",
  dates: [],
  ...over,
});

const settings = { defaultCurrency: "UAH" };

/**
 * C1. The limits are 0 and 1,000,000, both allowed, and at most two decimals.
 * Each boundary is tried with its neighbour on both sides.
 */
describe("C1 which numbers are a price — 3-value boundary value analysis", () => {
  const cases: [number, boolean][] = [
    [-0.01, false],
    [0, true],
    [0.01, true],
    [999_999.99, true],
    [1_000_000, true],
    [1_000_000.01, false],
    [19.99, true],
    [19.999, false],
  ];

  it.each(cases)("%d is a price: %s", (value, expected) => {
    expect(isPrice(value)).toBe(expected);
  });

  it("a value that is not a finite number is no price", () => {
    for (const value of [Number.NaN, Infinity, "100", null, undefined]) {
      expect(isPrice(value)).toBe(false);
    }
  });
});

/** C2. The text a person types, before it is a number. */
describe("C2 which typed texts are a price — equivalence partitioning", () => {
  it.each([
    ["plain digits and a dot", "250.50", 250.5],
    ["a trailing zero", "19.990", 19.99],
    ["spaces around", "  42 ", 42],
    ["no whole part", ".5", 0.5],
    // Today's pinned behaviour: an empty field is 0 (ruling 6).
    ["empty", "", 0],
  ])("%s: %j is %d", (_, text, price) => {
    expect(checkPrice(text)).toEqual({ ok: true, price });
  });

  it.each([
    ["a comma", "250,50", /dot/],
    ["an exponent", "1e3", /number/],
    ["hexadecimal", "0x10", /number/],
    ["a plus sign", "+5", /number/],
    ["letters", "abc", /number/],
  ])("%s: %j is refused and says why", (_, text, reason) => {
    const result = checkPrice(text);
    expect(result.ok).toBe(false);
    expect(result.ok ? "" : result.reason).toMatch(reason);
  });

  it("a number out of range is refused with the rule", () => {
    for (const text of ["-0.01", "1000000.01", "19.999"]) {
      expect(checkPrice(text)).toEqual({
        ok: false,
        reason: "Prices are from 0 to 1,000,000 with at most two decimals.",
      });
    }
  });
});

/** C3. Currencies and repeated dates, one partition each. */
describe("C3 currencies and repeated dates — equivalence partitioning", () => {
  it.each([
    ["UAH", true],
    ["PLN", true],
    ["pln", false],
    ["US", false],
    ["UAHX", false],
    ["zł", false],
    ["", false],
  ])("currency %j is allowed: %s", (code, expected) => {
    expect(isCurrencyCode(code)).toBe(expected);
  });

  it("an absent currency is no break", () => {
    expect(groupLimitBreaks([group({ currency: undefined })])).toEqual([]);
  });

  it("no repeated date is no break", () => {
    expect(
      groupLimitBreaks([group({ dates: ["2026-06-01", "2026-06-08"] })]),
    ).toEqual([]);
  });

  it("a date twice in the dates of a group", () => {
    expect(
      groupLimitBreaks([group({ dates: ["2026-06-01", "2026-06-01"] })]),
    ).toEqual([{ kind: "date", group: "Kunze", value: "2026-06-01" }]);
  });

  it("a date twice in one month row", () => {
    expect(
      groupLimitBreaks([
        group({
          monthlyOverrides: {
            "2026-06": { price: 100, dates: ["2026-06-01", "2026-06-01"] },
          },
        }),
      ]),
    ).toEqual([
      { kind: "date", group: "Kunze", month: "2026-06", value: "2026-06-01" },
    ]);
  });

  it("the same date in two groups is no break", () => {
    expect(
      groupLimitBreaks([
        group({ dates: ["2026-06-01"] }),
        group({ name: "Müller", dates: ["2026-06-01"] }),
      ]),
    ).toEqual([]);
  });

  it("finds a bad group price, month price and default currency", () => {
    expect(
      groupLimitBreaks([
        group({
          price: -5,
          monthlyOverrides: { "2026-06": { price: 19.999, dates: [] } },
        }),
      ]),
    ).toEqual([
      { kind: "price", group: "Kunze", value: -5 },
      { kind: "month price", group: "Kunze", month: "2026-06", value: 19.999 },
    ]);
    expect(settingsLimitBreaks({ defaultCurrency: "zł" })).toEqual([
      { kind: "default currency", value: "zł" },
    ]);
  });
});

/**
 * C4. A break is refused only when it is new. A break is the same as a stored
 * one by kind, month and value; the group name is not part of it.
 */
describe("C4 a break counts only when it is new — decision table", () => {
  const after = (groups: Group[]) =>
    newLimitBreaks(
      groupLimitBreaks([group({ price: -5 })]),
      groupLimitBreaks(groups),
    );

  it("rule 1: a valid value is no break", () => {
    expect(after([group({ price: 5 })])).toEqual([]);
  });

  it("rule 2: a stored break, unchanged, is not new", () => {
    expect(after([group({ price: -5 }), group({ name: "Müller" })])).toEqual(
      [],
    );
  });

  it("rule 3: a renamed group keeps its stored break", () => {
    expect(after([group({ name: "Kunze 2", price: -5 })])).toEqual([]);
  });

  it("rule 4: a break that was not stored is new", () => {
    expect(
      after([group({ price: -5 }), group({ name: "Müller", price: -6 })]),
    ).toEqual([{ kind: "price", group: "Müller", value: -6 }]);
  });

  it("rule 5: a value stored once and now twice is new once, and names the other group", () => {
    expect(
      after([group({ name: "Müller", price: -5 }), group({ price: -5 })]),
    ).toEqual([{ kind: "price", group: "Müller", value: -5 }]);
  });

  it("rule 6: a stored bad value changed to another bad value is new", () => {
    expect(after([group({ price: -6 })])).toEqual([
      { kind: "price", group: "Kunze", value: -6 },
    ]);
  });

  it("each refusal names the group and the value", () => {
    expect(
      describeLimitBreak({ kind: "price", group: "Kunze", value: -5 }),
    ).toBe(
      "“Kunze”: the price -5 is not allowed. Prices are from 0 to 1,000,000 with at most two decimals.",
    );
    expect(
      describeLimitBreak({
        kind: "month price",
        group: "Kunze",
        month: "2026-06",
        value: 19.999,
      }),
    ).toBe(
      "“Kunze”, June 2026: the price 19.999 is not allowed. Prices are from 0 to 1,000,000 with at most two decimals.",
    );
    expect(
      describeLimitBreak({ kind: "currency", group: "Kunze", value: "zł" }),
    ).toBe(
      '“Kunze”: the currency "zł" is not allowed. A currency is three capital letters, for example UAH.',
    );
    expect(describeLimitBreak({ kind: "default currency", value: "zł" })).toBe(
      'The default currency "zł" is not allowed. A currency is three capital letters, for example UAH.',
    );
    expect(
      describeLimitBreak({ kind: "date", group: "Kunze", value: "2026-06-01" }),
    ).toBe(
      "“Kunze”: the date 2026-06-01 is listed twice. A date can be in a group once.",
    );
  });

  describe("the group form", () => {
    it("says nothing about a price she did not change, even a bad one", () => {
      expect(priceRefusal("Kunze", "-5", false, -5)).toBeNull();
    });

    it("refuses a changed price that is bad, naming the group and value", () => {
      expect(priceRefusal("Kunze", "-6", false, -5)).toBe(
        "“Kunze”: the price -6 is not allowed. Prices are from 0 to 1,000,000 with at most two decimals.",
      );
    });

    it("refuses text that the number field could not read", () => {
      expect(priceRefusal("Kunze", "", true, 100)).toMatch(
        /^“Kunze”: that price is not a number\./,
      );
    });
  });

  describe("the group form's currency", () => {
    it("says nothing about the currency the group already holds, even a bad one", () => {
      expect(currencyRefusal("Kunze", "zł", "zł")).toBeNull();
    });

    it("refuses a bad default currency that the group would newly hold", () => {
      expect(currencyRefusal("Kunze", "zł", undefined)).toBe(
        '“Kunze”: the currency "zł" is not allowed. A currency is three capital letters, for example UAH.',
      );
    });
  });

  /**
   * A CSV has no default currency of its own: it is the first group's. Her own
   * export must load again when that group holds a stored bad code.
   */
  describe("the default currency of a CSV import", () => {
    it("is the file's, when it is a code", () => {
      expect(importedDefaultCurrency("PLN", "UAH")).toBe("PLN");
    });

    it("stays as it is, when the file's is not a code", () => {
      expect(importedDefaultCurrency("zł", "UAH")).toBe("UAH");
    });
  });

  /**
   * A stored lower-case code breaks a limit, but `Intl` formats it, so it got a
   * correct message before the limits and still does.
   */
  describe("the payment message", () => {
    it.each(["UAH", "pln"])("is written for %j", (currency) => {
      expect(messageRefusal("Kunze", currency)).toBeNull();
    });

    it("is refused, with the reason, for a code that cannot be formatted", () => {
      expect(messageRefusal("Kunze", "zł")).toBe(
        '“Kunze”: the currency "zł" is not allowed. A currency is three capital letters, for example UAH.',
      );
    });
  });

  describe("the calendar", () => {
    it("says nothing about a month price she did not touch, even a bad one", () => {
      const before = group({
        dates: ["2026-06-01"],
        monthlyOverrides: { "2026-06": { price: -5, dates: ["2026-06-01"] } },
      });
      const next = group({
        dates: ["2026-06-01", "2026-06-08"],
        monthlyOverrides: {
          "2026-06": { price: -5, dates: ["2026-06-01", "2026-06-08"] },
        },
      });
      expect(scheduleRefusal(before, next)).toBeNull();
    });

    it("refuses a new month that would copy a bad group price", () => {
      const before = group({ price: -5 });
      const next = group({
        price: -5,
        dates: ["2026-07-06"],
        monthlyOverrides: { "2026-07": { price: -5, dates: ["2026-07-06"] } },
      });
      expect(scheduleRefusal(before, next)).toMatch(
        /^“Kunze”, July 2026: the price -5 is not allowed\./,
      );
    });
  });

  describe("an import", () => {
    const current = { groups: [group({ price: -5 })], settings };

    it("loads a file that holds only the breaks already on screen", () => {
      expect(importRefusal(current, current)).toBeNull();
    });

    it("refuses a file with a new break, and says nothing was changed", () => {
      const next = {
        groups: [group({ name: "Müller", price: 1_000_000.01 })],
        settings,
      };
      expect(importRefusal(current, next)).toBe(
        "“Müller”: the price 1000000.01 is not allowed. Prices are from 0 to 1,000,000 with at most two decimals. Nothing has been changed.",
      );
    });

    it("refuses a file with a bad default currency", () => {
      expect(
        importRefusal(current, {
          groups: [],
          settings: { defaultCurrency: "zł" },
        }),
      ).toMatch(/^The default currency "zł" is not allowed\./);
    });
  });
});

/**
 * Batch 8.7, C11. What the forms refuse. The limits are those of the tables:
 * 1 to 500 participants, 5 to 1440 minutes.
 */
describe("8.7 C11 participants and lengths as typed — 2-value boundary value analysis, equivalence partitioning", () => {
  it.each([
    ["1", false],
    ["500", false],
    ["", false], // not entered yet: allowed, and never read as 1
    ["0", true],
    ["501", true],
    ["1.5", true],
    ["-1", true],
  ])("%j participants is refused: %s", (text, refused) => {
    const reason = participantsRefusal("Kunze", text, false);
    expect(reason === null).toBe(!refused);
    if (reason !== null) {
      expect(reason).toBe(
        `“Kunze”: ${text} participants is not allowed. Type a whole number from 1 to 500, or leave it empty.`,
      );
    }
  });

  it("participants the field cannot read are refused, never saved as empty", () => {
    expect(participantsRefusal("Kunze", "", true)).toBe(
      "“Kunze”: the number of participants is not a number. Type a whole number from 1 to 500, or leave it empty.",
    );
  });

  it.each([
    ["5", false],
    ["1440", false],
    ["4", true],
    ["1441", true],
    ["60.5", true],
  ])("%j minutes is refused: %s", (text, refused) => {
    const reason = minutesRefusal("Kunze", text, false);
    expect(reason === null).toBe(!refused);
    if (reason !== null) {
      expect(reason).toBe(
        `“Kunze”: a length of ${text} minutes is not allowed. Type a whole number from 5 to 1440.`,
      );
    }
  });

  it.each([
    ["empty", false],
    ["not a number", true],
  ])("a length that is %s is refused", (_title, unreadable) => {
    expect(minutesRefusal("Kunze", "", unreadable)).toBe(
      "“Kunze”: the length is missing. Type a whole number from 5 to 1440.",
    );
  });
});
