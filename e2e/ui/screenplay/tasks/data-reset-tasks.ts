import { BrowseTheWeb } from "../abilities/browse-the-web";
import type { Task } from "../actor";
import { step } from "../../support/steps";

/** Opens the question of **Clear All Data** on Account. */
export const askToClearAllData = (): Task => async (actor) => {
  await step("Press Clear All Data", async () => {
    const { accountPage } = actor.abilityTo(BrowseTheWeb);
    await accountPage.open();
    await accountPage.clearDataButton.click();
  });
};

/** The whole errand: ask, say yes, and go back to the planner. */
export const clearAllData = (): Task => async (actor) => {
  await actor.attemptsTo(askToClearAllData());
  await step("Clear all data, and go back to the planner", async () => {
    const { accountPage } = actor.abilityTo(BrowseTheWeb);
    await accountPage.answer("Yes, clear all data");
    await accountPage.backToPlanner();
  });
};
