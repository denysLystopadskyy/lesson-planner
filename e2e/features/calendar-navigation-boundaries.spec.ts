import { configureTest, expect } from "../ui/fixtures/test";
import { plannerState } from "../ui/support/planner-state";
import { buildGroup } from "../ui/support/test-data";
import { BrowseTheWeb } from "../ui/screenplay/abilities/browse-the-web";
import { openGroupCard } from "../ui/screenplay/tasks/group-tasks";
import { openScheduleEditor } from "../ui/screenplay/tasks/schedule-tasks";
import { serverGroups, tokenOf } from "../ui/support/server-state";

/**
 * ISTQB technique: boundary value analysis on month and year navigation.
 *
 * The boundaries are the ends of the year, where stepping a month has to carry
 * into the next or previous one, and the year input itself, which accepts
 * anything the `number` type allows because it has no `min`, `max` or `step`.
 */

const GROUP = "Nav Fixture";

const fixture = () =>
  plannerState({
    groups: [buildGroup({ name: GROUP, price: 50, currency: "UAH" })],
  });

const forwardRollover = configureTest({
  signedIn: true,
  serverState: fixture(),
});

forwardRollover.describe(
  "Calendar navigation — boundary value analysis",
  () => {
    forwardRollover(
      "December steps forward into January of the next year",
      async ({ actor }) => {
        const { calendarEditor } = actor.abilityTo(BrowseTheWeb);
        await actor.attemptsTo(openGroupCard(GROUP), openScheduleEditor());

        await calendarEditor.monthSelect.selectOption("11");
        await calendarEditor.nextMonthButton.click();

        await expect(calendarEditor.monthSelect).toHaveValue("0");
        await expect(calendarEditor.yearInput).toHaveValue("2027");
      },
    );
  },
);

const backwardRollover = configureTest({
  signedIn: true,
  serverState: fixture(),
});

backwardRollover.describe(
  "Calendar navigation — boundary value analysis",
  () => {
    backwardRollover(
      "January steps back into December of the previous year",
      async ({ actor }) => {
        const { calendarEditor } = actor.abilityTo(BrowseTheWeb);
        await actor.attemptsTo(openGroupCard(GROUP), openScheduleEditor());

        await calendarEditor.monthSelect.selectOption("0");
        await calendarEditor.prevMonthButton.click();

        await expect(calendarEditor.monthSelect).toHaveValue("11");
        await expect(calendarEditor.yearInput).toHaveValue("2025");
      },
    );
  },
);

const todayReturns = configureTest({ signedIn: true, serverState: fixture() });

todayReturns.describe("Calendar navigation — boundary value analysis", () => {
  todayReturns(
    "Today returns to the pinned month from anywhere",
    async ({ actor }) => {
      const { calendarEditor } = actor.abilityTo(BrowseTheWeb);
      await actor.attemptsTo(openGroupCard(GROUP), openScheduleEditor());

      await calendarEditor.setMonthYear(2031, 0);
      await expect(calendarEditor.yearInput).toHaveValue("2031");

      await calendarEditor.todayButton.click();

      // June 2026 is the fixed instant the suite runs at — see support/clock.ts.
      await expect(calendarEditor.monthSelect).toHaveValue("5");
      await expect(calendarEditor.yearInput).toHaveValue("2026");
    },
  );
});

const malformedYear = configureTest({ signedIn: true, serverState: fixture() });

malformedYear.describe("Calendar navigation — boundary value analysis", () => {
  malformedYear(
    "A one-digit year cannot produce a corrupt month key",
    async ({ actor, request, sessionToken }) => {
      const { calendarEditor } = actor.abilityTo(BrowseTheWeb);
      await actor.attemptsTo(openGroupCard(GROUP), openScheduleEditor());

      // When a single digit is typed into the year
      await calendarEditor.yearInput.fill("5");
      await calendarEditor.yearInput.press("Tab");

      // Then the saved key is still a real month. Before batch 3.2 neither
      // half held: the year was accepted as `5`, the day cells carried dates
      // like `5-12-01`, and saving wrote that whole date in as the month key.
      // The app's own CSV export then re-imported as `Invalid month format`,
      // so a backup taken afterwards could not be restored.
      //
      // The input is the half that fixes it: an unusable year stays in the
      // field and is never committed, and the field returns to the last good
      // year when focus leaves.
      await calendarEditor.calendar.locator("[data-date]").first().click();
      await calendarEditor.saveButton.click();

      // The account holds exactly one month key, and it is a real month. The
      // poll waits for the save, and it also fails when no key arrives, so the
      // check cannot pass over an empty list.
      await expect
        .poll(async () =>
          Object.keys(
            (await serverGroups(request, tokenOf(sessionToken)))[0]
              ?.monthlyOverrides ?? {},
          ),
        )
        .toEqual([expect.stringMatching(/^\d{4}-\d{2}$/)]);
    },
  );
});
