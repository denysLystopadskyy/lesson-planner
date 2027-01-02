import { PlacesBar } from "../ui/pages/places-bar";
import { configureTest, expect } from "../ui/fixtures/test";
import { plannerState } from "../ui/support/planner-state";
import { buildGroup } from "../ui/support/test-data";
import { BrowseTheWeb } from "../ui/screenplay/abilities/browse-the-web";
import {
  addGroup,
  editGroupInfo,
  openGroup,
} from "../ui/screenplay/tasks/group-tasks";
import { openCalendar, openGroups } from "../ui/screenplay/tasks/place-tasks";
import { groupRowLessonCount } from "../ui/screenplay/questions/group-questions";
import { groupInfoUpdated } from "../ui/screenplay/assertions/group-assertions";
import { emptyStateVisible } from "../ui/screenplay/assertions/planner-assertions";
import {
  readServer,
  serverGroupNames,
  serverGroups,
  serverPriceOf,
  tokenOf,
} from "../ui/support/server-state";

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

const emptyPlanner = configureTest();

emptyPlanner.describe("Ported groups", () => {
  emptyPlanner(
    "A group can be added from the empty state",
    async ({ actor }) => {
      await actor.attemptsTo(
        addGroup({ name: "Ported Group", price: 250, currency: "UAH" }),
        openGroups(),
      );

      await expect(
        await actor.asks(groupRowLessonCount("Ported Group")),
      ).toHaveText("in June");
    },
  );
});

const oneGroup = configureTest({
  serverState: plannerState({
    groups: [buildGroup({ name: "Editable", price: 100, currency: "UAH" })],
  }),
});

oneGroup.describe("Ported groups", () => {
  oneGroup(
    "Editing name, price and currency updates the card",
    async ({ actor, request, sessionToken }) => {
      await actor.attemptsTo(openGroup("Editable"));
      await actor.attemptsTo(
        editGroupInfo({ name: "Renamed", price: 321, currency: "PLN" }),
      );

      await actor.verifies(
        groupInfoUpdated({ name: "Renamed", price: 321, currency: "PLN" }),
      );
      await actor.attemptsTo(openCalendar());
      await expect
        .poll(() => serverGroups(request, tokenOf(sessionToken)))
        .toMatchObject([{ name: "Renamed", price: 321, currency: "PLN" }]);
    },
  );
});

const deletable = configureTest({
  serverState: plannerState({
    groups: [buildGroup({ name: "Doomed", price: 10, currency: "UAH" })],
  }),
});

deletable.describe("Ported groups", () => {
  deletable(
    "Deleting the only group returns the empty state",
    async ({ actor, request, sessionToken }) => {
      await actor.attemptsTo(openGroup("Doomed"));

      const { accountPage, groupPage } = actor.abilityTo(BrowseTheWeb);
      await groupPage.deleteGroup();
      await expect(accountPage.question).toContainText("Doomed");
      await accountPage.answer("Delete group");

      await actor.verifies(emptyStateVisible("empty state after delete"));
      await expect
        .poll(() => serverGroupNames(request, tokenOf(sessionToken)))
        .toEqual([]);
    },
  );
});

/**
 * The port must not inherit DEF-008 or DEF-009. Both are pinned against the
 * legacy app in `group-form-exits.spec.ts` and stay pinned there; these assert
 * the fixed behaviour here, unpinned, so a regression in the port fails loudly.
 */

const cancelRevertsPrice = configureTest({
  serverState: plannerState({
    groups: [buildGroup({ name: "Exit Fixture", price: 100, currency: "UAH" })],
  }),
});

cancelRevertsPrice.describe("Ported groups", () => {
  cancelRevertsPrice(
    "Cancel discards a price edit — DEF-008 is not inherited",
    async ({ actor, request, sessionToken }) => {
      const { accountPage, groupPage } = actor.abilityTo(BrowseTheWeb);
      await actor.attemptsTo(openGroup("Exit Fixture"));

      await groupPage.enterEditMode();
      await groupPage.groupPriceInput.fill("777");
      // Since batch 10.3 Cancel asks before something typed is lost.
      await groupPage.cancelButton.click();
      await accountPage.answer("Discard it");

      // The legacy app shows "UAH 777.00" here while storage still holds 100.
      // The screen is the oracle that counts: a save is debounced, so a read
      // of the account straight after would pass whatever the app did.
      await expect(groupPage.priceDisplay).toHaveText("UAH\u00a0100.00");
      expect(
        await serverPriceOf(request, tokenOf(sessionToken), "Exit Fixture"),
      ).toBe(100);
    },
  );
});

const priceKeepsName = configureTest({
  serverState: plannerState({
    groups: [buildGroup({ name: "Exit Fixture", price: 100, currency: "UAH" })],
  }),
});

priceKeepsName.describe("Ported groups", () => {
  priceKeepsName(
    "Changing the price keeps an unsaved name — DEF-009 is not inherited",
    async ({ actor }) => {
      const { groupPage } = actor.abilityTo(BrowseTheWeb);
      await actor.attemptsTo(openGroup("Exit Fixture"));

      await groupPage.enterEditMode();
      await groupPage.groupNameInput.fill("Typed But Unsaved");
      await groupPage.groupPriceInput.fill("250");
      await groupPage.groupPriceInput.blur();

      // In the legacy app the name box reverts to the stored name here.
      await expect(groupPage.groupNameInput).toHaveValue("Typed But Unsaved");
    },
  );
});

const markupName = configureTest();

markupName.describe("Ported groups", () => {
  markupName(
    "A name that looks like markup is shown as text — DEF-014 is not inherited",
    async ({ actor, page, request, sessionToken }) => {
      const { planner, groupPage } = actor.abilityTo(BrowseTheWeb);

      await planner.openAddGroup();
      await groupPage.groupNameInput.fill("<b>bold</b>");
      await groupPage.saveGroup();
      await page.keyboard.press("Escape");

      // The legacy card writes the name into `innerHTML` and renders a real
      // `<b>`, so the card reads "bold". React escapes, so there is nothing to
      // fix and nothing to pin — but there is something to protect, which is
      // why this assertion exists rather than a `fixme` in the legacy spec
      // being tagged for both apps.
      // Located by the frozen dataset hook, not by a styling class: the card's
      // classes are scoped to its component since batch 2b.7.
      await new PlacesBar(page).openGroups();
      const card = page.locator("[data-group-name]").first();
      await expect
        .poll(() => serverGroupNames(request, tokenOf(sessionToken)))
        .toEqual(["<b>bold</b>"]);
      await expect(card.locator("b")).toHaveCount(0);
      await new PlacesBar(page).openGroups();
      await expect(card.getByTestId("group-card-name")).toHaveText(
        "<b>bold</b>",
      );
    },
  );
});

const hookSubset = configureTest({
  serverState: plannerState({
    groups: [buildGroup({ name: "Hooked", price: 10, currency: "UAH" })],
  }),
});

hookSubset.describe("Ported groups", () => {
  hookSubset(
    "The group-level frozen hooks are present on the ported markup",
    async ({ actor }) => {
      const { planner } = actor.abilityTo(BrowseTheWeb);
      await actor.abilityTo(BrowseTheWeb).places.openGroups();
      const card = planner.groupRow("Hooked");

      // The four hooks this slice is responsible for. The remaining ten need
      // the monthly rows and calendar from 2a.3c, and the full contract spec
      // runs against /next/ from 2a.3d — see the batch page.
      await expect(card).toBeVisible();
      await expect(card).toHaveAttribute("data-group-index", "0");
      await actor.abilityTo(BrowseTheWeb).places.openGroups();
      await expect(card.getByTestId("group-card-name")).toHaveText("Hooked");
      await expect(card.getByTestId("group-card-lesson-count")).toHaveText(
        "in June",
      );
    },
  );
});

/**
 * DEF-026: renaming a group must not change the default currency. Since batch
 * 10.2 no edit of a group changes it, also not a new currency of the group: the
 * default has a field of its own. `planner-edits.ts` holds the rule, and these
 * two cases check that the app uses it (10.2, C14).
 */
const otherCurrency = configureTest({
  serverState: plannerState({
    groups: [buildGroup({ name: "In Zloty", price: 100, currency: "PLN" })],
    defaultCurrency: "UAH",
  }),
});

otherCurrency.describe("Ported groups — DEF-026", () => {
  otherCurrency(
    "Renaming a group in another currency keeps the default currency",
    async ({ actor, page, request, sessionToken }) => {
      const token = tokenOf(sessionToken);
      await actor.attemptsTo(
        openGroup("In Zloty"),
        editGroupInfo({ name: "Still Zloty", price: 100, currency: "PLN" }),
        openCalendar(),
      );
      await expect
        .poll(() => serverGroupNames(request, token))
        .toEqual(["Still Zloty"]);
      await expect(page.locator("#syncIndicator")).toHaveText(
        /^Saved \d\d:\d\d$/,
      );

      expect((await readServer(request, token)).settings?.body).toEqual({
        defaultCurrency: "UAH",
      });
    },
  );
});

const sameCurrency = configureTest({
  serverState: plannerState({
    groups: [buildGroup({ name: "In Hryvnia", price: 100, currency: "UAH" })],
    defaultCurrency: "UAH",
  }),
});

sameCurrency.describe("10.2 C14 the defaults — decision table testing", () => {
  sameCurrency(
    "A new currency of a group keeps the default currency",
    async ({ actor, page, request, sessionToken }) => {
      const token = tokenOf(sessionToken);
      await actor.attemptsTo(
        openGroup("In Hryvnia"),
        editGroupInfo({ name: "Now Zloty", price: 100, currency: "PLN" }),
        openCalendar(),
      );
      await expect
        .poll(() => serverGroupNames(request, token))
        .toEqual(["Now Zloty"]);
      await expect(page.locator("#syncIndicator")).toHaveText(
        /^Saved \d\d:\d\d$/,
      );

      const server = await readServer(request, token);
      expect(server.settings?.body).toEqual({ defaultCurrency: "UAH" });
    },
  );
});
