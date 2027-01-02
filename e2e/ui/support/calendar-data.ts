import { expect, type APIRequestContext, type Page } from "@playwright/test";
import type { GroupItem, LessonItem } from "../../../shared/planner/types";
import { CalendarPage } from "../pages/calendar-page";
import { editServer, tokenOf } from "./server-state";

/**
 * A planner for the calendar page (batch 10.4): groups with people, usual times
 * and lessons at a time. The old documents that `serverState` seeds hold none
 * of these. All names, prices and dates are invented.
 */

export type SeedLesson = [
  date: string,
  time: string | null,
  over?: Partial<LessonItem>,
];
export type SeedGroup = Partial<Omit<GroupItem, "id" | "position">> & {
  name: string;
  lessons: SeedLesson[];
};

/** Puts the groups at the end of the account's planner. Reload the page after. */
export const seedCalendar = async (
  request: APIRequestContext,
  token: string,
  groups: readonly SeedGroup[],
  timeZone = "UTC",
): Promise<void> => {
  await editServer(request, token, (items) => {
    const added = groups.map(({ lessons, ...group }, at) => {
      const item: GroupItem = {
        id: crypto.randomUUID(),
        priceMinor: 25_000,
        currency: "UAH",
        participants: 4,
        usualTimes: { "1": "17:00" },
        usualMinutes: 90,
        position: items.groups.length + at,
        months: {},
        ...group,
      };
      // As the app saves them: a month with a lesson has its price.
      const months = Object.fromEntries(
        lessons.map(([date]) => [date.slice(0, 7), item.priceMinor]),
      );
      return {
        item: { ...item, months: group.months ?? months },
        lessons: lessons.map(
          ([localDate, startTime, over = {}]): LessonItem => ({
            id: crypto.randomUUID(),
            groupId: item.id,
            localDate,
            startTime,
            minutes: item.usualMinutes,
            timeZone,
            status: "planned",
            movedTo: null,
            chargedMonth: localDate.slice(0, 7),
            stillPaid: false,
            closedAt: null,
            earned: null,
            ...over,
          }),
        ),
      };
    });
    return {
      ...items,
      groups: [...items.groups, ...added.map(({ item }) => item)],
      lessons: [...items.lessons, ...added.flatMap(({ lessons }) => lessons)],
    };
  });
};

/**
 * The week of the approved demo in shape: 15 to 21 June 2026 with seven lessons
 * of four groups, two of them at the same time, one with no time, a free
 * Sunday, and two currencies. `FIXED_NOW` is its Monday.
 */
export const demoGroups = (
  over: { participants?: number | null } = {},
): SeedGroup[] => [
  {
    name: "Beginners A",
    usualTimes: { "1": "17:00", "3": "17:00" },
    lessons: ([1, 3, 8, 10, 15, 17, 22, 24, 29] as const).map((day) => [
      `2026-06-${String(day).padStart(2, "0")}`,
      "17:00",
    ]),
  },
  {
    name: "Teens Club",
    priceMinor: 30_000,
    participants: 5,
    usualTimes: { "2": "18:00", "4": "18:00" },
    lessons: ([2, 4, 9, 11, 16, 18, 23, 25, 30] as const).map((day) => [
      `2026-06-${String(day).padStart(2, "0")}`,
      "18:00",
    ]),
  },
  {
    name: "Conversation",
    priceMinor: 6_000,
    currency: "PLN",
    participants: 3,
    usualTimes: { "3": "17:30", "6": "10:00" },
    lessons: [
      ["2026-06-03", "17:30"],
      ["2026-06-06", "10:00"],
      ["2026-06-17", "17:30"],
      ["2026-06-20", "10:00"],
      ["2026-06-27", "10:00"],
    ],
  },
  {
    name: "Exam Prep",
    priceMinor: 40_000,
    participants: over.participants === undefined ? 2 : over.participants,
    usualTimes: {},
    lessons: [
      ["2026-06-05", null],
      ["2026-06-19", null],
    ],
  },
];

const inJune = (days: readonly number[], time: string | null): SeedLesson[] =>
  days.map((day) => [`2026-06-${String(day).padStart(2, "0")}`, time]);

/**
 * The planner of the approved boards: five groups, and two of them have no number
 * of people and no usual time. So the money has one line more than with
 * `demoGroups`, and the places that the owner approved are measured with it.
 */
export const boardGroups = (): SeedGroup[] => [
  {
    name: "Beginners A",
    lessons: inJune([8, 15, 22, 29], "17:00"),
  },
  {
    name: "Evening Talk",
    priceMinor: 6_000,
    currency: "PLN",
    participants: 3,
    usualTimes: { "4": "19:00" },
    usualMinutes: 60,
    lessons: [
      ...inJune([11, 18, 25], "19:00"),
      ["2026-06-16", "18:00"],
      ["2026-07-02", "19:00"],
    ],
  },
  {
    name: "Teens Club",
    priceMinor: 30_000,
    participants: 6,
    usualTimes: { "2": "18:30", "5": "18:30" },
    lessons: inJune([12, 16, 19, 23, 26, 30], "18:30"),
  },
  {
    name: "Exam Course",
    priceMinor: 40_000,
    participants: null,
    usualTimes: {},
    lessons: inJune([17, 24], null),
  },
  {
    name: "Saturday Starters",
    priceMinor: 20_000,
    participants: null,
    usualTimes: {},
    lessons: inJune([20, 27], null),
  },
];

export const LAPTOP = { width: 1280, height: 720 };
export const PHONE = { width: 375, height: 667 };

/** The page Calendar of an account that holds these groups. */
export const openWith = async (
  groups: readonly SeedGroup[],
  {
    page,
    request,
    sessionToken,
    size = LAPTOP,
    hash = "#/",
  }: {
    page: Page;
    request: APIRequestContext;
    sessionToken: string | null;
    size?: { width: number; height: number };
    hash?: string;
  },
): Promise<CalendarPage> => {
  await seedCalendar(request, tokenOf(sessionToken), groups);
  await page.setViewportSize(size);
  await page.goto(`/${hash}`);
  await page.reload();
  const calendar = new CalendarPage(page);
  await expect(calendar.title).toBeVisible();
  return calendar;
};
