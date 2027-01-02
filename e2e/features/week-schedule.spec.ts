import { configureTest, expect } from "../ui/fixtures/test";
import { plannerState } from "../ui/support/planner-state";
import { buildGroup } from "../ui/support/test-data";
import { openGroup } from "../ui/screenplay/tasks/group-tasks";
import { openCalendar } from "../ui/screenplay/tasks/place-tasks";
import {
  openScheduleEditor,
  saveDateChanges,
  selectCalendarDay,
} from "../ui/screenplay/tasks/schedule-tasks";
import {
  goBackInHistory,
  openWeekLink,
  returnToThePageAt,
  returnToTheWindowAt,
  showNextWeek,
  showPreviousWeek,
  showToday,
} from "../ui/screenplay/tasks/week-tasks";
import {
  historyLength,
  weekAnnouncement,
  weekLessons,
  weekTitle,
} from "../ui/screenplay/questions/week-questions";
import { BrowseTheWeb } from "../ui/screenplay/abilities/browse-the-web";

/**
 * The week on the calendar — plan batch 8.1, on the page of batch 10.4.
 *
 * The browser clock is fixed at Monday 15 June 2026, in UTC. Group "Alpha" has
 * lessons on 15, 17 and 22 June. Group "Beta" has 14, 17 and 21 June.
 *
 * Beta is stored first, and its dates are stored backwards, on purpose. In this
 * order a list that is not sorted shows Beta's rows first, so the order test
 * fails. Stored as Alpha, then Beta, the planner was already in order, and the
 * seeded fault "lessons are not sorted" passed here (batch 8.1, fault seeding).
 */

const twoGroups = () =>
  plannerState({
    groups: [
      buildGroup({
        name: "Beta",
        dates: ["2026-06-21", "2026-06-17", "2026-06-14"],
      }),
      buildGroup({
        name: "Alpha",
        dates: ["2026-06-15", "2026-06-17", "2026-06-22"],
      }),
    ],
  });

const withGroups = configureTest({
  serverState: twoGroups(),
});

const THIS_WEEK = "15–21 Jun 2026";
const NEXT_WEEK = "22–28 Jun 2026";

withGroups.describe(
  "The week: moving between weeks — state transition testing",
  () => {
    withGroups("Next week, then Back", async ({ actor, page }) => {
      await expect(await actor.asks(weekTitle())).toHaveText(THIS_WEEK);
      await actor.attemptsTo(showNextWeek());
      await expect(await actor.asks(weekTitle())).toHaveText(NEXT_WEEK);
      await expect
        .poll(() => actor.asks(weekLessons()))
        .toEqual(["Mon 22 Jun no time Alpha"]);
      await expect(page).toHaveURL(/#\/week\/2026-06-22$/);

      await actor.attemptsTo(goBackInHistory());
      await expect(await actor.asks(weekTitle())).toHaveText(THIS_WEEK);
    });

    withGroups("Previous week, then Today", async ({ actor, page }) => {
      await expect(await actor.asks(weekTitle())).toHaveText(THIS_WEEK);
      await actor.attemptsTo(showPreviousWeek());
      await expect(await actor.asks(weekTitle())).toHaveText("8–14 Jun 2026");
      await expect
        .poll(() => actor.asks(weekLessons()))
        .toEqual(["Sun 14 Jun no time Beta"]);

      await actor.attemptsTo(showToday());
      await expect(await actor.asks(weekTitle())).toHaveText(THIS_WEEK);
      await expect(page).toHaveURL(/#\/$/);
    });

    withGroups(
      "A link to any day opens the week of that day",
      async ({ actor, resolvedBaseURL, basePath }) => {
        await actor.attemptsTo(
          openWeekLink(
            "#/week/2026-06-18",
            new URL(basePath, resolvedBaseURL).toString(),
          ),
        );
        await expect(await actor.asks(weekTitle())).toHaveText(THIS_WEEK);
      },
    );

    withGroups(
      "DEF-038 Today, on this week, adds no history entry",
      async ({ actor }) => {
        const before = await actor.asks(historyLength());
        await actor.attemptsTo(showToday());
        expect(await actor.asks(historyLength())).toBe(before);
      },
    );
  },
);

withGroups.describe(
  "The week: what the section shows — equivalence partitioning",
  () => {
    withGroups(
      "This week lists every group's lessons in order",
      async ({ actor }) => {
        await expect(await actor.asks(weekTitle())).toHaveText(THIS_WEEK);
        await expect
          .poll(() => actor.asks(weekLessons()))
          .toEqual([
            "Mon 15 Jun no time Alpha today",
            "Wed 17 Jun no time Alpha",
            "Wed 17 Jun no time Beta",
            "Sun 21 Jun no time Beta",
          ]);
      },
    );

    withGroups(
      "A week with no lesson shows none",
      async ({ actor, resolvedBaseURL, basePath }) => {
        await actor.attemptsTo(
          openWeekLink(
            "#/week/2026-07-06",
            new URL(basePath, resolvedBaseURL).toString(),
          ),
        );
        await expect(await actor.asks(weekTitle())).toHaveText("6–12 Jul 2026");
        await expect.poll(() => actor.asks(weekLessons())).toEqual([]);
      },
    );
  },
);

const noGroup = configureTest({ serverState: plannerState() });

noGroup.describe("The week: no group at all — equivalence partitioning", () => {
  noGroup(
    "The calendar is not shown; the empty state is",
    async ({ actor }) => {
      const { planner, calendarPage } = actor.abilityTo(BrowseTheWeb);
      await expect(planner.emptyState).toBeVisible();
      await expect(calendarPage.title).toHaveCount(0);
    },
  );
});

withGroups.describe(
  "The week: changes while the page is open — scenario-based testing",
  () => {
    withGroups(
      "A date added in the calendar shows as a row",
      async ({ actor }) => {
        await expect(await actor.asks(weekTitle())).toHaveText(THIS_WEEK);
        await actor.attemptsTo(
          openGroup("Alpha"),
          openScheduleEditor(),
          selectCalendarDay(2026, 5, 16),
          saveDateChanges(),
          openCalendar(),
        );
        await expect
          .poll(() => actor.asks(weekLessons()))
          .toEqual([
            "Mon 15 Jun no time Alpha today",
            "Tue 16 Jun no time Alpha",
            "Wed 17 Jun no time Alpha",
            "Wed 17 Jun no time Beta",
            "Sun 21 Jun no time Beta",
          ]);
      },
    );

    withGroups(
      "The clock moves to the next Monday and the page becomes visible",
      async ({ actor }) => {
        await expect(await actor.asks(weekTitle())).toHaveText(THIS_WEEK);
        await actor.attemptsTo(
          returnToThePageAt(new Date("2026-06-22T00:05:00.000Z")),
        );
        await expect(await actor.asks(weekTitle())).toHaveText(NEXT_WEEK);
      },
    );

    withGroups(
      "DEF-036 Back on this week by Next and Previous, the page still follows the clock",
      async ({ actor }) => {
        await actor.attemptsTo(showNextWeek(), showPreviousWeek());
        await expect(await actor.asks(weekTitle())).toHaveText(THIS_WEEK);
        await actor.attemptsTo(
          returnToThePageAt(new Date("2026-06-22T00:05:00.000Z")),
        );
        await expect(await actor.asks(weekTitle())).toHaveText(NEXT_WEEK);
      },
    );

    withGroups(
      "DEF-037 The clock moves to the next Monday and the window gets focus",
      async ({ actor }) => {
        await expect(await actor.asks(weekTitle())).toHaveText(THIS_WEEK);
        await actor.attemptsTo(
          returnToTheWindowAt(new Date("2026-06-22T00:05:00.000Z")),
        );
        await expect(await actor.asks(weekTitle())).toHaveText(NEXT_WEEK);
      },
    );

    withGroups(
      "A group opened and closed from next week",
      async ({ actor }) => {
        await expect(await actor.asks(weekTitle())).toHaveText(THIS_WEEK);
        await actor.attemptsTo(showNextWeek());
        await expect(await actor.asks(weekTitle())).toHaveText(NEXT_WEEK);

        await actor.attemptsTo(openGroup("Alpha"));
        // The week is not forgotten while she is on another page.
        await actor.attemptsTo(openCalendar());
        await expect(await actor.asks(weekTitle())).toHaveText(NEXT_WEEK);
      },
    );
  },
);

withGroups.describe("The week: screen reader — checklist-based testing", () => {
  withGroups(
    "DEF-039 A new week is announced to a screen reader",
    async ({ actor }) => {
      await actor.attemptsTo(showNextWeek());
      await expect(await actor.asks(weekAnnouncement())).toContainText(
        NEXT_WEEK,
      );
    },
  );
});

const longName = "W".repeat(120);
const longNameState = configureTest({
  serverState: plannerState({
    groups: [buildGroup({ name: longName, dates: ["2026-06-16"] })],
  }),
});

longNameState.describe(
  "The week: a very long group name — error guessing",
  () => {
    longNameState(
      "At 375 pixels wide the page does not scroll sideways",
      async ({ actor, page }) => {
        await page.setViewportSize({ width: 375, height: 812 });
        await expect
          .poll(() => actor.asks(weekLessons()))
          .toEqual([`Tue 16 Jun no time ${longName}`]);
        await expect
          .poll(() =>
            page.evaluate(
              () =>
                document.documentElement.scrollWidth -
                document.documentElement.clientWidth,
            ),
          )
          .toBeLessThanOrEqual(0);
      },
    );
  },
);
