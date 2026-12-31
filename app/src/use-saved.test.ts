import { describe, expect, it } from "vitest";

import type { Conflict } from "../../shared/planner/changes.ts";
import type {
  GroupItem,
  LessonItem,
  Versioned,
} from "../../shared/planner/types";
import { withGroupTimes, withLessonTime, withTimeZone } from "./lesson-times";
import {
  changesOf,
  itemsOf,
  resolve,
  type PlannerItems,
  type SavedView,
} from "./planner-sync";

/**
 * "Use the saved version" on a whole unit (batch 8.8a, C2): DEF-052 to
 * DEF-055, DEF-071 and DEF-078. The rules are on
 * docs/plan/p8-08a-lesson-rules.md. Each test gives the whole screen that must
 * be left, and what is still to send.
 *
 * The same situations run against the real server in
 * `api/planner-sync.test.ts`.
 */

let counter = 0;
const uuid = (): string => {
  counter += 1;
  return `00000000-0000-4000-8000-${String(counter).padStart(12, "0")}`;
};

const V1 = "2026-12-31T10:00:00.000Z";
const V2 = "2026-12-31T11:00:00.000Z";
const at = <T>(value: T, updatedAt = V1): Versioned<T> => ({
  value,
  updatedAt,
});

const group = (overrides: Partial<GroupItem> = {}): GroupItem => ({
  id: uuid(),
  name: "Group A",
  priceMinor: 50000,
  currency: "UAH",
  participants: 4,
  usualTimes: {},
  usualMinutes: 90,
  position: 0,
  months: {},
  ...overrides,
});

const g = group();

const lesson = (overrides: Partial<LessonItem> = {}): LessonItem => ({
  id: uuid(),
  groupId: g.id,
  localDate: "2027-02-01",
  startTime: null,
  minutes: 90,
  timeZone: "Europe/Warsaw",
  status: "planned",
  movedTo: null,
  chargedMonth: "2027-02",
  stillPaid: false,
  closedAt: null,
  earned: null,
  ...overrides,
});

const movedTo = (from: LessonItem, to: LessonItem): LessonItem => ({
  ...from,
  status: "moved",
  movedTo: to.id,
});

const viewWith = (
  lessons: LessonItem[],
  groups: GroupItem[] = [g],
): SavedView => ({
  replacedRevision: 0,
  timeZone: at("Europe/Warsaw"),
  groups: groups.map((item) => at(item)),
  lessons: lessons.map((item) => at(item)),
  settings: at({ defaultCurrency: "UAH" }),
  template: at("Hello"),
});

const aboutLesson = (
  id: string,
  reason: "newer" | "deleted" | "day-taken",
  current: LessonItem | null,
): Conflict => ({
  kind: "lesson",
  id,
  reason,
  current: current === null ? null : at(current, V2),
});

/** The screen and what is left to send after "Use the saved version". */
const afterSaved = (
  saved: LessonItem[],
  mine: LessonItem[],
  conflicts: Conflict[],
) => {
  const view = viewWith(saved);
  const items: PlannerItems = { ...itemsOf(view), lessons: mine };
  const next = resolve(items, view, conflicts, "saved");
  const byId = (a: LessonItem, b: LessonItem) => (a.id < b.id ? -1 : 1);
  return {
    screen: [...next.items.lessons].sort(byId),
    toSend: changesOf(next.items, next.view).map((change) => change.id),
  };
};

const sorted = (...lessons: LessonItem[]): LessonItem[] =>
  lessons.sort((a, b) => (a.id < b.id ? -1 : 1));

describe("C2 use the saved version on one half of a move — decision table testing", () => {
  // The three days of these tests: the old day, the new day, another day.
  const a = lesson({ localDate: "2027-02-01" });
  const m = lesson({ localDate: "2027-02-10" });
  const holder = lesson({ localDate: "2027-02-10" });

  describe("I moved a lesson, and the move is dropped", () => {
    it("the old lesson was changed elsewhere: it shows theirs, and my new lesson goes (DEF-078)", () => {
      const theirs = { ...a, startTime: "18:00" };
      expect(
        afterSaved(
          [a],
          [movedTo(a, m), m],
          [aboutLesson(a.id, "newer", theirs)],
        ),
      ).toEqual({ screen: [theirs], toSend: [] });
    });

    it("the old lesson was moved elsewhere too: my new lesson goes, theirs comes with the next load (DEF-078)", () => {
      const theirs = movedTo(a, lesson({ localDate: "2027-02-11" }));
      expect(
        afterSaved(
          [a],
          [movedTo(a, m), m],
          [aboutLesson(a.id, "newer", theirs)],
        ),
      ).toEqual({ screen: [theirs], toSend: [] });
    });

    it("I had moved the new lesson again: both new lessons go (DEF-078)", () => {
      const n = lesson({ localDate: "2027-02-12" });
      const theirs = { ...a, startTime: "18:00" };
      expect(
        afterSaved(
          [a],
          [movedTo(a, m), movedTo(m, n), n],
          [aboutLesson(a.id, "newer", theirs)],
        ),
      ).toEqual({ screen: [theirs], toSend: [] });
    });

    it("the old lesson was deleted elsewhere: both lessons go (DEF-078)", () => {
      expect(
        afterSaved(
          [a],
          [movedTo(a, m), m],
          [aboutLesson(a.id, "deleted", null)],
        ),
      ).toEqual({ screen: [], toSend: [] });
    });

    it("the new day was taken elsewhere: the old lesson is back, theirs is shown", () => {
      expect(
        afterSaved(
          [a],
          [movedTo(a, m), m],
          [aboutLesson(m.id, "day-taken", holder)],
        ),
      ).toEqual({ screen: sorted(a, holder), toSend: [] });
    });

    it("the new day was taken, and I had added a lesson on the old day: the saved lesson keeps its day (DEF-053)", () => {
      const p = lesson({ localDate: a.localDate });
      expect(
        afterSaved(
          [a],
          [movedTo(a, m), m, p],
          [aboutLesson(m.id, "day-taken", holder)],
        ),
      ).toEqual({ screen: sorted(a, holder), toSend: [] });
    });

    it("the old lesson was never saved, and its day has a new lesson: only that one stays (DEF-053)", () => {
      const p = lesson({ localDate: a.localDate });
      expect(
        afterSaved(
          [],
          [movedTo(a, m), m, p],
          [aboutLesson(m.id, "day-taken", holder)],
        ),
      ).toEqual({ screen: sorted(p, holder), toSend: [p.id] });
    });

    it("a saved lesson that I moved to was deleted elsewhere: the old lesson is planned again (DEF-055)", () => {
      expect(
        afterSaved(
          [a, m],
          [movedTo(a, m), { ...m, startTime: "17:00" }],
          [aboutLesson(m.id, "deleted", null)],
        ),
      ).toEqual({ screen: [a], toSend: [] });
    });

    it("the same with an old lesson that was never saved: it is planned, and is sent (DEF-055)", () => {
      expect(
        afterSaved(
          [m],
          [movedTo(a, m), { ...m, startTime: "17:00" }],
          [aboutLesson(m.id, "deleted", null)],
        ),
      ).toEqual({ screen: [a], toSend: [a.id] });
    });
  });

  describe("I undid a saved move, and the undo is dropped", () => {
    const moved = movedTo(a, m);

    it("the old day was taken elsewhere: both halves of the move are back (DEF-052)", () => {
      const onOldDay = lesson({ localDate: a.localDate });
      expect(
        afterSaved([moved, m], [a], [aboutLesson(a.id, "day-taken", onOldDay)]),
      ).toEqual({ screen: sorted(moved, m, onOldDay), toSend: [] });
    });

    it("the same, and I had moved a new lesson to the new one: the new lesson is planned again (DEF-052)", () => {
      const b = lesson({ localDate: "2027-02-05" });
      const onOldDay = lesson({ localDate: a.localDate });
      expect(
        afterSaved(
          [moved, m],
          [a, m, movedTo(b, m)],
          [aboutLesson(a.id, "day-taken", onOldDay)],
        ),
      ).toEqual({ screen: sorted(moved, m, b, onOldDay), toSend: [b.id] });
    });

    it("the new lesson was changed elsewhere: both halves are back, so one lesson is not two (DEF-078)", () => {
      const theirs = { ...m, startTime: "18:00" };
      expect(
        afterSaved([moved, m], [a], [aboutLesson(m.id, "newer", theirs)]),
      ).toEqual({ screen: sorted(moved, theirs), toSend: [] });
    });

    it("the same, and I had added a lesson on the new day: the saved one keeps the day (DEF-053)", () => {
      const p = lesson({ localDate: m.localDate });
      const theirs = { ...m, startTime: "18:00" };
      expect(
        afterSaved([moved, m], [a, p], [aboutLesson(m.id, "newer", theirs)]),
      ).toEqual({ screen: sorted(moved, theirs), toSend: [] });
    });
  });

  describe("I took a date off and put it on again, as the calendar can do today", () => {
    it("the old lesson was changed elsewhere: it keeps the day, and my new lesson goes, with no second question (DEF-053)", () => {
      const again = lesson({ localDate: a.localDate });
      const theirs = { ...a, startTime: "18:00" };
      expect(
        afterSaved([a], [again], [aboutLesson(a.id, "newer", theirs)]),
      ).toEqual({ screen: [theirs], toSend: [] });
    });
  });

  describe("what the dropped change does not touch", () => {
    it("another unsaved move and another unsaved time stay, and are sent", () => {
      const other = lesson({ localDate: "2027-02-20" });
      const target = lesson({ localDate: "2027-02-21" });
      const timed = lesson({ localDate: "2027-02-25" });
      const mine = [
        movedTo(a, m),
        m,
        movedTo(other, target),
        target,
        { ...timed, startTime: "17:00" },
      ];
      const next = afterSaved([a, other, timed], mine, [
        aboutLesson(m.id, "day-taken", holder),
      ]);
      expect(next.screen).toEqual(sorted(a, holder, ...mine.slice(2)));
      expect(next.toSend.sort()).toEqual(
        [other.id, target.id, timed.id].sort(),
      );
    });

    it("a lesson of another group on the same day stays", () => {
      const elsewhere = lesson({ localDate: a.localDate, groupId: uuid() });
      const next = afterSaved(
        [a],
        [movedTo(a, m), m, elsewhere],
        [aboutLesson(m.id, "day-taken", holder)],
      );
      expect(next.screen).toEqual(sorted(a, holder, elsewhere));
    });
  });
});

describe("C2 two answers in a row: keep mine, then use the saved version — scenario-based testing", () => {
  // I moved A to a new lesson M. The other device had added H on that day.
  const a = lesson({ localDate: "2027-02-01", startTime: "17:00" });
  const m = lesson({ localDate: "2027-03-01", startTime: "17:00" });
  const h = lesson({
    localDate: "2027-03-01",
    startTime: "11:00",
    chargedMonth: "2027-03",
  });
  const view = viewWith([a]);
  const kept = resolve(
    { ...itemsOf(view), lessons: [movedTo(a, m), m] },
    view,
    [aboutLesson(m.id, "day-taken", h)],
    "mine",
  );
  const theirs = { ...a, startTime: "18:00" };

  it("first, the lesson of the other device takes my values (the design)", () => {
    expect(kept.items.lessons).toEqual([movedTo(a, h), { ...m, id: h.id }]);
  });

  it("then the old lesson was changed elsewhere: it is planned, and the other one is theirs again, so one lesson is not two (DEF-078)", () => {
    const next = resolve(
      kept.items,
      kept.view,
      [aboutLesson(a.id, "newer", theirs)],
      "saved",
    );
    expect(next.items.lessons).toEqual([theirs, h]);
    expect(changesOf(next.items, next.view)).toEqual([]);
  });

  it("the same after I had moved the kept lesson on: all my new lessons go (DEF-078)", () => {
    const n = lesson({ localDate: "2027-03-08", chargedMonth: "2027-02" });
    const next = resolve(
      {
        ...kept.items,
        lessons: [movedTo(a, h), movedTo({ ...m, id: h.id }, n), n],
      },
      kept.view,
      [aboutLesson(a.id, "newer", theirs)],
      "saved",
    );
    expect(next.items.lessons).toEqual([theirs, h]);
    expect(changesOf(next.items, next.view)).toEqual([]);
  });
});

describe("C2 use the saved version on a group whose usual values I changed — decision table testing", () => {
  // Mondays from the day the change is made on.
  const monday = "2027-01-04";
  const TODAY = "2027-01-01";
  const was = group({ usualTimes: { "1": "17:00" }, usualMinutes: 60 });
  const inGroup = (overrides: Partial<LessonItem> = {}) =>
    lesson({
      groupId: was.id,
      localDate: monday,
      chargedMonth: "2027-01",
      startTime: "17:00",
      minutes: 60,
      ...overrides,
    });
  const theirs: GroupItem = { ...was, name: "Renamed" };
  const conflictOn = (current: GroupItem): Conflict[] => [
    { kind: "group", id: was.id, reason: "newer", current: at(current, V2) },
  ];
  const changed = (
    view: SavedView,
    times: Partial<GroupItem> = {
      usualTimes: { "1": "18:00" },
      usualMinutes: 90,
    },
  ) => withGroupTimes(itemsOf(view), [{ ...was, ...times }], TODAY);

  it("a time and a length that followed go back (DEF-071)", () => {
    const l = inGroup();
    const view = viewWith([l], [was]);
    const mine = changed(view);
    expect(mine.lessons[0]).toMatchObject({ startTime: "18:00", minutes: 90 });
    const next = resolve(mine, view, conflictOn(theirs), "saved");
    expect(next.items.lessons).toEqual([l]);
    expect(changesOf(next.items, next.view)).toEqual([]);
  });

  it("a lesson that had no time has none again (DEF-071)", () => {
    const l = inGroup({ startTime: null });
    const view = viewWith([l], [was]);
    const mine = changed(view);
    expect(mine.lessons[0]?.startTime).toBe("18:00");
    const next = resolve(mine, view, conflictOn(theirs), "saved");
    expect(next.items.lessons).toEqual([l]);
  });

  it("a time that she set by hand stays and is sent; the length that followed goes back", () => {
    const l = inGroup();
    const view = viewWith([l], [was]);
    const mine = withLessonTime(changed(view), l.id, "19:30");
    const next = resolve(mine, view, conflictOn(theirs), "saved");
    const kept = { ...l, startTime: "19:30" };
    expect(next.items.lessons).toEqual([kept]);
    expect(changesOf(next.items, next.view)).toEqual([
      { kind: "lesson", id: l.id, base: V1, value: kept },
    ]);
  });

  it("a hand-set time that equals an unchanged usual time stays", () => {
    const l = inGroup({ startTime: "16:00" });
    const view = viewWith([l], [was]);
    // Only the length of the group changes; 17:00 was its usual time before.
    const mine = withLessonTime(
      changed(view, { usualMinutes: 90 }),
      l.id,
      "17:00",
    );
    const next = resolve(mine, view, conflictOn(theirs), "saved");
    expect(next.items.lessons).toEqual([{ ...l, startTime: "17:00" }]);
  });

  it("a lesson that was never saved takes the usual values of the saved group (DEF-071)", () => {
    const view = viewWith([], [was]);
    const added = inGroup({ startTime: "18:00", minutes: 90 });
    const mine = { ...changed(view), lessons: [added] };
    const current = { ...was, usualTimes: { "1": "16:00" }, usualMinutes: 45 };
    const next = resolve(mine, view, conflictOn(current), "saved");
    expect(next.items.lessons).toEqual([
      { ...added, startTime: "16:00", minutes: 45 },
    ]);
  });

  it("the same when I only renamed the group: the usual values were changed elsewhere", () => {
    const l = inGroup();
    const view = viewWith([l], [was]);
    const added = inGroup({ localDate: "2027-01-11" });
    const items = itemsOf(view);
    const mine = {
      ...items,
      groups: [{ ...was, name: "My name" }],
      lessons: [...items.lessons, added],
    };
    const current = { ...was, usualTimes: { "1": "16:00" }, usualMinutes: 45 };
    const next = resolve(mine, view, conflictOn(current), "saved");
    expect(next.items.groups).toEqual([current]);
    expect(next.items.lessons).toEqual([
      l,
      { ...added, startTime: "16:00", minutes: 45 },
    ]);
  });

  it("a lesson that was never saved keeps a time she set by hand", () => {
    const view = viewWith([], [was]);
    const added = inGroup({ startTime: "19:30", minutes: 90 });
    const mine = { ...changed(view), lessons: [added] };
    const next = resolve(mine, view, conflictOn(theirs), "saved");
    expect(next.items.lessons).toEqual([
      { ...added, startTime: "19:30", minutes: 60 },
    ]);
  });

  it("the lessons of another group stay as they are", () => {
    const l = inGroup();
    const other = lesson({ localDate: monday, startTime: "17:00" });
    const view = viewWith([l, other], [was, g]);
    const mine = withLessonTime(changed(view), other.id, "18:00");
    const next = resolve(mine, view, conflictOn(theirs), "saved");
    expect(next.items.lessons).toEqual([l, { ...other, startTime: "18:00" }]);
  });

  it("keep mine: the group and the lessons that followed stay and are sent", () => {
    const l = inGroup();
    const view = viewWith([l], [was]);
    const mine = changed(view);
    const next = resolve(mine, view, conflictOn(theirs), "mine");
    expect(next.items).toEqual(mine);
    expect(changesOf(next.items, next.view).map((change) => change.id)).toEqual(
      [was.id, l.id],
    );
  });

  it("a new lesson takes the saved time zone, a saved one goes back to its own (DEF-071)", () => {
    const l = inGroup();
    const past = inGroup({ localDate: "2026-12-07", timeZone: "Europe/Kyiv" });
    const view = viewWith([l, past], [was]);
    const moved = withTimeZone(
      itemsOf(view),
      "Asia/Tokyo",
      new Date("2027-01-01T10:00:00.000Z"),
    );
    const added = inGroup({ localDate: "2027-01-11", timeZone: "Asia/Tokyo" });
    const mine = { ...moved, lessons: [...moved.lessons, added] };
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
    expect(next.items.lessons).toEqual([
      l,
      past,
      { ...added, timeZone: "Europe/Lisbon" },
    ]);
  });
});
