import { configureTest, expect } from "../ui/fixtures/test";
import { plannerState } from "../ui/support/planner-state";
import { buildGroup } from "../ui/support/test-data";
import { addGroup, openGroup } from "../ui/screenplay/tasks/group-tasks";
import { openCalendar, openGroups } from "../ui/screenplay/tasks/place-tasks";
import { groupRowLessonCount } from "../ui/screenplay/questions/group-questions";
import { emptyStateVisible } from "../ui/screenplay/assertions/planner-assertions";
import { BrowseTheWeb } from "../ui/screenplay/abilities/browse-the-web";

/**
 * Smoke suite. ISTQB technique: state transition testing.
 *
 * The states are: empty planner -> planner with one group, and the pages that
 * she goes through. Each test drives one transition and asserts the state that
 * results from it.
 */

/** The three places, on every page (batch 10.3). */
const PLACES = ["Calendar", "Groups", "Account"];

/**
 * Everything reachable on Calendar. The list is exhaustive on purpose, so a
 * control appearing that nobody meant to add fails here with a readable diff.
 * **+ Add Group** and the groups left this page in batch 10.3.
 */
const REACHABLE_ON_CALENDAR = [
  ...PLACES,
  // The calendar (batch 10.4) shows for any group, even one without dates.
  "", // Previous week
  "", // Next week
  "Today",
  "+ Add lesson",
  "RGReachability Group", // The filter: its letters, then its name
];

/** The same for Groups, with one group that needs details and has no lesson. */
const REACHABLE_ON_GROUPS = [
  ...PLACES,
  "", // Previous month
  "", // Next month
  "+ Add Group",
  "Start",
  "Reachability Group",
  "Enter details",
  "Edit Schedule",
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

  // Then its row appears, with no lessons yet.
  await actor.attemptsTo(openGroups());
  await expect(await actor.asks(groupRowLessonCount("Smoke Group"))).toHaveText(
    "in June",
  );
});

/**
 * Covers the behavior change landed in plan batch 1.2: what is not open is not
 * reachable either. Before that change all three dialogs stayed in the tab order
 * while invisible.
 *
 * The assertion is deliberately made through roles. What matters to a keyboard or
 * screen-reader user is that the controls are simply not there.
 */
const oneGroup = configureTest({
  serverState: plannerState({
    groups: [buildGroup({ name: "Reachability Group" })],
  }),
});

oneGroup("Each page has its own controls and no others", async ({ actor }) => {
  const { page, reviewModal } = actor.abilityTo(BrowseTheWeb);

  await expect(page.getByRole("button")).toHaveText(REACHABLE_ON_CALENDAR);
  await expect(reviewModal.modal).toBeHidden();

  await actor.attemptsTo(openGroups());
  await expect(page.getByRole("button")).toHaveText(REACHABLE_ON_GROUPS);

  await actor.attemptsTo(openGroup("Reachability Group"));
  await expect(page.getByRole("button")).toHaveText([
    ...PLACES,
    "All groups",
    "Edit",
    "Edit Schedule",
    // The current month has a row, and no message without a lesson.
    "June 2026",
    "Delete Group",
  ]);

  await actor.attemptsTo(openCalendar());
  await expect(page.getByRole("button")).toHaveText(REACHABLE_ON_CALENDAR);
});
