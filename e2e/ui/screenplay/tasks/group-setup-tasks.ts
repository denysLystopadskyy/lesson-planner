import type { Locator } from "@playwright/test";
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

/** Fills the fields of one group, in the setup form or the group form. */
export const fillTimes = async (
  fields: Locator,
  { participants, minutes, times = {} }: TypedTimes,
): Promise<void> => {
  if (participants !== undefined) {
    await fields.getByLabel("Participants").fill(participants);
  }
  if (minutes !== undefined) {
    await fields.getByLabel("Usual length (minutes)").fill(minutes);
  }
  for (const [day, time] of Object.entries(times)) {
    await fields.getByLabel(day, { exact: true }).fill(time);
  }
};

export const openGroupSetup = (): Task => async (actor) => {
  await step("Open “Participants and times”", async () => {
    const { groupSetup } = actor.abilityTo(BrowseTheWeb);
    await groupSetup.openButton.click();
  });
};

export const typeGroupTimes =
  (name: string, typed: TypedTimes): Task =>
  async (actor) => {
    await step(`Type the values of “${name}”`, async () => {
      const { groupSetup } = actor.abilityTo(BrowseTheWeb);
      await fillTimes(groupSetup.group(name), typed);
    });
  };

export const saveGroupSetup = (): Task => async (actor) => {
  await step("Save “Participants and times”", async () => {
    const { groupSetup } = actor.abilityTo(BrowseTheWeb);
    await groupSetup.saveButton.click();
  });
};
