import { configureTest, expect } from "../ui/fixtures/test";
import { plannerState } from "../ui/support/planner-state";
import { buildGroup } from "../ui/support/test-data";
import {
  returnToThePageAt,
  showNextWeek,
  showPreviousWeek,
} from "../ui/screenplay/tasks/week-tasks";
import {
  weekLessons,
  weekTitle,
} from "../ui/screenplay/questions/week-questions";

/**
 * Weeks and "today" in the teacher's time zone — plan batch 7.6, issue #113.
 *
 * A week runs from Monday to Sunday, and today is the date on her own clock.
 * The browser runs in `Europe/Warsaw`: UTC+1 in winter and UTC+2 in summer. In
 * 2026 the clocks go forward on 29 March and back on 25 October.
 *
 * Each instant is written in UTC, with the time in Warsaw beside it. In every
 * test at least one checked instant lies where the two dates differ, so a
 * browser that ignores the zone fails.
 */

const ZONE = "Europe/Warsaw";

const oneGroup = (dates: string[]) =>
  plannerState({ groups: [buildGroup({ name: "Alpha", dates })] });

const inWarsaw = (now: string, dates: string[]) =>
  configureTest({
    timezoneId: ZONE,
    now: new Date(now),
    serverState: oneGroup(dates),
  });

/** Midnight from Sunday to Monday: the last minute, and the first one. */
const MIDNIGHTS = [
  {
    when: "in summer time",
    sunday: "2026-06-21T21:59:00.000Z", // Sun 23:59, UTC+2
    monday: "2026-06-21T22:00:00.000Z", // Mon 00:00
    dates: ["2026-06-21", "2026-06-22"],
    before: {
      title: "Week 15–21 Jun 2026",
      row: "Sun 21 Jun no time Alpha today",
    },
    after: {
      title: "Week 22–28 Jun 2026",
      row: "Mon 22 Jun no time Alpha today",
    },
  },
  {
    when: "after the clocks went forward",
    sunday: "2026-03-29T21:59:00.000Z", // Sun 23:59, UTC+2
    monday: "2026-03-29T22:00:00.000Z", // Mon 00:00
    dates: ["2026-03-29", "2026-03-30"],
    before: {
      title: "Week 23–29 Mar 2026",
      row: "Sun 29 Mar no time Alpha today",
    },
    after: {
      title: "Week 30 Mar – 5 Apr 2026",
      row: "Mon 30 Mar no time Alpha today",
    },
  },
  {
    when: "after the clocks went back",
    sunday: "2026-10-25T22:59:00.000Z", // Sun 23:59, UTC+1
    monday: "2026-10-25T23:00:00.000Z", // Mon 00:00
    dates: ["2026-10-25", "2026-10-26"],
    before: {
      title: "Week 19–25 Oct 2026",
      row: "Sun 25 Oct no time Alpha today",
    },
    after: {
      title: "Week 26 Oct – 1 Nov 2026",
      row: "Mon 26 Oct no time Alpha today",
    },
  },
];

for (const midnight of MIDNIGHTS) {
  const atSundayNight = inWarsaw(midnight.sunday, midnight.dates);

  atSundayNight.describe(
    `C3 Midnight from Sunday to Monday ${midnight.when} — boundary value analysis, state transition testing`,
    () => {
      atSundayNight(
        "The open page moves to the new week at midnight",
        async ({ actor }) => {
          // Given the page is open at 23:59 on Sunday, Warsaw time,
          await expect(await actor.asks(weekTitle())).toHaveText(
            midnight.before.title,
          );
          await expect(await actor.asks(weekLessons())).toHaveText([
            midnight.before.row,
          ]);

          // When she comes back to it at 00:00 on Monday,
          await actor.attemptsTo(returnToThePageAt(new Date(midnight.monday)));

          // Then it shows the new week, and Monday is today.
          await expect(await actor.asks(weekTitle())).toHaveText(
            midnight.after.title,
          );
          await expect(await actor.asks(weekLessons())).toHaveText([
            midnight.after.row,
          ]);
        },
      );
    },
  );
}

const newYear = inWarsaw(
  "2026-12-31T22:59:00.000Z", // Thu 31 Dec, 23:59
  ["2026-12-24", "2026-12-31", "2027-01-01", "2027-01-04"],
);

newYear.describe("C4 A week across two years — boundary value analysis", () => {
  newYear(
    "31 December and 1 January stand in one week, and today moves at midnight",
    async ({ actor }) => {
      const title = "Week 28 Dec 2026 – 3 Jan 2027";

      // Given it is 23:59 on 31 December in Warsaw,
      await expect(await actor.asks(weekTitle())).toHaveText(title);
      await expect(await actor.asks(weekLessons())).toHaveText([
        "Thu 31 Dec no time Alpha today",
        "Fri 1 Jan no time Alpha",
      ]);

      // When the new year starts,
      await actor.attemptsTo(
        returnToThePageAt(new Date("2026-12-31T23:00:00.000Z")),
      );

      // Then the week stays, and 1 January is today.
      await expect(await actor.asks(weekTitle())).toHaveText(title);
      await expect(await actor.asks(weekLessons())).toHaveText([
        "Thu 31 Dec no time Alpha",
        "Fri 1 Jan no time Alpha today",
      ]);

      // And the weeks on both sides are in the right years.
      await actor.attemptsTo(showNextWeek());
      await expect(await actor.asks(weekTitle())).toHaveText(
        "Week 4–10 Jan 2027",
      );
      await actor.attemptsTo(showPreviousWeek(), showPreviousWeek());
      await expect(await actor.asks(weekTitle())).toHaveText(
        "Week 21–27 Dec 2026",
      );
      await expect(await actor.asks(weekLessons())).toHaveText([
        "Thu 24 Dec no time Alpha",
      ]);
    },
  );
});

/**
 * A week calculated in local time breaks here: seven days of 24 hours, counted
 * from local midnight, land on the day before or after when the clocks moved.
 */
const afterSpringChange = inWarsaw(
  "2026-03-29T22:30:00.000Z", // Mon 30 Mar, 00:30
  ["2026-03-23", "2026-03-29", "2026-03-30"],
);

afterSpringChange.describe(
  "C5 Over the spring clock change — error guessing",
  () => {
    afterSpringChange(
      "Previous week lands on the week that lost an hour, and Next week returns",
      async ({ actor }) => {
        await expect(await actor.asks(weekTitle())).toHaveText(
          "Week 30 Mar – 5 Apr 2026",
        );

        await actor.attemptsTo(showPreviousWeek());
        await expect(await actor.asks(weekTitle())).toHaveText(
          "Week 23–29 Mar 2026",
        );
        await expect(await actor.asks(weekLessons())).toHaveText([
          "Mon 23 Mar no time Alpha",
          "Sun 29 Mar no time Alpha",
        ]);

        await actor.attemptsTo(showNextWeek());
        await expect(await actor.asks(weekTitle())).toHaveText(
          "Week 30 Mar – 5 Apr 2026",
        );
      },
    );
  },
);

const beforeAutumnChange = inWarsaw(
  "2026-10-18T22:30:00.000Z", // Mon 19 Oct, 00:30
  ["2026-10-19", "2026-10-25", "2026-10-26"],
);

beforeAutumnChange.describe(
  "C5 Over the autumn clock change — error guessing",
  () => {
    beforeAutumnChange(
      "Next week leaves the week that gained an hour",
      async ({ actor }) => {
        await expect(await actor.asks(weekTitle())).toHaveText(
          "Week 19–25 Oct 2026",
        );
        await expect(await actor.asks(weekLessons())).toHaveText([
          "Mon 19 Oct no time Alpha today",
          "Sun 25 Oct no time Alpha",
        ]);

        await actor.attemptsTo(showNextWeek());
        await expect(await actor.asks(weekTitle())).toHaveText(
          "Week 26 Oct – 1 Nov 2026",
        );
        await expect(await actor.asks(weekLessons())).toHaveText([
          "Mon 26 Oct no time Alpha",
        ]);
      },
    );
  },
);
