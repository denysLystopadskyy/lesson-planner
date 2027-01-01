import { BrowseTheWeb } from "../abilities/browse-the-web";
import type { Task } from "../actor";
import { step } from "../../support/steps";

/**
 * The files of the planner. They are on the page Account since batch 10.2, so
 * each errand opens it, and a whole errand ends on the planner again.
 */

const nameOf = (filePath: string) => filePath.split("/").pop() ?? filePath;

export const exportCsv = (): Task => async (actor) => {
  await step("Export CSV", async () => {
    const { accountPage } = actor.abilityTo(BrowseTheWeb);
    await accountPage.open();
    await accountPage.saveCsvButton.click();
    await accountPage.backToPlanner();
  });
};

export const exportBackup = (): Task => async (actor) => {
  await step("Export backup", async () => {
    const { accountPage } = actor.abilityTo(BrowseTheWeb);
    await accountPage.open();
    await accountPage.saveBackupButton.click();
    await accountPage.backToPlanner();
  });
};

/** Chooses a file on Account, and stops before the question or the refusal. */
export const chooseCsv =
  (filePath: string): Task =>
  async (actor) => {
    await step(`Choose the CSV file ${nameOf(filePath)}`, async () => {
      const { accountPage } = actor.abilityTo(BrowseTheWeb);
      await accountPage.open();
      await accountPage.chooseCsv(filePath);
    });
  };

export const chooseBackup =
  (filePath: string): Task =>
  async (actor) => {
    await step(`Choose the backup file ${nameOf(filePath)}`, async () => {
      const { accountPage } = actor.abilityTo(BrowseTheWeb);
      await accountPage.open();
      await accountPage.chooseBackup(filePath);
    });
  };

/** The whole errand: choose, say yes, and go back to the planner. */
export const importCsv =
  (filePath: string): Task =>
  async (actor) => {
    await actor.attemptsTo(chooseCsv(filePath));
    await step("Replace the planner, and go back to it", async () => {
      const { accountPage } = actor.abilityTo(BrowseTheWeb);
      await accountPage.answer("Replace my planner");
      await accountPage.backToPlanner();
    });
  };

export const importBackup =
  (filePath: string): Task =>
  async (actor) => {
    await actor.attemptsTo(chooseBackup(filePath));
    await step("Replace the planner, and go back to it", async () => {
      const { accountPage } = actor.abilityTo(BrowseTheWeb);
      await accountPage.answer("Replace my planner");
      await accountPage.backToPlanner();
    });
  };

export const undoImport = (): Task => async (actor) => {
  await step("Undo the import", async () => {
    const { planner } = actor.abilityTo(BrowseTheWeb);
    await planner.undoImport();
  });
};
