import { describe, expect, it } from "vitest";
import type {
  GroupItem,
  LessonItem,
  Settings,
} from "../../shared/planner/types";
import {
  defaultsRefusal,
  draftOfDefaults,
  settingsOfDraft,
  shownRefusal,
} from "./defaults-draft";
import { draftFromGroup, emptyDraft } from "./group-draft";
import type { GroupDraft } from "./GroupEditor";
import {
  clearedItems,
  itemsOfCsv,
  undoneImport,
  withSavedGroup,
} from "./planner-edits";
import { screenGroupsOf } from "./planner-screen";
import type { PlannerItems } from "./planner-sync";
import { fullSettings } from "./settings";

/**
 * The defaults for new groups (batch 10.2): docs/plan/p10-02-account.md, test
 * conditions C3 to C7, C9 and C10. Every name and price is invented.
 */

const MINE: Settings = {
  defaultCurrency: "PLN",
  defaultPriceMinor: 4550,
  defaultMinutes: 120,
};
/** A document from before batch 10.2. */
const OLD: Settings = { defaultCurrency: "PLN" };

const GID = "00000000-0000-4000-8000-0000000000a1";
const TODAY = "2026-06-15";

let counter = 0;
const newId = (): string => {
  counter += 1;
  return `00000000-0000-4000-8000-${String(counter).padStart(12, "0")}`;
};

const group: GroupItem = {
  id: GID,
  name: "Beginners",
  priceMinor: 25000,
  currency: "UAH",
  participants: 4,
  usualTimes: { "1": "17:00" },
  usualMinutes: 75,
  position: 0,
  months: { "2026-05": 20000, "2026-06": 25000 },
};
const lessonOn = (localDate: string): LessonItem => ({
  id: newId(),
  groupId: GID,
  localDate,
  startTime: "17:00",
  minutes: 75,
  timeZone: "Europe/Warsaw",
  status: "planned",
  movedTo: null,
  chargedMonth: localDate.slice(0, 7),
  stillPaid: false,
  closedAt: null,
  earned: null,
});
const items = (settings: Settings = MINE): PlannerItems => ({
  timeZone: "Europe/Warsaw",
  groups: [group],
  lessons: [lessonOn("2026-05-18"), lessonOn("2026-06-22")],
  settings,
  template: "Pay {{total}}",
});

describe("10.2 C3 what the fields of the defaults refuse — boundary value analysis, 3-value, and equivalence partitioning", () => {
  const typed = { price: "300", currency: "UAH", minutes: "90" };
  const NUMBER = "Type a whole number from 5 to 1440.";

  it.each([
    ["4", `4 is not allowed. ${NUMBER}`],
    ["5", null],
    ["6", null],
    ["1439", null],
    ["1440", null],
    ["1441", `1441 is not allowed. ${NUMBER}`],
    ["", `The length is missing. ${NUMBER}`],
    ["  ", `The length is missing. ${NUMBER}`],
    ["90.5", `90.5 is not allowed. ${NUMBER}`],
    ["-90", `-90 is not allowed. ${NUMBER}`],
    ["an hour", `an hour is not allowed. ${NUMBER}`],
    [" 90 ", null],
  ])("a length of %j", (minutes, text) => {
    expect(defaultsRefusal({ ...typed, minutes })).toEqual({
      price: null,
      minutes: text,
    });
  });

  const PRICES = "Prices are from 0 to 1,000,000 with at most two decimals.";
  const A_NUMBER = "Type a number, for example 250 or 250.50.";
  it.each([
    ["", null],
    ["0", null],
    ["-0.01", PRICES],
    ["19.99", null],
    ["19.999", PRICES],
    ["999999.99", null],
    ["1000000", null],
    ["1000000.01", PRICES],
    ["250,50", "Use a dot for decimals, for example 250.50."],
    ["free", A_NUMBER],
  ])("a price of %j", (price, text) => {
    expect(defaultsRefusal({ ...typed, price })).toEqual({
      price: text,
      minutes: null,
    });
  });

  it("names both fields when both are wrong", () => {
    expect(defaultsRefusal({ ...typed, price: "free", minutes: "4" })).toEqual({
      price: A_NUMBER,
      minutes: `4 is not allowed. ${NUMBER}`,
    });
  });
});

describe("10.2 C4 the fields and the stored settings — equivalence partitioning", () => {
  it("shows what is stored", () => {
    expect(draftOfDefaults(MINE)).toEqual({
      price: "45.5",
      currency: "PLN",
      minutes: "120",
    });
  });

  it("shows 0 and 90 for settings from before the two fields", () => {
    expect(draftOfDefaults(OLD)).toEqual({
      price: "0",
      currency: "PLN",
      minutes: "90",
    });
    expect(fullSettings(OLD)).toEqual({
      defaultCurrency: "PLN",
      defaultPriceMinor: 0,
      defaultMinutes: 90,
    });
  });

  it("keeps a stored 0 and a stored length of 5", () => {
    const low = { ...MINE, defaultPriceMinor: 0, defaultMinutes: 5 };
    expect(fullSettings(low)).toEqual(low);
  });

  it.each([
    ["", 0],
    [" ", 0],
    ["0", 0],
    ["19.99", 1999],
    ["0.29", 29],
    ["1000000", 100_000_000],
  ])("saves the price %j as %i in the smallest unit", (price, minor) => {
    expect(
      settingsOfDraft({ price, currency: "EUR", minutes: " 45 " }),
    ).toEqual({
      defaultCurrency: "EUR",
      defaultPriceMinor: minor,
      defaultMinutes: 45,
    });
  });

  it("gives the same settings back after it showed them", () => {
    expect(settingsOfDraft(draftOfDefaults(MINE))).toEqual(MINE);
  });
});

describe("10.2 C5 a new group takes the defaults, an existing one keeps its values — decision table testing", () => {
  const valuesOf = ({ price, currency, times }: GroupDraft) => [
    price,
    currency,
    times.minutes,
  ];
  const [shown] = screenGroupsOf(items());
  if (shown === undefined) throw new Error("the planner has one group");

  // Rules 1 to 4: the group is new, and each default is changed alone.
  it.each<[string, Settings, string[]]>([
    ["settings with no price and no length", OLD, ["0", "PLN", "90"]],
    [
      "a changed price",
      { ...OLD, defaultPriceMinor: 4550 },
      ["45.5", "PLN", "90"],
    ],
    [
      "a changed currency",
      { ...MINE, defaultCurrency: "EUR" },
      ["45.5", "EUR", "120"],
    ],
    ["a changed length", { ...OLD, defaultMinutes: 120 }, ["0", "PLN", "120"]],
  ])("a new group, %s", (_title, settings, values) => {
    expect(valuesOf(emptyDraft(settings))).toEqual(values);
  });

  // Rules 5 to 8: the group exists.
  it.each<[string, Settings]>([
    ["settings with no price and no length", OLD],
    ["a changed price", { ...OLD, defaultPriceMinor: 4550 }],
    ["a changed currency", { ...MINE, defaultCurrency: "EUR" }],
    ["a changed length", { ...OLD, defaultMinutes: 120 }],
  ])("an existing group, %s", (_title, settings) => {
    expect(valuesOf(draftFromGroup(shown, settings, group, null))).toEqual([
      "250",
      "UAH",
      "75",
    ]);
  });

  it("a new group has the name and the empty fields that it always had", () => {
    const draft = emptyDraft(MINE);
    expect([draft.name, draft.times.participants]).toEqual([
      "Untitled Group",
      "",
    ]);
  });
});

describe("10.2 C6 saving a group changes no default — decision table testing", () => {
  const draftOf = (over: Partial<GroupDraft>): GroupDraft => ({
    name: "Teens",
    price: "300",
    currency: "PLN",
    letters: null,
    times: {
      participants: "",
      minutes: "120",
      times: { "1": "", "2": "", "3": "", "4": "", "5": "", "6": "", "7": "" },
    },
    ...over,
  });
  const NEW = "00000000-0000-4000-8000-0000000000a2";

  it.each([
    ["a new group in the default currency", NEW, "PLN"],
    ["a new group in another currency", NEW, "EUR"],
    ["an existing group, now in the default currency", GID, "PLN"],
    ["an existing group in another currency", GID, "EUR"],
  ])("%s", (_title, id, currency) => {
    const before = items();
    const after = withSavedGroup(
      before,
      { id, draft: draftOf({ currency }) },
      TODAY,
      newId,
    );
    expect(after.settings).toBe(before.settings);
    expect(after.groups.find((item) => item.id === id)?.currency).toBe(
      currency,
    );
  });

  it("adds a new group at the end, with the values of the form and no lessons", () => {
    const before = items();
    const after = withSavedGroup(
      before,
      { id: NEW, draft: draftOf({}) },
      TODAY,
      newId,
    );
    expect(after.groups).toEqual([
      group,
      {
        id: NEW,
        name: "Teens",
        priceMinor: 30000,
        currency: "PLN",
        participants: null,
        usualTimes: {},
        usualMinutes: 120,
        position: 1,
        months: {},
      },
    ]);
    expect(after.lessons).toEqual(before.lessons);
  });

  it.each([
    [NEW, "Untitled Group"],
    [GID, "Untitled"],
  ])("a blank name of %s is %j, as before", (id, name) => {
    const after = withSavedGroup(
      items(),
      { id, draft: draftOf({ name: "  " }) },
      TODAY,
      newId,
    );
    expect(after.groups.find((item) => item.id === id)?.name).toBe(name);
  });

  it("a new price reaches this month and later ones that had the old price, as before", () => {
    const after = withSavedGroup(
      items(),
      { id: GID, draft: draftOf({ price: "300", currency: "UAH" }) },
      TODAY,
      newId,
    );
    expect(after.groups[0]).toMatchObject({
      priceMinor: 30000,
      months: { "2026-05": 20000, "2026-06": 30000 },
    });
  });

  it("an empty price is 0, as before", () => {
    const after = withSavedGroup(
      items(),
      { id: NEW, draft: draftOf({ price: "" }) },
      TODAY,
      newId,
    );
    expect(after.groups[1]?.priceMinor).toBe(0);
  });
});

describe("10.2 C9 a CSV import keeps her defaults — equivalence partitioning", () => {
  const file = [
    {
      name: "From the file",
      price: 19.99,
      currency: "EUR",
      dates: ["2026-06-16"],
      monthlyOverrides: { "2026-06": { price: 21.5, dates: ["2026-06-16"] } },
    },
  ];

  it("keeps the settings, the message text and the time zone, and replaces the rest", () => {
    const before = items();
    const after = itemsOfCsv(before, file, newId);
    expect(after.settings).toBe(before.settings);
    expect([after.template, after.timeZone]).toEqual([
      "Pay {{total}}",
      "Europe/Warsaw",
    ]);
    expect(after.groups).toEqual([
      expect.objectContaining({
        name: "From the file",
        priceMinor: 1999,
        currency: "EUR",
        months: { "2026-06": 2150 },
      }),
    ]);
    expect(after.lessons.map((lesson) => lesson.localDate)).toEqual([
      "2026-06-16",
    ]);
  });

  // A CSV file has no length, and her default is for the groups that she adds.
  it("gives its groups and lessons 90 minutes, also when her default is another number", () => {
    expect(MINE.defaultMinutes).toBe(120);
    const after = itemsOfCsv(items(MINE), file, newId);
    expect(after.groups.map(({ usualMinutes }) => usualMinutes)).toEqual([90]);
    expect(after.lessons.map(({ minutes }) => minutes)).toEqual([90]);
  });

  it("refuses a file that the tables cannot hold, and says that nothing changed", () => {
    const [first] = file;
    if (first === undefined) throw new Error("the file has one group");
    expect(() => itemsOfCsv(items(), [{ ...first, price: -5 }], newId)).toThrow(
      /From the file.*-5.* Nothing has been changed\.$/,
    );
  });
});

describe("10.2 C10 Clear All Data — equivalence partitioning", () => {
  it("empties the planner, puts the defaults and the text back to the start, and keeps the time zone", () => {
    expect(clearedItems({ ...items(), timeZone: "Asia/Tokyo" })).toEqual({
      timeZone: "Asia/Tokyo",
      groups: [],
      lessons: [],
      settings: {
        defaultCurrency: "UAH",
        defaultPriceMinor: 0,
        defaultMinutes: 90,
      },
      template: null,
    });
  });
});

describe("10.2 C23 how long a refusal stays — decision table testing", () => {
  const refused = { price: "1,5", currency: "UAH", minutes: "4" };
  const both = defaultsRefusal(refused);

  it("Nothing was saved yet: no refusal, whatever the fields hold", () => {
    expect(shownRefusal(null, refused)).toEqual({ price: null, minutes: null });
  });

  it("The refused values stand in the fields: both reasons", () => {
    expect(both.price).not.toBeNull();
    expect(both.minutes).not.toBeNull();
    expect(shownRefusal(refused, refused)).toEqual(both);
  });

  it("She types in one field: only the other reason stays", () => {
    expect(shownRefusal(refused, { ...refused, price: "1,55" })).toEqual({
      price: null,
      minutes: both.minutes,
    });
    expect(shownRefusal(refused, { ...refused, minutes: "3" })).toEqual({
      price: both.price,
      minutes: null,
    });
  });

  it("The planner was replaced and the fields show its values: no refusal", () => {
    expect(
      shownRefusal(refused, { price: "0", currency: "UAH", minutes: "90" }),
    ).toEqual({ price: null, minutes: null });
  });
});

describe("10.2 C23 Undo the import — decision table testing", () => {
  const AT = new Date("2026-06-15T12:00:00.000Z");
  const before = items();
  // What the file brought, and what she saved after it.
  const now: PlannerItems = {
    timeZone: before.timeZone,
    groups: [{ ...group, id: newId(), name: "From the file" }],
    lessons: [],
    settings: { ...MINE, defaultPriceMinor: 99900 },
    template: "Saved after the import",
  };

  it("A CSV file: the groups and lessons go back, and what she saved since stays", () => {
    expect(undoneImport(now, before, "csv", AT)).toEqual({
      ...now,
      groups: before.groups,
      lessons: before.lessons,
    });
  });

  it("A backup replaced everything, so everything goes back", () => {
    expect(undoneImport(now, before, "backup", AT)).toEqual(before);
  });

  // The old lessons come back into an account that is in another zone now.
  it("A CSV file, and another time zone since: planned lessons from today on are in it", () => {
    const moved = { ...now, timeZone: "Asia/Tokyo" };
    const after = undoneImport(moved, before, "csv", AT);
    expect(after.timeZone).toBe("Asia/Tokyo");
    expect(
      after.lessons.map(({ localDate, timeZone }) => [localDate, timeZone]),
    ).toEqual([
      ["2026-05-18", "Europe/Warsaw"],
      ["2026-06-22", "Asia/Tokyo"],
    ]);
  });
});
