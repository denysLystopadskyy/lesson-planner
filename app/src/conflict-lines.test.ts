import { describe, expect, it } from "vitest";
import type { Conflict } from "../../shared/planner/changes.ts";
import type { GroupItem, LessonItem } from "../../shared/planner/types";
import { conflictLine, reloadProblemText } from "./conflict-lines";
import type { PlannerItems } from "./planner-sync";

/**
 * The sentences of the conflict dialog (batch 8.6b, test condition C22): one
 * for each of the five reasons of a `409` (the design, "Two devices"; the
 * fifth, `lessons-changed`, the owner's decision of 2026-12-19), and for each
 * kind of item. Equivalence partitioning: one case per reason, and per kind
 * for `newer`.
 */

const G1 = "aaaaaaaa-0000-4000-8000-aaaaaaaaaaa1";
const L1 = "aaaaaaaa-0000-4000-8000-aaaaaaaaaaa2";
const T0 = "2026-06-15T09:00:00.000Z";

const group: GroupItem = {
  id: G1,
  name: "Monday Beginners",
  priceMinor: 10000,
  currency: "PLN",
  participants: null,
  usualTimes: {},
  usualMinutes: 60,
  position: 0,
  months: {},
};

const lesson: LessonItem = {
  id: L1,
  groupId: G1,
  localDate: "2026-06-15",
  startTime: null,
  minutes: 60,
  timeZone: "Europe/Warsaw",
  status: "planned",
  movedTo: null,
  chargedMonth: "2026-06",
  stillPaid: false,
  closedAt: null,
  earned: null,
};

const screen: PlannerItems = {
  timeZone: "Europe/Warsaw",
  groups: [group],
  lessons: [lesson],
  settings: { defaultCurrency: "PLN" },
  template: null,
};

describe("C22 the conflict dialog names each conflict — equivalence partitioning", () => {
  it.each<[string, Conflict, string]>([
    [
      "newer, a group",
      {
        kind: "group",
        id: G1,
        reason: "newer",
        current: { value: group, updatedAt: T0 },
      },
      "The group “Monday Beginners” was changed on another device.",
    ],
    [
      "newer, a lesson",
      {
        kind: "lesson",
        id: L1,
        reason: "newer",
        current: { value: lesson, updatedAt: T0 },
      },
      "The lesson of the group “Monday Beginners” on 2026-06-15 was changed on another device.",
    ],
    [
      "newer, the settings",
      { kind: "settings", id: "settings", reason: "newer", current: null },
      "The setting for new groups was changed on another device.",
    ],
    [
      "newer, the template",
      { kind: "template", id: "template", reason: "newer", current: null },
      "The payment template was changed on another device.",
    ],
    [
      "deleted, a group",
      { kind: "group", id: G1, reason: "deleted", current: null },
      "The group “Monday Beginners” was deleted on another device.",
    ],
    [
      "day-taken",
      { kind: "lesson", id: L1, reason: "day-taken", current: null },
      "Another device added a lesson to the group “Monday Beginners” on 2026-06-15.",
    ],
    [
      "group-deleted",
      { kind: "lesson", id: L1, reason: "group-deleted", current: null },
      "The group “Monday Beginners” was deleted on another device, and this screen has a lesson in it.",
    ],
    [
      "lessons-changed",
      {
        kind: "group",
        id: G1,
        reason: "lessons-changed",
        current: { value: group, updatedAt: T0 },
        lessons: [{ value: lesson, updatedAt: T0 }],
      },
      "You deleted the group “Monday Beginners”, but another device added or changed its lessons.",
    ],
  ])("%s", (_title, conflict, line) => {
    expect(conflictLine(screen, conflict)).toBe(line);
  });

  it("a group gone from the screen is named as the server holds it", () => {
    expect(
      conflictLine(
        { ...screen, groups: [], lessons: [] },
        {
          kind: "group",
          id: G1,
          reason: "lessons-changed",
          current: { value: group, updatedAt: T0 },
          lessons: [],
        },
      ),
    ).toBe(
      "You deleted the group “Monday Beginners”, but another device added or changed its lessons.",
    );
  });
});

// Scoped review 2 of 8.6b, finding 4: a Reload that fails says why, in a
// sentence for each kind of problem. Equivalence partitioning: one case per
// kind.
describe("C22 why a Reload failed — equivalence partitioning", () => {
  it.each([
    [{ kind: "network" } as const, "Check the connection"],
    [{ kind: "sign-in" } as const, "your session has ended"],
    [{ kind: "closed" } as const, "closed for a few minutes"],
    [
      { kind: "refused", message: "The value is not a planner." } as const,
      "The value is not a planner.",
    ],
  ])("%o names its reason", (problem, words) => {
    const text = reloadProblemText(problem);
    expect(text).toMatch(/^The saved planner could not be loaded/);
    expect(text).toContain(words);
  });
});
