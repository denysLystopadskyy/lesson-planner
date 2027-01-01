import { describe, expect, it } from "vitest";
import type { Settings } from "../../shared/planner/types";
import {
  backupQuestion,
  clearWords,
  csvQuestion,
  defaultsSavedText,
  groupsAndLessons,
  isFromBeforeDefaults,
} from "./account-questions";
import type { PlannerItems } from "./planner-sync";
import type { Group } from "./types";

/** The words of the questions on Account — plan batch 10.2, part B (C17). */

const GROUP = "aaaaaaaa-0000-4000-8000-aaaaaaaaaaa1";
const lesson = (n: number): PlannerItems["lessons"][number] => ({
  id: `bbbbbbbb-0000-4000-8000-bbbbbbbbbbb${String(n)}`,
  groupId: GROUP,
  localDate: `2026-06-0${String(n)}`,
  startTime: null,
  minutes: 90,
  timeZone: "Europe/Warsaw",
  status: "planned",
  movedTo: null,
  chargedMonth: "2026-06",
  stillPaid: false,
  closedAt: null,
  earned: null,
});
const planner = (over: Partial<PlannerItems> = {}): PlannerItems => ({
  timeZone: "Europe/Warsaw",
  groups: [
    {
      id: GROUP,
      position: 0,
      name: "Alpha",
      priceMinor: 25000,
      currency: "UAH",
      participants: null,
      usualTimes: {},
      usualMinutes: 90,
      months: {},
    },
  ],
  lessons: [lesson(1), lesson(2)],
  settings: {
    defaultCurrency: "UAH",
    defaultPriceMinor: 30000,
    defaultMinutes: 60,
  },
  template: "A text",
  ...over,
});

describe("10.2 C17 a file from before the defaults — decision table testing", () => {
  it.each([
    ["no price, no length", { defaultCurrency: "UAH" }, true],
    ["both", planner().settings, false],
    // Only a file changed by hand has one of them. The message says that both
    // were missing, so it must not show.
    ["a price only", { defaultCurrency: "UAH", defaultPriceMinor: 1 }, false],
    ["a length only", { defaultCurrency: "UAH", defaultMinutes: 60 }, false],
    [
      "0 and 90 in the file",
      {
        defaultCurrency: "UAH",
        defaultPriceMinor: 0,
        defaultMinutes: 90,
      },
      false,
    ],
  ] as [string, Settings, boolean][])("%s", (_name, settings, before) => {
    expect(isFromBeforeDefaults(settings)).toBe(before);
  });
});

describe("10.2 C17 how much there is — boundary value analysis", () => {
  it.each([
    [0, 0, "0 groups, 0 lessons"],
    [1, 1, "1 group, 1 lesson"],
    [1, 2, "1 group, 2 lessons"],
  ])("%i groups and %i lessons", (groups, lessons, words) => {
    const items = planner();
    expect(
      groupsAndLessons({
        ...items,
        groups: items.groups.slice(0, groups),
        lessons: items.lessons.slice(0, lessons),
      }),
    ).toBe(words);
  });
});

describe("10.2 C17 the question before a backup — decision table testing", () => {
  const now = planner({ lessons: [] });

  it("Says what is there, what the file has and what it replaces", () => {
    expect(backupQuestion(now, planner())).toEqual({
      title: "Replace your planner with this backup?",
      now: "1 group, 0 lessons",
      file: "1 group, 2 lessons, a message text",
      lines: [
        "The file replaces all groups, lessons, defaults and the message text.",
      ],
    });
  });

  it("An older file: says that the price and the length become 0 and 90", () => {
    const file = planner({ settings: { defaultCurrency: "UAH" } });
    expect(backupQuestion(now, file).lines).toEqual([
      "The file replaces all groups, lessons, defaults and the message text.",
      "It is from an older version and has no default price and no default length. They become 0 and 90 minutes.",
    ]);
  });

  it("A file without a text says so", () => {
    expect(backupQuestion(now, planner({ template: null })).file).toBe(
      "1 group, 2 lessons, no message text",
    );
  });
});

describe("10.2 C17 the question before a CSV file — equivalence partitioning", () => {
  it("Says what is lost and what stays", () => {
    const file: Group[] = [
      { name: "Beta", price: 1, dates: ["2026-06-01"], currency: "PLN" },
      { name: "Gamma", price: 1, dates: [], currency: "PLN" },
    ];
    expect(csvQuestion(planner(), file)).toEqual({
      title: "Replace your planner with this CSV file?",
      now: "1 group, 2 lessons",
      file: "2 groups, 1 lesson",
      lines: [
        "The file replaces all groups and lessons. It has no lesson times, no states and no number of people: they will be lost.",
        "Your defaults, your message text and your time zone stay.",
      ],
    });
  });
});

describe("10.2 C15 the words after Save defaults — boundary value analysis", () => {
  it.each([
    [0, "Defaults saved"],
    [1, "Defaults saved. Your 1 group keeps its values."],
    [2, "Defaults saved. Your 2 groups keep their values."],
  ])("%i groups", (groups, words) => {
    expect(defaultsSavedText(groups)).toBe(words);
  });
});

describe("10.2 C23 what Account says about Clear All Data — decision table testing", () => {
  const quiet = { problem: null, conflict: null };
  const LATER = {
    strong: "Not deleted yet.",
    rest: "The app cannot save in your account now, and it keeps trying. Keep this page open until the top says “Saved”.",
  };
  const NOT = { strong: "Nothing is deleted in your account.", rest: "" };

  it("Done: the groups and lessons are deleted", () => {
    expect(clearWords(true, quiet)).toEqual({
      strong: "All groups and lessons are deleted.",
      rest: "The message text and the defaults are back to the start.",
    });
  });

  it("Done stays true while a later save has a problem", () => {
    expect(
      clearWords(true, { problem: { kind: "network" }, conflict: null }),
    ).toEqual(clearWords(true, quiet));
  });

  it("The request is out: it says what the app does, not what it did", () => {
    expect(clearWords(false, quiet)).toEqual({
      strong: "Deleting all groups and lessons…",
      rest: "",
    });
  });

  // The app tries these again on its own.
  it.each(["network", "sign-in", "closed"] as const)(
    "No answer (%s): not yet, and keep the page open",
    (kind) => {
      expect(clearWords(false, { problem: { kind }, conflict: null })).toEqual(
        LATER,
      );
    },
  );

  it("The server refused it: nothing is deleted", () => {
    expect(
      clearWords(false, {
        problem: { kind: "refused", message: "no" },
        conflict: null,
      }),
    ).toEqual(NOT);
  });

  it("Another device saved first: nothing is deleted", () => {
    expect(
      clearWords(false, { problem: null, conflict: { kind: "replaced" } }),
    ).toEqual(NOT);
  });
});
