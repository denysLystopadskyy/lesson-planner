import { BrowseTheWeb } from "../abilities/browse-the-web";
import type { Question } from "../actor";
import type { Locator } from "@playwright/test";

export const weekTitle = (): Question<Locator> => (actor) => {
  const { weekView } = actor.abilityTo(BrowseTheWeb);
  return weekView.title;
};

export const weekLessons = (): Question<Locator> => (actor) => {
  const { weekView } = actor.abilityTo(BrowseTheWeb);
  return weekView.lessons;
};

export const noLessonsSentence = (): Question<Locator> => (actor) => {
  const { weekView } = actor.abilityTo(BrowseTheWeb);
  return weekView.emptySentence;
};

/** What a screen reader is told about the week on screen. */
export const weekAnnouncement = (): Question<Locator> => (actor) => {
  const { weekView } = actor.abilityTo(BrowseTheWeb);
  return weekView.announcement;
};

/** The number of entries in the tab's history. */
export const historyLength = (): Question<number> => async (actor) => {
  const { page } = actor.abilityTo(BrowseTheWeb);
  return page.evaluate(() => window.history.length);
};
