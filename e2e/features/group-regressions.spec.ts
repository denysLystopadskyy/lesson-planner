import { configureTest, expect } from "../ui/fixtures/test";
import { plannerState } from "../ui/support/planner-state";
import { buildGroup } from "../ui/support/test-data";
import { BrowseTheWeb } from "../ui/screenplay/abilities/browse-the-web";
import {
  addGroup,
  closeModalWithEscape,
  deleteGroup,
  editGroupInfo,
  openGroupCard,
} from "../ui/screenplay/tasks/group-tasks";
import { groupCardLessonCount } from "../ui/screenplay/questions/group-questions";
import { groupInfoUpdated } from "../ui/screenplay/assertions/group-assertions";
import { emptyStateVisible } from "../ui/screenplay/assertions/planner-assertions";
import { storedGroupNames, storedPriceOf } from "../ui/support/planner-storage";
import { serverGroupNames, tokenOf } from "../ui/support/server-state";

/**
 * Group CRUD, plus the three things the legacy page got wrong and this app does
 * not.
 *
 * DEF-008 (Cancel did not revert a price), DEF-009 (a price change wiped an
 * unsaved name) and DEF-014 (a name containing markup was parsed as markup)
 * were pinned against the legacy page until batch 2a.4 deleted it. None of them
 * needed fixing here — each disappeared as a consequence of controlled inputs
 * and React's escaping — so they are asserted plainly rather than pinned. That
 * is what stops a later refactor quietly bringing one back.
 */

const emptyPlanner = configureTest({
  plannerState: plannerState({ groups: [] }),
  signedIn: true,
});

emptyPlanner.describe("Ported groups", () => {
  emptyPlanner(
    "A group can be added from the empty state",
    async ({ actor }) => {
      await actor.attemptsTo(
        addGroup({ name: "Ported Group", price: 250, currency: "UAH" }),
      );

      await expect(
        await actor.asks(groupCardLessonCount("Ported Group")),
      ).toHaveText("0 planned lessons");
    },
  );
});

const oneGroup = configureTest({
  plannerState: plannerState({
    groups: [buildGroup({ name: "Editable", price: 100, currency: "UAH" })],
  }),
});

oneGroup.describe("Ported groups", () => {
  oneGroup(
    "Editing name, price and currency updates the card",
    async ({ actor, page, storagePrefix }) => {
      await actor.attemptsTo(openGroupCard("Editable"));
      await actor.attemptsTo(
        editGroupInfo({ name: "Renamed", price: 321, currency: "PLN" }),
      );

      await actor.verifies(
        groupInfoUpdated({ name: "Renamed", price: 321, currency: "PLN" }),
      );
      await actor.attemptsTo(closeModalWithEscape());
      expect(await storedGroupNames(page, storagePrefix)).toEqual(["Renamed"]);
      expect(await storedPriceOf(page, "Renamed", storagePrefix)).toBe(321);
    },
  );
});

const deletable = configureTest({
  plannerState: plannerState({
    groups: [buildGroup({ name: "Doomed", price: 10, currency: "UAH" })],
  }),
});

deletable.describe("Ported groups", () => {
  deletable(
    "Deleting the only group returns the empty state",
    async ({ actor, page, storagePrefix }) => {
      await actor.attemptsTo(openGroupCard("Doomed"));

      const dialogPromise = page.waitForEvent("dialog");
      const deletePromise = actor.attemptsTo(deleteGroup());
      const dialog = await dialogPromise;
      expect(dialog.message()).toContain("Doomed");
      await dialog.accept();
      await deletePromise;

      await actor.verifies(emptyStateVisible("empty state after delete"));
      expect(await storedGroupNames(page, storagePrefix)).toEqual([]);
    },
  );
});

/**
 * The port must not inherit DEF-008 or DEF-009. Both are pinned against the
 * legacy app in `group-form-exits.spec.ts` and stay pinned there; these assert
 * the fixed behaviour here, unpinned, so a regression in the port fails loudly.
 */

const cancelRevertsPrice = configureTest({
  plannerState: plannerState({
    groups: [buildGroup({ name: "Exit Fixture", price: 100, currency: "UAH" })],
  }),
});

cancelRevertsPrice.describe("Ported groups", () => {
  cancelRevertsPrice(
    "Cancel discards a price edit — DEF-008 is not inherited",
    async ({ actor, page, storagePrefix }) => {
      const { groupModal } = actor.abilityTo(BrowseTheWeb);
      await actor.attemptsTo(openGroupCard("Exit Fixture"));

      await groupModal.enterEditMode();
      await groupModal.groupPriceInput.fill("777");
      await groupModal.cancelButton.click();

      // The legacy app shows "UAH 777.00" here while storage still holds 100.
      await expect(groupModal.priceDisplay).toHaveText("UAH 100.00");
      expect(await storedPriceOf(page, "Exit Fixture", storagePrefix)).toBe(
        100,
      );
    },
  );
});

const priceKeepsName = configureTest({
  plannerState: plannerState({
    groups: [buildGroup({ name: "Exit Fixture", price: 100, currency: "UAH" })],
  }),
});

priceKeepsName.describe("Ported groups", () => {
  priceKeepsName(
    "Changing the price keeps an unsaved name — DEF-009 is not inherited",
    async ({ actor }) => {
      const { groupModal } = actor.abilityTo(BrowseTheWeb);
      await actor.attemptsTo(openGroupCard("Exit Fixture"));

      await groupModal.enterEditMode();
      await groupModal.groupNameInput.fill("Typed But Unsaved");
      await groupModal.groupPriceInput.fill("250");
      await groupModal.groupPriceInput.blur();

      // In the legacy app the name box reverts to the stored name here.
      await expect(groupModal.groupNameInput).toHaveValue("Typed But Unsaved");
    },
  );
});

const markupName = configureTest({
  plannerState: plannerState({ groups: [] }),
  signedIn: true,
});

markupName.describe("Ported groups", () => {
  markupName(
    "A name that looks like markup is shown as text — DEF-014 is not inherited",
    async ({ actor, page, request, sessionToken }) => {
      const { planner, groupModal } = actor.abilityTo(BrowseTheWeb);

      await planner.openAddGroupModal();
      await groupModal.groupNameInput.fill("<b>bold</b>");
      await groupModal.saveGroup();
      await page.keyboard.press("Escape");

      // The legacy card writes the name into `innerHTML` and renders a real
      // `<b>`, so the card reads "bold". React escapes, so there is nothing to
      // fix and nothing to pin — but there is something to protect, which is
      // why this assertion exists rather than a `fixme` in the legacy spec
      // being tagged for both apps.
      // Located by the frozen dataset hook, not by a styling class: the card's
      // classes are scoped to its component since batch 2b.7.
      const card = page.locator("[data-group-name]").first();
      await expect
        .poll(() => serverGroupNames(request, tokenOf(sessionToken)))
        .toEqual(["<b>bold</b>"]);
      await expect(card.locator("b")).toHaveCount(0);
      await expect(card.getByTestId("group-card-name")).toHaveText(
        "<b>bold</b>",
      );
    },
  );
});

const hookSubset = configureTest({
  plannerState: plannerState({
    groups: [buildGroup({ name: "Hooked", price: 10, currency: "UAH" })],
  }),
});

hookSubset.describe("Ported groups", () => {
  hookSubset(
    "The group-level frozen hooks are present on the ported markup",
    async ({ actor }) => {
      const { planner } = actor.abilityTo(BrowseTheWeb);
      const card = planner.groupCard("Hooked");

      // The four hooks this slice is responsible for. The remaining ten need
      // the monthly rows and calendar from 2a.3c, and the full contract spec
      // runs against /next/ from 2a.3d — see the batch page.
      await expect(card).toBeVisible();
      await expect(card).toHaveAttribute("data-group-index", "0");
      await expect(card.getByTestId("group-card-name")).toHaveText("Hooked");
      await expect(card.getByTestId("group-card-lesson-count")).toHaveText(
        "0 planned lessons",
      );
    },
  );
});

/**
 * The markup-name case in **local mode**, which still runs on Vercel for a
 * signed-out browser that holds data (start rule R4; batch 6.3, review M10). The case above runs signed in because an empty
 * browser shows the sign-in screen; a stored template is data in the browser,
 * so this one stays local and reads `localStorage`.
 */
const markupNameLocal = configureTest({
  plannerState: plannerState({
    groups: [],
    template: "Lessons in {{month}}: {{lessons}}",
  }),
});

markupNameLocal.describe(
  "Ported groups, local mode — equivalence partitioning on the group name",
  () => {
    markupNameLocal(
      "A name that looks like markup is shown as text (local mode)",
      async ({ actor, page, storagePrefix }) => {
        const { planner, groupModal } = actor.abilityTo(BrowseTheWeb);

        await planner.openAddGroupModal();
        await groupModal.groupNameInput.fill("<b>bold</b>");
        await groupModal.saveGroup();
        await page.keyboard.press("Escape");

        const card = page.locator("[data-group-name]").first();
        expect(await storedGroupNames(page, storagePrefix)).toEqual([
          "<b>bold</b>",
        ]);
        await expect(card.locator("b")).toHaveCount(0);
        await expect(card.getByTestId("group-card-name")).toHaveText(
          "<b>bold</b>",
        );
      },
    );
  },
);
