import { configureTest, expect } from "../ui/fixtures/test";
import { plannerState } from "../ui/support/planner-state";
import { nextSaveAnswer } from "../ui/support/save-signal";
import { editServer, serverItems, tokenOf } from "../ui/support/server-state";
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
import { weekLessons } from "../ui/screenplay/questions/week-questions";

/**
 * The time of a lesson, in the week and through the calendar — plan batch 8.7,
 * test conditions C5 and C17 (docs/plan/p8-07-lesson-times.md).
 *
 * The clock is fixed at Monday 15 June 2026, in UTC. Alpha is usually at 17:00
 * on Mondays and on Wednesdays, and its lesson on Wednesday was set to 19:15
 * by hand. Beta has no usual times.
 */

const twoGroups = configureTest({
  serverState: plannerState({
    groups: [
      buildGroup({ name: "Beta", dates: ["2026-06-17"] }),
      buildGroup({ name: "Alpha", dates: ["2026-06-15", "2026-06-17"] }),
    ],
  }),
});

twoGroups.beforeEach(async ({ page, request, sessionToken }) => {
  await editServer(request, tokenOf(sessionToken), (items) => {
    const alpha = items.groups.find((group) => group.name === "Alpha");
    return {
      ...items,
      groups: items.groups.map((group) =>
        group === alpha
          ? { ...group, usualTimes: { "1": "17:00", "3": "17:00" } }
          : group,
      ),
      lessons: items.lessons.map((lesson) =>
        lesson.groupId !== alpha?.id
          ? lesson
          : {
              ...lesson,
              startTime: lesson.localDate === "2026-06-17" ? "19:15" : "17:00",
            },
      ),
    };
  });
  await page.reload();
});

twoGroups.describe("C17 A time in the week — equivalence partitioning", () => {
  twoGroups(
    "Each lesson shows its time or “no time”, and no time comes last in a day",
    async ({ actor }) => {
      await expect(await actor.asks(weekLessons())).toHaveText([
        "Mon 15 Jun 17:00 Alpha today",
        "Wed 17 Jun 19:15 Alpha",
        "Wed 17 Jun no time Beta",
      ]);
    },
  );
});

twoGroups.describe(
  "C5 A date removed and added again — state transition testing",
  () => {
    twoGroups(
      "In two Dones the new lesson has the usual time, and the time set by hand is lost",
      async ({ actor, page, request, sessionToken }) => {
        const token = tokenOf(sessionToken);
        const before = await serverItems(request, token);

        // When she unticks Wednesday and presses Done,
        await actor.attemptsTo(
          openGroupCard("Alpha"),
          openScheduleEditor(),
          selectCalendarDay(2026, 5, 17),
          saveDateChanges(),
        );
        // and ticks it again later,
        const answer = nextSaveAnswer(page);
        await actor.attemptsTo(
          openScheduleEditor(),
          selectCalendarDay(2026, 5, 17),
          saveDateChanges(),
          closeModalWithEscape(),
        );
        expect((await answer).status()).toBe(200);

        // Then the lesson is a new one, at the usual time.
        await expect(await actor.asks(weekLessons())).toHaveText([
          "Mon 15 Jun 17:00 Alpha today",
          "Wed 17 Jun 17:00 Alpha",
          "Wed 17 Jun no time Beta",
        ]);
        const known = new Set(before.lessons.map((lesson) => lesson.id));
        const after = await serverItems(request, token);
        expect(
          after.lessons
            .filter((lesson) => !known.has(lesson.id))
            .map((lesson) => [lesson.localDate, lesson.startTime]),
        ).toEqual([["2026-06-17", "17:00"]]);
      },
    );

    twoGroups(
      "Unticked and ticked again before Done, the lesson keeps its time",
      async ({ actor }) => {
        await actor.attemptsTo(
          openGroupCard("Alpha"),
          openScheduleEditor(),
          selectCalendarDay(2026, 5, 17),
          selectCalendarDay(2026, 5, 17),
          saveDateChanges(),
          closeModalWithEscape(),
        );
        await expect(await actor.asks(weekLessons())).toHaveText([
          "Mon 15 Jun 17:00 Alpha today",
          "Wed 17 Jun 19:15 Alpha",
          "Wed 17 Jun no time Beta",
        ]);
      },
    );
  },
);
