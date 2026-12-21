import { describe, expect, it } from "vitest";
import type { Planner } from "../../shared/planner/types";
import { itemsOf, viewOf } from "./planner-sync";
import {
  initialState,
  isUnsaved,
  plannerReducer,
  type Action,
  type PlannerState,
  type SyncState,
  type SyncStatus,
} from "./store";

/**
 * The store, after the switch (batch 8.6b).
 *
 * The state holds the planner's items (`items`, what the screen shows) and
 * the last version the server gave (`view`). The screens read `groups`, made
 * from the items (`planner-screen.ts`). What is waiting to be sent is worked
 * out from the two (`isUnsaved`), never kept in a flag: the fix of DEF-043.
 *
 * ISTQB techniques: state transition testing for the sync status (C3, every
 * cell of the table, the ignored ones included) and for the replacement;
 * equivalence partitioning for the start.
 *
 * The stamp ("Saved hh:mm") is the newest version of her data: groups,
 * lessons, settings and template. The time zone is written by the first
 * `open`, not by her, so an empty account says nothing is saved yet, as it
 * did before the switch (`sign-in.spec.ts`).
 */

const T0 = "2026-06-15T09:00:00.000Z";
const G1 = "aaaaaaaa-0000-4000-8000-aaaaaaaaaaa1";
const L1 = "aaaaaaaa-0000-4000-8000-aaaaaaaaaaa2";

const plannerOf = (over: Partial<Planner> = {}): Planner => ({
  revision: 3,
  replacedRevision: 0,
  timeZone: { value: "Europe/Warsaw", updatedAt: T0 },
  confirmFrom: null,
  groups: [
    {
      value: {
        id: G1,
        name: "Monday Beginners",
        priceMinor: 10000,
        currency: "PLN",
        participants: null,
        usualTimes: {},
        usualMinutes: 60,
        position: 0,
        months: { "2026-06": 10000 },
      },
      updatedAt: T0,
    },
  ],
  lessons: [
    {
      value: {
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
      },
      updatedAt: "2026-06-15T09:30:00.000Z",
    },
  ],
  settings: { value: { defaultCurrency: "PLN" }, updatedAt: T0 },
  template: { value: "Lessons for {{month}}.", updatedAt: T0 },
  ...over,
});

const stateOf = (over: Partial<PlannerState> = {}): PlannerState => ({
  ...initialState(plannerOf()),
  ...over,
});

describe("initialState — equivalence partitioning on the opened planner", () => {
  it("The planner becomes the items and the view, and nothing is unsaved", () => {
    const state = initialState(plannerOf());

    expect(state.items.groups.map((group) => group.id)).toEqual([G1]);
    expect(state.items.lessons.map((lesson) => lesson.id)).toEqual([L1]);
    expect(state.view).toEqual(viewOf(plannerOf()));
    expect(isUnsaved(state)).toBe(false);
  });

  it("The screen's groups are made from the items, each with its id", () => {
    expect(initialState(plannerOf()).groups).toEqual([
      {
        id: G1,
        name: "Monday Beginners",
        price: 100,
        currency: "PLN",
        dates: ["2026-06-15"],
        monthlyOverrides: { "2026-06": { price: 100, dates: ["2026-06-15"] } },
      },
    ]);
  });

  it("No settings row means the default currency, no template row the default template", () => {
    const state = initialState(plannerOf({ settings: null, template: null }));

    expect(state.items.settings).toEqual({ defaultCurrency: "UAH" });
    expect(state.items.template).toBeNull();
  });

  it("The stamp shown is the newest version of her data, the time zone left out", () => {
    expect(initialState(plannerOf()).sync).toEqual({
      status: "off",
      savedAt: "2026-06-15T09:30:00.000Z",
      conflict: null,
      problem: null,
    });
    expect(
      initialState(
        plannerOf({
          groups: [],
          lessons: [],
          settings: null,
          template: null,
        }),
      ).sync.savedAt,
    ).toBeNull();
  });
});

describe("plannerReducer — state transition testing of an edit and a replacement", () => {
  const renamed = (state: PlannerState, name: string) => ({
    ...state.items,
    groups: state.items.groups.map((group) => ({ ...group, name })),
  });

  it("An edit changes the items and the screen, not the view: it is unsaved at once (DEF-043)", () => {
    const before = stateOf();
    const after = plannerReducer(before, {
      type: "items/edit",
      items: renamed(before, "Tuesday"),
    });

    expect(after.groups[0]?.name).toBe("Tuesday");
    expect(after.view).toBe(before.view);
    expect(isUnsaved(after)).toBe(true);
  });

  it("A saved answer takes the view, and the edit is no longer unsaved", () => {
    const edited = plannerReducer(stateOf({ sync: syncOf("saving") }), {
      type: "items/edit",
      items: renamed(stateOf(), "Tuesday"),
    });
    const view = {
      ...edited.view,
      groups: edited.items.groups.map((value) => ({
        value,
        updatedAt: "2026-06-15T10:00:00.000Z",
      })),
    };
    const after = plannerReducer(edited, {
      type: "remote/saved",
      at: "2026-06-15T10:00:00.000Z",
      view,
    });

    expect(after.view).toBe(view);
    expect(isUnsaved(after)).toBe(false);
    expect(after.sync.savedAt).toBe("2026-06-15T10:00:00.000Z");
  });

  it("A replacement is unsaved until the server answers it, even when nothing differs", () => {
    const before = stateOf();
    const replaced = plannerReducer(before, {
      type: "items/replace",
      items: before.items,
    });
    expect(isUnsaved(replaced)).toBe(true);
    expect(replaced.replace.wanted).toBe(before.replace.wanted + 1);

    const done = plannerReducer(replaced, {
      type: "remote/replaced",
      upTo: replaced.replace.wanted,
      at: "2026-06-15T10:00:00.000Z",
      view: before.view,
    });
    expect(isUnsaved(done)).toBe(false);
  });

  it("An answer to an older replacement leaves a newer one unsaved", () => {
    let state = stateOf();
    state = plannerReducer(state, {
      type: "items/replace",
      items: state.items,
    });
    const first = state.replace.wanted;
    state = plannerReducer(state, {
      type: "items/replace",
      items: state.items,
    });
    state = plannerReducer(state, {
      type: "remote/replaced",
      upTo: first,
      at: T0,
      view: state.view,
    });

    expect(isUnsaved(state)).toBe(true);
  });

  it("A load puts the server's planner on screen and ends every replacement", () => {
    let state = stateOf();
    state = plannerReducer(state, {
      type: "items/replace",
      items: { ...state.items, groups: [], lessons: [] },
    });
    const view = viewOf(plannerOf({ revision: 9 }));
    state = plannerReducer(state, {
      type: "remote/loaded",
      upTo: state.replace.wanted,
      view,
      items: itemsOf(view),
      basedOn: state.items,
      elsewhere: false,
    });

    expect(state.items.groups).toHaveLength(1);
    expect(state.view).toBe(view);
    expect(isUnsaved(state)).toBe(false);
  });

  // Second cycle (final review, finding 2): a load answered after an edit
  // reached the reducer, but before React drew it, must not replace it.
  it("A load based on items that changed since is ignored", () => {
    const before = stateOf();
    const based = before.items;
    const edited = plannerReducer(before, {
      type: "items/edit",
      items: { ...before.items, template: "Mine" },
    });
    const view = viewOf(plannerOf({ revision: 9 }));
    const after = plannerReducer(edited, {
      type: "remote/loaded",
      upTo: 0,
      view,
      items: itemsOf(view),
      basedOn: based,
      elsewhere: false,
    });

    expect(after.items.template).toBe("Mine");
    expect(after.view).toBe(edited.view);
  });

  it("A load is ignored when a replacement was asked for since", () => {
    const before = stateOf();
    const replaced = plannerReducer(before, {
      type: "items/replace",
      items: before.items,
    });
    const view = viewOf(plannerOf({ revision: 9 }));
    const after = plannerReducer(replaced, {
      type: "remote/loaded",
      upTo: 0,
      view,
      items: itemsOf(view),
      basedOn: replaced.items,
      elsewhere: false,
    });

    expect(after.view).toBe(replaced.view);
    expect(isUnsaved(after)).toBe(true);
  });

  it("A forced load (Reload) replaces what the screen holds", () => {
    const before = plannerReducer(stateOf(), {
      type: "items/edit",
      items: { ...stateOf().items, template: "Mine" },
    });
    const view = viewOf(plannerOf({ revision: 9 }));
    const after = plannerReducer(before, {
      type: "remote/loaded",
      upTo: 0,
      view,
      items: itemsOf(view),
      basedOn: null,
      elsewhere: false,
    });

    expect(after.view).toBe(view);
    expect(after.items.template).toBe("Lessons for {{month}}.");
  });

  // Second cycle (final review, finding 5).
  it("An edit with the same items changes nothing", () => {
    const before = stateOf();
    expect(
      plannerReducer(before, { type: "items/edit", items: before.items }),
    ).toBe(before);
  });

  it("Resolving a conflict puts the chosen screen and view in place", () => {
    const before = stateOf({ sync: syncOf("conflict") });
    const items = { ...before.items, template: "Mine" };
    const after = plannerReducer(before, {
      type: "remote/resolved",
      items,
      view: before.view,
    });

    expect(after.items).toBe(items);
    expect(after.sync).toMatchObject({ status: "saved", conflict: null });
    expect(isUnsaved(after)).toBe(true);
  });

  it("The reducer does not mutate the state it is given", () => {
    const before = stateOf();
    const frozen = JSON.stringify(before);
    plannerReducer(before, {
      type: "items/edit",
      items: renamed(before, "Tuesday"),
    });
    plannerReducer(before, { type: "items/replace", items: before.items });

    expect(JSON.stringify(before)).toBe(frozen);
  });
});

const syncOf = (status: SyncStatus): SyncState => ({
  status,
  savedAt: "2026-06-15T08:00:00.000Z",
  conflict: status === "conflict" ? { kind: "replaced" } : null,
  problem: status === "retrying" ? { kind: "network" } : null,
});

describe("C3 sync status — state transition testing, all transitions", () => {
  const view = viewOf(plannerOf());
  const events: Record<string, Action> = {
    saving: { type: "remote/saving" },
    saved: { type: "remote/saved", at: "2026-06-15T10:00:00.000Z", view },
    failed: { type: "remote/failed", problem: { kind: "network" } },
    conflict: {
      type: "remote/conflict",
      conflict: { kind: "items", conflicts: [] },
    },
    resolved: {
      type: "remote/resolved",
      items: initialState(plannerOf()).items,
      view,
    },
    idle: { type: "remote/idle" },
  };

  // from → event → to. "=" means the status is left as it is.
  const table: Record<SyncStatus, Record<string, SyncStatus | "=">> = {
    off: {
      saving: "saving",
      saved: "=",
      failed: "=",
      conflict: "=",
      resolved: "=",
      idle: "=",
    },
    saving: {
      saving: "saving",
      saved: "saved",
      failed: "retrying",
      conflict: "conflict",
      resolved: "=",
      idle: "saved",
    },
    saved: {
      saving: "saving",
      saved: "=",
      failed: "=",
      conflict: "=",
      resolved: "=",
      idle: "=",
    },
    retrying: {
      saving: "saving",
      saved: "=",
      failed: "=",
      conflict: "=",
      resolved: "=",
      idle: "saved",
    },
    conflict: {
      saving: "=",
      saved: "=",
      failed: "=",
      conflict: "=",
      resolved: "saved",
      idle: "=",
    },
  };

  for (const [from, row] of Object.entries(table) as [
    SyncStatus,
    Record<string, SyncStatus | "=">,
  ][]) {
    for (const [event, to] of Object.entries(row)) {
      const action = events[event];
      if (action === undefined) throw new Error(`no event ${event}`);
      it(`${from} + ${event} → ${to === "=" ? `${from} (ignored)` : to}`, () => {
        const before = stateOf({ sync: syncOf(from) });
        const after = plannerReducer(before, action);

        if (to === "=") {
          expect(after.sync).toEqual(before.sync);
        } else {
          expect(after.sync.status).toBe(to);
        }
      });
    }
  }

  it("off → saving → saved records the server's stamp", () => {
    let state = stateOf();
    state = plannerReducer(state, events["saving"] as Action);
    state = plannerReducer(state, events["saved"] as Action);

    expect(state.sync).toEqual({
      status: "saved",
      savedAt: "2026-06-15T10:00:00.000Z",
      conflict: null,
      problem: null,
    });
  });

  it("A save that wrote nothing keeps the last stamp", () => {
    let state = stateOf({ sync: syncOf("saving") });
    state = plannerReducer(state, { type: "remote/saved", at: null, view });

    expect(state.sync.savedAt).toBe("2026-06-15T08:00:00.000Z");
  });

  it("retrying + idle settles at saved, keeps the last stamp and clears the problem", () => {
    const before = stateOf({ sync: syncOf("retrying") });
    const after = plannerReducer(before, events["idle"] as Action);

    expect(after.sync).toEqual({
      status: "saved",
      savedAt: "2026-06-15T08:00:00.000Z",
      conflict: null,
      problem: null,
    });
  });

  it("saving → retrying → saving keeps the problem until a save succeeds", () => {
    let state = stateOf({ sync: syncOf("saving") });
    state = plannerReducer(state, {
      type: "remote/failed",
      problem: { kind: "sign-in" },
    });
    expect(state.sync.problem).toEqual({ kind: "sign-in" });

    // The retry starts: still the same problem, so the prompt stays up.
    state = plannerReducer(state, events["saving"] as Action);
    expect(state.sync).toMatchObject({
      status: "saving",
      problem: { kind: "sign-in" },
    });

    state = plannerReducer(state, events["saved"] as Action);
    expect(state.sync.problem).toBeNull();
  });

  it("saving → conflict → resolved opens and then closes the conflict", () => {
    let state = stateOf({ sync: syncOf("saving") });
    state = plannerReducer(state, events["conflict"] as Action);
    expect(state.sync.conflict).toEqual({ kind: "items", conflicts: [] });

    state = plannerReducer(state, events["resolved"] as Action);
    expect(state.sync).toMatchObject({ status: "saved", conflict: null });
  });

  it("A failure keeps the stamp of the last real save", () => {
    const state = plannerReducer(
      stateOf({ sync: syncOf("saving") }),
      events["failed"] as Action,
    );

    expect(state.sync.savedAt).toBe("2026-06-15T08:00:00.000Z");
  });

  it("No status action changes the planner's data", () => {
    const before = stateOf({ sync: syncOf("saving") });
    for (const type of ["saving", "failed", "conflict", "idle"]) {
      const after = plannerReducer(before, events[type] as Action);
      expect(after.items).toBe(before.items);
      expect(after.view).toBe(before.view);
      expect(after.groups).toBe(before.groups);
    }
  });

  it("No edit changes the sync state", () => {
    const before = stateOf({ sync: syncOf("retrying") });
    const edits: Action[] = [
      { type: "items/edit", items: { ...before.items, template: "x" } },
      { type: "items/replace", items: before.items },
    ];
    for (const action of edits) {
      expect(plannerReducer(before, action).sync).toBe(before.sync);
    }
  });
});

/**
 * Batch 8.6c, test condition C1 (DEF-062): the store counts the loads from
 * another device that it takes, so that the Undo of an import can end when
 * one arrives. State transition testing: a load from elsewhere, a load that
 * brings nothing new, and a load that an edit overtook.
 */
describe("C1 loads from another device — state transition testing", () => {
  const loaded = (state: PlannerState, elsewhere: boolean): PlannerState => {
    const view = viewOf(plannerOf({ revision: 9 }));
    return plannerReducer(state, {
      type: "remote/loaded",
      upTo: state.replace.wanted,
      view,
      items: itemsOf(view),
      basedOn: state.items,
      elsewhere,
    });
  };

  it("A load from another device raises the count", () => {
    const before = stateOf();
    expect(loaded(before, true).elsewhere).toBe(1);
  });

  it("A load that brings nothing new leaves the count", () => {
    const before = stateOf();
    expect(loaded(before, false).elsewhere).toBe(0);
  });

  it("A load that an edit overtook is not taken and leaves the count", () => {
    const before = stateOf();
    const view = viewOf(plannerOf({ revision: 9 }));
    const edited = plannerReducer(before, {
      type: "items/edit",
      items: { ...before.items, template: "Mine" },
    });
    const after = plannerReducer(edited, {
      type: "remote/loaded",
      upTo: 0,
      view,
      items: itemsOf(view),
      basedOn: before.items,
      elsewhere: true,
    });
    expect(after.elsewhere).toBe(0);
  });
});
