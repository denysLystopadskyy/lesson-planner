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
