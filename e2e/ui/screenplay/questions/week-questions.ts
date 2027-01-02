import type { Locator } from "@playwright/test";
import { BrowseTheWeb } from "../abilities/browse-the-web";
import type { Question } from "../actor";

/** The title of the calendar: the period on screen, "15–21 Jun 2026". */
export const weekTitle = (): Question<Locator> => (actor) => {
  const { calendarPage } = actor.abilityTo(BrowseTheWeb);
  return calendarPage.title;
};

/**
 * Every lesson on the calendar with its day, its time and its group, and
 * "today": "Mon 15 Jun 17:00 Alpha today". By day, and inside a day by time
 * with no time last: a wide screen has the row "No time" first in the page.
 */
export const weekLessons = (): Question<string[]> => async (actor) => {
  const { calendarPage } = actor.abilityTo(BrowseTheWeb);
  const today = await calendarPage.today();
  return (await calendarPage.drawn())
    .map(([date, name]) => {
      const [, group, time] = /^(.*), (\d\d:\d\d|no time), /.exec(name) ?? [];
      return { date, group, time };
    })
    .sort(
      (a, b) =>
        a.date.localeCompare(b.date) ||
        (a.time ?? "").localeCompare(b.time ?? ""),
    )
    .map(({ date, group, time }) =>
      [dayOf(date), time, group, ...(date === today ? ["today"] : [])].join(
        " ",
      ),
    );
};

const dayOf = (date: string): string =>
  new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  })
    .format(new Date(`${date}T00:00:00Z`))
    .replace(",", "")
    .replace("Sept", "Sep");

/** What a screen reader is told about the period on screen. */
export const weekAnnouncement = (): Question<Locator> => (actor) => {
  const { calendarPage } = actor.abilityTo(BrowseTheWeb);
  return calendarPage.announcement;
};

/** The number of entries in the tab's history. */
export const historyLength = (): Question<number> => async (actor) => {
  const { page } = actor.abilityTo(BrowseTheWeb);
  return page.evaluate(() => window.history.length);
};
