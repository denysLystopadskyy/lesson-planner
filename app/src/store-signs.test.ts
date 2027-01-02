import { describe, expect, it } from "vitest";
import type { GroupItem, Planner } from "../../shared/planner/types";
import { withSigns } from "../../shared/planner/group-signs.ts";
import { clearedItems, undoneImport } from "./planner-edits";
import { screenGroupsOf, withScreenGroups } from "./planner-screen";
import { changesOf, type PlannerItems } from "./planner-sync";
import { initialState, plannerReducer, type PlannerState } from "./store";

/**
 * Every edit saves the missing colours and letters first — plan batch 10.4,
 * test condition C14 (docs/plan/p10-04-calendar.md, "Not set, and a colour for
 * life"). A sign that is only worked out depends on the other groups, so it is
 * saved before the list of groups can change.
 */

const T0 = "2026-06-15T09:00:00.000Z";
const id = (n: number): string =>
  `aaaaaaaa-0000-4000-8000-${String(n).padStart(12, "0")}`;

const group = (n: number, name: string, over: Partial<GroupItem> = {}) => ({
  id: id(n),
  name,
  priceMinor: 25000,
  currency: "UAH",
  participants: 4,
  usualTimes: {},
  usualMinutes: 90,
  position: n - 1,
  months: {},
  ...over,
});

/** A planner of before this batch, opened: no group has a sign. */
const opened = (...groups: GroupItem[]): PlannerState => {
  const planner: Planner = {
    revision: 3,
    replacedRevision: 0,
    timeZone: { value: "Europe/Warsaw", updatedAt: T0 },
    confirmFrom: null,
    groups: groups.map((value) => ({ value, updatedAt: T0 })),
    lessons: [],
    settings: { value: { defaultCurrency: "UAH" }, updatedAt: T0 },
    template: null,
  };
  return initialState(planner);
};

const signsOf = (items: PlannerItems) =>
  Object.fromEntries(
    items.groups.map(({ name, color, letters }) => [name, [color, letters]]),
  );

/** Her edit: the items on the screen, changed. */
const edit = (
  state: PlannerState,
  change: (items: PlannerItems) => PlannerItems,
): PlannerState =>
  plannerReducer(state, { type: "items/edit", items: change(state.items) });

const replaceWith = (state: PlannerState, items: PlannerItems): PlannerState =>
  plannerReducer(state, { type: "items/replace", items });

const teens = group(1, "Teens Club");
const tango = group(2, "Tango Class");
const adults = group(3, "Adults");

describe("C14 the first and the second edit — state transition testing", () => {
  it("any first edit saves the signs that the screen showed", () => {
    const state = opened(teens, tango, adults);
    const shown = withSigns(state.items.groups);

    const next = edit(state, (items) => ({ ...items, template: "Hello" }));

    expect(next.items.groups).toEqual(shown);
    expect(signsOf(next.items)).toEqual({
      "Teens Club": [1, "TC"],
      "Tango Class": [2, "T2"],
      Adults: [3, "AD"],
    });
    expect(
      changesOf(next.items, next.view)
        .filter((change) => change.kind === "group")
        .map((change) => change.id),
    ).toEqual([id(1), id(2), id(3)]);
  });

  it("a second edit changes no sign and no group object", () => {
    const first = edit(opened(teens, tango), (items) => ({
      ...items,
      template: "Hello",
    }));
    const second = edit(first, (items) => ({ ...items, template: "Again" }));
    expect(
      second.items.groups.map((entry, at) => entry === first.items.groups[at]),
    ).toEqual([true, true]);
  });

  it("an edit that changes nothing stays no edit", () => {
    const state = opened(teens, tango);
    expect(edit(state, (items) => items).items).toBe(state.items);
  });

  it("the first edit deletes one of two groups with the same letters: the other keeps T2 and its colour", () => {
    const state = opened(teens, tango, adults);
    const next = edit(state, (items) => ({
      ...items,
      groups: items.groups.filter((entry) => entry.id !== teens.id),
    }));
    expect(signsOf(next.items)).toEqual({
      "Tango Class": [2, "T2"],
      Adults: [3, "AD"],
    });
  });

  it("the first edit adds a group at the front: the others keep the signs of before", () => {
    const state = opened(teens, tango);
    const next = edit(state, (items) => ({
      ...items,
      groups: [group(9, "Third Course", { position: 0 }), ...items.groups],
    }));
    expect(signsOf(next.items)).toEqual({
      "Third Course": [3, "T3"],
      "Teens Club": [1, "TC"],
      "Tango Class": [2, "T2"],
    });
  });

  it("letters that she gives in the first edit stay, and the group gets the colour that the screen showed", () => {
    const state = opened(teens, tango);
    const next = edit(state, (items) => ({
      ...items,
      groups: items.groups.map((entry) =>
        entry.id === tango.id ? { ...entry, letters: "TG" } : entry,
      ),
    }));
    expect(signsOf(next.items)).toEqual({
      "Teens Club": [1, "TC"],
      "Tango Class": [2, "TG"],
    });
  });
});

describe("C14 going back and importing — state transition testing", () => {
  it("the items of before the first edit get the same signs again", () => {
    const state = opened(teens, tango);
    const before = state.items;
    const first = edit(state, (items) => ({ ...items, template: "Hello" }));
    const back = edit(first, () => before);
    expect(signsOf(back.items)).toEqual(signsOf(first.items));
  });

  it("a file without signs gets them, in the order of its groups", () => {
    const state = opened(teens);
    const file = {
      ...state.items,
      groups: [group(11, "Alpha"), group(12, "Another One")],
    };
    expect(signsOf(replaceWith(state, file).items)).toEqual({
      Alpha: [1, "AL"],
      "Another One": [2, "AO"],
    });
  });

  it("a file with signs keeps them", () => {
    const state = opened(teens);
    const file = {
      ...state.items,
      groups: [group(11, "Alpha", { color: 7, letters: "ZZ" })],
    };
    expect(signsOf(replaceWith(state, file).items)).toEqual({
      Alpha: [7, "ZZ"],
    });
  });

  it("an older file of the same planner leaves a group the sign it has now", () => {
    const state = opened({ ...teens, color: 5, letters: "TN" }, tango);
    const file = { ...state.items, groups: [teens, tango] };
    expect(signsOf(replaceWith(state, file).items)).toEqual({
      "Teens Club": [5, "TN"],
      "Tango Class": [1, "TC"],
    });
  });

  it("Undo the import brings back every group with the sign of before", () => {
    const state = opened(teens, tango);
    const before = state.items;
    const shown = signsOf({ ...before, groups: withSigns(before.groups) });
    const imported = replaceWith(state, {
      ...before,
      groups: [group(11, "Alpha")],
    });
    const back = replaceWith(
      imported,
      undoneImport(imported.items, before, "csv", new Date(T0)),
    );
    expect(signsOf(back.items)).toEqual(shown);
  });

  it("Clear All Data leaves no group and no error", () => {
    const state = opened(teens);
    expect(replaceWith(state, clearedItems(state.items)).items.groups).toEqual(
      [],
    );
  });
});

describe("C14 the pages that edit carry the sign — equivalence partitioning", () => {
  const signedState = () =>
    edit(opened(teens, tango), (items) => ({ ...items, template: "Hello" }));

  it("an unchanged screen gives back the same items", () => {
    const { items } = signedState();
    expect(withScreenGroups(items, screenGroupsOf(items), () => id(99))).toBe(
      items,
    );
  });

  it("a new name keeps the colour and the letters", () => {
    const { items } = signedState();
    const next = withScreenGroups(
      items,
      screenGroupsOf(items).map((entry) =>
        entry.id === teens.id ? { ...entry, name: "Seniors" } : entry,
      ),
      () => id(99),
    );
    expect(next.groups[0]).toMatchObject({
      name: "Seniors",
      color: 1,
      letters: "TC",
    });
  });

  it("a group from before this batch gets no empty field", () => {
    const { items } = opened(teens);
    const next = withScreenGroups(
      items,
      screenGroupsOf(items).map((entry) => ({ ...entry, name: "Seniors" })),
      () => id(99),
    );
    expect(Object.keys(next.groups[0] ?? {})).not.toContain("color");
    expect(Object.keys(next.groups[0] ?? {})).not.toContain("letters");
  });
});
