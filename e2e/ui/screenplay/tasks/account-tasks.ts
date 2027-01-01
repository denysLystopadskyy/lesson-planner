import { BrowseTheWeb } from "../abilities/browse-the-web";
import type { Task } from "../actor";
import { step } from "../../support/steps";

export const openAccount = (): Task => async (actor) => {
  await step("Open the account page", async () => {
    const { accountPage } = actor.abilityTo(BrowseTheWeb);
    await accountPage.open();
  });
};

export const backToPlanner = (): Task => async (actor) => {
  await step("Go back to the planner", async () => {
    const { accountPage } = actor.abilityTo(BrowseTheWeb);
    await accountPage.backToPlanner();
  });
};

/** Presses a button of the question that the app asks. */
export const answerQuestion =
  (button: string): Task =>
  async (actor) => {
    await step(`Answer “${button}”`, async () => {
      const { accountPage } = actor.abilityTo(BrowseTheWeb);
      await accountPage.answer(button);
    });
  };

export const typeDefaults =
  (values: { price?: string; currency?: string; minutes?: string }): Task =>
  async (actor) => {
    await step(`Type the defaults ${JSON.stringify(values)}`, async () => {
      const { accountPage } = actor.abilityTo(BrowseTheWeb);
      if (values.price !== undefined) {
        await accountPage.priceInput.fill(values.price);
      }
      if (values.currency !== undefined) {
        await accountPage.currencySelect.selectOption(values.currency);
      }
      if (values.minutes !== undefined) {
        await accountPage.minutesInput.fill(values.minutes);
      }
    });
  };

export const saveDefaults = (): Task => async (actor) => {
  await step("Save the defaults", async () => {
    await actor.abilityTo(BrowseTheWeb).accountPage.saveDefaultsButton.click();
  });
};

export const typeMessageText =
  (text: string): Task =>
  async (actor) => {
    await step("Type the text of the payment message", async () => {
      await actor.abilityTo(BrowseTheWeb).accountPage.textInput.fill(text);
    });
  };

export const saveMessageText =
  (text: string): Task =>
  async (actor) => {
    await step("Save the text of the payment message", async () => {
      const { accountPage } = actor.abilityTo(BrowseTheWeb);
      await accountPage.textInput.fill(text);
      await accountPage.saveTextButton.click();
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
