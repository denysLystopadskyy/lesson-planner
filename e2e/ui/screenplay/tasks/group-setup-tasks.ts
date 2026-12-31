import { expect } from "@playwright/test";
import type { GroupModal } from "../../pages/group-modal";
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
  groupModal: GroupModal,
  { participants, minutes, times = {} }: TypedTimes,
): Promise<void> => {
  await expect(groupModal.participantsInput).toBeVisible();
  if (participants !== undefined) {
    await groupModal.participantsInput.fill(participants);
  }
  if (minutes !== undefined) {
    if (await groupModal.changeLengthButton.isVisible()) {
      await groupModal.changeLengthButton.click();
    }
    await groupModal.lengthInput.fill(minutes);
  }
  for (const [day, time] of Object.entries(times)) {
    if (!(await groupModal.dayInput(day).isVisible())) {
      await groupModal.addDay(day);
    }
    await groupModal.dayInput(day).fill(time);
  }
};

/** Presses Start on the card above the week. */
export const startGroupSetup = (): Task => async (actor) => {
  await step("Start the setup of the groups", async () => {
    const { groupSetup } = actor.abilityTo(BrowseTheWeb);
    await groupSetup.startButton.click();
  });
};

export const typeTimes =
  (typed: TypedTimes): Task =>
  async (actor) => {
    await step("Type people and times", async () => {
      await fillTimes(actor.abilityTo(BrowseTheWeb).groupModal, typed);
    });
  };

/** Save, Next, or Save and next: the one main button of the dialog. */
export const saveEditor = (): Task => async (actor) => {
  await step("Save the editor", async () => {
    await actor.abilityTo(BrowseTheWeb).groupModal.saveGroup();
  });
};

export const skipGroup = (): Task => async (actor) => {
  await step("Skip this group", async () => {
    await actor.abilityTo(BrowseTheWeb).groupModal.skipButton.click();
  });
};
