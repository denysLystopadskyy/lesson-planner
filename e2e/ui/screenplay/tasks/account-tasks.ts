import { BrowseTheWeb } from "../abilities/browse-the-web";
import type { Task } from "../actor";
import { step } from "../../support/steps";

export const openAccount = (): Task => async (actor) => {
  await step("Open the account page", async () => {
    const { page } = actor.abilityTo(BrowseTheWeb);
    await page.getByTestId("account-link").click();
  });
};

export const openTimeZoneDialog = (): Task => async (actor) => {
  await step("Open the time zone dialog", async () => {
    const { accountPage } = actor.abilityTo(BrowseTheWeb);
    await accountPage.changeTimeZoneButton.click();
  });
};

export const chooseTimeZone =
  (timeZone: string): Task =>
  async (actor) => {
    await step(`Choose the time zone ${timeZone} and save`, async () => {
      const { accountPage } = actor.abilityTo(BrowseTheWeb);
      await accountPage.timeZoneSelect.selectOption(timeZone);
      await accountPage.saveTimeZoneButton.click();
    });
  };
