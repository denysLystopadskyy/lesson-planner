import { configureTest, expect } from "../ui/fixtures/test";
import { plannerState } from "../ui/support/planner-state";
import { nextSaveAnswer } from "../ui/support/save-signal";
import { editServer, serverItems, tokenOf } from "../ui/support/server-state";
import { buildGroup } from "../ui/support/test-data";
import { answerQuestion } from "../ui/screenplay/tasks/account-tasks";
import { openGroup } from "../ui/screenplay/tasks/group-tasks";
import { openCalendar } from "../ui/screenplay/tasks/place-tasks";
import {
  openScheduleEditor,
  saveDateChanges,
  selectCalendarDay,
} from "../ui/screenplay/tasks/schedule-tasks";
import {
  openLessonTime,
  saveLessonTime,
} from "../ui/screenplay/tasks/week-tasks";
import {
  saveEditor,
  typeTimes,
} from "../ui/screenplay/tasks/group-setup-tasks";
import { BrowseTheWeb } from "../ui/screenplay/abilities/browse-the-web";
import { weekLessons } from "../ui/screenplay/questions/week-questions";

/**
 * The time of a lesson, in the week and through the calendar — plan batch 8.7,
 * test conditions C5, C17, C21 and C28 (docs/plan/p8-07-lesson-times.md).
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
      await expect
        .poll(() => actor.asks(weekLessons()))
        .toEqual([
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
      async ({ actor, request, sessionToken }) => {
        const token = tokenOf(sessionToken);
        const before = await serverItems(request, token);

        // When she unticks Wednesday and presses Done,
        await actor.attemptsTo(
          openGroup("Alpha"),
          openScheduleEditor(),
          selectCalendarDay(2026, 5, 17),
          saveDateChanges(),
        );
        // and ticks it again later,
        await actor.attemptsTo(
          openScheduleEditor(),
          selectCalendarDay(2026, 5, 17),
          saveDateChanges(),
          openCalendar(),
        );

        // Then the lesson is a new one, at the usual time.
        await expect
          .poll(() => actor.asks(weekLessons()))
          .toEqual([
            "Mon 15 Jun 17:00 Alpha today",
            "Wed 17 Jun 17:00 Alpha",
            "Wed 17 Jun no time Beta",
          ]);
        const known = new Set(before.lessons.map((lesson) => lesson.id));
        // Asked until it is there: the next answer can be the one to the first
        // Done (DEF-088).
        await expect
          .poll(async () =>
            (await serverItems(request, token)).lessons
              .filter((lesson) => !known.has(lesson.id))
              .map((lesson) => [lesson.localDate, lesson.startTime]),
          )
          .toEqual([["2026-06-17", "17:00"]]);
      },
    );

    twoGroups(
      "Unticked and ticked again before Done, the lesson keeps its time",
      async ({ actor }) => {
        await actor.attemptsTo(
          openGroup("Alpha"),
          openScheduleEditor(),
          selectCalendarDay(2026, 5, 17),
          selectCalendarDay(2026, 5, 17),
          saveDateChanges(),
          openCalendar(),
        );
        await expect
          .poll(() => actor.asks(weekLessons()))
          .toEqual([
            "Mon 15 Jun 17:00 Alpha today",
            "Wed 17 Jun 19:15 Alpha",
            "Wed 17 Jun no time Beta",
          ]);
      },
    );
  },
);

twoGroups.describe(
  "C21 The start time of one lesson — state transition testing",
  () => {
    twoGroups(
      "A new time, then no time: only that lesson changes, and only its time",
      async ({ actor, page, request, sessionToken }) => {
        const token = tokenOf(sessionToken);
        const { calendarPage } = actor.abilityTo(BrowseTheWeb);
        const before = await serverItems(request, token);
        const changedTo = (startTime: string | null) =>
          before.lessons.map((lesson) =>
            lesson.localDate === "2026-06-15"
              ? { ...lesson, startTime }
              : lesson,
          );
        const byId = <T extends { id: string }>(list: T[]): T[] =>
          [...list].sort((a, b) => a.id.localeCompare(b.id));

        // When she sets another time,
        let answer = nextSaveAnswer(page);
        await actor.attemptsTo(openLessonTime("Alpha", "2026-06-15"));
        await expect(calendarPage.timeInput).toHaveValue("17:00");
        await actor.attemptsTo(saveLessonTime("16:30"));
        expect((await answer).status()).toBe(200);

        // Then the week shows it, and nothing else changed on the server.
        await expect(calendarPage.timeForm).toBeHidden();
        await expect
          .poll(() => actor.asks(weekLessons()))
          .toEqual([
            "Mon 15 Jun 16:30 Alpha today",
            "Wed 17 Jun 19:15 Alpha",
            "Wed 17 Jun no time Beta",
          ]);
        expect(byId((await serverItems(request, token)).lessons)).toEqual(
          byId(changedTo("16:30")),
        );

        // And an empty field is no time.
        answer = nextSaveAnswer(page);
        await actor.attemptsTo(
          openLessonTime("Alpha", "2026-06-15"),
          saveLessonTime(""),
        );
        expect((await answer).status()).toBe(200);
        await expect
          .poll(() => actor.asks(weekLessons()))
          .toEqual([
            "Mon 15 Jun no time Alpha today",
            "Wed 17 Jun 19:15 Alpha",
            "Wed 17 Jun no time Beta",
          ]);
        expect(byId((await serverItems(request, token)).lessons)).toEqual(
          byId(changedTo(null)),
        );
      },
    );

    twoGroups(
      "A time set by hand stays when the usual time changes later",
      async ({ actor }) => {
        const { groupPage } = actor.abilityTo(BrowseTheWeb);
        await actor.attemptsTo(
          openLessonTime("Alpha", "2026-06-15"),
          saveLessonTime("16:30"),
          openGroup("Alpha"),
        );
        await groupPage.enterEditMode();
        await actor.attemptsTo(
          typeTimes({ times: { Monday: "18:00" } }),
          saveEditor(),
          openCalendar(),
        );
        await expect
          .poll(() => actor.asks(weekLessons()))
          .toEqual([
            "Mon 15 Jun 16:30 Alpha today",
            "Wed 17 Jun 19:15 Alpha",
            "Wed 17 Jun no time Beta",
          ]);
      },
    );

    // The owner, 2026-12-31: "Time only". The length belongs to the group.
    twoGroups(
      "The panel shows the length of the lesson, not of its group, and has no field for it",
      async ({ actor, page, request, sessionToken }) => {
        const { calendarPage } = actor.abilityTo(BrowseTheWeb);
        // Such a lesson comes from a backup or from before a new usual length.
        await editServer(request, tokenOf(sessionToken), (items) => ({
          ...items,
          lessons: items.lessons.map((lesson) =>
            lesson.localDate === "2026-06-15"
              ? { ...lesson, minutes: 45 }
              : lesson,
          ),
        }));
        await page.reload();
        await calendarPage.lessonOn("Alpha", "2026-06-15").click();
        await expect(calendarPage.panel("Alpha, Mon 15 Jun")).toContainText(
          "17:00, 45 minutes",
        );
        await calendarPage.changeTimeButton.click();
        await expect(calendarPage.timeForm.locator("input")).toHaveCount(1);
      },
    );

    twoGroups(
      "A time typed only in part is refused, and Cancel and Escape ask, then change nothing",
      async ({ actor, page }) => {
        const { calendarPage } = actor.abilityTo(BrowseTheWeb);
        await actor.attemptsTo(openLessonTime("Alpha", "2026-06-17"));
        // The field holds 19:15; without its hour it is not a time.
        await calendarPage.timeInput.focus();
        await page.keyboard.press("Backspace");
        await calendarPage.saveTimeButton.click();
        await expect(calendarPage.timeRefusal).toHaveText(
          "The time is not complete. Type a time such as 17:00, or leave it empty.",
        );
        await expect(calendarPage.timeInput).toBeFocused();
        await calendarPage.cancelTimeButton.click();
        await actor.attemptsTo(answerQuestion("Discard it"));
        await expect(calendarPage.timeForm).toBeHidden();

        await actor.attemptsTo(openLessonTime("Alpha", "2026-06-15"));
        await calendarPage.timeInput.fill("10:00");
        await page.keyboard.press("Escape");
        await actor.attemptsTo(answerQuestion("Discard it"));
        await expect(calendarPage.timeForm).toBeHidden();
        await expect
          .poll(() => actor.asks(weekLessons()))
          .toEqual([
            "Mon 15 Jun 17:00 Alpha today",
            "Wed 17 Jun 19:15 Alpha",
            "Wed 17 Jun no time Beta",
          ]);
      },
    );

    // Batch 8.9 gives lessons other statuses; a backup can hold them today.
    twoGroups(
      "A completed lesson and a group with no usual time have no way to another time",
      async ({ actor, page, request, sessionToken }) => {
        const { calendarPage } = actor.abilityTo(BrowseTheWeb);
        const token = tokenOf(sessionToken);
        await editServer(request, token, (items) => ({
          ...items,
          lessons: items.lessons.map((lesson) =>
            lesson.localDate === "2026-06-15"
              ? {
                  ...lesson,
                  status: "completed" as const,
                  closedAt: "2026-06-15T18:30:00.000Z",
                  earned: { priceMinor: 100, participants: 1, currency: "UAH" },
                }
              : lesson,
          ),
        }));
        const saved = await serverItems(request, token);
        const alpha = saved.groups.find((group) => group.name === "Alpha")?.id;
        const link = (inAlpha: boolean, date: string): string =>
          `/#/lesson/${
            saved.lessons.find(
              (lesson) =>
                lesson.localDate === date &&
                (lesson.groupId === alpha) === inAlpha,
            )?.id ?? ""
          }`;
        // The link works for a planned lesson, so the next step can fail.
        const change = calendarPage.changeTimeButton;
        await page.goto(link(true, "2026-06-17"));
        await page.reload();
        await expect(calendarPage.panel("Alpha, Wed 17 Jun")).toBeVisible();
        await expect(change).toBeVisible();

        await page.goto(link(true, "2026-06-15"));
        await expect(calendarPage.panel("Alpha, Mon 15 Jun")).toBeVisible();
        await expect(change).toBeHidden();
        // Beta has no usual time (C28): the group editor is its start.
        await page.goto(link(false, "2026-06-17"));
        await expect(calendarPage.panel("Beta, Wed 17 Jun")).toBeVisible();
        await expect(change).toBeHidden();
        await expect
          .poll(() => actor.asks(weekLessons()))
          .toEqual([
            "Mon 15 Jun 17:00 Alpha today",
            "Wed 17 Jun 19:15 Alpha",
            "Wed 17 Jun no time Beta",
          ]);
      },
    );
  },
);
