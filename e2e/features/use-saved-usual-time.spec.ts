import { configureTest, expect } from "../ui/fixtures/test";
import { plannerState } from "../ui/support/planner-state";
import { editServer, serverItems, tokenOf } from "../ui/support/server-state";
import { stubSession } from "../ui/support/sign-in";
import { buildGroup } from "../ui/support/test-data";
import { Actor } from "../ui/screenplay/actor";
import { BrowseTheWeb } from "../ui/screenplay/abilities/browse-the-web";
import { editGroupInfo, openGroup } from "../ui/screenplay/tasks/group-tasks";
import { openCalendar } from "../ui/screenplay/tasks/place-tasks";
import {
  saveEditor,
  typeTimes,
} from "../ui/screenplay/tasks/group-setup-tasks";
import { weekLessons } from "../ui/screenplay/questions/week-questions";

/**
 * DEF-071 on the path that is live since batch 8.7 — plan batch 8.8a, test
 * condition C11 (docs/plan/p8-08a-lesson-rules.md). The release step of the
 * batch does the same by hand, with two windows.
 *
 * The clock is fixed at Monday 15 June 2026, in UTC.
 */
const oneGroup = configureTest({
  serverState: plannerState({
    groups: [
      buildGroup({ name: "Alpha", dates: ["2026-06-15", "2026-06-17"] }),
    ],
  }),
});

oneGroup.beforeEach(async ({ page, request, sessionToken }) => {
  await editServer(request, tokenOf(sessionToken), (items) => ({
    ...items,
    groups: items.groups.map((group) => ({
      ...group,
      usualTimes: { "1": "17:00", "3": "17:00" },
    })),
    lessons: items.lessons.map((lesson) => ({ ...lesson, startTime: "17:00" })),
  }));
  await page.reload();
});

oneGroup.describe(
  "C11 Use the saved version after a new usual time — scenario-based testing",
  () => {
    oneGroup(
      "The lessons that followed the group go back with it, and nothing is sent",
      async ({ actor, page, context, request, sessionToken }) => {
        const token = tokenOf(sessionToken);
        const before = await serverItems(request, token);

        // Given a second window that shows the same planner,
        const second = await context.newPage();
        await stubSession(second, { signedIn: true, token });
        await second.goto(page.url());
        const other = Actor.named("Second window").whoCan(
          BrowseTheWeb.using(second),
        );
        await expect
          .poll(() => other.asks(weekLessons()))
          .toEqual(["Mon 15 Jun 17:00 Alpha today", "Wed 17 Jun 17:00 Alpha"]);

        // and the first window renames the group and saves it.
        await actor.attemptsTo(
          openGroup("Alpha"),
          editGroupInfo({ name: "Renamed", price: 300, currency: "UAH" }),
          openCalendar(),
        );
        await expect
          .poll(async () => (await serverItems(request, token)).groups[0]?.name)
          .toBe("Renamed");

        // When the second window, still on the old planner, changes the usual
        // times, is asked, and takes the saved version,
        const conflict = second.getByRole("dialog", {
          name: "Changed on another device",
        });
        await other.attemptsTo(openGroup("Alpha"));
        await other.abilityTo(BrowseTheWeb).groupPage.enterEditMode();
        await other.attemptsTo(
          typeTimes({ times: { Monday: "18:00", Wednesday: "18:00" } }),
          saveEditor(),
        );
        await expect(conflict).toBeVisible();
        await conflict
          .getByRole("button", { name: "Use the saved version" })
          .click();
        await expect(conflict).toHaveCount(0);

        // Then the group and its lessons have the old time again,
        await other.attemptsTo(openCalendar());
        await expect
          .poll(() => other.asks(weekLessons()))
          .toEqual([
            "Mon 15 Jun 17:00 Renamed today",
            "Wed 17 Jun 17:00 Renamed",
          ]);
        await expect(second.locator("#syncIndicator")).toHaveText(
          /^Saved \d\d:\d\d$/,
        );
        // and nothing of the dropped change reached the server.
        expect((await serverItems(request, token)).lessons).toEqual(
          before.lessons,
        );
      },
    );
  },
);
