import { configureTest, expect } from "../ui/fixtures/test";
import { plannerState } from "../ui/support/planner-state";
import { buildGroup } from "../ui/support/test-data";
import { BrowseTheWeb } from "../ui/screenplay/abilities/browse-the-web";
import { answerQuestion } from "../ui/screenplay/tasks/account-tasks";
import { openGroup } from "../ui/screenplay/tasks/group-tasks";
import { openScheduleEditor } from "../ui/screenplay/tasks/schedule-tasks";
import { serverGroups, tokenOf } from "../ui/support/server-state";

/**
 * ISTQB technique: state transition testing on the calendar editor.
 *
 * States: the page of the group, and the page of its dates with a pending
 * selection. Transitions out of the dates are Done and Cancel, and they are not
 * interchangeable — Done keeps, Cancel asks and discards. Both lead back to the
 * page of the group. Escape was a third one while the dates were in a dialog
 * (DEF-012, until batch 10.3); another place and the browser's Back are in
 * `places.spec.ts`.
 *
 * The clock is pinned, so the editor always opens on June 2026 and these tests
 * do not drift.
 */

const GROUP = "Calendar Fixture";

const fixture = () =>
  plannerState({
    groups: [buildGroup({ name: GROUP, price: 50, currency: "UAH" })],
  });

/** The month keys the group has overrides for, straight out of her account. */
const overrideKeys = async (
  request: import("@playwright/test").APIRequestContext,
  sessionToken: string | null,
) =>
  Object.keys(
    (await serverGroups(request, tokenOf(sessionToken)))[0]?.monthlyOverrides ??
      {},
  );

const openEditor = configureTest({
  serverState: fixture(),
});

openEditor.describe("Calendar editing — state transition testing", () => {
  openEditor(
    "Opening the dates leaves the page of the group and shows the pinned month",
    async ({ actor }) => {
      const { calendarEditor, groupPage } = actor.abilityTo(BrowseTheWeb);

      // Given the group overview
      await actor.attemptsTo(openGroup(GROUP));
      await expect(groupPage.monthlySection).toBeVisible();

      // When the schedule editor opens
      await actor.attemptsTo(openScheduleEditor());

      // Then the two swap, and the calendar starts on the pinned month.
      await expect(calendarEditor.container).toBeVisible();
      await expect(groupPage.monthlySection).toBeHidden();
      await expect(calendarEditor.monthSelect).toHaveValue("5");
      await expect(calendarEditor.yearInput).toHaveValue("2026");
    },
  );
});

const doneExit = configureTest({
  serverState: fixture(),
});

doneExit.describe("Calendar editing — state transition testing", () => {
  doneExit(
    "Done keeps the selection and returns to the list",
    async ({ actor, request, sessionToken }) => {
      const { calendarEditor, groupPage } = actor.abilityTo(BrowseTheWeb);
      await actor.attemptsTo(openGroup(GROUP), openScheduleEditor());

      // When two days are picked and Done is pressed
      await calendarEditor.dayCell(2026, 5, 8).click();
      await calendarEditor.dayCell(2026, 5, 15).click();
      await calendarEditor.saveButton.click();

      // Then the month is saved to her account (after the debounce, so the
      // spec waits for the server and not for a clock) and the overview is back.
      await expect
        .poll(() => overrideKeys(request, sessionToken))
        .toEqual(["2026-06"]);
      await expect(groupPage.monthlySection).toBeVisible();
      await expect(calendarEditor.container).toBeHidden();
    },
  );
});

const cancelExit = configureTest({
  serverState: fixture(),
});

cancelExit.describe("Calendar editing — state transition testing", () => {
  cancelExit(
    "Cancel asks, discards the selection and returns to the list",
    async ({ actor, request, sessionToken }) => {
      const { calendarEditor, groupPage, monthlyOverrides } =
        actor.abilityTo(BrowseTheWeb);
      await actor.attemptsTo(openGroup(GROUP), openScheduleEditor());

      await calendarEditor.dayCell(2026, 5, 8).click();
      await calendarEditor.cancelButton.click();
      await actor.attemptsTo(answerQuestion("Discard them"));

      // Nothing kept, and the page of the group is back. The screen is
      // the oracle that matters here: the account is empty of overrides before
      // the edit, so an immediate read of it would pass whatever the app did
      // with the pending day (the save is debounced). The list shows June with
      // no lessons, and the account still holds the seeded group with no
      // override.
      await expect(monthlyOverrides.lessonCount("2026-06")).toHaveText(
        "each person, 0 lessons",
      );
      expect(await overrideKeys(request, sessionToken)).toEqual([]);
      await expect(groupPage.monthlySection).toBeVisible();
    },
  );
});
