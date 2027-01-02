import { BrowseTheWeb } from "../abilities/browse-the-web";
import type { Task } from "../actor";
import { step } from "../../support/steps";

export const showNextWeek = (): Task => async (actor) => {
  await step("Show next week", async () => {
    const { calendarPage } = actor.abilityTo(BrowseTheWeb);
    await calendarPage.nextButton.click();
  });
};

export const showPreviousWeek = (): Task => async (actor) => {
  await step("Show previous week", async () => {
    const { calendarPage } = actor.abilityTo(BrowseTheWeb);
    await calendarPage.previousButton.click();
  });
};

export const showToday = (): Task => async (actor) => {
  await step("Show the week of today", async () => {
    const { calendarPage } = actor.abilityTo(BrowseTheWeb);
    await calendarPage.todayButton.click();
  });
};

export const goBackInHistory = (): Task => async (actor) => {
  await step("Go back in the browser history", async () => {
    const { page } = actor.abilityTo(BrowseTheWeb);
    await page.goBack();
  });
};

/** Opens a week link as a fresh page load, the way a bookmark does. */
export const openWeekLink =
  (hash: string, baseUrl: string): Task =>
  async (actor) => {
    await step(`Open the link ${hash}`, async () => {
      const { page } = actor.abilityTo(BrowseTheWeb);
      await page.goto(`${baseUrl}${hash}`);
      await page.reload();
    });
  };

/** Moves the browser clock, then tells the page it is visible again. */
export const returnToThePageAt =
  (instant: Date): Task =>
  async (actor) => {
    await step(`Return to the page at ${instant.toISOString()}`, async () => {
      const { page } = actor.abilityTo(BrowseTheWeb);
      await page.clock.setFixedTime(instant);
      await page.evaluate(() => {
        document.dispatchEvent(new Event("visibilitychange"));
      });
    });
  };

/**
 * Moves the browser clock, then gives the window focus again. The page stays
 * visible all the time, as a desktop window left open overnight does.
 */
export const returnToTheWindowAt =
  (instant: Date): Task =>
  async (actor) => {
    await step(`Focus the window at ${instant.toISOString()}`, async () => {
      const { page } = actor.abilityTo(BrowseTheWeb);
      await page.clock.setFixedTime(instant);
      await page.evaluate(() => {
        window.dispatchEvent(new Event("focus"));
      });
    });
  };

/** Opens the start time of one lesson, by its group and day ("2026-06-17"). */
export const openLessonTime =
  (group: string, date: string): Task =>
  async (actor) => {
    await step(`Open the time of “${group}”, ${date}`, async () => {
      const { calendarPage } = actor.abilityTo(BrowseTheWeb);
      await calendarPage.lessonOn(group, date).click();
      await calendarPage.settled();
      await calendarPage.changeTimeButton.click();
    });
  };

/** Types a start time ("" is no time) and saves it. */
export const saveLessonTime =
  (time: string): Task =>
  async (actor) => {
    await step(`Save the time “${time}”`, async () => {
      const { calendarPage } = actor.abilityTo(BrowseTheWeb);
      await calendarPage.timeInput.fill(time);
      await calendarPage.saveTimeButton.click();
    });
  };
