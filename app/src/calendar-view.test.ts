import { describe, expect, it } from "vitest";

import { CALENDAR_VIEW_KEY, keepView, lastView } from "./calendar-view";

/**
 * The view that she used last in this browser (batch 10.4, C9). The test basis
 * is "The calendar" in the design of 2026-12-31: "It opens in the view that was
 * used last in this browser, on today. The first time it is the week."
 */

/** A browser's storage, as far as the rule uses it. */
const browser = (stored: Record<string, string> = {}) => {
  const values = new Map(Object.entries(stored));
  return {
    values,
    storage: () => ({
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => void values.set(key, value),
    }),
  };
};
const refuse = () => {
  throw new DOMException("denied", "SecurityError");
};

describe("C9 the view that she used last — equivalence partitioning", () => {
  it.each(["day", "week", "month"] as const)(
    "opens in the %s again",
    (view) => {
      const { storage } = browser();
      keepView(storage, view);
      expect(lastView(storage)).toBe(view);
    },
  );

  it("opens in the week the first time", () => {
    expect(lastView(browser().storage)).toBe("week");
  });

  it("keeps only the last one, in one key", () => {
    const { storage, values } = browser();
    keepView(storage, "month");
    keepView(storage, "day");
    expect([...values]).toEqual([[CALENDAR_VIEW_KEY, "day"]]);
  });

  it.each(["", "year", "Month", "null", '"month"', "toString"])(
    "opens in the week when the stored value is %j",
    (value) => {
      const { storage } = browser({ [CALENDAR_VIEW_KEY]: value });
      expect(lastView(storage)).toBe("week");
    },
  );

  it("opens in the week when the browser refuses its storage", () => {
    expect(lastView(refuse)).toBe("week");
    expect(lastView(() => ({ getItem: refuse }))).toBe("week");
  });

  it("does not stop her when the browser refuses to store the view", () => {
    expect(() => {
      keepView(refuse, "day");
    }).not.toThrow();
    expect(() => {
      keepView(() => ({ setItem: refuse }), "day");
    }).not.toThrow();
  });

  // Another name forgets the view of every browser.
  it("has the name that the storage contract records", () => {
    expect(CALENDAR_VIEW_KEY).toBe("lessonCalendarView");
  });

  it("is not one of the keys that held a planner", () => {
    // The specs of batch 7.5 find those keys by these first words.
    for (const old of ["groupLessonPlanner", "paymentTemplate"]) {
      expect(CALENDAR_VIEW_KEY.startsWith(old)).toBe(false);
    }
  });
});
