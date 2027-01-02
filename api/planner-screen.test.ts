import fc from "fast-check";
import { describe, expect, it } from "vitest";

import {
  DEFAULT_TEMPLATE,
  generateMonthlyPaymentMessage,
  paymentMessageOf,
} from "../app/src/message.ts";
import {
  withGroupTimes,
  withLessonTime,
  withTimeZone,
  type GroupTimes,
} from "../app/src/lesson-times.ts";
import {
  screenGroupsOf,
  withScreenGroups,
  type ScreenGroup,
} from "../app/src/planner-screen.ts";
import type { PlannerItems } from "../app/src/planner-sync.ts";
import {
  cascadeDefaultPrice,
  commitSelection,
  overridesOf,
  toggleWeekday,
} from "../app/src/schedule.ts";
import {
  documentDifference,
  fromDocument,
  toDocument,
  withCurrencies,
} from "../shared/planner/convert.ts";
import { applyAction } from "../shared/planner/lesson-life.ts";
import type { Group, LessonItem } from "../shared/planner/types.ts";

import { normal, plannerArb } from "./planner-arbitraries.ts";

/**
 * The screen of the switched-on app (batch 8.6b, test conditions C19 and
 * C20). The store holds the planner's items, with ids; the screens keep the
 * old group shape (`Group`), each with its group's id. `screenGroupsOf` shows
 * the items as groups; `withScreenGroups` takes an edited list back into the
 * items, keeping every id it can.
 *
 * C19, differential testing with today's code as the test oracle: the edit
 * functions of the app (`commitSelection`, `toggleWeekday`,
 * `cascadeDefaultPrice`, a rename, an added and a deleted group) run on the
 * screen; the items made from the result must show exactly the document the
 * edit made, and every payment message must be the same.
 *
 * C20, the conditions DEF-050 to DEF-055 rest on (8.5's independent review):
 * no edit of this batch writes `movedTo` or gives a kept lesson another day.
 * A date that is removed is a lesson that is deleted; a date that is added
 * is a new lesson with a new id.
 */

const ZONE = "Europe/Warsaw";

/** Ids that the tests can read: 1, 2, 3 … as lower-case UUIDs. */
const counter = (start = 0) => {
  let id = start;
  return () => {
    id += 1;
    return `00000000-0000-4000-8000-${String(id).padStart(12, "0")}`;
  };
};

/** The planner right after the move of `data`. */
const movedItems = (data: Group[]): PlannerItems => {
  const { groups, lessons } = fromDocument(
    withCurrencies(data, "UAH"),
    ZONE,
    counter(),
  );
  return {
    timeZone: ZONE,
    groups,
    lessons,
    settings: { defaultCurrency: "UAH" },
    template: null,
  };
};

/** The screen without its ids: what today's code works on. */
const withoutIds = (screen: readonly ScreenGroup[]): Group[] =>
  screen.map((group) => {
    const copy: Partial<ScreenGroup> & Group = { ...group };
    delete copy.id;
    return copy;
  });

/** Every month a group can be asked about: its month rows and its dates. */
const monthsOf = (group: Group): string[] =>
  [
    ...new Set([
      ...Object.keys(group.monthlyOverrides ?? {}),
      ...group.dates.map((date) => date.slice(0, 7)),
    ]),
  ].sort();

const messagesOf = (data: readonly Group[]): string[] =>
  data.flatMap((group) =>
    monthsOf(group).map((month) =>
      generateMonthlyPaymentMessage(
        DEFAULT_TEMPLATE,
        group.monthlyOverrides ?? {},
        month,
        group.currency ?? "UAH",
      ),
    ),
  );

/** One edit as today's app makes it, on a list of groups (ids kept by `...`). */
type Edit = <T extends Group>(groups: T[], newGroup: () => T) => T[];

const two = (n: number) => String(n).padStart(2, "0");

const editArb: fc.Arbitrary<{ title: string; edit: Edit }> = fc.oneof(
  fc
    .record({ at: fc.nat(), name: fc.string({ minLength: 1 }) })
    .map(({ at, name }) => ({
      title: "rename",
      edit: <T extends Group>(groups: T[]) =>
        groups.map((group, index) =>
          index === at % Math.max(groups.length, 1)
            ? { ...group, name }
            : group,
        ),
    })),
  fc
    .record({
      at: fc.nat(),
      price: fc.integer({ min: 0, max: 100_000 }).map((minor) => minor / 100),
      month: fc
        .integer({ min: 2020, max: 2031 })
        .chain((year) =>
          fc
            .integer({ min: 1, max: 12 })
            .map((m) => `${String(year)}-${two(m)}`),
        ),
    })
    .map(({ at, price, month }) => ({
      title: "price with the cascade",
      edit: <T extends Group>(groups: T[]) =>
        groups.map((group, index) =>
          index === at % Math.max(groups.length, 1)
            ? {
                ...group,
                price,
                monthlyOverrides: cascadeDefaultPrice(
                  group.monthlyOverrides ?? {},
                  group.price,
                  price,
                  month,
                ),
              }
            : group,
        ),
    })),
  fc
    .record({
      at: fc.nat(),
      keep: fc.array(fc.boolean(), { minLength: 30, maxLength: 30 }),
      added: fc.uniqueArray(
        fc
          .record({
            year: fc.integer({ min: 2024, max: 2027 }),
            month: fc.integer({ min: 1, max: 12 }),
            day: fc.integer({ min: 1, max: 28 }),
          })
          .map(
            ({ year, month, day }) =>
              `${String(year)}-${two(month)}-${two(day)}`,
          ),
        { maxLength: 6 },
      ),
      repriced: fc.option(
        fc.integer({ min: 0, max: 100_000 }).map((minor) => minor / 100),
        { nil: undefined },
      ),
    })
    .map(({ at, keep, added, repriced }) => ({
      title: "dates chosen in the calendar",
      edit: <T extends Group>(groups: T[]) =>
        groups.map((group, index) => {
          if (index !== at % Math.max(groups.length, 1)) return group;
          const selected = new Set([
            ...group.dates.filter((_date, i) => keep[i % keep.length]),
            ...added,
          ]);
          const overrides = { ...(group.monthlyOverrides ?? {}) };
          const first = added[0];
          if (repriced !== undefined && first !== undefined) {
            overrides[first.slice(0, 7)] = {
              price: repriced,
              dates: overrides[first.slice(0, 7)]?.dates ?? [],
            };
          }
          return { ...group, ...commitSelection(group, selected, overrides) };
        }),
    })),
  fc
    .record({
      at: fc.nat(),
      year: fc.integer({ min: 2024, max: 2027 }),
      month: fc.integer({ min: 0, max: 11 }),
      weekday: fc.integer({ min: 0, max: 6 }),
    })
    .map(({ at, year, month, weekday }) => ({
      title: "a weekday chosen",
      edit: <T extends Group>(groups: T[]) =>
        groups.map((group, index) =>
          index === at % Math.max(groups.length, 1)
            ? {
                ...group,
                ...commitSelection(
                  group,
                  toggleWeekday(new Set(group.dates), year, month, weekday),
                  group.monthlyOverrides ?? {},
                ),
              }
            : group,
        ),
    })),
  fc.nat().map((at) => ({
    title: "a group deleted",
    edit: <T extends Group>(groups: T[]) =>
      groups.filter((_group, index) => index !== at % groups.length),
  })),
  fc.constant({
    title: "a group added",
    edit: <T extends Group>(groups: T[], newGroup: () => T) => [
      ...groups,
      newGroup(),
    ],
  }),
);

describe("C19 the screen shows the items as today's groups — differential testing", () => {
  it("the screen of a moved planner is the moved document, with the groups' ids", () => {
    fc.assert(
      fc.property(plannerArb, (data) => {
        const items = movedItems(data);
        const screen = screenGroupsOf(items);
        expect(normal(withoutIds(screen))).toEqual(
          normal(toDocument(items.groups, items.lessons)),
        );
        expect(screen.map((group) => group.id)).toEqual(
          items.groups.map((group) => group.id),
        );
      }),
    );
  });

  it("taking the unchanged screen back changes no item", () => {
    fc.assert(
      fc.property(plannerArb, (data) => {
        const items = movedItems(data);
        expect(
          withScreenGroups(items, screenGroupsOf(items), counter(9e6)),
        ).toEqual(items);
      }),
    );
  });

  it("after any edit of today's app, the items show the document the edit made, and every message", () => {
    fc.assert(
      fc.property(
        plannerArb,
        fc.array(editArb, { minLength: 1, maxLength: 4 }),
        (data, edits) => {
          let items = movedItems(data);
          const newId = counter(1e6);
          for (const { edit } of edits) {
            const screen = screenGroupsOf(items);
            const expected = edit(withoutIds(screen), () => ({
              name: "Added",
              price: 10,
              currency: "PLN",
              dates: [],
              monthlyOverrides: {},
            }));
            let addedId = "";
            const edited = edit(screen, () => {
              addedId = newId();
              return {
                id: addedId,
                name: "Added",
                price: 10,
                currency: "PLN",
                dates: [],
                monthlyOverrides: {},
              };
            });
            items = withScreenGroups(items, edited, newId);
            const shown = toDocument(items.groups, items.lessons);
            expect(documentDifference(expected, shown)).toBeNull();
            expect(messagesOf(shown)).toEqual(messagesOf(expected));
            expect(normal(withoutIds(screenGroupsOf(items)))).toEqual(
              normal(expected),
            );
          }
        },
      ),
    );
  });
});

describe("C20 no edit writes a move or gives a kept lesson another day — checklist-based testing", () => {
  const lessonsById = (lessons: readonly LessonItem[]) =>
    new Map(lessons.map((lesson) => [lesson.id, lesson]));

  it("a kept lesson keeps every value; a new one is planned, with no time and no move; a group's lessons go with it", () => {
    fc.assert(
      fc.property(
        plannerArb,
        fc.array(editArb, { minLength: 1, maxLength: 4 }),
        (data, edits) => {
          let items = movedItems(data);
          const newId = counter(1e6);
          for (const { edit } of edits) {
            const before = lessonsById(items.lessons);
            const screen = screenGroupsOf(items);
            const next = withScreenGroups(
              items,
              edit(screen, () => ({
                id: newId(),
                name: "Added",
                price: 10,
                currency: "PLN",
                dates: [],
                monthlyOverrides: {},
              })),
              newId,
            );
            const groupIds = new Set(next.groups.map((group) => group.id));
            const days = new Set<string>();
            for (const lesson of next.lessons) {
              expect(lesson.movedTo).toBeNull();
              expect(groupIds.has(lesson.groupId)).toBe(true);
              const day = `${lesson.groupId}/${lesson.localDate}`;
              expect(days.has(day)).toBe(false);
              days.add(day);
              const was = before.get(lesson.id);
              if (was === undefined) {
                expect(lesson).toMatchObject({
                  status: "planned",
                  startTime: null,
                  // The usual length of its group: 90 since batch 8.7.
                  minutes: 90,
                  timeZone: ZONE,
                  chargedMonth: lesson.localDate.slice(0, 7),
                  stillPaid: false,
                  closedAt: null,
                  earned: null,
                });
              } else {
                expect(lesson).toEqual(was);
              }
            }
            items = next;
          }
        },
      ),
    );
  });

  it("a date moved to another day is one lesson deleted and one created, never a new day on a kept id", () => {
    const items = movedItems([
      { name: "A", price: 10, currency: "PLN", dates: ["2026-12-01"] },
    ]);
    const [group] = screenGroupsOf(items);
    if (group === undefined) throw new Error("no group");
    const next = withScreenGroups(
      items,
      [
        {
          ...group,
          ...commitSelection(
            group,
            new Set(["2026-12-02"]),
            group.monthlyOverrides ?? {},
          ),
        },
      ],
      counter(500),
    );
    const [before] = items.lessons;
    const [after] = next.lessons;
    expect(after?.localDate).toBe("2026-12-02");
    expect(after?.id).not.toBe(before?.id);
    expect(next.lessons).toHaveLength(1);
  });
});

describe("C19 two groups with one position — equivalence partitioning", () => {
  // Two devices that add a group at the same time give both the same
  // position (each counts its own list). The screen shows them in the order
  // of their ids, so every read gives the same order (found by the browser
  // test of two devices, batch 8.6b).
  it("are shown in the order of their ids, whatever order they come in", () => {
    const items = movedItems([
      { name: "A", price: 1, currency: "PLN", dates: [] },
      { name: "B", price: 2, currency: "PLN", dates: [] },
    ]);
    const [first, second] = items.groups;
    if (first === undefined || second === undefined) throw new Error("groups");
    const tied = [
      { ...second, position: 0 },
      { ...first, position: 0 },
    ];
    expect(
      screenGroupsOf({ groups: tied, lessons: [] }).map((group) => group.name),
    ).toEqual(["A", "B"]);
    expect(
      screenGroupsOf({ groups: [...tied].reverse(), lessons: [] }).map(
        (group) => group.name,
      ),
    ).toEqual(["A", "B"]);
  });
});

describe("C19 what an edit leaves alone — equivalence partitioning (second cycle)", () => {
  // Final review, finding 4: a deletion renumbered every later group, so a
  // deletion sent changes of groups she did not touch, and met conflicts
  // about them.
  it("deleting a group changes no other group", () => {
    const items = movedItems([
      { name: "A", price: 1, currency: "PLN", dates: [] },
      { name: "B", price: 2, currency: "PLN", dates: [] },
      { name: "C", price: 3, currency: "PLN", dates: [] },
    ]);
    const next = withScreenGroups(
      items,
      screenGroupsOf(items).slice(1),
      counter(700),
    );

    expect(next.groups).toHaveLength(2);
    expect(next.groups[0]).toBe(items.groups[1]);
    expect(next.groups[1]).toBe(items.groups[2]);
  });

  // Final review, finding 5: a Save with nothing changed gave new items, so
  // the save loop took it for an edit and dropped a load.
  it("an unchanged screen gives back the same items", () => {
    fc.assert(
      fc.property(plannerArb, (data) => {
        const items = movedItems(data);
        expect(
          withScreenGroups(items, screenGroupsOf(items), counter(9e6)),
        ).toBe(items);
      }),
    );
  });
});

/**
 * The planner after batch 8.7 was used: participants, usual times and lengths
 * on the groups, and times and lengths on the lessons, as `raw` says.
 */
type Times = {
  participants: number | null;
  usualTime: string;
  usualMinutes: number;
  lessonTime: string | null;
  minutes: number;
};

const clockArb = fc
  .record({
    hour: fc.integer({ min: 0, max: 23 }),
    minute: fc.integer({ min: 0, max: 59 }),
  })
  .map(({ hour, minute }) => `${two(hour)}:${two(minute)}`);

const timesArb: fc.Arbitrary<Times[]> = fc.array(
  fc.record({
    participants: fc.option(fc.integer({ min: 1, max: 500 })),
    usualTime: clockArb,
    usualMinutes: fc.integer({ min: 5, max: 1440 }),
    lessonTime: fc.option(clockArb),
    minutes: fc.integer({ min: 5, max: 1440 }),
  }),
  { minLength: 7, maxLength: 7 },
);

const withTimes = (
  items: PlannerItems,
  raw: readonly Times[],
): PlannerItems => {
  const at = (index: number): Times => {
    const times = raw[index % raw.length];
    if (times === undefined) throw new Error("no times");
    return times;
  };
  return {
    ...items,
    groups: items.groups.map((group, index) => ({
      ...group,
      participants: at(index).participants,
      usualTimes: {
        "1": at(index).usualTime,
        [String((index % 7) + 1)]: at(index + 1).usualTime,
      },
      usualMinutes: at(index).usualMinutes,
    })),
    lessons: items.lessons.map((lesson, index) => ({
      ...lesson,
      startTime: at(index).lessonTime,
      minutes: at(index).minutes,
    })),
  };
};

describe("C18 an edit of the old screens keeps what they do not show — equivalence partitioning", () => {
  // The way back of batch 8.7 is a revert to a build whose screens do not show
  // these values. These tests ran first on that build (`d5f2e2d`), unchanged.
  const afterEdits = (
    check: (was: PlannerItems, now: PlannerItems) => void,
  ) => {
    fc.assert(
      fc.property(
        plannerArb,
        timesArb,
        fc.array(editArb, { minLength: 1, maxLength: 4 }),
        (data, raw, edits) => {
          let items = withTimes(movedItems(data), raw);
          const newId = counter(1e6);
          for (const { edit } of edits) {
            const next = withScreenGroups(
              items,
              edit(screenGroupsOf(items), () => ({
                id: newId(),
                name: "Added",
                price: 10,
                currency: "PLN",
                dates: [],
                monthlyOverrides: {},
              })),
              newId,
            );
            check(items, next);
            items = next;
          }
        },
      ),
    );
  };

  it("a kept group keeps its participants, usual times and usual length", () => {
    afterEdits((was, now) => {
      const before = new Map(was.groups.map((group) => [group.id, group]));
      for (const group of now.groups) {
        const old = before.get(group.id);
        if (old === undefined) continue;
        expect(group.participants).toBe(old.participants);
        expect(group.usualTimes).toEqual(old.usualTimes);
        expect(group.usualMinutes).toBe(old.usualMinutes);
      }
    });
  });

  it("a kept lesson keeps its time and its length", () => {
    afterEdits((was, now) => {
      const before = new Map(was.lessons.map((lesson) => [lesson.id, lesson]));
      for (const lesson of now.lessons) {
        const old = before.get(lesson.id);
        if (old !== undefined) expect(lesson).toEqual(old);
      }
    });
  });
});

/** One group with Monday 17:00 and 75 minutes, its lessons set by hand. */
const mondays = (): PlannerItems => {
  const items = movedItems([
    {
      name: "A",
      price: 10,
      currency: "PLN",
      dates: ["2026-06-15", "2026-06-22"],
      // The month row that a first Done writes, so that a Done with no change
      // changes nothing at all.
      monthlyOverrides: {
        "2026-06": { price: 10, dates: ["2026-06-15", "2026-06-22"] },
      },
    },
  ]);
  return {
    ...items,
    groups: items.groups.map((group) => ({
      ...group,
      usualTimes: { "1": "17:00" },
      usualMinutes: 75,
    })),
    lessons: items.lessons.map((lesson) => ({
      ...lesson,
      startTime: "19:15",
      minutes: 45,
    })),
  };
};

/** Done in the calendar with exactly these dates chosen. */
const calendarDone = (
  items: PlannerItems,
  dates: string[],
  newId: () => string,
): PlannerItems =>
  withScreenGroups(
    items,
    screenGroupsOf(items).map((group) => ({
      ...group,
      ...commitSelection(group, new Set(dates), group.monthlyOverrides ?? {}),
    })),
    newId,
  );

const lessonOn = (items: PlannerItems, date: string) =>
  items.lessons.find((lesson) => lesson.localDate === date);

describe("8.7 C4 a date added in the calendar — decision table testing", () => {
  it.each([
    ["a weekday with a usual time", "2026-06-29", "17:00"],
    ["a weekday with no usual time", "2026-06-30", null],
    ["a date in the past", "2020-06-01", "17:00"],
  ])(
    "%s (%s) starts at %s and has the group's length",
    (_title, date, time) => {
      const next = calendarDone(
        mondays(),
        ["2026-06-15", "2026-06-22", date],
        counter(500),
      );
      expect(lessonOn(next, date)).toMatchObject({
        startTime: time,
        minutes: 75,
        status: "planned",
        movedTo: null,
      });
    },
  );
});

describe("8.7 C5 a date removed and added again — state transition testing", () => {
  const BOTH = ["2026-06-15", "2026-06-22"];

  it("in two Dones it is a new lesson with the usual time, and the time set by hand is lost", () => {
    const items = mondays();
    const newId = counter(500);
    const without = calendarDone(items, ["2026-06-15"], newId);
    expect(lessonOn(without, "2026-06-22")).toBeUndefined();

    const again = lessonOn(calendarDone(without, BOTH, newId), "2026-06-22");
    expect(again?.id).not.toBe(lessonOn(items, "2026-06-22")?.id);
    expect(again).toMatchObject({ startTime: "17:00", minutes: 75 });
  });

  it("before Done it changes nothing", () => {
    const items = mondays();
    expect(calendarDone(items, [...BOTH].reverse(), counter(500))).toBe(items);
  });
});

/** The actions of batch 8.7 that change lessons, on a random planner. */
const groupTimesOf = (
  items: PlannerItems,
  raw: readonly Times[],
): GroupTimes[] => withTimes(items, raw).groups;

const actionArb: fc.Arbitrary<{
  title: string;
  act: (items: PlannerItems, newId: () => string) => PlannerItems;
}> = fc.oneof(
  editArb.map(({ title, edit }) => ({
    title: `calendar or group form: ${title}`,
    act: (items: PlannerItems, newId: () => string) =>
      withScreenGroups(
        items,
        edit(screenGroupsOf(items), () => ({
          id: newId(),
          name: "Added",
          price: 10,
          currency: "PLN",
          dates: [],
          monthlyOverrides: {},
        })),
        newId,
      ),
  })),
  timesArb.map((raw) => ({
    title: "the setup form, all groups",
    act: (items: PlannerItems) =>
      withGroupTimes(items, groupTimesOf(items, raw), "2025-06-15"),
  })),
  timesArb.map((raw) => ({
    title: "the group form, one group",
    act: (items: PlannerItems) =>
      withGroupTimes(items, groupTimesOf(items, raw).slice(0, 1), "2025-06-15"),
  })),
  fc
    .record({ at: fc.nat(), time: fc.option(clockArb) })
    .map(({ at, time }) => ({
      title: "one lesson",
      act: (items: PlannerItems) =>
        withLessonTime(
          items,
          items.lessons[at % Math.max(items.lessons.length, 1)]?.id ?? "",
          time,
        ),
    })),
  fc
    .constantFrom("UTC", "Asia/Tokyo", "America/Los_Angeles", ZONE)
    .map((zone) => ({
      title: `the time zone ${zone}`,
      act: (items: PlannerItems) =>
        withTimeZone(items, zone, new Date("2025-06-15T21:30:00.000Z")),
    })),
);

describe("8.7 C9 what an action may change on a kept lesson — checklist-based testing, on random planners", () => {
  it("only the start time, the length and the zone; never the day, the move, the status or the month", () => {
    const seen = new Set<string>();
    fc.assert(
      fc.property(
        plannerArb,
        timesArb,
        fc.array(actionArb, { minLength: 1, maxLength: 5 }),
        (data, raw, actions) => {
          let items = withTimes(movedItems(data), raw);
          const newId = counter(1e6);
          for (const { title, act } of actions) {
            seen.add(title.split(":")[0] ?? "");
            const before = new Map(items.lessons.map((l) => [l.id, l]));
            const next = act(items, newId);
            const days = new Set<string>();
            for (const lesson of next.lessons) {
              const day = `${lesson.groupId}/${lesson.localDate}`;
              expect(days.has(day), title).toBe(false);
              days.add(day);
              expect(lesson.movedTo, title).toBeNull();
              const was = before.get(lesson.id);
              if (was === undefined) continue;
              // Everything but the three fields is equal: the day, the move,
              // the status and the charged month with it.
              expect(
                {
                  ...lesson,
                  startTime: was.startTime,
                  minutes: was.minutes,
                  timeZone: was.timeZone,
                },
                title,
              ).toEqual(was);
            }
            items = next;
          }
        },
      ),
      { numRuns: 300, seed: 87 },
    );
    // Every kind of action ran, so no kind is green because it never came up.
    expect(
      [...seen].filter((title) => title.startsWith("the time zone")),
    ).toHaveLength(4);
    expect(seen).toContain("the setup form, all groups");
    expect(seen).toContain("the group form, one group");
    expect(seen).toContain("one lesson");
    expect(seen).toContain("calendar or group form");
  });
});

describe("8.7 C10 the new values change no payment message — metamorphic testing, on random planners", () => {
  const messages = (items: PlannerItems): string[] =>
    messagesOf(withoutIds(screenGroupsOf(items)));

  it("not the participants, the usual times and the lengths", () => {
    fc.assert(
      fc.property(plannerArb, timesArb, (data, raw) => {
        const items = movedItems(data);
        const next = withGroupTimes(
          items,
          groupTimesOf(items, raw),
          "2025-06-15",
        );
        expect(messages(next)).toEqual(messages(items));
      }),
    );
  });

  it("not the start time of one lesson", () => {
    fc.assert(
      fc.property(
        plannerArb,
        fc.nat(),
        fc.option(clockArb),
        (data, at, time) => {
          const items = movedItems(data);
          const id =
            items.lessons[at % Math.max(items.lessons.length, 1)]?.id ?? "";
          expect(messages(withLessonTime(items, id, time))).toEqual(
            messages(items),
          );
        },
      ),
    );
  });

  it("not the time zone", () => {
    fc.assert(
      fc.property(plannerArb, (data) => {
        const items = movedItems(data);
        const next = withTimeZone(
          items,
          "Asia/Tokyo",
          new Date("2025-06-15T21:30:00.000Z"),
        );
        expect(messages(next)).toEqual(messages(items));
      }),
    );
  });
});

describe("8.7 C22 the length of a new group — equivalence partitioning", () => {
  // Decided by the owner on 2026-12-31: "Default is 90 min".
  it("a group added on the screen starts with 90 minutes, and so do its lessons", () => {
    const next = withScreenGroups(
      movedItems([]),
      [
        {
          id: "aaaaaaaa-0000-4000-8000-aaaaaaaaaaa9",
          name: "Added",
          price: 10,
          currency: "PLN",
          dates: ["2026-06-15"],
          monthlyOverrides: {},
        },
      ],
      counter(500),
    );
    expect(next.groups[0]?.usualMinutes).toBe(90);
    expect(next.lessons[0]?.minutes).toBe(90);
  });
});

describe("Done in Lesson dates and a month whose lessons stand on no day — scenario-based testing", () => {
  // The review of the calendar designs, 2027-01-02. June has a price of its
  // own, and its only lesson was called off and waits for a day.
  it.skip("DEF-119: Done without a change keeps the price of a month that is still charged", () => {
    const planned = movedItems([
      {
        name: "Beginners A",
        price: 300,
        currency: "UAH",
        dates: ["2027-06-29"],
        monthlyOverrides: { "2027-06": { price: 250, dates: ["2027-06-29"] } },
      },
    ]);
    const calledOff = applyAction(
      planned,
      planned.lessons[0]?.id ?? "",
      { type: "callOff", who: "teacher", late: false, newDay: null },
      new Date("2027-06-10T10:00:00.000Z"),
    );
    if (!calledOff.ok) throw new Error(calledOff.reason);
    const before = { ...planned, lessons: calledOff.lessons };
    const after = withScreenGroups(
      before,
      screenGroupsOf(before).map((group) => ({
        ...group,
        ...commitSelection(group, new Set(group.dates), overridesOf(group)),
      })),
      counter(500),
    );
    const juneOf = (items: PlannerItems) =>
      items.groups.map((group) =>
        paymentMessageOf("{{total}}", group, items.lessons, "2027-06"),
      );
    expect(juneOf(after)).toEqual(juneOf(before));
  });
});
