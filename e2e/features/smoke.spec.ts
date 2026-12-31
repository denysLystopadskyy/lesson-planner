import { configureTest, expect } from "../ui/fixtures/test";
import { plannerState } from "../ui/support/planner-state";
import { buildGroup } from "../ui/support/test-data";
import { E2E_EMAIL } from "../ui/support/sign-in";
import {
  addGroup,
  closeModalWithEscape,
  openGroupCard,
} from "../ui/screenplay/tasks/group-tasks";
import { groupCardLessonCount } from "../ui/screenplay/questions/group-questions";
import { emptyStateVisible } from "../ui/screenplay/assertions/planner-assertions";
import { BrowseTheWeb } from "../ui/screenplay/abilities/browse-the-web";

/**
 * Smoke suite. ISTQB technique: state transition testing.
 *
 * The states are: empty planner -> planner with one group, and modal closed ->
 * open -> closed. Each test drives one transition and asserts the state that
 * results from it.
 */

/**
 * The controls a user can reach when no dialog is open.
 *
 * Save/Load Backup joined in batch 3.3. Batch 6.4 moved them, with the CSV
 * buttons, under "Backup ▾": the menu is closed here, so they are not reachable. The list is exhaustive on purpose, so
 * a control appearing that nobody meant to add fails here with a readable diff
 * — which is what happened when the backup buttons landed, and is the check
 * working rather than the check being in the way.
 */
const TOOLBAR_BUTTONS = [
  "+ Add Group",
  "Edit Template",
  "Backup ▾",
  "Clear All Data",
];

/**
 * Everything reachable on the main screen with one group on it.
 *
 * The group name is a button since batch 2b.2 — that is how a keyboard reaches
 * a card at all. The list stays exhaustive rather than becoming a
 * "no dialog controls" check, because an exhaustive list is what catches a
 * control appearing that nobody meant to add.
 */
/**
 * The banner's other control, added in batch 5.3a. It is not a toolbar button —
 * the toolbar is about the planner's data and this is about who is using it —
 * so it is listed separately and sits after the toolbar in the tab order.
 *
 * Since batch 7.5 the planner opens only signed in, so this control is the
 * account button, named by her address. (It was "Sign in with Google" while
 * the planner also worked signed out.)
 */
const ACCOUNT_BUTTON = E2E_EMAIL;

const WEEK_BUTTONS = ["Previous week", "This week", "Next week"];

/** Batch 8.7: the card above the week, while a group needs details. */
const SETUP_BUTTON = "Start";

const REACHABLE_WITH_ONE_GROUP = [
  ...TOOLBAR_BUTTONS,
  ACCOUNT_BUTTON,
  // The week section (batch 8.1) shows for any group, even one without dates.
  SETUP_BUTTON,
  ...WEEK_BUTTONS,
  "Reachability Group",
];

const emptyPlanner = configureTest();

emptyPlanner("The planner opens on the empty state", async ({ actor }) => {
  // Given a planner with no groups, When the page loads,
  // Then the empty state invites the user to add one.
  await actor.verifies(
    emptyStateVisible("the empty state should invite the first group"),
  );
});

emptyPlanner("A group can be added from the empty state", async ({ actor }) => {
  // Given a planner with no groups
  // When the user adds a group
  await actor.attemptsTo(
    addGroup({ name: "Smoke Group", price: 250, currency: "UAH" }),
  );

  // Then its card appears, counting no lessons yet.
  await expect(
    await actor.asks(groupCardLessonCount("Smoke Group")),
  ).toHaveText("0 planned lessons");
});

/**
 * Covers the behavior change landed in plan batch 1.2: closed modals carry
 * `hidden`, so they leave the tab order and the accessibility tree. Before that
 * change all three dialogs stayed reachable while invisible.
 *
 * The assertion is deliberately made through roles rather than through the
 * `hidden` attribute. `hidden` is the mechanism; what matters to a keyboard or
 * screen-reader user is that the controls are simply not there.
 */
const oneGroup = configureTest({
  serverState: plannerState({
    groups: [buildGroup({ name: "Reachability Group" })],
  }),
});

oneGroup(
  "Closed modals stay out of the tab order and the accessibility tree",
  async ({ actor }) => {
    const { page, planner, groupModal, templateModal, reviewModal } =
      actor.abilityTo(BrowseTheWeb);

    // Given the planner with every dialog closed
    // Then only the toolbar is reachable.
    await expect(planner.addGroupButton).toBeVisible();
    await expect(
      page.getByRole("button"),
      "no dialog control should be reachable while every dialog is closed",
    ).toHaveText(REACHABLE_WITH_ONE_GROUP);

    for (const modal of [
      groupModal.modal,
      templateModal.modal,
      reviewModal.modal,
    ]) {
      await expect(modal).toBeHidden();
    }

    // When a dialog is opened, its controls join the accessibility tree.
    await actor.attemptsTo(openGroupCard("Reachability Group"));
    await expect(groupModal.modal).toBeVisible();
    await expect(
      page.getByRole("button"),
      "the open dialog should add controls beyond the toolbar",
    ).not.toHaveText(REACHABLE_WITH_ONE_GROUP);

    // When it is closed again, Then they leave it.
    await actor.attemptsTo(closeModalWithEscape());
    await expect(groupModal.modal).toBeHidden();
    await expect(
      page.getByRole("button"),
      "closing the dialog should return the page to the toolbar and the cards",
    ).toHaveText(REACHABLE_WITH_ONE_GROUP);
  },
);
