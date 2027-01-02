import { describe, expect, it } from "vitest";

import {
  CHANGES_MAX_BYTES,
  CHANGES_MAX_ITEMS,
  type Change,
  type ChangesRequest,
  type Conflict,
} from "../../shared/planner/changes.ts";
import type {
  GroupItem,
  LessonItem,
  Planner,
  Versioned,
} from "../../shared/planner/types";
import { withGroupTimes, withTimeZone } from "./lesson-times";
import { chargedLessons } from "./message";
import {
  afterSave,
  bytesOf,
  changesOf,
  hasUnsaved,
  itemsOf,
  mustLoad,
  needsDialog,
  nextRevision,
  replaceRequestOf,
  requestsOf,
  resolve,
  startRevision,
  STALE_AFTER_MS,
  viewOf,
  withoutNewSigns,
  type PlannerItems,
  type RevisionEvent,
  type RevisionState,
  type SavedView,
} from "./planner-sync";

/**
 * The pure half of saving the planner (batch 8.5), test conditions C3 to C7.
 * Component tests: every function is a plain function of its arguments. The
 * same functions run against the real server in `api/planner-sync.test.ts`
 * (C11).
 */

let counter = 0;
/** A lower-case UUID that is new on every call and readable in a failure. */
const uuid = (): string => {
  counter += 1;
  return `00000000-0000-4000-8000-${String(counter).padStart(12, "0")}`;
};

const V1 = "2026-12-19T10:00:00.000Z";
const V2 = "2026-12-19T11:00:00.000Z";

const group = (overrides: Partial<GroupItem> = {}): GroupItem => ({
  id: uuid(),
  name: "Tuesday Group",
  priceMinor: 25000,
  currency: "UAH",
  participants: null,
  usualTimes: {},
  usualMinutes: 60,
  position: 0,
  months: {},
  ...overrides,
});

const lesson = (
  groupId: string,
  overrides: Partial<LessonItem> = {},
): LessonItem => ({
  id: uuid(),
  groupId,
  localDate: "2027-01-12",
  startTime: null,
  minutes: 60,
  timeZone: "Europe/Warsaw",
  status: "planned",
  movedTo: null,
  chargedMonth: "2027-01",
  stillPaid: false,
  closedAt: null,
  earned: null,
  ...overrides,
});

const at = <T>(value: T, updatedAt = V1): Versioned<T> => ({
  value,
  updatedAt,
});

/** A saved view of these groups and lessons, every item at version `V1`. */
const viewWith = (
  groups: GroupItem[] = [],
  lessons: LessonItem[] = [],
  more: Partial<SavedView> = {},
): SavedView => ({
  replacedRevision: 0,
  timeZone: at("Europe/Warsaw"),
  groups: groups.map((item) => at(item)),
  lessons: lessons.map((item) => at(item)),
  settings: at({ defaultCurrency: "UAH" }),
  template: at("Hello"),
  ...more,
});

/**
 * The screen as the view shows it, changed by `change`. Built here, not with
 * `itemsOf`, so that the test data does not depend on the code under test.
 */
const itemsFrom = (
  view: SavedView,
  change: Partial<PlannerItems> = {},
): PlannerItems => ({
  timeZone: view.timeZone.value,
  groups: view.groups.map((item) => item.value),
  lessons: view.lessons.map((item) => item.value),
  settings: view.settings?.value ?? { defaultCurrency: "UAH" },
  template: view.template?.value ?? null,
  ...change,
});

const ids = (changes: Change[]) => changes.map((change) => change.id);

describe("C3 which items changed — equivalence partitioning", () => {
  const g = group();
  const l = lesson(g.id);
  const view = viewWith([g], [l]);

  it("nothing changed: no change", () => {
    expect(changesOf(itemsFrom(view), view)).toEqual([]);
    expect(hasUnsaved(itemsFrom(view), view)).toBe(false);
  });

  it("the order of keys is not a change (sameValue)", () => {
    const reordered = Object.fromEntries(
      Object.entries(g).reverse(),
    ) as GroupItem;
    expect(changesOf(itemsFrom(view, { groups: [reordered] }), view)).toEqual(
      [],
    );
  });

  it("a new group: sent with no base", () => {
    const added = group({ position: 1 });
    expect(changesOf(itemsFrom(view, { groups: [g, added] }), view)).toEqual([
      { kind: "group", id: added.id, base: null, value: added },
    ]);
  });

  it("a changed group: sent on its version", () => {
    const renamed = { ...g, name: "Renamed" };
    expect(changesOf(itemsFrom(view, { groups: [renamed] }), view)).toEqual([
      { kind: "group", id: g.id, base: V1, value: renamed },
    ]);
  });

  it("a removed group: one deletion that lists its lessons with their versions, and no lesson deletion", () => {
    const second = lesson(g.id, { localDate: "2027-01-19" });
    const twoLessons = viewWith([g], [l], {
      lessons: [at(l), at(second, V2)],
    });
    expect(
      changesOf(itemsFrom(twoLessons, { groups: [], lessons: [] }), twoLessons),
    ).toEqual([
      {
        kind: "group",
        id: g.id,
        base: V1,
        deleted: true,
        lessons: [
          { id: l.id, base: V1 },
          { id: second.id, base: V2 },
        ],
      },
    ]);
  });

  it("a removed group with no lessons lists none", () => {
    const empty = viewWith([g]);
    expect(changesOf(itemsFrom(empty, { groups: [] }), empty)).toEqual([
      { kind: "group", id: g.id, base: V1, deleted: true, lessons: [] },
    ]);
  });

  it("a new lesson: sent with no base", () => {
    const added = lesson(g.id, { localDate: "2027-01-19" });
    expect(changesOf(itemsFrom(view, { lessons: [l, added] }), view)).toEqual([
      { kind: "lesson", id: added.id, base: null, value: added },
    ]);
  });

  it("a changed lesson: sent on its version", () => {
    const timed = { ...l, startTime: "17:00" };
    expect(changesOf(itemsFrom(view, { lessons: [timed] }), view)).toEqual([
      { kind: "lesson", id: l.id, base: V1, value: timed },
    ]);
  });

  it("a removed lesson: a deletion on its version", () => {
    expect(changesOf(itemsFrom(view, { lessons: [] }), view)).toEqual([
      { kind: "lesson", id: l.id, base: V1, deleted: true },
    ]);
  });

  it("changed settings, template and time zone: each on its version", () => {
    const items = itemsFrom(view, {
      settings: { defaultCurrency: "PLN" },
      template: "Hi",
      timeZone: "America/New_York",
    });
    expect(changesOf(items, view)).toEqual([
      {
        kind: "settings",
        id: "settings",
        base: V1,
        value: { defaultCurrency: "PLN" },
      },
      { kind: "template", id: "template", base: V1, value: "Hi" },
      { kind: "timeZone", id: "timeZone", base: V1, value: "America/New_York" },
    ]);
  });

  it("no settings and no template on the server: the defaults are not a change", () => {
    const fresh = viewWith([], [], { settings: null, template: null });
    expect(itemsOf(fresh).settings).toEqual({ defaultCurrency: "UAH" });
    expect(itemsOf(fresh).template).toBeNull();
    expect(changesOf(itemsOf(fresh), fresh)).toEqual([]);
  });

  // Batch 10.2, C11. Every stored settings document is from before the default
  // price and length. Filling them in on the screen would show an unsaved
  // change in every account at its first open.
  it("settings with no default price and length are no change that waits", () => {
    const old = viewWith([], [], { settings: at({ defaultCurrency: "PLN" }) });
    expect(itemsOf(old).settings).toEqual({ defaultCurrency: "PLN" });
    expect(changesOf(itemsOf(old), old)).toEqual([]);
  });

  it("no settings on the server: a new value is sent with no base", () => {
    const fresh = viewWith([], [], { settings: null, template: null });
    const items = itemsFrom(fresh, {
      settings: { defaultCurrency: "EUR" },
      template: "New",
    });
    expect(changesOf(items, fresh)).toEqual([
      {
        kind: "settings",
        id: "settings",
        base: null,
        value: { defaultCurrency: "EUR" },
      },
      { kind: "template", id: "template", base: null, value: "New" },
    ]);
  });

  it("groups and the single items come before lessons", () => {
    const added = group({ position: 1 });
    const addedLesson = lesson(added.id);
    const items = itemsFrom(view, {
      groups: [g, added],
      lessons: [l, addedLesson],
      template: "Hi",
    });
    expect(changesOf(items, view).map((change) => change.kind)).toEqual([
      "group",
      "template",
      "lesson",
    ]);
  });

  it("hasUnsaved is true exactly when a change exists", () => {
    expect(hasUnsaved(itemsFrom(view, { template: "Other" }), view)).toBe(true);
  });

  it("the view of an opened planner shows the screen the server holds", () => {
    const planner: Planner = {
      revision: 3,
      replacedRevision: 0,
      confirmFrom: null,
      timeZone: at("Europe/Warsaw"),
      groups: [at(g)],
      lessons: [at(l)],
      settings: null,
      template: null,
    };
    expect(itemsOf(viewOf(planner))).toEqual({
      timeZone: "Europe/Warsaw",
      groups: [g],
      lessons: [l],
      settings: { defaultCurrency: "UAH" },
      template: null,
    });
  });

  it("a replacement names the revision and holds the whole screen", () => {
    const items = itemsFrom(view);
    expect(replaceRequestOf(items, 7)).toEqual({ revision: 7, ...items });
  });
});

describe("C4 a save is split, and what depends on each other travels together — 2-value BVA and scenario-based testing", () => {
  /** `n` new lessons of one group, on `n` different days. */
  const manyLessons = (groupId: string, n: number): LessonItem[] =>
    Array.from({ length: n }, (_, index) =>
      lesson(groupId, {
        localDate: new Date(Date.UTC(2027, 0, 1 + index))
          .toISOString()
          .slice(0, 10),
      }),
    );
  const sendAll = (items: LessonItem[]): Change[] =>
    items.map((item) => ({
      kind: "lesson",
      id: item.id,
      base: null,
      value: item,
    }));
  const g = group();

  it("nothing to send: no request", () => {
    expect(requestsOf([], viewWith())).toEqual([]);
  });

  it(`${String(CHANGES_MAX_ITEMS)} changes: one request`, () => {
    const changes = sendAll(manyLessons(g.id, CHANGES_MAX_ITEMS));
    expect(
      requestsOf(changes, viewWith([g])).map((r) => r.changes.length),
    ).toEqual([CHANGES_MAX_ITEMS]);
  });

  it(`${String(CHANGES_MAX_ITEMS + 1)} changes: two requests, nothing lost and nothing twice`, () => {
    const changes = sendAll(manyLessons(g.id, CHANGES_MAX_ITEMS + 1));
    const requests = requestsOf(changes, viewWith([g]));
    expect(requests.map((r) => r.changes.length)).toEqual([
      CHANGES_MAX_ITEMS,
      1,
    ]);
    expect(requests.flatMap((r) => ids(r.changes))).toEqual(ids(changes));
  });

  it("a body of exactly the byte limit: one request; one byte more: two", () => {
    const changes = sendAll(manyLessons(g.id, 3));
    const whole = bytesOf({ changes, replacedRevision: 0 });
    expect(
      requestsOf(changes, viewWith([g]), {
        maxItems: CHANGES_MAX_ITEMS,
        maxBytes: whole,
      }),
    ).toHaveLength(1);
    expect(
      requestsOf(changes, viewWith([g]), {
        maxItems: CHANGES_MAX_ITEMS,
        maxBytes: whole - 1,
      }),
    ).toHaveLength(2);
  });

  // Batch 8.6c, C8 (DEF-059): the server compares this value with its own.
  it("every request of a split save says the last replacement its planner had", () => {
    const changes = sendAll(manyLessons(g.id, CHANGES_MAX_ITEMS + 1));
    const requests = requestsOf(
      changes,
      viewWith([g], [], { replacedRevision: 12 }),
    );
    expect(requests).toHaveLength(2);
    for (const request of requests) {
      expect(request).toMatchObject({ replacedRevision: 12 });
    }
  });

  it("bytesOf counts the bytes of the JSON body in UTF-8", () => {
    const request: ChangesRequest = {
      changes: [
        { kind: "template", id: "template", base: null, value: "Zażółć" },
      ],
    };
    expect(bytesOf(request)).toBe(
      new TextEncoder().encode(JSON.stringify(request)).length,
    );
  });

  it("every request stays within both limits", () => {
    const changes = sendAll(manyLessons(g.id, 1200));
    for (const request of requestsOf(changes, viewWith([g]))) {
      expect(request.changes.length).toBeLessThanOrEqual(CHANGES_MAX_ITEMS);
      expect(bytesOf(request)).toBeLessThanOrEqual(CHANGES_MAX_BYTES);
    }
  });

  it("groups go first: a new group is in an earlier or the same request as its lessons", () => {
    const fresh = group();
    const lessons = manyLessons(fresh.id, CHANGES_MAX_ITEMS);
    const changes: Change[] = [
      ...sendAll(lessons),
      { kind: "group", id: fresh.id, base: null, value: fresh },
    ];
    const requests = requestsOf(changes, viewWith());
    expect(requests[0]?.changes[0]).toEqual(
      expect.objectContaining({ kind: "group", id: fresh.id }),
    );
  });

  /**
   * Fills the first request so that `pair` would be cut in two at its edge,
   * then checks that it was not.
   */
  const travelsTogether = (pair: Change[], view: SavedView) => {
    const filler = sendAll(manyLessons(g.id, CHANGES_MAX_ITEMS - 1));
    const requests = requestsOf([...filler, ...pair], view);
    const holding = requests.filter((request) =>
      request.changes.some((change) => ids(pair).includes(change.id)),
    );
    expect(holding).toHaveLength(1);
    expect(ids(holding[0]?.changes ?? [])).toEqual(
      expect.arrayContaining(ids(pair)),
    );
  };

  it("a move: the moved lesson and its new lesson travel together", () => {
    const old = lesson(g.id, { localDate: "2031-03-01" });
    const fresh = lesson(g.id, { localDate: "2031-03-02" });
    travelsTogether(
      [
        {
          kind: "lesson",
          id: old.id,
          base: V1,
          value: { ...old, status: "moved", movedTo: fresh.id },
        },
        { kind: "lesson", id: fresh.id, base: null, value: fresh },
      ],
      viewWith([g], [old]),
    );
  });

  it("the undo of a move: the moved lesson and the deletion of its target travel together", () => {
    const target = lesson(g.id, { localDate: "2031-03-02" });
    const moved = lesson(g.id, {
      localDate: "2031-03-01",
      status: "moved",
      movedTo: target.id,
    });
    travelsTogether(
      [
        {
          kind: "lesson",
          id: moved.id,
          base: V1,
          value: { ...moved, status: "planned", movedTo: null },
        },
        { kind: "lesson", id: target.id, base: V1, deleted: true },
      ],
      viewWith([g], [moved, target]),
    );
  });

  it("a day freed by a cancel and taken by a new lesson travel together", () => {
    const freed = lesson(g.id, { localDate: "2031-04-01" });
    const taker = lesson(g.id, { localDate: "2031-04-01" });
    travelsTogether(
      [
        {
          kind: "lesson",
          id: freed.id,
          base: V1,
          value: { ...freed, status: "cancelled" },
        },
        { kind: "lesson", id: taker.id, base: null, value: taker },
      ],
      viewWith([g], [freed]),
    );
  });

  it("a day freed by a deletion and taken by a new lesson travel together", () => {
    const freed = lesson(g.id, { localDate: "2031-04-08" });
    const taker = lesson(g.id, { localDate: "2031-04-08" });
    travelsTogether(
      [
        { kind: "lesson", id: freed.id, base: V1, deleted: true },
        { kind: "lesson", id: taker.id, base: null, value: taker },
      ],
      viewWith([g], [freed]),
    );
  });

  it("two lessons that trade days travel together", () => {
    const a = lesson(g.id, { localDate: "2031-05-01" });
    const b = lesson(g.id, { localDate: "2031-05-02" });
    travelsTogether(
      [
        {
          kind: "lesson",
          id: a.id,
          base: V1,
          value: { ...a, localDate: b.localDate },
        },
        {
          kind: "lesson",
          id: b.id,
          base: V1,
          value: { ...b, localDate: a.localDate },
        },
      ],
      viewWith([g], [a, b]),
    );
  });

  it("lessons of the same day in two groups do not depend on each other", () => {
    const other = group({ position: 1 });
    const a = lesson(g.id, { localDate: "2031-06-01" });
    const b = lesson(other.id, { localDate: "2031-06-01" });
    const filler = sendAll(manyLessons(g.id, CHANGES_MAX_ITEMS - 1));
    const requests = requestsOf(
      [...filler, ...sendAll([a, b])],
      viewWith([g, other]),
    );
    expect(requests.map((r) => r.changes.length)).toEqual([
      CHANGES_MAX_ITEMS,
      1,
    ]);
  });

  it("the order of the changes is kept inside the requests", () => {
    const changes = sendAll(manyLessons(g.id, 1001));
    expect(
      requestsOf(changes, viewWith([g])).flatMap((r) => ids(r.changes)),
    ).toEqual(ids(changes));
  });

  it("a unit larger than one request is sent alone, never broken", () => {
    const chain = manyLessons(g.id, 4).map((item) => ({
      ...item,
      localDate: "2031-07-01",
    }));
    const changes = sendAll(chain);
    const requests = requestsOf(changes, viewWith([g]), {
      maxItems: 3,
      maxBytes: CHANGES_MAX_BYTES,
    });
    expect(requests.map((r) => r.changes.length)).toEqual([4]);
  });
});

describe("C5 the view takes each saved version — equivalence partitioning", () => {
  const g = group();
  const l = lesson(g.id);
  const view = viewWith([g], [l]);

  // Batch 8.6c, C8 (DEF-059).
  it("the view of an opened planner holds its last replacement, and a save keeps it", () => {
    const opened = viewOf({
      revision: 9,
      confirmFrom: null,
      ...view,
      replacedRevision: 4,
    });
    const next = afterSave(
      opened,
      [{ kind: "group", id: g.id, base: V1, value: g }],
      {
        revision: 10,
        written: true,
        saved: [{ kind: "group", id: g.id, updatedAt: V2 }],
      },
    );
    expect(opened).toHaveProperty("replacedRevision", 4);
    expect(next).toHaveProperty("replacedRevision", 4);
  });

  it("a written item takes its new version and the value that was sent", () => {
    const renamed = { ...g, name: "Renamed" };
    const sent: Change[] = [
      { kind: "group", id: g.id, base: V1, value: renamed },
    ];
    const next = afterSave(view, sent, {
      revision: 2,
      written: true,
      saved: [{ kind: "group", id: g.id, updatedAt: V2 }],
    });
    expect(next.groups).toEqual([{ value: renamed, updatedAt: V2 }]);
    expect(changesOf(itemsFrom(view, { groups: [renamed] }), next)).toEqual([]);
  });

  it("a new item joins the view", () => {
    const added = lesson(g.id, { localDate: "2027-01-19" });
    const next = afterSave(
      view,
      [{ kind: "lesson", id: added.id, base: null, value: added }],
      {
        revision: 2,
        written: true,
        saved: [{ kind: "lesson", id: added.id, updatedAt: V2 }],
      },
    );
    expect(next.lessons).toEqual([at(l), { value: added, updatedAt: V2 }]);
  });

  it("a deleted lesson leaves the view", () => {
    const next = afterSave(
      view,
      [{ kind: "lesson", id: l.id, base: V1, deleted: true }],
      {
        revision: 2,
        written: true,
        saved: [{ kind: "lesson", id: l.id, updatedAt: null }],
      },
    );
    expect(next.lessons).toEqual([]);
  });

  it("a deleted group leaves the view with its lessons", () => {
    const next = afterSave(
      view,
      [
        {
          kind: "group",
          id: g.id,
          base: V1,
          deleted: true,
          lessons: [{ id: l.id, base: V1 }],
        },
      ],
      {
        revision: 2,
        written: true,
        saved: [{ kind: "group", id: g.id, updatedAt: null }],
      },
    );
    expect([next.groups, next.lessons]).toEqual([[], []]);
  });

  it("the single items take their versions", () => {
    const next = afterSave(
      view,
      [
        { kind: "template", id: "template", base: V1, value: "New" },
        { kind: "timeZone", id: "timeZone", base: V1, value: "Asia/Tokyo" },
        {
          kind: "settings",
          id: "settings",
          base: V1,
          value: { defaultCurrency: "EUR" },
        },
      ],
      {
        revision: 2,
        written: true,
        saved: [
          { kind: "template", id: "template", updatedAt: V2 },
          { kind: "timeZone", id: "timeZone", updatedAt: V2 },
          { kind: "settings", id: "settings", updatedAt: V2 },
        ],
      },
    );
    expect([next.template, next.timeZone, next.settings]).toEqual([
      at("New", V2),
      at("Asia/Tokyo", V2),
      at({ defaultCurrency: "EUR" }, V2),
    ]);
  });
});

/**
 * A defect of moves, fixed in batch 8.8a: these two were pinned (skipped)
 * until then, so running them is its confirmation testing. The other cases of
 * a whole unit are in `use-saved.test.ts`.
 */
describe("Fixed defect of moves — error guessing", () => {
  const g = group();
  const l = lesson(g.id, { localDate: "2027-04-02" });
  const view = viewWith([g], [l]);
  const theirs = lesson(g.id, { localDate: "2027-04-09" });
  const conflicts: Conflict[] = [
    {
      kind: "lesson",
      id: l.id,
      reason: "day-taken",
      current: at(theirs, V2),
    },
  ];
  /** L moved to the taken day, and a new or saved M moved to L. */
  const resolved = (m: LessonItem, saved: SavedView) =>
    resolve(
      itemsFrom(saved, {
        lessons: [{ ...l, localDate: "2027-04-09" }, m],
      }),
      saved,
      conflicts,
      "saved",
    );

  it("DEF-054: use the saved one keeps a new lesson's move to a lesson that stays", () => {
    const m = lesson(g.id, {
      localDate: "2027-04-05",
      status: "moved",
      movedTo: l.id,
    });
    expect(resolved(m, view).items.lessons).toContainEqual(m);
  });

  it("DEF-054: use the saved one keeps a saved lesson's new move to a lesson that stays", () => {
    const planned = lesson(g.id, { localDate: "2027-04-05" });
    const m = { ...planned, status: "moved" as const, movedTo: l.id };
    expect(
      resolved(m, viewWith([g], [l, planned])).items.lessons,
    ).toContainEqual(m);
  });
});

describe("8.7 a new usual time meets another device — error guessing", () => {
  // DEF-071, fixed in batch 8.8a: the conflict names only the group. "Use the
  // saved version" put the group back, but the lessons that had followed its
  // new usual time stayed on the screen and were sent. The time zone had the
  // same gap.
  const monday = "2027-01-04";
  const g = group({ usualTimes: { "1": "17:00" } });
  const l = lesson(g.id, { localDate: monday, startTime: "17:00" });

  it("DEF-071: use the saved one also takes back the lessons that followed the group", () => {
    const view = viewWith([g], [l]);
    const mine = withGroupTimes(
      itemsOf(view),
      [{ ...g, usualTimes: { "1": "18:00" } }],
      "2027-01-01",
    );
    expect(mine.lessons[0]?.startTime).toBe("18:00");

    const next = resolve(
      mine,
      view,
      [
        {
          kind: "group",
          id: g.id,
          reason: "newer",
          current: at({ ...g, name: "Renamed" }, V2),
        },
      ],
      "saved",
    );

    expect(next.items.groups[0]?.usualTimes).toEqual({ "1": "17:00" });
    expect(changesOf(next.items, next.view)).toEqual([]);
  });

  it("DEF-071: use the saved one also takes back the lessons that followed the time zone", () => {
    const view = viewWith([g], [l]);
    const mine = withTimeZone(
      itemsOf(view),
      "Asia/Tokyo",
      new Date("2027-01-01T10:00:00.000Z"),
    );
    const next = resolve(
      mine,
      view,
      [
        {
          kind: "timeZone",
          id: "timeZone",
          reason: "newer",
          current: at("Europe/Lisbon", V2),
        },
      ],
      "saved",
    );

    expect(next.items.timeZone).toBe("Europe/Lisbon");
    expect(changesOf(next.items, next.view)).toEqual([]);
  });
});

/**
 * The first edit on any device gives every group its colour and letters (batch
 * 10.4), so each group gets a new version. That alone must not ask her anything
 * on her other device.
 */
describe("10.4 C13 another device only gave a group its sign — decision table testing", () => {
  const was = group({ name: "Beginners" });
  const signed = { ...was, color: 1, letters: "BE" };
  const view = viewWith([was]);
  const newer = (value: GroupItem): Conflict => ({
    kind: "group",
    id: value.id,
    reason: "newer",
    current: at(value, V2),
  });

  /** Her screen: she changed the price of each group, so each goes out. */
  const edited = (from: SavedView): PlannerItems =>
    itemsFrom(from, {
      groups: from.groups.map(({ value }) => ({ ...value, priceMinor: 32000 })),
    });

  it("only the sign is new: no conflict is left, and the next save goes on the new version", () => {
    const left = withoutNewSigns(view, [newer(signed)], edited(view));
    expect(left.conflicts).toEqual([]);
    expect(left.view.groups).toEqual([at(signed, V2)]);
    const items = itemsFrom(view, {
      groups: [{ ...signed, priceMinor: 32000 }],
    });
    expect(changesOf(items, left.view)).toEqual([
      {
        kind: "group",
        id: was.id,
        base: V2,
        value: { ...signed, priceMinor: 32000 },
      },
    ]);
  });

  it.each([
    ["a new price too", was, { ...signed, priceMinor: 1 }],
    ["a new name too", was, { ...signed, name: "Juniors" }],
    [
      "other letters for a group that had some",
      signed,
      { ...signed, letters: "B2" },
    ],
    [
      "another colour for a group that had one",
      signed,
      { ...signed, color: 2 },
    ],
  ])("%s: the conflict stays", (_, mine, theirs) => {
    const before = viewWith([mine]);
    const conflicts = [newer(theirs)];
    expect(withoutNewSigns(before, conflicts, edited(before))).toEqual({
      view: before,
      conflicts,
    });
  });

  it("a group that she does not know, a deleted one and another item: the conflict stays", () => {
    const conflicts: Conflict[] = [
      newer(group({ color: 1, letters: "XX" })),
      { kind: "group", id: was.id, reason: "deleted", current: null },
      {
        kind: "settings",
        id: "settings",
        reason: "newer",
        current: at({ defaultCurrency: "PLN" }, V2),
      },
    ];
    expect(withoutNewSigns(view, conflicts, edited(view))).toEqual({
      view,
      conflicts,
    });
  });

  it("one of each: only the real conflict is left", () => {
    const other = group();
    const both = viewWith([was, other]);
    const real = newer({ ...other, name: "Renamed" });
    const left = withoutNewSigns(both, [newer(signed), real], edited(both));
    expect(left.conflicts).toEqual([real]);
    expect(left.view.groups).toEqual([at(signed, V2), at(other)]);
  });
});

describe("C6 the revision rule — state transition testing", () => {
  const CURRENT: RevisionState = { phase: "current", base: 5, seen: 5 };
  const BEHIND: RevisionState = { phase: "behind", base: 5, seen: 7 };
  const WITH_EDITS: RevisionState = {
    phase: "behind-with-edits",
    base: 5,
    seen: 7,
  };
  const states = [
    ["current", CURRENT],
    ["behind", BEHIND],
    ["behind with edits", WITH_EDITS],
  ] as const;

  const LONG = STALE_AFTER_MS + 1;
  /** Every event, with the phase it leads to from each of the three states. */
  const table: [
    string,
    RevisionEvent,
    [RevisionState["phase"], RevisionState["phase"], RevisionState["phase"]],
  ][] = [
    [
      "loaded",
      { type: "loaded", revision: 9 },
      ["current", "current", "current"],
    ],
    [
      "an answer that fits (+1, this save wrote), nothing unsent",
      { type: "answered", revision: 6, written: true, unsaved: false },
      ["current", "behind", "behind"],
    ],
    [
      "an answer that fits (0, nothing written), edits unsent",
      { type: "answered", revision: 5, written: false, unsaved: true },
      ["current", "behind-with-edits", "behind-with-edits"],
    ],
    [
      "+1 but nothing written (another device saved once), nothing unsent",
      { type: "answered", revision: 6, written: false, unsaved: false },
      ["behind", "behind", "behind"],
    ],
    [
      "an answer that jumps, nothing unsent",
      { type: "answered", revision: 8, written: true, unsaved: false },
      ["behind", "behind", "behind"],
    ],
    [
      "an answer that jumps, edits unsent",
      { type: "answered", revision: 8, written: true, unsaved: true },
      ["behind-with-edits", "behind-with-edits", "behind-with-edits"],
    ],
    [
      "a conflict",
      { type: "conflicted", revision: 8 },
      ["behind-with-edits", "behind-with-edits", "behind-with-edits"],
    ],
    [
      "visible after more than a minute, nothing unsent",
      { type: "visible", hiddenMs: LONG, unsaved: false },
      ["behind", "behind", "behind"],
    ],
    [
      "visible after more than a minute, edits unsent",
      { type: "visible", hiddenMs: LONG, unsaved: true },
      ["behind-with-edits", "behind-with-edits", "behind-with-edits"],
    ],
    [
      "visible after exactly a minute, nothing unsent",
      { type: "visible", hiddenMs: STALE_AFTER_MS, unsaved: false },
      ["current", "behind", "behind"],
    ],
    [
      "an edit",
      { type: "edited" },
      ["current", "behind-with-edits", "behind-with-edits"],
    ],
    ["all sent", { type: "sent" }, ["current", "behind", "behind"]],
  ];

  const cells = table.flatMap(([title, event, results]) =>
    states.map(
      ([name, state], index) =>
        [name, title, state, event, results[index]] as const,
    ),
  );

  it.each(cells)("%s + %s", (_name, _title, state, event, phase) => {
    expect(nextRevision(state, event).phase).toBe(phase);
  });

  it("starts current, with both numbers at the loaded revision", () => {
    expect(startRevision(4)).toEqual({ phase: "current", base: 4, seen: 4 });
  });

  it("a load is due exactly when behind", () => {
    expect(states.map(([, state]) => mustLoad(state))).toEqual([
      false,
      true,
      false,
    ]);
  });

  it.each([
    ["at the base", 5, "current"],
    ["at base + 1", 6, "behind"],
  ] as const)(
    "an answer with no written field, %s, is safe (independent review)",
    (_title, revision, phase) => {
      const event = {
        type: "answered",
        revision,
        unsaved: false,
      } as unknown as RevisionEvent;
      expect(nextRevision(CURRENT, event).phase).toBe(phase);
    },
  );

  it("an answer that fits moves both numbers to it", () => {
    expect(
      nextRevision(CURRENT, {
        type: "answered",
        revision: 6,
        written: true,
        unsaved: false,
      }),
    ).toEqual({ phase: "current", base: 6, seen: 6 });
  });

  it("a split save that writes three times stays current", () => {
    let state = CURRENT;
    for (const revision of [6, 7, 8]) {
      state = nextRevision(state, {
        type: "answered",
        revision,
        written: true,
        unsaved: revision < 8,
      });
    }
    expect(state).toEqual({ phase: "current", base: 8, seen: 8 });
  });

  it("a retry after a lost answer (nothing written) loads once: it cannot tell its own lost save from another device's", () => {
    const retried = nextRevision(CURRENT, {
      type: "answered",
      revision: 6,
      written: false,
      unsaved: false,
    });
    expect(retried).toEqual({ phase: "behind", base: 5, seen: 6 });
    expect(mustLoad(retried)).toBe(true);
  });

  it("an answer with nothing written at the base stays current", () => {
    expect(
      nextRevision(CURRENT, {
        type: "answered",
        revision: 5,
        written: false,
        unsaved: false,
      }),
    ).toEqual(CURRENT);
  });

  it("an answer that jumps keeps the base, so a replacement meets 409", () => {
    expect(
      nextRevision(CURRENT, {
        type: "answered",
        revision: 8,
        written: true,
        unsaved: false,
      }),
    ).toEqual({ phase: "behind", base: 5, seen: 8 });
  });

  it("an answer lower than the base jumps too (the planner was deleted and opened again)", () => {
    expect(
      nextRevision(CURRENT, {
        type: "answered",
        revision: 1,
        written: true,
        unsaved: false,
      }).phase,
    ).toBe("behind");
  });

  it("a load sets both numbers to the loaded revision", () => {
    expect(nextRevision(WITH_EDITS, { type: "loaded", revision: 9 })).toEqual({
      phase: "current",
      base: 9,
      seen: 9,
    });
  });

  it("a conflict with no revision keeps the numbers", () => {
    expect(
      nextRevision(CURRENT, { type: "conflicted", revision: null }),
    ).toEqual({ phase: "behind-with-edits", base: 5, seen: 5 });
  });
});

describe("C7 keep mine or use the saved one, for each reason — decision table testing", () => {
  const g = group({ name: "Mine" });
  const l = lesson(g.id, { localDate: "2027-02-02" });
  const view = viewWith([g], [l]);
  const conflict = (value: Conflict): Conflict[] => [value];

  it("needsDialog: conflicts need a dialog; an error alone is a reload", () => {
    expect(
      needsDialog({
        revision: 3,
        conflicts: conflict({
          kind: "group",
          id: g.id,
          reason: "newer",
          current: at(g, V2),
        }),
      }),
    ).toBe(true);
    expect(
      needsDialog({
        revision: 3,
        conflicts: [],
        error: "Open the planner first.",
      }),
    ).toBe(false);
  });

  describe("newer: the other device changed the item", () => {
    const theirs = { ...g, name: "Theirs" };
    const mine = { ...g, name: "Mine, renamed" };
    const items = itemsFrom(view, { groups: [mine] });
    const conflicts = conflict({
      kind: "group",
      id: g.id,
      reason: "newer",
      current: at(theirs, V2),
    });

    it("keep mine: my value is sent again on the stored version", () => {
      const next = resolve(items, view, conflicts, "mine");
      expect(changesOf(next.items, next.view)).toEqual([
        { kind: "group", id: g.id, base: V2, value: mine },
      ]);
    });

    it("use the saved one: the screen shows theirs, nothing to send", () => {
      const next = resolve(items, view, conflicts, "saved");
      expect(next.items.groups).toEqual([theirs]);
      expect(changesOf(next.items, next.view)).toEqual([]);
    });

    it("use the saved one for a group I deleted: it comes back with its lessons", () => {
      const deletedHere = itemsFrom(view, { groups: [], lessons: [] });
      const next = resolve(deletedHere, view, conflicts, "saved");
      expect([next.items.groups, next.items.lessons]).toEqual([[theirs], [l]]);
      expect(changesOf(next.items, next.view)).toEqual([]);
    });
  });

  describe("deleted: the other device deleted the item", () => {
    const mine = { ...g, name: "Mine, renamed" };
    const items = itemsFrom(view, { groups: [mine] });
    const conflicts = conflict({
      kind: "group",
      id: g.id,
      reason: "deleted",
      current: null,
    });

    it("keep mine: the group is created again, with its lessons", () => {
      const next = resolve(items, view, conflicts, "mine");
      expect(changesOf(next.items, next.view)).toEqual([
        { kind: "group", id: g.id, base: null, value: mine },
        { kind: "lesson", id: l.id, base: null, value: l },
      ]);
    });

    it("use the saved one: the group and its lessons leave the screen", () => {
      const next = resolve(items, view, conflicts, "saved");
      expect([next.items.groups, next.items.lessons]).toEqual([[], []]);
      expect(changesOf(next.items, next.view)).toEqual([]);
    });
  });

  describe("day-taken: the other device added a lesson on the same day", () => {
    const mine = lesson(g.id, { localDate: "2027-02-09", startTime: "17:00" });
    const theirs = lesson(g.id, { localDate: "2027-02-09" });
    const origin = lesson(g.id, { localDate: "2027-02-05" });
    const withMove = viewWith([g], [l, origin]);
    const items = itemsFrom(withMove, {
      lessons: [l, { ...origin, status: "moved", movedTo: mine.id }, mine],
    });
    const conflicts = conflict({
      kind: "lesson",
      id: mine.id,
      reason: "day-taken",
      current: at(theirs, V2),
    });

    it("keep mine: the saved lesson takes my values and keeps its id; the move points to it", () => {
      const next = resolve(items, withMove, conflicts, "mine");
      expect(changesOf(next.items, next.view)).toEqual([
        {
          kind: "lesson",
          id: origin.id,
          base: V1,
          value: { ...origin, status: "moved", movedTo: theirs.id },
        },
        {
          kind: "lesson",
          id: theirs.id,
          base: V2,
          value: { ...mine, id: theirs.id },
        },
      ]);
    });

    it.each(["mine", "saved"] as const)(
      "%s, after I removed my lesson while the save was out: theirs is shown, and is not deleted",
      (choice) => {
        const next = resolve(itemsFrom(view), view, conflicts, choice);
        expect(next.items.lessons).toEqual([l, theirs]);
        expect(changesOf(next.items, next.view)).toEqual([]);
      },
    );

    it("use the saved one: my lesson goes, theirs is shown, and the move goes back", () => {
      const next = resolve(items, withMove, conflicts, "saved");
      expect(next.items.lessons).toEqual(
        expect.arrayContaining([l, origin, theirs]),
      );
      expect(next.items.lessons).toHaveLength(3);
      expect(changesOf(next.items, next.view)).toEqual([]);
    });
  });

  describe("group-deleted: the other device deleted the group of my lesson", () => {
    const mine = lesson(g.id, { localDate: "2027-02-16" });
    const items = itemsFrom(view, { lessons: [l, mine] });
    const conflicts = conflict({
      kind: "lesson",
      id: mine.id,
      reason: "group-deleted",
      current: null,
    });

    it("keep mine: the group is created again as on my screen, with every lesson", () => {
      const next = resolve(items, view, conflicts, "mine");
      expect(changesOf(next.items, next.view)).toEqual([
        { kind: "group", id: g.id, base: null, value: g },
        { kind: "lesson", id: l.id, base: null, value: l },
        { kind: "lesson", id: mine.id, base: null, value: mine },
      ]);
    });

    it("use the saved one: the group and its lessons leave the screen", () => {
      const next = resolve(items, view, conflicts, "saved");
      expect([next.items.groups, next.items.lessons]).toEqual([[], []]);
      expect(changesOf(next.items, next.view)).toEqual([]);
    });
  });

  describe("lessons-changed: the other device added or changed a lesson of the group I delete", () => {
    const added = lesson(g.id, { localDate: "2027-02-23" });
    const confirmed: LessonItem = {
      ...l,
      status: "completed",
      closedAt: "2027-02-02T18:00:00.000Z",
      earned: { priceMinor: 25000, participants: 4, currency: "UAH" },
    };
    const items = itemsFrom(view, { groups: [], lessons: [] });
    const conflicts = conflict({
      kind: "group",
      id: g.id,
      reason: "lessons-changed",
      current: at(g, V1),
      lessons: [at(confirmed, V2), at(added, V2)],
    });

    it("keep mine: the deletion is sent again with every stored lesson at its version", () => {
      const next = resolve(items, view, conflicts, "mine");
      expect(changesOf(next.items, next.view)).toEqual([
        {
          kind: "group",
          id: g.id,
          base: V1,
          deleted: true,
          lessons: [
            { id: l.id, base: V2 },
            { id: added.id, base: V2 },
          ],
        },
      ]);
    });

    it("use the saved one: the group comes back with every stored lesson", () => {
      const next = resolve(items, view, conflicts, "saved");
      expect(next.items.groups).toEqual([g]);
      expect(next.items.lessons).toEqual([confirmed, added]);
      expect(changesOf(next.items, next.view)).toEqual([]);
    });
  });

  describe("day-taken when my lesson was saved and I moved it to the taken day (final review, finding 1)", () => {
    const saved = lesson(g.id, { localDate: "2027-03-02" });
    const theirs = lesson(g.id, { localDate: "2027-03-09" });
    const withSaved = viewWith([g], [l, saved]);
    const moved = { ...saved, localDate: "2027-03-09", startTime: "17:00" };
    const items = itemsFrom(withSaved, { lessons: [l, moved] });
    const conflicts = conflict({
      kind: "lesson",
      id: saved.id,
      reason: "day-taken",
      current: at(theirs, V2),
    });

    it("use the saved one: my lesson goes back to its saved day, theirs is shown, nothing to send", () => {
      const next = resolve(items, withSaved, conflicts, "saved");
      expect(next.items.lessons).toEqual(
        expect.arrayContaining([l, saved, theirs]),
      );
      expect(next.items.lessons).toHaveLength(3);
      expect(changesOf(next.items, next.view)).toEqual([]);
    });

    // Changed on purpose by batch 8.12. Until then their lesson took my values
    // and my stored lesson was deleted, so two paid lessons became one.
    it("keep mine: no lesson is lost: mine goes back to its saved day, theirs keeps the day", () => {
      const next = resolve(items, withSaved, conflicts, "mine");
      expect(next.items.lessons).toEqual([l, saved, theirs]);
      expect(changesOf(next.items, next.view)).toEqual([]);
    });
  });

  describe("8.12 C1 keep mine on a taken day, by what the server holds of my lesson — decision table testing", () => {
    // Invented: Tuesdays that I moved to Thursdays. The phone added one.
    const tuesday = lesson(g.id, {
      localDate: "2027-06-22",
      startTime: "17:00",
      chargedMonth: "2027-06",
    });
    const nextTuesday = lesson(g.id, {
      localDate: "2027-06-29",
      startTime: "17:00",
      chargedMonth: "2027-06",
    });
    const theirs = lesson(g.id, {
      localDate: "2027-06-24",
      startTime: "11:00",
      chargedMonth: "2027-06",
    });
    const taken = (id: string): Conflict => ({
      kind: "lesson",
      id,
      reason: "day-taken",
      current: at(theirs, V2),
    });
    const thursday = { ...tuesday, localDate: "2027-06-24" };
    const nextThursday = { ...nextTuesday, localDate: "2027-07-01" };
    const base = viewWith([g], [tuesday, nextTuesday]);
    const keep = (
      mine: LessonItem[],
      conflicts: Conflict[] = [taken(tuesday.id)],
      from = base,
    ) => {
      const next = resolve(
        itemsFrom(from, { lessons: mine }),
        from,
        conflicts,
        "mine",
      );
      return {
        lessons: next.items.lessons,
        sent: changesOf(next.items, next.view),
      };
    };

    it("saved on another day: it goes back alone, and the rest of the change stays and is sent", () => {
      const { lessons, sent } = keep([thursday, nextThursday]);
      expect(lessons).toEqual([tuesday, nextThursday, theirs]);
      expect(sent).toEqual([
        { kind: "lesson", id: nextTuesday.id, base: V1, value: nextThursday },
      ]);
    });

    it("saved on another day, with a new time: the old day and the old time are back", () => {
      const { lessons } = keep([
        { ...thursday, startTime: "18:30" },
        nextThursday,
      ]);
      expect(lessons[0]).toEqual(tuesday);
    });

    it("its old day has a new lesson of mine: the saved one keeps the day, one lesson for each day", () => {
      const added = lesson(g.id, { localDate: "2027-06-22" });
      const { lessons, sent } = keep([thursday, nextThursday, added]);
      expect(lessons).toEqual([tuesday, nextThursday, theirs]);
      expect(sent.map((change) => change.id)).toEqual([nextTuesday.id]);
    });

    it("its old day has another saved lesson that I moved there: that one goes back too", () => {
      const monday = lesson(g.id, { localDate: "2027-06-21" });
      const from = viewWith([g], [monday, tuesday, nextTuesday]);
      const { lessons, sent } = keep(
        [{ ...monday, localDate: "2027-06-22" }, thursday, nextThursday],
        [taken(tuesday.id)],
        from,
      );
      expect(lessons).toEqual([monday, tuesday, nextThursday, theirs]);
      expect(sent.map((change) => change.id)).toEqual([nextTuesday.id]);
    });

    it("the same, and that one was changed on the phone: it goes back to the phone's version, and overwrites nothing", () => {
      const monday = lesson(g.id, { localDate: "2027-06-21" });
      const changed = { ...monday, startTime: "12:00" };
      const from = viewWith([g], [monday, tuesday, nextTuesday]);
      const { lessons, sent } = keep(
        [{ ...monday, localDate: "2027-06-22" }, thursday, nextThursday],
        [
          taken(tuesday.id),
          {
            kind: "lesson",
            id: monday.id,
            reason: "newer",
            current: at(changed, V2),
          },
        ],
        from,
      );
      expect(lessons).toEqual([changed, tuesday, nextThursday, theirs]);
      expect(sent.map((change) => change.id)).toEqual([nextTuesday.id]);
    });

    it("saved as called off, and I undid that on its own day: it is called off again, and no lesson is lost", () => {
      const waits: LessonItem = {
        ...tuesday,
        localDate: theirs.localDate,
        status: "postponed",
        calledOff: "teacher",
      };
      const undone: LessonItem = { ...waits, status: "planned" };
      delete undone.calledOff;
      const { lessons, sent } = keep(
        [undone],
        [taken(waits.id)],
        viewWith([g], [waits]),
      );
      expect(lessons).toEqual([waits, theirs]);
      expect(sent).toEqual([]);
    });

    it("I took my moved lesson off while the save was out: another change of mine stays", () => {
      const monday = lesson(g.id, { localDate: "2027-06-21" });
      const onTuesday = { ...monday, localDate: "2027-06-22" };
      const { lessons } = keep(
        [onTuesday, nextThursday],
        [taken(tuesday.id)],
        viewWith([g], [monday, tuesday, nextTuesday]),
      );
      expect(lessons).toContainEqual(onTuesday);
      expect(lessons).toContainEqual(nextThursday);
    });

    it("never saved: theirs takes my values and keeps its id, as before", () => {
      const added = { ...lesson(g.id), ...thursday, id: uuid() };
      const { lessons, sent } = keep(
        [tuesday, nextTuesday, added],
        [taken(added.id)],
      );
      const kept = { ...added, id: theirs.id };
      expect(lessons).toEqual([tuesday, nextTuesday, kept]);
      expect(sent).toEqual([
        { kind: "lesson", id: theirs.id, base: V2, value: kept },
      ]);
    });

    describe("the lesson on the taken day is one that I know: the phone moved it there", () => {
      const wednesday = lesson(g.id, {
        localDate: "2027-06-30",
        startTime: "16:00",
        chargedMonth: "2027-06",
      });
      const movedThere = { ...wednesday, localDate: "2027-07-01" };
      const conflict = (id: string): Conflict => ({
        kind: "lesson",
        id,
        reason: "day-taken",
        current: at(movedThere, V2),
      });
      const from = viewWith([g], [nextTuesday, wednesday]);

      it("mine was never saved: my screen stays, so June and July keep their paid lessons", () => {
        const added = lesson(g.id, {
          localDate: "2027-07-01",
          chargedMonth: "2027-07",
        });
        const { lessons, sent } = keep(
          [nextTuesday, wednesday, added],
          [conflict(added.id)],
          from,
        );
        expect(lessons).toEqual([nextTuesday, wednesday, added]);
        expect(sent).toEqual([
          { kind: "lesson", id: wednesday.id, base: V2, value: wednesday },
          { kind: "lesson", id: added.id, base: null, value: added },
        ]);
      });

      it("the phone undid its call-off on that day: my screen stays, and both lessons are paid", () => {
        const waits: LessonItem = {
          ...wednesday,
          status: "postponed",
          calledOff: "teacher",
        };
        const added = lesson(g.id, { localDate: wednesday.localDate });
        const { lessons } = keep(
          [waits, added],
          [
            {
              kind: "lesson",
              id: added.id,
              reason: "day-taken",
              current: at(wednesday, V2),
            },
          ],
          viewWith([g], [waits]),
        );
        expect(lessons).toEqual([waits, added]);
      });

      // The owner approved this result: "Hers stays on its old day".
      it("mine is saved and got that day too: mine is on its old day, and the phone's move stands", () => {
        const { lessons, sent } = keep(
          [nextThursday, wednesday],
          [conflict(nextTuesday.id)],
          from,
        );
        expect(lessons).toEqual([nextTuesday, movedThere]);
        expect(sent).toEqual([]);
      });
    });

    it("never saved, and theirs is on my screen on that day already: theirs takes my values, as before", () => {
      // An answer before this one put their lesson on my screen.
      const added = { ...lesson(g.id), ...thursday, id: uuid() };
      const { lessons, sent } = keep([theirs, added], [taken(added.id)]);
      expect(lessons).toEqual([{ ...added, id: theirs.id }]);
      expect(sent.map((change) => change.id)).toContain(theirs.id);
    });

    /**
     * The other way to a new day: a move makes a new lesson. The design of
     * 2026-12-17 says that theirs takes its values, so one paid lesson is gone.
     */
    it.skip("DEF-099: the new lesson of a move, on a day that the phone took, makes no paid lesson disappear", () => {
      const target = { ...thursday, id: uuid() };
      const moved: LessonItem = {
        ...tuesday,
        status: "moved",
        movedTo: target.id,
        calledOff: "teacher-late",
      };
      const { lessons } = keep([moved, target], [taken(target.id)]);
      expect(chargedLessons(lessons, g.id, "2027-06")).toHaveLength(2);
    });
  });

  it("day-taken, use the saved one: a move that was never saved and points to my lesson becomes planned again (finding 2b)", () => {
    const mine = lesson(g.id, { localDate: "2027-03-16" });
    const source = lesson(g.id, {
      localDate: "2027-03-12",
      status: "moved",
      movedTo: mine.id,
    });
    const theirs = lesson(g.id, { localDate: "2027-03-16" });
    const items = itemsFrom(view, { lessons: [l, source, mine] });
    const next = resolve(
      items,
      view,
      conflict({
        kind: "lesson",
        id: mine.id,
        reason: "day-taken",
        current: at(theirs, V2),
      }),
      "saved",
    );
    expect(changesOf(next.items, next.view)).toEqual([
      {
        kind: "lesson",
        id: source.id,
        base: null,
        value: { ...source, status: "planned", movedTo: null },
      },
    ]);
  });

  describe("deleted on the settings or the template (finding 3)", () => {
    const items = itemsFrom(view, {
      settings: { defaultCurrency: "USD" },
      template: "Mine",
    });
    const conflicts: Conflict[] = [
      { kind: "settings", id: "settings", reason: "deleted", current: null },
      { kind: "template", id: "template", reason: "deleted", current: null },
    ];

    it("keep mine: both are sent again with no base", () => {
      const next = resolve(items, view, conflicts, "mine");
      expect(changesOf(next.items, next.view)).toEqual([
        {
          kind: "settings",
          id: "settings",
          base: null,
          value: { defaultCurrency: "USD" },
        },
        { kind: "template", id: "template", base: null, value: "Mine" },
      ]);
    });

    it("use the saved one: the screen shows the defaults, nothing to send", () => {
      const next = resolve(items, view, conflicts, "saved");
      expect([next.items.settings, next.items.template]).toEqual([
        { defaultCurrency: "UAH" },
        null,
      ]);
      expect(changesOf(next.items, next.view)).toEqual([]);
    });
  });

  it("one choice answers every conflict of one answer", () => {
    const other = group({ position: 1 });
    const two = viewWith([g, other]);
    const items = itemsFrom(two, {
      groups: [
        { ...g, name: "A" },
        { ...other, name: "B" },
      ],
    });
    const next = resolve(
      items,
      two,
      [
        { kind: "group", id: g.id, reason: "newer", current: at(g, V2) },
        {
          kind: "group",
          id: other.id,
          reason: "newer",
          current: at(other, V2),
        },
      ],
      "saved",
    );
    expect(next.items.groups).toEqual([g, other]);
  });
});
