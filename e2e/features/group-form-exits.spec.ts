import type { APIRequestContext } from "@playwright/test";
import { configureTest, expect } from "../ui/fixtures/test";
import { plannerState } from "../ui/support/planner-state";
import { buildGroup } from "../ui/support/test-data";
import type { GroupPage } from "../ui/pages/group-page";
import { BrowseTheWeb } from "../ui/screenplay/abilities/browse-the-web";
import { answerQuestion } from "../ui/screenplay/tasks/account-tasks";
import { openGroup } from "../ui/screenplay/tasks/group-tasks";
import {
  serverGroupNames,
  serverPriceOf,
  tokenOf,
} from "../ui/support/server-state";

/**
 * ISTQB technique: decision table for leaving the form of a group.
 *
 * Conditions: how the form is left (Save, Cancel) and whether anything was
 * changed. Actions: is the change kept, and which page is open.
 *
 * | Exit   | With changes                                 | Without changes |
 * | ------ | -------------------------------------------- | --------------- |
 * | Save   | kept, and the page of the group              | no-op           |
 * | Cancel | asks, then discarded and the page of the group | no-op         |
 *
 * Until batch 10.3 the form was in a dialog, with Escape and a click outside as
 * two more ways out. A page has neither. Another place and the browser's Back
 * are in `places.spec.ts` (C7), for every page that edits.
 */

const START_NAME = "Exit Fixture";
const START_PRICE = 100;

// Currency is pinned, not left to faker: one assertion below checks the
// formatted price text, which carries the currency code.
const fixture = () =>
  plannerState({
    groups: [
      buildGroup({ name: START_NAME, price: START_PRICE, currency: "UAH" }),
    ],
  });

/**
 * A discarded edit leaves the account's planner as it was. The save is
 * debounced, so a read of the server right after the exit would pass whatever
 * the app did with the edit. The screen is therefore the oracle that counts:
 * the app saves what it shows, so a group still named as before means nothing
 * different can be on its way to the server. The server read then confirms
 * that the account still holds the seeded group.
 */
const expectNameKept = async (
  groupPage: GroupPage,
  request: APIRequestContext,
  sessionToken: string | null,
) => {
  await expect(groupPage.editInfoButton).toBeVisible();
  await expect(groupPage.title).toHaveText(START_NAME);
  expect(await serverGroupNames(request, tokenOf(sessionToken))).toEqual([
    START_NAME,
  ]);
};

const saveExit = configureTest({ serverState: fixture() });

saveExit.describe("Leaving the group form — decision table", () => {
  saveExit(
    "Save keeps the change and shows the page of the group",
    async ({ actor, request, sessionToken }) => {
      const { groupPage } = actor.abilityTo(BrowseTheWeb);
      await actor.attemptsTo(openGroup(START_NAME));

      await groupPage.enterEditMode();
      await groupPage.groupNameInput.fill("Saved Name");
      await groupPage.saveGroup();

      // The account holds the new name once the save has gone out (the save is
      // debounced, so the spec waits for the server and not for a clock).
      await expect
        .poll(() => serverGroupNames(request, tokenOf(sessionToken)))
        .toEqual(["Saved Name"]);
      await expect(groupPage.editInfoButton).toBeVisible();
      await expect(groupPage.title).toHaveText("Saved Name");
    },
  );
});

const cancelNameExit = configureTest({
  serverState: fixture(),
});

cancelNameExit.describe("Leaving the group form — decision table", () => {
  cancelNameExit(
    "Cancel asks, and discards a name edit",
    async ({ actor, request, sessionToken }) => {
      const { groupPage } = actor.abilityTo(BrowseTheWeb);
      await actor.attemptsTo(openGroup(START_NAME));

      await groupPage.enterEditMode();
      await groupPage.groupNameInput.fill("Discarded");
      await groupPage.cancelButton.click();
      await actor.attemptsTo(answerQuestion("Discard it"));

      await expectNameKept(groupPage, request, sessionToken);
      await expect(groupPage.groupNameInput).toHaveCount(0);
    },
  );
});

const noChangeExit = configureTest({ serverState: fixture() });

noChangeExit.describe("Leaving the group form — decision table", () => {
  noChangeExit(
    "Leaving without changing anything is a no-op, however you leave",
    async ({ actor, request, sessionToken }) => {
      const { groupPage, accountPage } = actor.abilityTo(BrowseTheWeb);
      await actor.attemptsTo(openGroup(START_NAME));

      // The "without changes" column: neither way can alter what was never
      // edited, and neither asks.
      for (const exit of [groupPage.saveButton, groupPage.cancelButton]) {
        await groupPage.enterEditMode();
        await exit.click();
        await expectNameKept(groupPage, request, sessionToken);
        await expect(accountPage.question).toHaveCount(0);
        await expect(groupPage.priceDisplay).toHaveText("UAH\u00a0100.00");
        expect(
          await serverPriceOf(request, tokenOf(sessionToken), START_NAME),
        ).toBe(START_PRICE);
      }
    },
  );
});
