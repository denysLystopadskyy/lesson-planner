import type { APIRequestContext, Page } from "@playwright/test";
import { configureTest, expect } from "../ui/fixtures/test";
import { plannerState } from "../ui/support/planner-state";
import { nextSaveAnswer } from "../ui/support/save-signal";
import { editServer, serverItems, tokenOf } from "../ui/support/server-state";
import { buildGroup } from "../ui/support/test-data";
import { BrowseTheWeb } from "../ui/screenplay/abilities/browse-the-web";
import {
  saveEditor,
  skipGroup,
  startGroupSetup,
  typeTimes,
} from "../ui/screenplay/tasks/group-setup-tasks";
import {
  addGroup,
  closeModalWithEscape,
  openAddGroupModal,
  openGroupCard,
} from "../ui/screenplay/tasks/group-tasks";
import { openPaymentMessageForMonth } from "../ui/screenplay/tasks/payment-tasks";
import {
  openScheduleEditor,
  cancelDateChanges,
  saveDateChanges,
  selectCalendarDays,
} from "../ui/screenplay/tasks/schedule-tasks";
import {
  goBackInHistory,
  returnToThePageAt,
} from "../ui/screenplay/tasks/week-tasks";
import { weekLessons } from "../ui/screenplay/questions/week-questions";

/**
 * The group editor and its three uses — plan batch 8.7, test conditions C12 to
 * C14, C20, C23, C24 and C29 (docs/plan/p8-07-lesson-times.md). The approved
 * design is docs/superpowers/specs/2026-12-31-group-editor-design.md.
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

const ASKS = "Discard what you typed? It has not been saved yet.";

/** Answers every question of the browser, and keeps what it asked. */
const answering = (page: Page, answer: "stay" | "leave"): string[] => {
  const asked: string[] = [];
  page.on("dialog", (dialog) => {
    asked.push(dialog.message());
    void (answer === "stay" ? dialog.dismiss() : dialog.accept());
  });
  return asked;
};

/** Name and participants of every group on the server. */
const savedPeople = async (request: APIRequestContext, token: string) =>
  (await serverItems(request, token)).groups.map((group) => [
    group.name,
    group.participants,
  ]);

/** Name, participants, usual times and usual length of every group. */
const savedGroups = async (request: APIRequestContext, token: string) =>
  (await serverItems(request, token)).groups.map((group) => [
    group.name,
    group.participants,
    group.usualTimes,
    group.usualMinutes,
  ]);

twoGroups.describe(
  "C12 Use 1, the first setup — scenario-based testing",
  () => {
    twoGroups(
      "Start leads through both groups, and their lessons from today on follow",
      async ({ actor, page, request, sessionToken }) => {
        const token = tokenOf(sessionToken);
        const { groupModal, groupSetup } = actor.abilityTo(BrowseTheWeb);
        // Given two groups that need details,
        await expect(groupSetup.card).toContainText("2 to go");

        // when she starts, the first one asks for people and its own days only,
        await actor.attemptsTo(startGroupSetup());
        await expect(page).toHaveURL(/#\/setup$/);
        await expect(groupModal.title).toHaveText("Alpha");
        await expect(groupModal.counter).toHaveText("1 of 2");
        await expect(groupModal.participantsInput).toBeFocused();
        await expect(groupModal.dayInputs).toHaveCount(2);
        await expect(groupModal.dayInput("Monday")).toBeVisible();
        await expect(groupModal.dayInput("Wednesday")).toBeVisible();
        await expect(groupModal.groupNameInput).toHaveCount(0);
        await expect(groupModal.deleteButton).toHaveCount(0);
        await expect(groupModal.monthlySection).toHaveCount(0);

        // and Save and next saves it and opens the second one, empty.
        let answer = nextSaveAnswer(page);
        await actor.attemptsTo(
          typeTimes({
            participants: "4",
            minutes: "75",
            times: { Monday: "17:00", Wednesday: "18:30" },
          }),
          saveEditor(),
        );
        expect((await answer).status()).toBe(200);
        await expect(groupModal.title).toHaveText("Beta");
        await expect(groupModal.counter).toHaveText("2 of 2");
        await expect(groupModal.participantsInput).toHaveValue("");
        await expect(groupModal.participantsInput).toBeFocused();
        await expect(groupModal.lengthLine).toHaveText(/^90 minutes/);
        await expect(groupModal.dayInputs).toHaveCount(1);

        // After the last one the dialog closes, and the card is gone.
        answer = nextSaveAnswer(page);
        await actor.attemptsTo(
          typeTimes({ participants: "2", times: { Thursday: "09:15" } }),
          saveEditor(),
        );
        expect((await answer).status()).toBe(200);
        await expect(groupModal.modal).toBeHidden();
        await expect(groupSetup.card).toHaveCount(0);
        await expect(await actor.asks(weekLessons())).toHaveText([
          "Mon 15 Jun 17:00 Alpha today",
          "Wed 17 Jun 18:30 Alpha",
          "Thu 18 Jun 09:15 Beta",
        ]);

        // The server holds it: last Monday has no time and its old length.
        expect(await savedGroups(request, token)).toEqual([
          ["Alpha", 4, { "1": "17:00", "3": "18:30" }, 75],
          ["Beta", 2, { "4": "09:15" }, 90],
        ]);
        expect(
          (await serverItems(request, token)).lessons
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

    twoGroups(
      "A number that is not allowed names the group, and nothing is saved",
      async ({ actor, request, sessionToken }) => {
        const { groupModal } = actor.abilityTo(BrowseTheWeb);
        await actor.attemptsTo(
          startGroupSetup(),
          typeTimes({ participants: "501", times: { Monday: "17:00" } }),
          saveEditor(),
        );

        await expect(groupModal.timesError).toHaveText(
          "“Alpha”: 501 participants is not allowed. Type a whole number from 1 to 500, or leave it empty.",
        );
        await expect(groupModal.title).toHaveText("Alpha");
        await expect(groupModal.participantsInput).toBeFocused();
        await expect(groupModal.participantsInput).toHaveAttribute(
          "aria-invalid",
          "true",
        );
        expect(await savedPeople(request, tokenOf(sessionToken))).toEqual([
          ["Alpha", null],
          ["Beta", null],
        ]);

        // Corrected, it saves and goes on.
        await actor.attemptsTo(
          typeTimes({ participants: "500" }),
          saveEditor(),
        );
        await expect(groupModal.title).toHaveText("Beta");
      },
    );

    twoGroups(
      "A time typed only in part is refused, not saved as no time",
      async ({ actor, page }) => {
        const { groupModal } = actor.abilityTo(BrowseTheWeb);
        await actor.attemptsTo(startGroupSetup());
        await groupModal.dayInput("Monday").focus();
        await page.keyboard.type("05");
        await actor.attemptsTo(saveEditor());

        await expect(groupModal.timesError).toHaveText(
          "“Alpha”: the time for Monday is not complete. Type a time such as 17:00, or leave it empty.",
        );
        await expect(groupModal.dayInput("Monday")).toBeFocused();
      },
    );

    // The groups of both real accounts hold the 60 that the conversion wrote
    // before batch 8.7 (C23).
    twoGroups(
      "Groups that hold 60 from before: the editor says 90, and only her Save writes it",
      async ({ actor, page, request, sessionToken }) => {
        const token = tokenOf(sessionToken);
        const { groupModal } = actor.abilityTo(BrowseTheWeb);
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
        const asked = answering(page, "leave");

        // The summary shows what is stored.
        await actor.attemptsTo(openGroupCard("Alpha"));
        await expect(groupModal.usualMinutesDisplay).toHaveText("60 minutes");
        await actor.attemptsTo(closeModalWithEscape());

        // Looking at the editor asks nothing and writes nothing.
        await actor.attemptsTo(startGroupSetup());
        await expect(groupModal.lengthLine).toHaveText(/^90 minutes/);
        await actor.attemptsTo(closeModalWithEscape());
        await expect(groupModal.modal).toBeHidden();
        expect(asked).toEqual([]);
        expect(await lengths()).toEqual(before);

        const answer = nextSaveAnswer(page);
        await actor.attemptsTo(
          startGroupSetup(),
          typeTimes({ participants: "4" }),
          saveEditor(),
        );
        expect((await answer).status()).toBe(200);
        expect(await lengths()).toEqual({
          groups: [90, 60],
          lessons: [
            "2026-06-08 60",
            "2026-06-15 90",
            "2026-06-17 90",
            "2026-06-18 60",
          ],
        });
      },
    );
  },
);

const fourGroups = configureTest({
  serverState: plannerState({
    groups: [
      buildGroup({ name: "Group 10", dates: ["2026-06-16"] }),
      buildGroup({ name: "Group 2", dates: ["2026-06-16"] }),
      buildGroup({ name: "Complete", dates: ["2026-06-17"] }),
      buildGroup({ name: "Group 1", dates: ["2026-06-15"] }),
    ],
  }),
});

fourGroups.beforeEach(async ({ page, request, sessionToken }) => {
  await editServer(request, tokenOf(sessionToken), (items) => ({
    ...items,
    groups: items.groups.map((group) =>
      group.name === "Complete"
        ? { ...group, participants: 3, usualTimes: { "3": "10:00" } }
        : group,
    ),
  }));
  await page.reload();
});

fourGroups.describe(
  "C12 The round of the setup — state transition testing",
  () => {
    fourGroups(
      "In the order of the list, without the complete group; Skip saves nothing, and no group comes back",
      async ({ actor, request, sessionToken }) => {
        const token = tokenOf(sessionToken);
        const { groupModal, groupSetup } = actor.abilityTo(BrowseTheWeb);
        await expect(groupSetup.card).toContainText("3 to go");
        await actor.attemptsTo(startGroupSetup());
        await expect(groupModal.title).toHaveText("Group 1");
        await expect(groupModal.counter).toHaveText("1 of 3");

        // Skip
        await actor.attemptsTo(skipGroup());
        await expect(groupModal.title).toHaveText("Group 2");
        await expect(groupModal.counter).toHaveText("2 of 3");
        await expect(groupModal.participantsInput).toBeFocused();

        // Saved with no number of participants: it still needs details, but
        // the round goes on.
        await actor.attemptsTo(
          typeTimes({ times: { Tuesday: "11:00" } }),
          saveEditor(),
        );
        await expect(groupModal.title).toHaveText("Group 10");
        await expect(groupModal.counter).toHaveText("3 of 3");

        await actor.attemptsTo(
          typeTimes({ participants: "5", times: { Tuesday: "12:00" } }),
          saveEditor(),
        );
        await expect(groupModal.modal).toBeHidden();
        await expect(groupSetup.card).toContainText("2 to go");
        await expect
          .poll(() => savedGroups(request, token))
          .toEqual([
            ["Group 10", 5, { "2": "12:00" }, 90],
            ["Group 2", null, { "2": "11:00" }, 90],
            ["Complete", 3, { "3": "10:00" }, 90],
            ["Group 1", null, {}, 90],
          ]);
      },
    );

    for (const [way, leave] of [
      ["Escape", closeModalWithEscape()],
      ["The browser's Back", goBackInHistory()],
    ] as const) {
      fourGroups(
        `${way} at the second group closes the setup, and the first stays saved`,
        async ({ actor, page }) => {
          const { groupModal, groupSetup } = actor.abilityTo(BrowseTheWeb);
          await actor.attemptsTo(
            startGroupSetup(),
            typeTimes({ participants: "4", times: { Monday: "17:00" } }),
            saveEditor(),
          );
          await expect(groupModal.title).toHaveText("Group 2");
          await actor.attemptsTo(leave);
          await expect(groupModal.modal).toBeHidden();
          await expect(groupSetup.card).toContainText("2 to go");
          await expect(await actor.asks(weekLessons())).toHaveText([
            "Mon 15 Jun 17:00 Group 1 today",
            "Tue 16 Jun no time Group 2",
            "Tue 16 Jun no time Group 10",
            "Wed 17 Jun no time Complete",
          ]);
          expect(new URL(page.url()).hash).toMatch(/^(#\/)?$/);
        },
      );
    }

    fourGroups(
      "The address of the setup, with nothing to set up, is the main page",
      async ({ actor, page, request, sessionToken }) => {
        const { groupModal, groupSetup } = actor.abilityTo(BrowseTheWeb);
        await page.goto("/#/setup");
        await page.reload();
        await expect(groupModal.title).toHaveText("Group 1");

        await editServer(request, tokenOf(sessionToken), (items) => ({
          ...items,
          groups: items.groups.map((group) => ({
            ...group,
            participants: 3,
            usualTimes: { "3": "10:00" },
          })),
        }));
        await page.reload();
        await expect(page.getByTestId("group-card-name")).toHaveCount(4);
        await expect(groupModal.modal).toHaveCount(0);
        await expect(groupSetup.card).toHaveCount(0);
      },
    );
  },
);

const fiveAlike = configureTest({
  serverState: plannerState({
    groups: [1, 2, 3, 4, 5].map((n) =>
      buildGroup({ name: `Group ${String(n)}`, dates: ["2026-06-16"] }),
    ),
  }),
});

/**
 * Clicks one place of the page twice, as a hand does: the second click lands
 * on whatever stands there after the gap.
 */
const clickTwice = async (page: Page, name: string, gap: number) => {
  await page.getByRole("button", { name }).evaluate(async (button, wait) => {
    const { x, y, width, height } = button.getBoundingClientRect();
    const click = () => {
      const target = document.elementFromPoint(x + width / 2, y + height / 2);
      if (target instanceof HTMLElement) target.click();
    };
    click();
    await new Promise((resolve) => setTimeout(resolve, wait));
    click();
  }, gap);
};

fiveAlike.describe(
  "C31 One press saves one group — boundary value analysis, error guessing",
  () => {
    // Inside the block: a hook at the top of a file runs for every test in it.
    fiveAlike.beforeEach(async ({ page, request, sessionToken }) => {
      await editServer(request, tokenOf(sessionToken), (items) => ({
        ...items,
        groups: items.groups.map((group) => ({ ...group, usualMinutes: 60 })),
      }));
      await page.reload();
    });

    for (const gap of [0, 80, 200]) {
      for (const button of ["Save and next", "Skip"]) {
        fiveAlike(
          `Two clicks on ${button}, ${String(gap)} ms apart: the second group is neither saved nor passed over`,
          async ({ actor, page, request, sessionToken }) => {
            const token = tokenOf(sessionToken);
            const { groupModal } = actor.abilityTo(BrowseTheWeb);
            await actor.attemptsTo(startGroupSetup());
            await expect(groupModal.title).toHaveText("Group 1");
            await clickTwice(page, button, gap);

            // She fills the second group, and that is the one that is saved.
            await expect(groupModal.title).toHaveText("Group 2");
            await expect(groupModal.counter).toHaveText("2 of 5");
            await actor.attemptsTo(
              typeTimes({ participants: "7" }),
              saveEditor(),
            );
            await expect(groupModal.title).toHaveText("Group 3");
            await expect
              .poll(() => savedGroups(request, token))
              .toEqual([
                ["Group 1", null, {}, button === "Skip" ? 60 : 90],
                ["Group 2", 7, {}, 90],
                ["Group 3", null, {}, 60],
                ["Group 4", null, {}, 60],
                ["Group 5", null, {}, 60],
              ]);
          },
        );
      }
    }

    // The pause is 500 ms: the last moment inside it and the first one after
    // it, on a clock that stands still until the test moves it.
    for (const button of ["Save and next", "Skip"]) {
      fiveAlike(
        `${button} is ignored 499 ms after the group before, and taken after 500 ms`,
        async ({ actor, page }) => {
          const { groupModal } = actor.abilityTo(BrowseTheWeb);
          await actor.attemptsTo(startGroupSetup());
          await expect(groupModal.title).toHaveText("Group 1");
          await page.clock.pauseAt(
            await page.evaluate(() => Date.now() + 1000),
          );
          const press = page.getByRole("button", { name: button });

          await press.click();
          await expect(groupModal.title).toHaveText("Group 2");
          await page.clock.runFor(499);
          await press.click();
          await page.clock.runFor(1);
          await expect(groupModal.title).toHaveText("Group 2");

          // One group further, and not two: the press before was ignored.
          await press.click();
          await expect(groupModal.title).toHaveText("Group 3");
          await expect(groupModal.counter).toHaveText("3 of 5");
        },
      );
    }

    // "Close" is the browser's Back, which comes later. A second press before
    // it came would go back twice and leave the planner (DEF-068).
    for (const button of ["Save", "Skip"]) {
      twoGroups(
        `A double click on ${button} at the last group closes the setup, and the planner is still there`,
        async ({ actor, page }) => {
          const { groupModal, planner } = actor.abilityTo(BrowseTheWeb);
          const { origin } = new URL(page.url());
          await actor.attemptsTo(
            startGroupSetup(),
            typeTimes({ participants: "4" }),
            saveEditor(),
          );
          await expect(groupModal.title).toHaveText("Beta");
          // Its pause is over, as for a person who reads the form.
          await page.evaluate(
            () => new Promise((resolve) => setTimeout(resolve, 600)),
          );
          await page
            .getByRole("button", { name: button, exact: true })
            .dblclick();

          await expect(groupModal.modal).toBeHidden();
          // Both steps back would have landed by now.
          await page.evaluate(
            () => new Promise((resolve) => setTimeout(resolve, 300)),
          );
          expect(page.url()).toContain(origin);
          await expect(planner.groupCard("Beta")).toBeVisible();
        },
      );
    }

    fiveAlike(
      "A second press after the pause is a press of its own",
      async ({ actor, page }) => {
        const { groupModal } = actor.abilityTo(BrowseTheWeb);
        await actor.attemptsTo(startGroupSetup());
        await expect(groupModal.title).toHaveText("Group 1");
        await clickTwice(page, "Save and next", 700);
        await expect(groupModal.title).toHaveText("Group 3");
      },
    );

    fiveAlike(
      "Enter held down saves one group, however long she holds it",
      async ({ actor, page, request, sessionToken }) => {
        const { groupModal } = actor.abilityTo(BrowseTheWeb);
        await actor.attemptsTo(
          startGroupSetup(),
          typeTimes({ participants: "4" }),
        );
        // `down` again without `up` is a key repeat. 25 of them, 40 ms apart,
        // are longer than any pause after a press.
        for (let repeat = 0; repeat < 25; repeat += 1) {
          await page.keyboard.down("Enter");
          await page.evaluate(
            () => new Promise((resolve) => setTimeout(resolve, 40)),
          );
        }
        await page.keyboard.up("Enter");
        await expect(groupModal.title).toHaveText("Group 2");
        expect(
          await savedGroups(request, tokenOf(sessionToken)),
        ).toContainEqual(["Group 2", null, {}, 60]);

        // The next press of the key is a new one.
        await page.keyboard.press("Enter");
        await expect(groupModal.title).toHaveText("Group 3");
      },
    );
  },
);

const needy = (name: string, dates: string[]) => buildGroup({ name, dates });

const withOldGroup = configureTest({
  serverState: plannerState({
    groups: [
      needy("Old", ["2026-04-19"]),
      needy("At the edge", ["2026-04-20"]),
      needy("Current", ["2026-06-16"]),
      needy("Empty", []),
    ],
  }),
});

withOldGroup.describe("C30 Old groups — decision table testing", () => {
  // The owner, 2026-12-31: "Ignore old groups".
  withOldGroup(
    "The card and the round leave the old group out, and it keeps its dialog and its editor",
    async ({ actor, page, request, sessionToken }) => {
      const { groupModal, groupSetup } = actor.abilityTo(BrowseTheWeb);
      await expect(groupSetup.card).toContainText("3 to go");
      await actor.attemptsTo(startGroupSetup());
      for (const [name, counter] of [
        ["At the edge", "1 of 3"],
        ["Current", "2 of 3"],
        ["Empty", "3 of 3"],
      ] as const) {
        await expect(groupModal.title).toHaveText(name);
        await expect(groupModal.counter).toHaveText(counter);
        await actor.attemptsTo(typeTimes({ participants: "4" }), saveEditor());
      }
      await expect(groupModal.modal).toBeHidden();

      const answer = nextSaveAnswer(page);
      await actor.attemptsTo(openGroupCard("Old"));
      await groupModal.enterEditMode();
      await actor.attemptsTo(
        typeTimes({ participants: "2", times: { Monday: "17:00" } }),
        saveEditor(),
      );
      expect((await answer).status()).toBe(200);
      expect(await savedGroups(request, tokenOf(sessionToken))).toContainEqual([
        "Old",
        2,
        { "1": "17:00" },
        90,
      ]);
    },
  );
});

const onlyOldGroup = configureTest({
  serverState: plannerState({ groups: [needy("Old", ["2026-04-19"])] }),
});

onlyOldGroup.describe("C30 Old groups — decision table testing", () => {
  onlyOldGroup(
    "With only an old group there is no card, and the address of the setup is the main page",
    async ({ actor, page }) => {
      const { groupModal, groupSetup, planner } = actor.abilityTo(BrowseTheWeb);
      await page.goto("/#/setup");
      await page.reload();
      await expect(planner.groupCard("Old")).toBeVisible();
      await expect(groupSetup.card).toHaveCount(0);
      await expect(groupModal.modal).toHaveCount(0);
    },
  );
});

const edgeGroup = configureTest({
  serverState: plannerState({
    groups: [needy("At the edge", ["2026-04-20"])],
  }),
});

edgeGroup.describe("C30 Old groups — decision table testing", () => {
  edgeGroup(
    "A group that gets old while its editor is open: the editor stays, and what she typed is saved",
    async ({ actor, page, request, sessionToken }) => {
      const { groupModal, groupSetup } = actor.abilityTo(BrowseTheWeb);
      await actor.attemptsTo(
        startGroupSetup(),
        typeTimes({ participants: "4" }),
        returnToThePageAt(new Date("2026-06-16T09:00:00Z")),
      );
      await expect(groupSetup.card).toHaveCount(0);
      await expect(groupModal.participantsInput).toHaveValue("4");

      const answer = nextSaveAnswer(page);
      await actor.attemptsTo(saveEditor());
      expect((await answer).status()).toBe(200);
      await expect(groupModal.modal).toBeHidden();
      expect(await savedGroups(request, tokenOf(sessionToken))).toEqual([
        ["At the edge", 4, {}, 90],
      ]);
    },
  );
});

twoGroups.describe(
  "C13 The ways out of the editor — decision table testing",
  () => {
    twoGroups(
      "Nothing typed: Skip, Escape and a click outside ask nothing",
      async ({ actor, page }) => {
        const { groupModal } = actor.abilityTo(BrowseTheWeb);
        const asked = answering(page, "stay");
        await actor.attemptsTo(startGroupSetup(), skipGroup());
        await expect(groupModal.title).toHaveText("Beta");
        await actor.attemptsTo(closeModalWithEscape());
        await expect(groupModal.modal).toBeHidden();
        await actor.attemptsTo(startGroupSetup());
        await groupModal.modal.click({ position: { x: 5, y: 5 } });
        await expect(groupModal.modal).toBeHidden();
        expect(asked).toEqual([]);
      },
    );

    const ways = {
      Escape: (page: Page) => page.keyboard.press("Escape"),
      "A click outside": (page: Page) =>
        page.locator("#groupModal").click({ position: { x: 5, y: 5 } }),
      Skip: (page: Page) => page.getByRole("button", { name: "Skip" }).click(),
    };
    for (const [way, leave] of Object.entries(ways)) {
      twoGroups(
        `Something typed: ${way} asks, and she can stay or leave`,
        async ({ actor, page, request, sessionToken }) => {
          const { groupModal } = actor.abilityTo(BrowseTheWeb);
          await actor.attemptsTo(
            startGroupSetup(),
            typeTimes({ participants: "4" }),
          );
          const asked: string[] = [];
          page.once("dialog", (dialog) => {
            asked.push(dialog.message());
            void dialog.dismiss();
          });
          await leave(page);
          await expect(groupModal.participantsInput).toHaveValue("4");
          expect(asked).toEqual([ASKS]);

          page.once("dialog", (dialog) => {
            asked.push(dialog.message());
            void dialog.accept();
          });
          await leave(page);
          if (way === "Skip") {
            await expect(groupModal.title).toHaveText("Beta");
          } else {
            await expect(groupModal.modal).toBeHidden();
          }
          expect(asked).toEqual([ASKS, ASKS]);
          expect(await savedPeople(request, tokenOf(sessionToken))).toEqual([
            ["Alpha", null],
            ["Beta", null],
          ]);
        },
      );
    }

    twoGroups(
      "Something typed: the browser's Back asks too",
      async ({ actor, page }) => {
        twoGroups.fixme(
          true,
          "DEF-072: the browser's Back leaves an editor with no question",
        );
        const asked = answering(page, "stay");
        await actor.attemptsTo(
          startGroupSetup(),
          typeTimes({ participants: "4" }),
          goBackInHistory(),
        );
        await expect.poll(() => asked).toEqual([ASKS]);
      },
    );

    twoGroups(
      "Something typed: she stays in the dialog, however often she presses Escape",
      async ({ actor, page }) => {
        twoGroups.fixme(
          true,
          "DEF-074: after three refused closes the browser closes the dialog itself",
        );
        const { groupModal } = actor.abilityTo(BrowseTheWeb);
        const asked = answering(page, "stay");
        await actor.attemptsTo(
          startGroupSetup(),
          typeTimes({ participants: "4" }),
        );
        for (let press = 1; press <= 4; press += 1) {
          await page.keyboard.press("Escape");
          await expect(groupModal.modal).toBeVisible();
        }
        expect(asked).toEqual([ASKS, ASKS, ASKS, ASKS]);
      },
    );

    twoGroups(
      "A save that the server refuses during the setup is told inside the dialog",
      async ({ actor, page }) => {
        twoGroups.fixme(
          true,
          "DEF-073: the message is on the page behind the dialog",
        );
        const { groupModal } = actor.abilityTo(BrowseTheWeb);
        await page.route("**/api/planner/changes", (route) =>
          route.fulfill({
            status: 401,
            contentType: "application/json",
            body: JSON.stringify({ error: "invalid token" }),
          }),
        );
        await actor.attemptsTo(
          startGroupSetup(),
          typeTimes({ participants: "4" }),
          saveEditor(),
        );
        await expect(groupModal.modal).toContainText(
          /not saved|sign in to save/i,
        );
      },
    );

    // The months stay under the open editor, and their buttons open the
    // calendar in its place.
    twoGroups(
      "Something typed: Edit Schedule asks, and she can stay or go on to the calendar",
      async ({ actor, page }) => {
        const { groupModal, calendarEditor } = actor.abilityTo(BrowseTheWeb);
        await actor.attemptsTo(openGroupCard("Alpha"));
        await groupModal.enterEditMode();
        await actor.attemptsTo(typeTimes({ participants: "4" }));

        const asked: string[] = [];
        page.once("dialog", (dialog) => {
          asked.push(dialog.message());
          void dialog.dismiss();
        });
        await groupModal.openScheduleEditor();
        await expect(groupModal.participantsInput).toHaveValue("4");
        expect(asked).toEqual([ASKS]);

        page.once("dialog", (dialog) => void dialog.accept());
        await groupModal.openScheduleEditor();
        await expect(calendarEditor.dayCell(2026, 5, 15)).toBeVisible();
        await actor.attemptsTo(cancelDateChanges());
        await expect(groupModal.participantsDisplay).toHaveText(
          "Not entered yet",
        );
      },
    );

    twoGroups(
      "A time typed only in part counts as typed",
      async ({ actor, page }) => {
        const { groupModal } = actor.abilityTo(BrowseTheWeb);
        const asked = answering(page, "stay");
        await actor.attemptsTo(startGroupSetup());
        await groupModal.dayInput("Monday").focus();
        await page.keyboard.type("05");
        await actor.attemptsTo(skipGroup());
        await expect.poll(() => asked).toEqual([ASKS]);
        await expect(groupModal.title).toHaveText("Alpha");
      },
    );

    // Chromium sends `cancel` twice for one Escape in a time field, and the
    // second cannot be refused: the app went back twice and left the planner.
    twoGroups(
      "Escape in a time field, nothing typed: only the setup closes",
      async ({ actor }) => {
        const { groupModal } = actor.abilityTo(BrowseTheWeb);
        await actor.attemptsTo(startGroupSetup());
        await groupModal.dayInput("Monday").press("Escape");
        await expect(await actor.asks(weekLessons())).toHaveText(UNTOUCHED);
        await expect(groupModal.modal).toBeHidden();
      },
    );

    twoGroups(
      "Escape in a time field, a time typed: one question, and she can stay",
      async ({ actor, page }) => {
        const { groupModal } = actor.abilityTo(BrowseTheWeb);
        await actor.attemptsTo(
          startGroupSetup(),
          typeTimes({ times: { Monday: "17:00" } }),
        );
        const asked = answering(page, "stay");
        await groupModal.dayInput("Monday").press("Escape");
        expect(asked).toHaveLength(1);
        await expect(groupModal.dayInput("Monday")).toHaveValue("17:00");
      },
    );

    twoGroups(
      "Escape in a time field of one group's editor: only the dialog closes",
      async ({ actor }) => {
        const { groupModal } = actor.abilityTo(BrowseTheWeb);
        await actor.attemptsTo(openGroupCard("Alpha"));
        await groupModal.enterEditMode();
        await groupModal.dayInput("Monday").press("Escape");
        await expect(await actor.asks(weekLessons())).toHaveText(UNTOUCHED);
        await expect(groupModal.modal).toBeHidden();
      },
    );

    twoGroups(
      "Cancel in one group's editor goes back to the summary and asks nothing",
      async ({ actor, page }) => {
        const { groupModal } = actor.abilityTo(BrowseTheWeb);
        const asked = answering(page, "stay");
        await actor.attemptsTo(openGroupCard("Alpha"));
        await groupModal.enterEditMode();
        await actor.attemptsTo(typeTimes({ participants: "4" }));
        await groupModal.cancelGroupEdit();
        await expect(groupModal.participantsDisplay).toHaveText(
          "Not entered yet",
        );
        expect(asked).toEqual([]);

        // The next edit starts from what is stored.
        await groupModal.enterEditMode();
        await expect(groupModal.participantsInput).toHaveValue("");
      },
    );
  },
);

twoGroups.describe("C14 Use 2, one group later — CRUD testing", () => {
  twoGroups(
    "Name, price and every value in one Save; read and changed there",
    async ({ actor, page, request, sessionToken }) => {
      const token = tokenOf(sessionToken);
      const { groupModal } = actor.abilityTo(BrowseTheWeb);
      const group = async (name: string) =>
        (await serverItems(request, token)).groups.find(
          (item) => item.name === name,
        );

      let answer = nextSaveAnswer(page);
      await actor.attemptsTo(openGroupCard("Alpha"));
      await groupModal.enterEditMode();
      await expect(groupModal.counter).toHaveCount(0);
      await expect(groupModal.skipButton).toHaveCount(0);
      await expect(groupModal.saveButton).toHaveText("Save");
      await groupModal.fillGroupInfo({
        name: "Gamma",
        price: 200,
        currency: "UAH",
      });
      await actor.attemptsTo(
        // Alpha has no lesson on Saturdays, so she adds that day.
        typeTimes({
          participants: "6",
          minutes: "45",
          times: { Monday: "10:00", Saturday: "11:30" },
        }),
        saveEditor(),
      );
      expect((await answer).status()).toBe(200);
      expect(await group("Gamma")).toMatchObject({
        priceMinor: 20000,
        participants: 6,
        usualTimes: { "1": "10:00", "6": "11:30" },
        usualMinutes: 45,
      });
      await expect(groupModal.participantsDisplay).toHaveText("6");
      await expect(groupModal.usualTimesDisplay).toHaveText(
        "Mon 10:00, Sat 11:30",
      );
      await expect(groupModal.usualMinutesDisplay).toHaveText("45 minutes");

      // A day with a usual time shows, though it has no lesson. Emptied, it is
      // no usual time.
      answer = nextSaveAnswer(page);
      await groupModal.enterEditMode();
      await expect(groupModal.dayInputs).toHaveCount(3);
      await actor.attemptsTo(
        typeTimes({ participants: "", times: { Saturday: "" } }),
        saveEditor(),
      );
      expect((await answer).status()).toBe(200);
      await expect(groupModal.participantsDisplay).toHaveText(
        "Not entered yet",
      );
      await expect(groupModal.usualTimesDisplay).toHaveText("Mon 10:00");
      expect(await group("Gamma")).toMatchObject({
        participants: null,
        usualTimes: { "1": "10:00" },
      });
    },
  );

  twoGroups(
    "Add a day offers the days that are not there, and puts the focus on the new one",
    async ({ actor }) => {
      const { groupModal } = actor.abilityTo(BrowseTheWeb);
      await actor.attemptsTo(openGroupCard("Alpha"));
      await groupModal.enterEditMode();
      await expect(groupModal.addDayButton).toHaveAttribute(
        "aria-expanded",
        "false",
      );
      await groupModal.addDayButton.click();
      await expect(
        groupModal.panel.getByRole("group", { name: "Which day?" }),
      ).toHaveText("TuesdayThursdayFridaySaturdaySunday");
      await groupModal.panel
        .getByRole("button", { name: "Friday", exact: true })
        .click();
      await expect(groupModal.dayInput("Friday")).toBeFocused();
      await expect(groupModal.dayInputs).toHaveCount(3);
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
      await actor.attemptsTo(
        typeTimes({ times: { Monday: "18:00", Wednesday: "18:00" } }),
        saveEditor(),
      );
      expect((await answer).status()).toBe(200);

      // Then today follows; the one set by hand and last Monday stay.
      const items = await serverItems(request, token);
      expect(
        items.lessons
          .map((lesson) => `${lesson.localDate} ${lesson.startTime ?? "-"}`)
          .sort(),
      ).toEqual([
        "2026-06-08 17:00",
        "2026-06-15 18:00",
        "2026-06-17 19:15",
        "2026-06-18 -",
      ]);
    },
  );

  twoGroups(
    "A length that is not allowed is refused, and the price is not blamed",
    async ({ actor }) => {
      const { groupModal } = actor.abilityTo(BrowseTheWeb);
      await actor.attemptsTo(openGroupCard("Alpha"));
      await groupModal.enterEditMode();
      await expect(groupModal.lengthInput).toHaveCount(0);
      await groupModal.changeLengthButton.click();
      await expect(groupModal.lengthInput).toBeFocused();
      await expect(groupModal.lengthInput).toHaveValue("90");
      await groupModal.lengthInput.fill("4");
      await actor.attemptsTo(saveEditor());
      await expect(groupModal.timesError).toHaveText(
        "“Alpha”: a length of 4 minutes is not allowed. Type a whole number from 5 to 1440.",
      );
      await expect(groupModal.lengthInput).toBeFocused();
      await expect(groupModal.priceError).toHaveCount(0);
      await expect(groupModal.groupPriceInput).not.toHaveAttribute(
        "aria-invalid",
        "true",
      );
    },
  );
});

twoGroups.describe("C24 Use 3, a new group — scenario-based testing", () => {
  const gamma = { name: "Gamma", price: 200, currency: "UAH" };

  twoGroups(
    "Name and price, then the calendar, then people and the ticked days; Save closes",
    async ({ actor, page, request, sessionToken }) => {
      const token = tokenOf(sessionToken);
      const { groupModal, calendarEditor, groupSetup } =
        actor.abilityTo(BrowseTheWeb);

      await actor.attemptsTo(openAddGroupModal());
      await expect(groupModal.saveButton).toHaveText("Next");
      await expect(groupModal.participantsInput).toHaveCount(0);
      await groupModal.fillGroupInfo(gamma);
      await actor.attemptsTo(saveEditor());

      // The group is saved, and the calendar is there.
      await expect(calendarEditor.dayCell(2026, 5, 16)).toBeVisible();
      await expect(groupModal.title).toHaveText("Gamma");
      await expect
        .poll(() => savedGroups(request, token))
        .toContainEqual(["Gamma", null, {}, 90]);

      await actor.attemptsTo(
        selectCalendarDays(2026, 5, [16, 23, 26]),
        saveDateChanges(),
      );
      await expect(groupModal.participantsInput).toBeFocused();
      await expect(groupModal.groupNameInput).toHaveCount(0);
      await expect(groupModal.dayInputs).toHaveCount(2);
      await actor.attemptsTo(
        typeTimes({
          participants: "3",
          times: { Tuesday: "10:00", Friday: "11:00" },
        }),
        saveEditor(),
      );

      await expect(groupModal.modal).toBeHidden();
      await expect(groupSetup.card).toContainText("2 to go");
      await expect(await actor.asks(weekLessons())).toHaveText([
        "Mon 15 Jun no time Alpha today",
        "Tue 16 Jun 10:00 Gamma",
        "Wed 17 Jun no time Alpha",
        "Thu 18 Jun no time Beta",
      ]);
      await expect
        .poll(() => savedGroups(request, token))
        .toContainEqual(["Gamma", 3, { "2": "10:00", "5": "11:00" }, 90]);
      expect(new URL(page.url()).hash).toMatch(/^(#\/)?$/);
    },
  );

  // Decisions 1 and 3 on the batch page: a usual time is for the lessons from
  // today on, and a date added later gets the usual time of that moment.
  twoGroups(
    "A past day ticked before the usual time was typed has no time; one added after it has",
    async ({ actor, page, request, sessionToken }) => {
      const times = async () => {
        const items = await serverItems(request, tokenOf(sessionToken));
        const group = items.groups.find(({ name }) => name === gamma.name);
        return items.lessons
          .filter(({ groupId }) => groupId === group?.id)
          .map(({ localDate, startTime }) => [localDate, startTime])
          .sort();
      };
      const { groupModal } = actor.abilityTo(BrowseTheWeb);
      // Given today is Monday 15 June, and she ticks the Tuesday before too,
      await actor.attemptsTo(
        addGroup(gamma),
        selectCalendarDays(2026, 5, [9, 16]),
        saveDateChanges(),
        typeTimes({ participants: "3", times: { Tuesday: "10:00" } }),
      );
      let answer = nextSaveAnswer(page);
      await actor.attemptsTo(saveEditor());
      expect((await answer).status()).toBe(200);
      await expect(groupModal.modal).toBeHidden();
      expect(await times()).toEqual([
        ["2026-06-09", null],
        ["2026-06-16", "10:00"],
      ]);

      // When she adds the Tuesday before that one, it gets the time.
      await actor.attemptsTo(
        openGroupCard("Gamma"),
        openScheduleEditor(),
        selectCalendarDays(2026, 5, [2]),
      );
      answer = nextSaveAnswer(page);
      await actor.attemptsTo(saveDateChanges());
      expect((await answer).status()).toBe(200);
      expect(await times()).toEqual([
        ["2026-06-02", "10:00"],
        ["2026-06-09", null],
        ["2026-06-16", "10:00"],
      ]);
    },
  );

  twoGroups(
    "Done with no date: the editor offers only Add a day",
    async ({ actor }) => {
      const { groupModal } = actor.abilityTo(BrowseTheWeb);
      await actor.attemptsTo(addGroup(gamma), saveDateChanges());
      await expect(groupModal.participantsInput).toBeVisible();
      await expect(groupModal.dayInputs).toHaveCount(0);
      await expect(groupModal.addDayButton).toBeVisible();
    },
  );

  twoGroups(
    "Cancel in the calendar closes the dialog; the group stays, and the card counts it",
    async ({ actor }) => {
      const { groupModal, planner, groupSetup } = actor.abilityTo(BrowseTheWeb);
      await actor.attemptsTo(addGroup(gamma), cancelDateChanges());
      await expect(groupModal.modal).toBeHidden();
      await expect(planner.groupCard("Gamma")).toBeVisible();
      await expect(groupSetup.card).toContainText("3 to go");
    },
  );
});

const withPrices = configureTest({
  serverState: plannerState({
    groups: [
      buildGroup({
        name: "Alpha",
        price: 250,
        currency: "UAH",
        monthlyOverrides: {
          "2026-06": { price: 250, dates: ["2026-06-08", "2026-06-15"] },
        },
      }),
    ],
    template: "Lessons for {{month}}: {{lessons}} at {{total}}.",
  }),
});

withPrices.describe(
  "C29 The way to the payment message — scenario-based testing",
  () => {
    for (const setUp of [false, true]) {
      withPrices(
        `A group that ${setUp ? "is set up" : "needs details"}: the card, then Copy Payment Message`,
        async ({ actor, page, request, sessionToken }) => {
          const { reviewModal } = actor.abilityTo(BrowseTheWeb);
          if (setUp) {
            await editServer(request, tokenOf(sessionToken), (items) => ({
              ...items,
              groups: items.groups.map((group) => ({
                ...group,
                participants: 3,
                usualTimes: { "1": "10:00" },
              })),
            }));
            await page.reload();
          }
          await actor.attemptsTo(
            openGroupCard("Alpha"),
            openPaymentMessageForMonth("2026-06"),
          );
          await expect(reviewModal.textarea).toHaveValue(
            /^Lessons for June: 2 at UAH\s500\.00\.$/,
          );
        },
      );
    }
  },
);

twoGroups.describe(
  "C20 The editor on a phone — checklist-based testing",
  () => {
    twoGroups(
      "At 375 pixels nothing scrolls sideways, and every control is at least 24 × 24",
      async ({ actor, page }) => {
        const { groupModal } = actor.abilityTo(BrowseTheWeb);
        await page.setViewportSize({ width: 375, height: 812 });
        await actor.attemptsTo(startGroupSetup());
        await groupModal.addDayButton.click();
        await groupModal.changeLengthButton.click();

        const measured = await groupModal.modal.evaluate((dialog) => {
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
        // People, two days, the length, Add a day with five days, Save, Skip.
        expect(measured.controls).toHaveLength(12);
        expect(Math.min(...measured.controls)).toBeGreaterThanOrEqual(24);
      },
    );

    twoGroups(
      "At 375 pixels the calendar does not scroll sideways",
      async ({ actor, page }) => {
        twoGroups.fixme(
          true,
          "DEF-076: the calendar is 4 pixels wider than a phone of 375",
        );
        const { groupModal } = actor.abilityTo(BrowseTheWeb);
        await page.setViewportSize({ width: 375, height: 812 });
        await actor.attemptsTo(openGroupCard("Alpha"), openScheduleEditor());
        const wider = await groupModal.modal
          .locator("*")
          .evaluateAll((elements) =>
            elements
              .filter((element) =>
                /auto|scroll/.test(getComputedStyle(element).overflowX),
              )
              .map((element) => element.scrollWidth - element.clientWidth)
              .filter((pixels) => pixels > 0),
          );
        expect(wider).toEqual([]);
      },
    );
  },
);
