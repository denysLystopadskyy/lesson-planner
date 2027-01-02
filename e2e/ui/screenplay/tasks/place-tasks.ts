import { BrowseTheWeb } from "../abilities/browse-the-web";
import type { Task } from "../actor";
import { step } from "../../support/steps";

/** The three places (batch 10.3), by the bar that is on every page. */
export const openCalendar = (): Task => async (actor) => {
  await step("Go to Calendar", async () => {
    await actor.abilityTo(BrowseTheWeb).places.openCalendar();
  });
};

export const openGroups = (): Task => async (actor) => {
  await step("Go to Groups", async () => {
    await actor.abilityTo(BrowseTheWeb).places.openGroups();
  });
};
