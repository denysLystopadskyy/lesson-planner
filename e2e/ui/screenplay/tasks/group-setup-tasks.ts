import { expect } from "@playwright/test";
import type { GroupPage } from "../../pages/group-page";
import { BrowseTheWeb } from "../abilities/browse-the-web";
import type { Task } from "../actor";
import { step } from "../../support/steps";

/** What she types for one group. A field that is left out is not touched. */
export type TypedTimes = {
  participants?: string;
  minutes?: string;
  /** By the day's full name, such as `{ Monday: "17:00" }`. */
  times?: Record<string, string>;
};

/** Fills the editor. A day that is not shown is added first, as she would. */
const fillTimes = async (
  groupPage: GroupPage,
  { participants, minutes, times = {} }: TypedTimes,
): Promise<void> => {
  await expect(groupPage.participantsInput).toBeVisible();
  if (participants !== undefined) {
    await groupPage.participantsInput.fill(participants);
  }
  if (minutes !== undefined) {
    if (await groupPage.changeLengthButton.isVisible()) {
      await groupPage.changeLengthButton.click();
    }
    await groupPage.lengthInput.fill(minutes);
  }
  for (const [day, time] of Object.entries(times)) {
    if (!(await groupPage.dayInput(day).isVisible())) {
      await groupPage.addDay(day);
    }
    await groupPage.dayInput(day).fill(time);
  }
};

/** Presses Start on the card, which is on Groups since batch 10.3. */
export const startGroupSetup = (): Task => async (actor) => {
  await step("Start the setup of the groups", async () => {
    const { groupSetup, places } = actor.abilityTo(BrowseTheWeb);
    await places.openGroups();
    await groupSetup.startButton.click();
  });
};

export const typeTimes =
  (typed: TypedTimes): Task =>
  async (actor) => {
    await step("Type people and times", async () => {
      await fillTimes(actor.abilityTo(BrowseTheWeb).groupPage, typed);
    });
  };

/** Save, Next, or Save and next: the one main button of the dialog. */
export const saveEditor = (): Task => async (actor) => {
  await step("Save the editor", async () => {
    await actor.abilityTo(BrowseTheWeb).groupPage.saveGroup();
  });
};

export const skipGroup = (): Task => async (actor) => {
  await step("Skip this group", async () => {
    await actor.abilityTo(BrowseTheWeb).groupPage.skipButton.click();
  });
};
