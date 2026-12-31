import type { APIRequestContext, Page } from "@playwright/test";
import { configureTest, expect } from "../ui/fixtures/test";
import { plannerState } from "../ui/support/planner-state";
import { buildGroup } from "../ui/support/test-data";
import { BrowseTheWeb } from "../ui/screenplay/abilities/browse-the-web";
import { openGroupCard } from "../ui/screenplay/tasks/group-tasks";
import {
  serverGroupNames,
  serverPriceOf,
  tokenOf,
} from "../ui/support/server-state";

/**
 * ISTQB technique: decision table for leaving the group form.
 *
 * Conditions: how the form is left (Save, Cancel, Escape, click the overlay)
 * and whether anything was changed. Actions: is the change kept, and is the
 * dialog still open.
 *
 * | Exit    | With changes            | Without changes |
 * | ------- | ----------------------- | --------------- |
 * | Save    | kept, dialog stays open | no-op           |
 * | Cancel  | discarded, stays open   | no-op           |
 * | Escape  | asks, then as Cancel and the dialog closes | no-op |
 * | Overlay | the same                | no-op           |
 *
 * The question is new in batch 8.7: she may have typed people and times too.
 *
 * Two cells are defects rather than design, and are pinned as such below:
 * a price edit survives Cancel (DEF-008), and changing the price throws away an
 * unsaved name edit (DEF-009).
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
 * the app saves what it shows, so a card still named as before means nothing
 * different can be on its way to the server. The server read then confirms
 * that the account still holds the seeded group.
 */
const expectNameKept = async (
  page: Page,
  request: APIRequestContext,
  sessionToken: string | null,
) => {
  await expect(page.getByTestId("group-card-name")).toHaveText([START_NAME]);
  expect(await serverGroupNames(request, tokenOf(sessionToken))).toEqual([
    START_NAME,
  ]);
};

const ASKS = "Discard what you typed? It has not been saved yet.";

/** Says yes to every question of the browser, and keeps what it asked. */
const acceptingQuestions = (page: Page): string[] => {
  const asked: string[] = [];
  page.on("dialog", (dialog) => {
    asked.push(dialog.message());
    void dialog.accept();
  });
  return asked;
};

const saveExit = configureTest({ serverState: fixture() });

saveExit.describe("Leaving the group form — decision table", () => {
  saveExit(
    "Save keeps the change and leaves the dialog open",
    async ({ actor, request, sessionToken }) => {
      const { groupModal } = actor.abilityTo(BrowseTheWeb);
      await actor.attemptsTo(openGroupCard(START_NAME));

      await groupModal.enterEditMode();
      await groupModal.groupNameInput.fill("Saved Name");
      await groupModal.saveGroup();

      // The account holds the new name once the save has gone out (the save is
      // debounced, so the spec waits for the server and not for a clock).
      await expect
        .poll(() => serverGroupNames(request, tokenOf(sessionToken)))
        .toEqual(["Saved Name"]);
      await expect(groupModal.modal).toBeVisible();
    },
  );
});

const cancelNameExit = configureTest({
  serverState: fixture(),
});

cancelNameExit.describe("Leaving the group form — decision table", () => {
  cancelNameExit(
    "Cancel discards a name edit",
    async ({ actor, page, request, sessionToken }) => {
      const { groupModal } = actor.abilityTo(BrowseTheWeb);
      await actor.attemptsTo(openGroupCard(START_NAME));

      await groupModal.enterEditMode();
      await groupModal.groupNameInput.fill("Discarded");
      await groupModal.cancelButton.click();

      await expectNameKept(page, request, sessionToken);
      // Cancel leaves edit mode but keeps the dialog open — it cancels the edit,
      // not the dialog. Escape and the overlay are what close it.
      await expect(groupModal.modal).toBeVisible();
    },
  );
});

const escapeExit = configureTest({ serverState: fixture() });

escapeExit.describe("Leaving the group form — decision table", () => {
  escapeExit(
    "Escape asks, discards the edit and closes the dialog",
    async ({ actor, page, request, sessionToken }) => {
      const { groupModal } = actor.abilityTo(BrowseTheWeb);
      const asked = acceptingQuestions(page);
      await actor.attemptsTo(openGroupCard(START_NAME));

      await groupModal.enterEditMode();
      await groupModal.groupNameInput.fill("Never Saved");
      await page.keyboard.press("Escape");

      await expectNameKept(page, request, sessionToken);
      await expect(groupModal.modal).toBeHidden();
      expect(asked).toEqual([ASKS]);
    },
  );
});

const overlayExit = configureTest({ serverState: fixture() });

overlayExit.describe("Leaving the group form — decision table", () => {
  overlayExit(
    "Clicking the overlay asks, discards the edit and closes the dialog",
    async ({ actor, page, request, sessionToken }) => {
      const { groupModal } = actor.abilityTo(BrowseTheWeb);
      const asked = acceptingQuestions(page);
      await actor.attemptsTo(openGroupCard(START_NAME));

      await groupModal.enterEditMode();
      await groupModal.groupNameInput.fill("Never Saved");
      // The overlay is the dialog's backdrop; clicking its corner avoids the
      // panel in the middle.
      await groupModal.modal.click({ position: { x: 5, y: 5 } });

      await expectNameKept(page, request, sessionToken);
      await expect(groupModal.modal).toBeHidden();
      expect(asked).toEqual([ASKS]);
    },
  );
});

const noChangeExit = configureTest({ serverState: fixture() });

noChangeExit.describe("Leaving the group form — decision table", () => {
  noChangeExit(
    "Leaving without changing anything is a no-op, however you leave",
    async ({ actor, page, request, sessionToken }) => {
      const { groupModal } = actor.abilityTo(BrowseTheWeb);

      // The "without changes" column collapses to one case: nothing the four
      // exits do can alter state that was never edited.
      for (const leave of [
        async () => {
          await groupModal.enterEditMode();
          await groupModal.saveGroup();
        },
        async () => {
          await groupModal.enterEditMode();
          await groupModal.cancelButton.click();
        },
        async () => {
          await page.keyboard.press("Escape");
        },
      ]) {
        await actor.attemptsTo(openGroupCard(START_NAME));
        await leave();
        await expectNameKept(page, request, sessionToken);
        // Reopening shows the price the planner holds, and the account agrees.
        await page.keyboard.press("Escape");
        await actor.attemptsTo(openGroupCard(START_NAME));
        await expect(groupModal.priceDisplay).toHaveText("UAH 100.00");
        expect(
          await serverPriceOf(request, tokenOf(sessionToken), START_NAME),
        ).toBe(START_PRICE);
        await page.keyboard.press("Escape");
      }
    },
  );
});
