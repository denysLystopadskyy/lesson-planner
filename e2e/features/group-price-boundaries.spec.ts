import { configureTest, expect } from "../ui/fixtures/test";
import { plannerState } from "../ui/support/planner-state";
import { BrowseTheWeb } from "../ui/screenplay/abilities/browse-the-web";
import {
  serverGroupNames,
  serverPriceOf,
  tokenOf,
} from "../ui/support/server-state";

/**
 * ISTQB technique: 3-value boundary value analysis on the default price.
 *
 * A price is from 0 to 1,000,000 with at most two decimals (batch 8.2). Each
 * boundary is tried with its neighbour on both sides. These cases replace the
 * pinned -5 and 999999999, which the app accepted until this batch.
 */

const signedInEmpty = () =>
  configureTest({
    plannerState: plannerState({ groups: [] }),
    signedIn: true,
  });

/** Typed text, and the value the account holds afterwards. */
const ACCEPTED: readonly (readonly [string, number])[] = [
  ["0", 0],
  ["0.01", 0.01],
  ["999999.99", 999999.99],
  ["1000000", 1000000],
  ["19.99", 19.99],
  // An empty field is 0, as it was before the limits (ruling 6).
  ["", 0],
];

const REFUSED: readonly string[] = ["-0.01", "1000000.01", "19.999"];

for (const [typed, stored] of ACCEPTED) {
  const priceTest = signedInEmpty();

  priceTest.describe("Default price — 3-value boundary value analysis", () => {
    priceTest(
      `A price of "${typed}" is stored as ${String(stored)}`,
      async ({ actor, request, sessionToken }) => {
        const { planner, groupModal } = actor.abilityTo(BrowseTheWeb);
        // Brackets, because the app trims a name and the text may be empty.
        const name = `Price [${typed}]`;

        // Given an empty planner
        // When a group is saved with this price
        await planner.openAddGroupModal();
        await groupModal.groupNameInput.fill(name);
        await groupModal.groupPriceInput.fill(typed);
        await groupModal.saveButton.click();

        // Then the value the account holds is exactly this (saved after the
        // debounce, so the spec waits for the server and not for a clock).
        await expect
          .poll(() => serverPriceOf(request, tokenOf(sessionToken), name))
          .toBe(stored);
      },
    );
  });
}

for (const typed of REFUSED) {
  const refusedTest = signedInEmpty();

  refusedTest.describe(
    "Default price — 3-value boundary value analysis",
    () => {
      refusedTest(
        `A price of "${typed}" is refused`,
        async ({ actor, request, sessionToken }) => {
          const { planner, groupModal } = actor.abilityTo(BrowseTheWeb);
          const name = `Price [${typed}]`;

          // Given an empty planner
          // When a group is saved with this price
          await planner.openAddGroupModal();
          await groupModal.groupNameInput.fill(name);
          await groupModal.groupPriceInput.fill(typed);
          await groupModal.saveButton.click();

          // Then the form stays open and names the group and the value
          await expect(groupModal.priceError).toContainText(`“${name}”`);
          await expect(groupModal.priceError).toContainText(typed);
          await expect(groupModal.saveButton).toBeVisible();
          expect(
            await serverGroupNames(request, tokenOf(sessionToken)),
          ).toEqual([]);
        },
      );
    },
  );
}

/**
 * DEF-044. Enter saves without the field losing focus, so React had not yet
 * written the typed value into the field's `value` attribute, and the browser
 * refused 19.99 as not a whole step.
 */
const enterKey = signedInEmpty();

enterKey.describe("Default price — 3-value boundary value analysis", () => {
  enterKey(
    "A price of 19.99 is saved with the Enter key",
    async ({ actor, request, sessionToken }) => {
      const { planner, groupModal } = actor.abilityTo(BrowseTheWeb);

      await planner.openAddGroupModal();
      await groupModal.groupNameInput.fill("Enter");
      await groupModal.groupPriceInput.fill("19.99");
      await groupModal.groupPriceInput.press("Enter");

      await expect
        .poll(() => serverPriceOf(request, tokenOf(sessionToken), "Enter"))
        .toBe(19.99);
    },
  );
});

/**
 * A number field hands the app an empty string for text it cannot read, such as
 * a lone minus sign. Saving that as 0 would be a silent change.
 */
const unreadable = signedInEmpty();

unreadable.describe("Default price — 3-value boundary value analysis", () => {
  unreadable(
    "Text that is not a number is refused, not saved as 0",
    async ({ actor, request, sessionToken }) => {
      const { planner, groupModal } = actor.abilityTo(BrowseTheWeb);

      await planner.openAddGroupModal();
      await groupModal.groupNameInput.fill("Unreadable");
      await groupModal.groupPriceInput.fill("");
      await groupModal.groupPriceInput.pressSequentially("-");
      await groupModal.saveButton.click();

      await expect(groupModal.priceError).toContainText("not a number");
      expect(await serverGroupNames(request, tokenOf(sessionToken))).toEqual(
        [],
      );
    },
  );
});
