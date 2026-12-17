import { configureTest, expect } from "../ui/fixtures/test";
import { plannerState } from "../ui/support/planner-state";
import { buildGroup } from "../ui/support/test-data";
import {
  closeModalWithEscape,
  openGroupCard,
} from "../ui/screenplay/tasks/group-tasks";
import {
  openScheduleEditor,
  saveDateChanges,
  selectCalendarDay,
} from "../ui/screenplay/tasks/schedule-tasks";
import {
  goBackInHistory,
  openWeekLink,
  returnToThePageAt,
  showNextWeek,
  showPreviousWeek,
  showThisWeek,
} from "../ui/screenplay/tasks/week-tasks";
import {
  noLessonsSentence,
  weekLessons,
  weekTitle,
} from "../ui/screenplay/questions/week-questions";
import { BrowseTheWeb } from "../ui/screenplay/abilities/browse-the-web";

/**
 * The week on the main page — plan batch 8.1.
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
  signedIn: true,
  serverState: twoGroups(),
});

const THIS_WEEK = "Week 15–21 Jun 2026";
const NEXT_WEEK = "Week 22–28 Jun 2026";

withGroups.describe(
  "Week section: moving between weeks — state transition testing",
  () => {
    withGroups(
      "This week lists every group's lessons in order",
      async ({ actor }) => {
        await expect(await actor.asks(weekTitle())).toHaveText(THIS_WEEK);
        await expect(await actor.asks(weekLessons())).toHaveText([
          "Mon 15 Jun Alpha today",
          "Wed 17 Jun Alpha",
          "Wed 17 Jun Beta",
          "Sun 21 Jun Beta",
        ]);
      },
    );

    withGroups("Next week, then Back", async ({ actor, page }) => {
      await expect(await actor.asks(weekTitle())).toHaveText(THIS_WEEK);
      await actor.attemptsTo(showNextWeek());
      await expect(await actor.asks(weekTitle())).toHaveText(NEXT_WEEK);
      await expect(await actor.asks(weekLessons())).toHaveText([
        "Mon 22 Jun Alpha",
      ]);
      await expect(page).toHaveURL(/#\/week\/2026-06-22$/);

      await actor.attemptsTo(goBackInHistory());
      await expect(await actor.asks(weekTitle())).toHaveText(THIS_WEEK);
    });

    withGroups("Previous week, then This week", async ({ actor, page }) => {
      await expect(await actor.asks(weekTitle())).toHaveText(THIS_WEEK);
      await actor.attemptsTo(showPreviousWeek());
      await expect(await actor.asks(weekTitle())).toHaveText(
        "Week 8–14 Jun 2026",
      );
      await expect(await actor.asks(weekLessons())).toHaveText([
        "Sun 14 Jun Beta",
      ]);

      await actor.attemptsTo(showThisWeek());
      await expect(await actor.asks(weekTitle())).toHaveText(THIS_WEEK);
      await expect(page).toHaveURL(/#\/$/);
    });

    withGroups(
      "A group opened and closed from next week",
      async ({ actor }) => {
        await expect(await actor.asks(weekTitle())).toHaveText(THIS_WEEK);
        await actor.attemptsTo(showNextWeek());
        await expect(await actor.asks(weekTitle())).toHaveText(NEXT_WEEK);

        await actor.attemptsTo(openGroupCard("Alpha"));
        // The page behind the dialog does not jump to this week.
        await expect(await actor.asks(weekTitle())).toHaveText(NEXT_WEEK);

        await actor.attemptsTo(closeModalWithEscape());
        await expect(await actor.asks(weekTitle())).toHaveText(NEXT_WEEK);
      },
    );
  },
);

withGroups.describe(
  "Week section: links and weeks without lessons — equivalence partitioning",
  () => {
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
      "A week with no lesson says so",
      async ({ actor, resolvedBaseURL, basePath }) => {
        await actor.attemptsTo(
          openWeekLink(
            "#/week/2026-07-06",
            new URL(basePath, resolvedBaseURL).toString(),
          ),
        );
        await expect(await actor.asks(weekTitle())).toHaveText(
          "Week 6–12 Jul 2026",
        );
        await expect(await actor.asks(noLessonsSentence())).toBeVisible();
        await expect(await actor.asks(weekLessons())).toHaveCount(0);
      },
    );
  },
);

const noGroup = configureTest({ signedIn: true, serverState: plannerState() });

noGroup.describe(
  "Week section: no group at all — equivalence partitioning",
  () => {
    noGroup(
      "The section is not shown; the empty state is",
      async ({ actor }) => {
        const { planner, weekView } = actor.abilityTo(BrowseTheWeb);
        await expect(planner.emptyState).toBeVisible();
        await expect(weekView.title).toHaveCount(0);
      },
    );
  },
);

withGroups.describe(
  "Week section: changes while the page is open — scenario-based testing",
  () => {
    withGroups(
      "A date added in the calendar shows as a row",
      async ({ actor }) => {
        await expect(await actor.asks(weekTitle())).toHaveText(THIS_WEEK);
        await actor.attemptsTo(
          openGroupCard("Alpha"),
          openScheduleEditor(),
          selectCalendarDay(2026, 5, 16),
          saveDateChanges(),
          closeModalWithEscape(),
        );
        await expect(await actor.asks(weekLessons())).toHaveText([
          "Mon 15 Jun Alpha today",
          "Tue 16 Jun Alpha",
          "Wed 17 Jun Alpha",
          "Wed 17 Jun Beta",
          "Sun 21 Jun Beta",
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
  },
);

const longName = "W".repeat(120);
const longNameState = configureTest({
  signedIn: true,
  serverState: plannerState({
    groups: [buildGroup({ name: longName, dates: ["2026-06-16"] })],
  }),
});

longNameState.describe(
  "Week section: a very long group name — error guessing",
  () => {
    longNameState(
      "At 375 pixels wide the page does not scroll sideways",
      async ({ actor, page }) => {
        await page.setViewportSize({ width: 375, height: 812 });
        await expect(await actor.asks(weekLessons())).toHaveText([
          `Tue 16 Jun ${longName}`,
        ]);
        const overflow = await page.evaluate(
          () =>
            document.documentElement.scrollWidth -
            document.documentElement.clientWidth,
        );
        expect(overflow).toBeLessThanOrEqual(0);
      },
    );
  },
);
