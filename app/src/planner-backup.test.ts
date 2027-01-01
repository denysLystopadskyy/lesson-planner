import { describe, expect, it, vi } from "vitest";

import { toDocument } from "../../shared/planner/convert.ts";
import type { Group, GroupItem, LessonItem } from "../../shared/planner/types";
import {
  BACKUP_FORMAT,
  createBackup,
  serializeBackup,
  type BackupData,
} from "./backup";
import {
  createPlannerBackup,
  parsePlannerBackup,
  PLANNER_BACKUP_VERSION,
  serializePlannerBackup,
} from "./planner-backup";
import type { PlannerItems } from "./planner-sync";
import { fullSettings } from "./settings";

/**
 * Backup files of version 2, and of version 1 through the conversion of the
 * move (batch 8.5), test condition C10. Component tests on text, as the file
 * arrives from the file picker.
 */

let counter = 0;
const newId = (): string => {
  counter += 1;
  return `00000000-0000-4000-8000-${String(counter).padStart(12, "0")}`;
};

const ACCOUNT = { timeZone: "Europe/Warsaw", newId };
const EXPORTED_AT = new Date("2026-12-19T12:00:00.000Z");
const ORIGIN = "https://lesson-planner.example.test";

const GROUP: GroupItem = {
  id: "00000000-0000-4000-8000-0000000000a1",
  name: "Tuesday Group",
  priceMinor: 25000,
  currency: "UAH",
  participants: 4,
  usualTimes: { "2": "17:00" },
  usualMinutes: 60,
  position: 0,
  months: { "2027-01": 30000 },
};
const LESSON: LessonItem = {
  id: "00000000-0000-4000-8000-0000000000b1",
  groupId: GROUP.id,
  localDate: "2027-01-12",
  startTime: "17:00",
  minutes: 60,
  timeZone: "Europe/Warsaw",
  status: "completed",
  movedTo: null,
  chargedMonth: "2027-01",
  stillPaid: false,
  closedAt: "2027-01-12T18:00:00.000Z",
  earned: { priceMinor: 30000, participants: 4, currency: "UAH" },
};
const ITEMS: PlannerItems = {
  timeZone: "Europe/Warsaw",
  groups: [GROUP],
  lessons: [LESSON],
  settings: {
    defaultCurrency: "UAH",
    defaultPriceMinor: 30000,
    defaultMinutes: 120,
  },
  template: "Pay {{total}} for {{lessons}} lessons in {{month}}.",
};

const fileOf = (items: PlannerItems = ITEMS): string =>
  serializePlannerBackup(createPlannerBackup(items, EXPORTED_AT, ORIGIN));

/** A file of version 1, as the app writes it today. */
const oldFileOf = (data: BackupData): string =>
  serializeBackup(createBackup(data, EXPORTED_AT, ORIGIN));

const OLD_GROUP: Group = {
  name: "Old Group",
  price: 19.99,
  dates: ["2026-09-08", "2026-09-01", "2026-10-06"],
  monthlyOverrides: {
    "2026-10": { price: 21.5, dates: ["2026-10-06"] },
  },
};

describe("C10 backup files of version 2 and version 1 — equivalence partitioning", () => {
  it("version 2 holds every part of the planner and gives it back unchanged", () => {
    const text = fileOf();
    const parsed = JSON.parse(text) as Record<string, unknown>;
    expect([parsed["format"], parsed["schemaVersion"]]).toEqual([
      BACKUP_FORMAT,
      PLANNER_BACKUP_VERSION,
    ]);
    expect(parsed["counts"]).toEqual({
      groups: 1,
      lessons: 1,
      months: 1,
      templateChars: ITEMS.template?.length,
    });
    expect(parsePlannerBackup(text, ACCOUNT)).toEqual(ITEMS);
  });

  it("version 2 keeps an absent template as null, not as text", () => {
    const items = { ...ITEMS, template: null };
    expect(parsePlannerBackup(fileOf(items), ACCOUNT).template).toBeNull();
  });

  it("version 1 is converted as the move does: planned lessons with no time, prices in minor units", () => {
    const items = parsePlannerBackup(
      oldFileOf({
        groupLessonPlannerData: [OLD_GROUP],
        groupLessonPlannerSettings: { defaultCurrency: "PLN" },
        paymentTemplate: null,
      }),
      ACCOUNT,
    );
    expect(items.timeZone).toBe("Europe/Warsaw");
    expect(items.settings).toEqual({ defaultCurrency: "PLN" });
    expect(items.template).toBeNull();
    expect(items.groups).toEqual([
      expect.objectContaining({
        name: "Old Group",
        priceMinor: 1999,
        // A group with no currency takes the file's default (DEF-003).
        currency: "PLN",
        months: { "2026-10": 2150 },
      }),
    ]);
    expect(
      items.lessons.map((item) => [
        item.localDate,
        item.status,
        item.startTime,
      ]),
    ).toEqual([
      ["2026-09-01", "planned", null],
      ["2026-09-08", "planned", null],
      ["2026-10-06", "planned", null],
    ]);
  });

  it("version 1 round trip: the old document made from the result is the file's document", () => {
    const items = parsePlannerBackup(
      oldFileOf({
        groupLessonPlannerData: [{ ...OLD_GROUP, currency: "UAH" }],
        groupLessonPlannerSettings: { defaultCurrency: "UAH" },
        paymentTemplate: "Hi",
      }),
      ACCOUNT,
    );
    expect(toDocument(items.groups, items.lessons)).toEqual([
      {
        name: "Old Group",
        price: 19.99,
        currency: "UAH",
        dates: ["2026-09-01", "2026-09-08", "2026-10-06"],
        monthlyOverrides: {
          "2026-10": { price: 21.5, dates: ["2026-10-06"] },
        },
      },
    ]);
  });

  it("version 1 that the tables cannot hold is refused, naming the group and the value", () => {
    const text = oldFileOf({
      groupLessonPlannerData: [{ ...OLD_GROUP, price: -5 }],
      groupLessonPlannerSettings: { defaultCurrency: "UAH" },
      paymentTemplate: null,
    });
    expect(() => parsePlannerBackup(text, ACCOUNT)).toThrow(/Old Group.*-5/);
  });

  it.each([
    ["an empty default currency", { defaultCurrency: "" }, "Hi", /settings/],
    [
      "a template with a lone surrogate",
      { defaultCurrency: "UAH" },
      "Hi \ud800",
      /template/,
    ],
  ])(
    "version 1 that the server would refuse after the conversion is refused: %s (final review, finding 9)",
    (_title, settings, template, reason) => {
      const text = oldFileOf({
        groupLessonPlannerData: [{ ...OLD_GROUP, currency: "UAH" }],
        groupLessonPlannerSettings: settings,
        paymentTemplate: template,
      });
      expect(() => parsePlannerBackup(text, ACCOUNT)).toThrow(reason);
    },
  );

  it("a file of a newer version is refused as newer", () => {
    const text = JSON.stringify({
      ...(JSON.parse(fileOf()) as object),
      schemaVersion: 3,
    });
    expect(() => parsePlannerBackup(text, ACCOUNT)).toThrow(/newer version/);
  });

  it.each([
    ["not JSON", "{"],
    ["another format", JSON.stringify({ format: "x", schemaVersion: 2 })],
    [
      "a version that is not a whole number",
      JSON.stringify({ format: BACKUP_FORMAT, schemaVersion: 1.5 }),
    ],
    [
      "version 2 with no data",
      JSON.stringify({ format: BACKUP_FORMAT, schemaVersion: 2 }),
    ],
  ])("%s is not a backup", (_title, text) => {
    expect(() => parsePlannerBackup(text, ACCOUNT)).toThrow(
      /not a Lesson Planner backup/,
    );
  });

  it("version 2 with a lesson the server would refuse is refused, and says why", () => {
    const text = fileOf({
      ...ITEMS,
      lessons: [{ ...LESSON, minutes: 2000 }],
    });
    expect(() => parsePlannerBackup(text, ACCOUNT)).toThrow(/minutes/);
  });

  it("version 2 with a lesson whose group is not in the file is refused", () => {
    const text = fileOf({ ...ITEMS, groups: [] });
    expect(() => parsePlannerBackup(text, ACCOUNT)).toThrow(/group/);
  });

  it("version 2 whose content does not match its fingerprint is refused", () => {
    const parsed = JSON.parse(fileOf()) as { data: PlannerItems };
    parsed.data.template = "Edited by hand";
    expect(() => parsePlannerBackup(JSON.stringify(parsed), ACCOUNT)).toThrow(
      /checksum/,
    );
  });

  it("version 2 without a fingerprint is still read", () => {
    const parsed = JSON.parse(fileOf()) as Record<string, unknown>;
    delete parsed["fingerprint"];
    expect(parsePlannerBackup(JSON.stringify(parsed), ACCOUNT)).toEqual(ITEMS);
  });
});

describe("a stored zone that this browser does not know — equivalence partitioning", () => {
  /** What the app says about a file, in a browser that refuses the zone. */
  const answerTo = (text: string): string => {
    const known = Intl.DateTimeFormat;
    const spy = vi
      .spyOn(Intl, "DateTimeFormat")
      .mockImplementation(function (locales, options) {
        if (options?.timeZone === ACCOUNT.timeZone) {
          throw new RangeError("Invalid time zone specified");
        }
        return new known(locales, options);
      });
    try {
      parsePlannerBackup(text, ACCOUNT);
      return "read";
    } catch (error) {
      return error instanceof Error ? error.message : String(error);
    } finally {
      spy.mockRestore();
    }
  };

  // Read, or refused for the true reason: the file is as the app wrote it.
  it.skip("DEF-077: her own version 2 backup is not called damaged", () => {
    expect(answerTo(fileOf())).not.toContain("damaged");
  });

  it.skip("DEF-077: a version 1 backup is not called damaged", () => {
    const text = oldFileOf({
      groupLessonPlannerData: [{ ...OLD_GROUP, currency: "UAH" }],
      groupLessonPlannerSettings: { defaultCurrency: "UAH" },
      paymentTemplate: null,
    });
    expect(answerTo(text)).not.toContain("damaged");
  });
});

describe("10.2 C8 the defaults in a backup file — decision table testing", () => {
  type File = { data: Record<string, unknown>; fingerprint: string };
  const readFile = (text: string): File => JSON.parse(text) as File;
  /** The checksum of version 2, written here so that the oracle is its own. */
  const checksum = (data: unknown): string => {
    let hash = 0x811c9dc5;
    for (const char of JSON.stringify(data)) {
      hash = Math.imul(hash ^ char.charCodeAt(0), 0x01000193);
    }
    return `fnv1a32:${(hash >>> 0).toString(16).padStart(8, "0")}`;
  };
  /** A file of version 2 as the app wrote it before batch 10.2. */
  const fileBefore102 = (settings: unknown): string => {
    const file = readFile(fileOf());
    const data = { ...file.data, settings };
    return JSON.stringify({ ...file, data, fingerprint: checksum(data) });
  };

  it("a new file holds the price and the length, and gives them back", () => {
    expect(readFile(fileOf()).data["settings"]).toEqual(ITEMS.settings);
    expect(parsePlannerBackup(fileOf(), ACCOUNT).settings).toEqual(
      ITEMS.settings,
    );
  });

  it("a new file holds 0 and 90 when the account has no price and no length yet", () => {
    const text = fileOf({ ...ITEMS, settings: { defaultCurrency: "PLN" } });
    expect(readFile(text).data["settings"]).toEqual({
      defaultCurrency: "PLN",
      defaultPriceMinor: 0,
      defaultMinutes: 90,
    });
  });

  it("an older file of version 2, with its own checksum, loads with 0 and 90", () => {
    const loaded = parsePlannerBackup(
      fileBefore102({ defaultCurrency: "PLN" }),
      ACCOUNT,
    );
    expect(fullSettings(loaded.settings)).toEqual({
      defaultCurrency: "PLN",
      defaultPriceMinor: 0,
      defaultMinutes: 90,
    });
  });

  it("a file of version 1 loads with 0 and 90", () => {
    const loaded = parsePlannerBackup(
      oldFileOf({
        groupLessonPlannerData: [],
        groupLessonPlannerSettings: { defaultCurrency: "PLN" },
        paymentTemplate: null,
      }),
      ACCOUNT,
    );
    expect(fullSettings(loaded.settings)).toEqual({
      defaultCurrency: "PLN",
      defaultPriceMinor: 0,
      defaultMinutes: 90,
    });
  });

  it.each([
    ["a length of 4", { defaultCurrency: "UAH", defaultMinutes: 4 }],
    ["a price below 0", { defaultCurrency: "UAH", defaultPriceMinor: -1 }],
  ])("a file with %s is refused, and nothing changes", (_title, settings) => {
    expect(() => parsePlannerBackup(fileBefore102(settings), ACCOUNT)).toThrow(
      /^That backup file is damaged: .*Nothing has been changed\.$/,
    );
  });
});

/** Batch 8.11, C18: written before the fields of the cancel rule. */
describe("8.11 C18 the backup file of a planner in which nothing was called off is as before — regression testing", () => {
  it("the same bytes for the lesson, and the same checksum", () => {
    const file = JSON.parse(fileOf()) as {
      fingerprint: string;
      data: PlannerItems;
    };
    expect(JSON.stringify(file.data.lessons)).toBe(
      `[{"id":"00000000-0000-4000-8000-0000000000b1","groupId":"00000000-0000-4000-8000-0000000000a1","localDate":"2027-01-12","startTime":"17:00","minutes":60,"timeZone":"Europe/Warsaw","status":"completed","movedTo":null,"chargedMonth":"2027-01","stillPaid":false,"closedAt":"2027-01-12T18:00:00.000Z","earned":{"priceMinor":30000,"participants":4,"currency":"UAH"}}]`,
    );
    expect(file.fingerprint).toBe("fnv1a32:721bcce7");
    expect(parsePlannerBackup(fileOf(), ACCOUNT)).toEqual(ITEMS);
  });
});

describe("8.11 C20 the fields of the cancel rule in a backup file — equivalence partitioning: none, each one, a wrong value", () => {
  const SOURCE: LessonItem = {
    ...LESSON,
    id: "00000000-0000-4000-8000-0000000000b2",
    localDate: "2027-01-14",
    status: "postponed",
    closedAt: null,
    earned: null,
  };
  const late = { ...SOURCE, calledOff: "teacher-late" } as const;
  const FREE: LessonItem = {
    ...SOURCE,
    id: "00000000-0000-4000-8000-0000000000b3",
    localDate: "2027-01-19",
    status: "planned",
    freeFor: SOURCE.id,
  };
  const read = (lessons: LessonItem[]): LessonItem[] =>
    parsePlannerBackup(fileOf({ ...ITEMS, lessons }), ACCOUNT).lessons;

  it.each<[string, LessonItem[]]>([
    ["a lesson that was called off", [late]],
    ["a free lesson and its lesson", [late, FREE]],
    [
      "a free lesson that is no longer owed",
      [{ ...late, freeWrittenOff: true }],
    ],
    [
      "a lesson that is no longer owed",
      [{ ...LESSON, status: "written_off", calledOff: "participants" }],
    ],
  ])("%s comes back unchanged", (_title, lessons) => {
    expect(read(lessons)).toStrictEqual(lessons);
  });

  it.each<[string, unknown[], RegExp]>([
    ["nobody known", [{ ...late, calledOff: "student" }], /calledOff/],
    ["an empty field", [{ ...FREE, freeFor: null }], /freeFor/],
    ["a free lesson with no lesson", [FREE], /free lesson/],
  ])("%s is refused, and says why", (_title, lessons, reason) => {
    expect(() => read(lessons as LessonItem[])).toThrow(reason);
  });
});
