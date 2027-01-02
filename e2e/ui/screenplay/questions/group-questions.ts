import { BrowseTheWeb } from "../abilities/browse-the-web";
import type { Question } from "../actor";
import type { Locator } from "@playwright/test";

export const groupRowLessonCount =
  (name: string): Question<Locator> =>
  (actor) => {
    const { planner } = actor.abilityTo(BrowseTheWeb);
    return planner.groupRowLessonCount(name);
  };
