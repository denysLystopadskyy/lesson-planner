import { configureTest, expect } from "../ui/fixtures/test";
import { plannerState } from "../ui/support/planner-state";
import { nextSaveAnswer } from "../ui/support/save-signal";
import { editServer, serverItems, tokenOf } from "../ui/support/server-state";
import { buildGroup } from "../ui/support/test-data";
import { BrowseTheWeb } from "../ui/screenplay/abilities/browse-the-web";
import {
  fillTimes,
  openGroupSetup,
  saveGroupSetup,
  typeGroupTimes,
} from "../ui/screenplay/tasks/group-setup-tasks";
import {
  closeModalWithEscape,
  openAddGroupModal,
  openGroupCard,
} from "../ui/screenplay/tasks/group-tasks";
import { goBackInHistory } from "../ui/screenplay/tasks/week-tasks";
import { weekLessons } from "../ui/screenplay/questions/week-questions";

/**
 * Participants, usual times and the usual length — plan batch 8.7, test
 * conditions C12 to C14 and C20 (docs/plan/p8-07-lesson-times.md).
 *
 * The clock is fixed at Monday 15 June 2026, in UTC. Alpha has lessons on two
 * Mondays, one of them last week, and on a Wednesday. Beta has one on
 * Thursday.
 */

const twoGroups = configureTest({
  serverState: plannerState({
    groups: [
      buildGroup({
        name: "Alpha",
        dates: ["2026-06-08", "2026-06-15", "2026-06-17"],
      }),
      buildGroup({ name: "Beta", dates: ["2026-06-18"] }),
    ],
  }),
});

const UNTOUCHED = [
  "Mon 15 Jun no time Alpha today",
  "Wed 17 Jun no time Alpha",
  "Thu 18 Jun no time Beta",
];

twoGroups.describe(
  "C12 One form sets all groups — scenario-based testing",
  () => {
    twoGroups(
      "Two groups in one Save: the server holds both, and their lessons from today on follow",
      async ({ actor, page, request, sessionToken }) => {
        const { groupSetup } = actor.abilityTo(BrowseTheWeb);
        // Given two groups with no values,
        await expect(groupSetup.missingLine).toHaveText(
          "2 groups have no number of participants or no usual time.",
        );

        // When she fills in both and saves once,
        const answer = nextSaveAnswer(page);
        await actor.attemptsTo(
          openGroupSetup(),
          typeGroupTimes("Alpha", {
            participants: "4",
            minutes: "75",
            times: { Monday: "17:00", Wednesday: "18:30" },
          }),
          typeGroupTimes("Beta", {
            participants: "2",
            times: { Thursday: "09:15" },
          }),
          saveGroupSetup(),
        );
        expect((await answer).status()).toBe(200);

        // Then the week shows the times, and nothing is missing any more,
        await expect(groupSetup.dialog).toBeHidden();
        await expect(await actor.asks(weekLessons())).toHaveText([
          "Mon 15 Jun 17:00 Alpha today",
          "Wed 17 Jun 18:30 Alpha",
          "Thu 18 Jun 09:15 Beta",
        ]);
        await expect(groupSetup.missingLine).toHaveCount(0);

        // and the server holds it: last Monday has no time and its old length.
        const items = await serverItems(request, tokenOf(sessionToken));
        expect(
          items.groups.map((group) => [
            group.name,
            group.participants,
            group.usualTimes,
            group.usualMinutes,
          ]),
        ).toEqual([
          ["Alpha", 4, { "1": "17:00", "3": "18:30" }, 75],
          ["Beta", 2, { "4": "09:15" }, 90],
        ]);
        expect(
          items.lessons
            .map((lesson) => [
              lesson.localDate,
              lesson.startTime,
              lesson.minutes,
            ])
            .sort(),
        ).toEqual([
          ["2026-06-08", null, 90],
          ["2026-06-15", "17:00", 75],
          ["2026-06-17", "18:30", 75],
          ["2026-06-18", "09:15", 90],
        ]);
      },
    );

    // The groups of both real accounts hold the 60 that the conversion wrote
    // before batch 8.7 (C23).
    twoGroups(
      "Groups that hold 60 from before: the form shows 90, only her Save writes it, and lessons from today on follow",
      async ({ actor, page, request, sessionToken }) => {
        const { groupSetup } = actor.abilityTo(BrowseTheWeb);
        const token = tokenOf(sessionToken);
        const lengths = async () => {
          const items = await serverItems(request, token);
          return {
            groups: items.groups.map((group) => group.usualMinutes),
            lessons: items.lessons
              .map((lesson) => `${lesson.localDate} ${String(lesson.minutes)}`)
              .sort(),
          };
        };
        await editServer(request, token, (items) => ({
          ...items,
          groups: items.groups.map((group) => ({ ...group, usualMinutes: 60 })),
          lessons: items.lessons.map((lesson) => ({ ...lesson, minutes: 60 })),
        }));
        await page.reload();
        const before = await lengths();

        // Looking at the form and closing it asks nothing and writes nothing.
        const asked: string[] = [];
        page.on("dialog", (dialog) => {
          asked.push(dialog.message());
          void dialog.accept();
        });
        await actor.attemptsTo(openGroupSetup());
        for (const name of ["Alpha", "Beta"]) {
          await expect(
            groupSetup.group(name).getByLabel("Usual length (minutes)"),
          ).toHaveValue("90");
        }
        await groupSetup.cancelButton.click();
        await expect(groupSetup.dialog).toBeHidden();
        expect(asked).toEqual([]);
        expect(await lengths()).toEqual(before);

        const answer = nextSaveAnswer(page);
        await actor.attemptsTo(openGroupSetup(), saveGroupSetup());
        expect((await answer).status()).toBe(200);
        expect(await lengths()).toEqual({
          groups: [90, 90],
          lessons: [
            "2026-06-08 60",
            "2026-06-15 90",
            "2026-06-17 90",
            "2026-06-18 90",
          ],
        });
      },
    );

    twoGroups(
      "One group is still missing its values, and the line counts it",
      async ({ actor }) => {
        const { groupSetup } = actor.abilityTo(BrowseTheWeb);
        await actor.attemptsTo(
          openGroupSetup(),
          typeGroupTimes("Alpha", {
            participants: "4",
            times: { Monday: "17:00" },
          }),
          saveGroupSetup(),
        );
        await expect(groupSetup.missingLine).toHaveText(
          "1 group has no number of participants or no usual time.",
        );
      },
    );

    twoGroups(
      "A number that is not allowed names the group, and nothing of the form is saved",
      async ({ actor, request, sessionToken }) => {
        const { groupSetup } = actor.abilityTo(BrowseTheWeb);
        await actor.attemptsTo(
          openGroupSetup(),
          typeGroupTimes("Alpha", { participants: "4" }),
          typeGroupTimes("Beta", { participants: "501" }),
          saveGroupSetup(),
        );

        await expect(groupSetup.refusal).toHaveText(
          "“Beta”: 501 participants is not allowed. Type a whole number from 1 to 500, or leave it empty.",
        );
        const wrong = groupSetup.group("Beta").getByLabel("Participants");
        await expect(wrong).toBeFocused();
        await expect(wrong).toHaveAttribute("aria-invalid", "true");
        const items = await serverItems(request, tokenOf(sessionToken));
        expect(items.groups.map((group) => group.participants)).toEqual([
          null,
          null,
        ]);

        // Corrected, it saves.
        await actor.attemptsTo(
          typeGroupTimes("Beta", { participants: "500" }),
          saveGroupSetup(),
        );
        await expect(groupSetup.dialog).toBeHidden();
      },
    );

    twoGroups(
      "A time typed only in part is refused, not saved as no time",
      async ({ actor, page }) => {
        const { groupSetup } = actor.abilityTo(BrowseTheWeb);
        await actor.attemptsTo(openGroupSetup());
        await groupSetup
          .group("Alpha")
          .getByLabel("Monday", { exact: true })
          .focus();
        await page.keyboard.type("05");
        await actor.attemptsTo(saveGroupSetup());

        await expect(groupSetup.refusal).toHaveText(
          "“Alpha”: the time for Monday is not complete. Type a time such as 17:00, or leave it empty.",
        );
      },
    );

    twoGroups(
      "The form shows the time zone of the account and where to change it",
      async ({ actor }) => {
        const { groupSetup } = actor.abilityTo(BrowseTheWeb);
        await actor.attemptsTo(openGroupSetup());
        await expect(groupSetup.dialog).toContainText(
          "All times are in the time zone UTC. You can change it on the account page.",
        );
      },
    );
  },
);

twoGroups.describe(
  "C13 The ways out of the setup form — state transition testing",
  () => {
    twoGroups(
      "Nothing typed: Cancel and Escape close it without a question",
      async ({ actor, page }) => {
        const { groupSetup } = actor.abilityTo(BrowseTheWeb);
        // A question would be dismissed, and the form would stay open.
        page.on("dialog", (dialog) => void dialog.dismiss());

        await actor.attemptsTo(openGroupSetup());
        await expect(page).toHaveURL(/#\/setup$/);
        await groupSetup.cancelButton.click();
        await expect(groupSetup.dialog).toBeHidden();

        await actor.attemptsTo(openGroupSetup(), closeModalWithEscape());
        await expect(groupSetup.dialog).toBeHidden();
      },
    );

    // Chromium sends `cancel` twice for one Escape in a time field, and the
    // second cannot be refused: the app went back twice and left the planner.
    twoGroups(
      "Escape in a time field, nothing typed: only the form closes",
      async ({ actor }) => {
        const { groupSetup } = actor.abilityTo(BrowseTheWeb);
        await actor.attemptsTo(openGroupSetup());
        await groupSetup.group("Alpha").getByLabel("Monday").focus();
        await actor.attemptsTo(closeModalWithEscape());
        await expect(await actor.asks(weekLessons())).toHaveText(UNTOUCHED);
        await expect(groupSetup.dialog).toBeHidden();
      },
    );

    twoGroups(
      "Escape in a time field, a time typed: one question, and she can stay",
      async ({ actor, page }) => {
        const { groupSetup } = actor.abilityTo(BrowseTheWeb);
        const field = groupSetup.group("Alpha").getByLabel("Monday");
        await actor.attemptsTo(
          openGroupSetup(),
          typeGroupTimes("Alpha", { times: { Monday: "17:00" } }),
        );
        const asked: string[] = [];
        page.on("dialog", (dialog) => {
          asked.push(dialog.message());
          void dialog.dismiss();
        });
        await field.press("Escape");
        expect(asked).toHaveLength(1);
        await expect(field).toBeVisible();
        await expect(field).toHaveValue("17:00");
      },
    );

    twoGroups(
      "Escape in a time field of the group form: only the form closes",
      async ({ actor }) => {
        const { groupModal } = actor.abilityTo(BrowseTheWeb);
        await actor.attemptsTo(openAddGroupModal());
        await groupModal.modal.getByLabel("Monday").press("Escape");
        await expect(await actor.asks(weekLessons())).toHaveText(UNTOUCHED);
        await expect(groupModal.modal).toBeHidden();
      },
    );

    for (const way of ["Cancel", "Escape"] as const) {
      twoGroups(
        `Something typed: ${way} asks, and she can stay or leave`,
        async ({ actor, page }) => {
          const { groupSetup } = actor.abilityTo(BrowseTheWeb);
          const field = groupSetup.group("Alpha").getByLabel("Participants");
          const leave = () =>
            way === "Cancel"
              ? groupSetup.cancelButton.click()
              : page.keyboard.press("Escape");
          await actor.attemptsTo(
            openGroupSetup(),
            typeGroupTimes("Alpha", { participants: "4" }),
          );

          const asked: string[] = [];
          page.once("dialog", (dialog) => {
            asked.push(dialog.message());
            void dialog.dismiss();
          });
          await leave();
          await expect(field).toHaveValue("4");
          expect(asked).toEqual([
            "Discard what you typed? It has not been saved yet.",
          ]);

          page.once("dialog", (dialog) => void dialog.accept());
          await leave();
          await expect(groupSetup.dialog).toBeHidden();
          await expect(await actor.asks(weekLessons())).toHaveText(UNTOUCHED);
        },
      );
    }

    twoGroups("The browser's Back closes it", async ({ actor }) => {
      const { groupSetup } = actor.abilityTo(BrowseTheWeb);
      await actor.attemptsTo(openGroupSetup(), goBackInHistory());
      await expect(groupSetup.dialog).toBeHidden();
      await expect(await actor.asks(weekLessons())).toHaveText(UNTOUCHED);
    });
  },
);

twoGroups.describe("C14 The group dialog — CRUD testing", () => {
  twoGroups(
    "A new group is created with its values, which are read and changed there",
    async ({ actor, page, request, sessionToken }) => {
      const token = tokenOf(sessionToken);
      const { groupModal } = actor.abilityTo(BrowseTheWeb);
      const gamma = async () =>
        (await serverItems(request, token)).groups.find(
          (group) => group.name === "Gamma",
        );

      // Create
      let answer = nextSaveAnswer(page);
      await actor.attemptsTo(openAddGroupModal());
      await groupModal.fillGroupInfo({
        name: "Gamma",
        price: 200,
        currency: "UAH",
      });
      await fillTimes(groupModal.timesFields, {
        participants: "6",
        minutes: "45",
        times: { Tuesday: "10:00", Saturday: "11:30" },
      });
      await groupModal.saveGroup();
      expect((await answer).status()).toBe(200);
      expect(await gamma()).toMatchObject({
        participants: 6,
        usualTimes: { "2": "10:00", "6": "11:30" },
        usualMinutes: 45,
      });

      // Read
      await expect(groupModal.participantsDisplay).toHaveText("6");
      await expect(groupModal.usualTimesDisplay).toHaveText(
        "Tue 10:00, Sat 11:30",
      );
      await expect(groupModal.usualMinutesDisplay).toHaveText("45 minutes");

      // Change
      answer = nextSaveAnswer(page);
      await groupModal.enterEditMode();
      await fillTimes(groupModal.timesFields, {
        participants: "",
        times: { Tuesday: "" },
      });
      await groupModal.saveGroup();
      expect((await answer).status()).toBe(200);
      await expect(groupModal.participantsDisplay).toHaveText(
        "Not entered yet",
      );
      await expect(groupModal.usualTimesDisplay).toHaveText("Sat 11:30");
      expect(await gamma()).toMatchObject({
        participants: null,
        usualTimes: { "6": "11:30" },
      });
    },
  );

  twoGroups(
    "A new usual time there changes only the planned lessons that she did not change by hand",
    async ({ actor, page, request, sessionToken }) => {
      const token = tokenOf(sessionToken);
      const { groupModal } = actor.abilityTo(BrowseTheWeb);
      // Given Alpha is at 17:00 on Mondays and Wednesdays, and its lesson on
      // Wednesday was set to 19:15,
      await editServer(request, token, (items) => ({
        ...items,
        groups: items.groups.map((group) =>
          group.name === "Alpha"
            ? { ...group, usualTimes: { "1": "17:00", "3": "17:00" } }
            : group,
        ),
        lessons: items.lessons.map((lesson) =>
          lesson.localDate === "2026-06-18"
            ? lesson
            : {
                ...lesson,
                startTime:
                  lesson.localDate === "2026-06-17" ? "19:15" : "17:00",
              },
        ),
      }));
      await page.reload();

      // When both days go to 18:00,
      const answer = nextSaveAnswer(page);
      await actor.attemptsTo(openGroupCard("Alpha"));
      await groupModal.enterEditMode();
      await fillTimes(groupModal.timesFields, {
        times: { Monday: "18:00", Wednesday: "18:00" },
      });
      await groupModal.saveGroup();
      expect((await answer).status()).toBe(200);

      // Then today follows; the one set by hand and last Monday stay.
      const items = await serverItems(request, token);
      expect(
        items.lessons
          .map((lesson) => [lesson.localDate, lesson.startTime])
          .sort(),
      ).toEqual([
        ["2026-06-08", "17:00"],
        ["2026-06-15", "18:00"],
        ["2026-06-17", "19:15"],
        ["2026-06-18", null],
      ]);
    },
  );

  twoGroups(
    "A length that is not allowed is refused there too, and the price is not blamed",
    async ({ actor }) => {
      const { groupModal } = actor.abilityTo(BrowseTheWeb);
      await actor.attemptsTo(openGroupCard("Alpha"));
      await groupModal.enterEditMode();
      await fillTimes(groupModal.timesFields, { minutes: "4" });
      await groupModal.saveGroup();
      await expect(groupModal.timesError).toHaveText(
        "“Alpha”: a length of 4 minutes is not allowed. Type a whole number from 5 to 1440.",
      );
      await expect(groupModal.priceError).toHaveCount(0);
      await expect(groupModal.groupPriceInput).not.toHaveAttribute(
        "aria-invalid",
        "true",
      );
    },
  );
});

twoGroups.describe(
  "C20 The setup form on a phone — checklist-based testing",
  () => {
    twoGroups(
      "At 375 pixels nothing scrolls sideways, and every control is at least 24 × 24",
      async ({ actor, page }) => {
        const { groupSetup } = actor.abilityTo(BrowseTheWeb);
        await page.setViewportSize({ width: 375, height: 812 });
        await actor.attemptsTo(openGroupSetup());
        await expect(groupSetup.saveButton).toBeVisible();

        const measured = await groupSetup.dialog.evaluate((dialog) => {
          const panel = dialog.querySelector(".modal");
          return {
            page:
              document.documentElement.scrollWidth -
              document.documentElement.clientWidth,
            panel: panel === null ? NaN : panel.scrollWidth - panel.clientWidth,
            controls: [...dialog.querySelectorAll("input, button")].map(
              (control) => {
                const { width, height } = control.getBoundingClientRect();
                return Math.min(width, height);
              },
            ),
          };
        });
        expect(measured.page).toBeLessThanOrEqual(0);
        expect(measured.panel).toBeLessThanOrEqual(0);
        // Two groups with nine fields each, Cancel and Save.
        expect(measured.controls).toHaveLength(20);
        expect(Math.min(...measured.controls)).toBeGreaterThanOrEqual(24);
      },
    );
  },
);
