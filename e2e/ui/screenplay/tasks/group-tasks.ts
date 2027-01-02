import { BrowseTheWeb } from "../abilities/browse-the-web";
import type { Task } from "../actor";
import { step } from "../../support/steps";

export const openAddGroup = (): Task => async (actor) => {
  await step("Open Add Group", async () => {
    const { planner } = actor.abilityTo(BrowseTheWeb);
    await planner.openAddGroup();
  });
};

/** Through the page Groups, from any place. */
export const openGroup =
  (name: string): Task =>
  async (actor) => {
    await step(`Open the group "${name}"`, async () => {
      const { planner } = actor.abilityTo(BrowseTheWeb);
      await planner.openGroup(name);
    });
  };

export const addGroup =
  ({
    name,
    price,
    currency,
  }: {
    name: string;
    price: number;
    currency: string;
  }): Task =>
  async (actor) => {
    await step(
      `Add group: \"${name}\" (${String(price)} ${currency})`,
      async () => {
        const { planner, groupPage } = actor.abilityTo(BrowseTheWeb);
        await planner.openAddGroup();
        await groupPage.fillGroupInfo({ name, price, currency });
        await groupPage.saveGroup();
      },
    );
  };

export const editGroupInfo =
  ({
    name,
    price,
    currency,
  }: {
    name: string;
    price: number;
    currency: string;
  }): Task =>
  async (actor) => {
    await step(
      `Edit group info: \"${name}\" (${String(price)} ${currency})`,
      async () => {
        const { groupPage } = actor.abilityTo(BrowseTheWeb);
        await groupPage.enterEditMode();
        await groupPage.fillGroupInfo({ name, price, currency });
        await groupPage.saveGroup();
      },
    );
  };

/** Presses Delete Group, and says yes to the question. */
export const deleteGroup = (): Task => async (actor) => {
  await step("Delete group", async () => {
    const { groupPage, accountPage } = actor.abilityTo(BrowseTheWeb);
    await groupPage.deleteGroup();
    await accountPage.answer("Delete group");
  });
};
