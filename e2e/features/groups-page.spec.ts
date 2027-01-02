import { readFileSync } from "fs";
import path from "path";
import { configureTest, expect } from "../ui/fixtures/test";
import { plannerState } from "../ui/support/planner-state";
import { nextSaveAnswer } from "../ui/support/save-signal";
import { editServer, serverItems, tokenOf } from "../ui/support/server-state";
import { buildGroup, buildTaughtGroup } from "../ui/support/test-data";
import type { Task } from "../ui/screenplay/actor";
import { BrowseTheWeb } from "../ui/screenplay/abilities/browse-the-web";
import {
  answerQuestion,
  saveMessageText,
} from "../ui/screenplay/tasks/account-tasks";
import {
  saveEditor,
  typeTimes,
} from "../ui/screenplay/tasks/group-setup-tasks";
import { openGroup } from "../ui/screenplay/tasks/group-tasks";
import { openCalendar, openGroups } from "../ui/screenplay/tasks/place-tasks";
import {
  cancelDateChanges,
  saveDateChanges,
  selectCalendarDays,
} from "../ui/screenplay/tasks/schedule-tasks";

/**
 * The page Groups and the page of a group — plan batch 10.3, test conditions C9,
 * C10, C11, C15 and C16 (docs/plan/p10-03-three-places.md).
 *
 * The clock is fixed at Monday 15 June 2026, in UTC, unless a test says so.
 */

const readFixture = (name: string) =>
  readFileSync(path.join(__dirname, "..", "fixtures", name), "utf-8");

const JUNE = ["2026-06-08", "2026-06-15", "2026-06-22", "2026-06-29"];
const JULY = ["2026-07-06", "2026-07-13", "2026-07-20", "2026-07-27"];

/** Alpha has a price of its own in July, and Gamma has lessons in July only. */
const planner = (template = "{{month}}: {{lessons}} lessons, {{total}}") =>
  plannerState({
    groups: [
      buildTaughtGroup({
        name: "Beta",
        price: 60,
        currency: "PLN",
        dates: ["2026-06-18"],
      }),
      buildGroup({
        name: "Alpha",
        price: 250,
        currency: "UAH",
        monthlyOverrides: {
          "2026-06": { price: 250, dates: JUNE },
          "2026-07": { price: 300, dates: ["2026-07-06"] },
        },
      }),
      buildTaughtGroup({
        name: "Gamma",
        price: 250,
        currency: "EUR",
        dates: JULY,
      }),
    ],
    template,
  });

/** Alpha and Gamma are set up. Beta still needs its details. */
const withDetails = (given: ReturnType<typeof configureTest>) => {
  given.beforeEach(async ({ page, request, sessionToken }) => {
    await editServer(request, tokenOf(sessionToken), (items) => ({
      ...items,
      groups: items.groups.map((group) =>
        group.name === "Beta"
          ? group
          : { ...group, participants: 4, usualTimes: { "1": "17:00" } },
      ),
    }));
    await page.reload();
  });
};

const nbsp = (text: string) => text.replaceAll("_", "\u00a0");

const teacher = configureTest({ serverState: planner(), clipboard: "working" });

teacher.describe(
  "10.3 C9 Copy message in a row — scenario-based testing",
  () => {
    withDetails(teacher);

    teacher(
      "Three taps for the first message and two for the next one",
      async ({ actor, page }) => {
        const { places, groupsPage, reviewModal } =
          actor.abilityTo(BrowseTheWeb);
        const copied = () => page.evaluate(() => window.__copiedText);

        await places.groupsButton.click();
        await groupsPage.copyButton("Alpha").click();
        await expect(reviewModal.panel).toContainText("Alpha, June 2026");
        await reviewModal.copyButton.click();
        await expect.poll(copied).toBe(nbsp("June: 4 lessons, UAH_1,000.00"));
        await expect(reviewModal.modal).toBeHidden();
        // The focus is where she was, and the list did not move.
        await expect(groupsPage.copyButton("Alpha")).toBeFocused();

        await groupsPage.copyButton("Beta").click();
        await expect(reviewModal.panel).toContainText("Beta, June 2026");
        await reviewModal.copyButton.click();
        await expect.poll(copied).toBe(nbsp("June: 1 lessons, PLN_60.00"));
      },
    );

    teacher(
      "Another month has its own number of lessons and its own price",
      async ({ actor }) => {
        const { groupsPage, reviewModal } = actor.abilityTo(BrowseTheWeb);
        await actor.attemptsTo(openGroups());
        await expect(groupsPage.month).toHaveText("June 2026this month");
        await groupsPage.nextMonthButton.click();
        await expect(groupsPage.month).toHaveText("July 2026next month");
        await groupsPage.copyButton("Alpha").click();
        await expect(reviewModal.panel).toContainText("Alpha, July 2026");
        await expect(reviewModal.textarea).toHaveValue(
          nbsp("July: 1 lessons, UAH_300.00"),
        );
      },
    );

    teacher(
      "Cancel copies nothing and leads back to the same button",
      async ({ actor, page }) => {
        const { groupsPage, reviewModal } = actor.abilityTo(BrowseTheWeb);
        await actor.attemptsTo(openGroups());
        await groupsPage.copyButton("Alpha").click();
        await reviewModal.cancel();
        await expect(reviewModal.modal).toBeHidden();
        await expect(groupsPage.copyButton("Alpha")).toBeFocused();
        expect(await page.evaluate(() => window.__copiedText)).toBe("");
      },
    );

    teacher(
      "Edit the text, save it, and back: the same message of the same month, with the new text",
      async ({ actor }) => {
        const { groupsPage, reviewModal, accountPage } =
          actor.abilityTo(BrowseTheWeb);
        await actor.attemptsTo(openGroups());
        await groupsPage.nextMonthButton.click();
        await groupsPage.copyButton("Alpha").click();
        await reviewModal.editTextButton.click();
        await actor.attemptsTo(saveMessageText("New: {{month}} {{total}}"));
        await accountPage.backToMessageButton.click();
        await expect(reviewModal.textarea).toHaveValue(
          nbsp("New: July UAH_300.00"),
        );
        await reviewModal.cancel();
        await expect(groupsPage.month).toContainText("July 2026");
      },
    );
  },
);

const failing = configureTest({ serverState: planner(), clipboard: "failing" });

failing.describe(
  "10.3 C9 Copy message in a row — scenario-based testing",
  () => {
    failing(
      "A copy that fails says so, and the message stays",
      async ({ actor, page }) => {
        const { groupsPage, reviewModal } = actor.abilityTo(BrowseTheWeb);
        await actor.attemptsTo(openGroups());
        await groupsPage.copyButton("Alpha").click();
        await reviewModal.copyButton.click();
        await expect(page.locator("#copyError")).toBeVisible();
        await expect(reviewModal.textarea).toBeVisible();
      },
    );
  },
);

const golden = configureTest({
  serverState: plannerState({
    groups: [
      buildTaughtGroup({
        name: "Golden Group",
        price: 250,
        currency: "UAH",
        dates: JULY,
      }),
    ],
    template: readFixture("golden-payment-message.template.txt"),
  }),
});

golden.describe(
  "10.3 C9 Copy message in a row — scenario-based testing",
  () => {
    golden(
      "The message is the golden one, byte for byte",
      async ({ actor }) => {
        const { groupsPage, reviewModal } = actor.abilityTo(BrowseTheWeb);
        await actor.attemptsTo(openGroups());
        await groupsPage.nextMonthButton.click();
        await groupsPage.copyButton("Golden Group").click();
        await expect(reviewModal.textarea).toHaveValue(
          readFixture("golden-payment-message.txt"),
        );
      },
    );
  },
);

teacher.describe(
  "10.3 C9 the month of Groups — state transition testing",
  () => {
    const chooseJuly: Task = (actor) =>
      actor.abilityTo(BrowseTheWeb).groupsPage.nextMonthButton.click();

    teacher(
      "It stays while she looks at a group, and starts again after another place",
      async ({ actor, page }) => {
        const { groupsPage } = actor.abilityTo(BrowseTheWeb);
        await actor.attemptsTo(openGroups(), chooseJuly);
        await groupsPage.nameButton("Alpha").click();
        await expect(groupsPage.section).toHaveCount(0);
        await page.goBack();
        await expect(groupsPage.month).toHaveText("July 2026next month");

        await actor.attemptsTo(openCalendar(), openGroups());
        await expect(groupsPage.month).toHaveText("June 2026this month");
      },
    );
  },
);

for (const [day, month] of [
  ["2026-06-20", "June 2026this month"],
  ["2026-06-21", "July 2026next month"],
] as const) {
  const onDay = configureTest({
    serverState: planner(),
    now: new Date(`${day}T12:00:00.000Z`),
  });
  onDay.describe(
    "10.3 C1 the month that Groups opens on — boundary value analysis",
    () => {
      onDay(`On ${day} it is ${month}`, async ({ actor }) => {
        await actor.attemptsTo(openGroups());
        await expect(actor.abilityTo(BrowseTheWeb).groupsPage.month).toHaveText(
          month,
        );
      });
    },
  );
}

teacher.describe("10.3 C10 what a row shows — decision table testing", () => {
  withDetails(teacher);

  teacher(
    "In the order of their names, each with its lesson, its total and its button",
    async ({ actor }) => {
      const { groupsPage } = actor.abilityTo(BrowseTheWeb);
      await actor.attemptsTo(openGroups());
      await expect(groupsPage.rows).toHaveCount(3);

      // Details and lessons
      const alpha = groupsPage.rows.nth(0);
      await expect(alpha).toContainText("Mon 17:00 · 90 min");
      await expect(alpha).toContainText(nbsp("4 people · UAH_250.00"));
      await expect(alpha).toContainText(nbsp("UAH_1,000.00"));
      await expect(alpha).toContainText("each person, 4 lessons");
      await expect(groupsPage.copyButton("Alpha")).toBeVisible();
      await expect(groupsPage.enterDetailsButton("Alpha")).toHaveCount(0);

      // Lessons, and no details
      const beta = groupsPage.rows.nth(1);
      await expect(beta).toContainText("No number of people, no usual time");
      await expect(beta).toContainText("each person, 1 lesson");
      await expect(groupsPage.copyButton("Beta")).toBeVisible();
      await expect(groupsPage.enterDetailsButton("Beta")).toBeVisible();

      // Details, and no lessons in June
      const gamma = groupsPage.rows.nth(2);
      await expect(gamma).toContainText("No lessons yet");
      await expect(gamma).toContainText("in June");
      await expect(groupsPage.copyButton("Gamma")).toHaveCount(0);
      await expect(groupsPage.editScheduleButton("Gamma")).toBeVisible();

      // The code stands first, also for a currency that has a sign.
      await groupsPage.nextMonthButton.click();
      await expect(gamma).toContainText(nbsp("EUR_1,000.00"));
      // No details and no lessons
      await expect(groupsPage.enterDetailsButton("Beta")).toBeVisible();
      await expect(groupsPage.editScheduleButton("Beta")).toBeVisible();
      // The price that is set for July
      await expect(alpha).toContainText(nbsp("4 people · UAH_300.00"));
    },
  );

  teacher(
    "Edit Schedule in a row opens that month, and Done leads back to the row",
    async ({ actor, page }) => {
      const { groupsPage, calendarEditor, groupPage } =
        actor.abilityTo(BrowseTheWeb);
      await actor.attemptsTo(openGroups());
      await groupsPage.nextMonthButton.click();
      await groupsPage.editScheduleButton("Beta").click();
      await expect(groupPage.title).toHaveText("Beta");
      await expect(calendarEditor.monthSelect).toHaveValue("6");

      const answer = nextSaveAnswer(page);
      await actor.attemptsTo(
        selectCalendarDays(2026, 6, [2, 9]),
        saveDateChanges(),
      );
      expect((await answer).status()).toBe(200);
      await expect(groupsPage.row("Beta")).toContainText(
        "each person, 2 lessons",
      );
      await expect(groupsPage.month).toContainText("July 2026");
      await expect(groupsPage.copyButton("Beta")).toBeFocused();
    },
  );
});

teacher.describe(
  "10.3 C11 Enter details in a row — state transition testing",
  () => {
    teacher(
      "Cancel leads back to the button that she pressed",
      async ({ actor }) => {
        const { groupsPage, groupPage } = actor.abilityTo(BrowseTheWeb);
        await actor.attemptsTo(openGroups());
        await groupsPage.enterDetailsButton("Beta").click();
        await groupPage.cancelGroupEdit();
        await expect(groupsPage.enterDetailsButton("Beta")).toBeFocused();
      },
    );

    teacher(
      "People and times of that one group; Save leads back to the row, and the card counts one less",
      async ({ actor, page, request, sessionToken }) => {
        const { groupsPage, groupPage, groupSetup } =
          actor.abilityTo(BrowseTheWeb);
        await actor.attemptsTo(openGroups());
        await expect(groupSetup.card).toContainText("3 to go");
        await groupsPage.enterDetailsButton("Beta").click();
        await expect(groupPage.title).toHaveText("Beta");
        await expect(groupPage.groupNameInput).toHaveCount(0);
        await expect(groupPage.counter).toHaveCount(0);
        await expect(groupPage.participantsInput).toBeFocused();

        const answer = nextSaveAnswer(page);
        await actor.attemptsTo(
          typeTimes({ participants: "3", times: { Thursday: "19:00" } }),
          saveEditor(),
        );
        expect((await answer).status()).toBe(200);
        await expect(groupsPage.row("Beta")).toContainText(
          "Thu 19:00 · 90 min",
        );
        await expect(groupsPage.copyButton("Beta")).toBeFocused();
        await expect(groupSetup.card).toContainText("2 to go");
        const { groups } = await serverItems(request, tokenOf(sessionToken));
        expect(groups.find(({ name }) => name === "Beta")).toMatchObject({
          participants: 3,
          usualTimes: { "4": "19:00" },
        });
      },
    );
  },
);

teacher.describe(
  "10.3 C10 the page of a group — scenario-based testing",
  () => {
    withDetails(teacher);

    teacher(
      "What it says, and its months, the newest first",
      async ({ actor, page }) => {
        const { groupPage, monthlyOverrides } = actor.abilityTo(BrowseTheWeb);
        await actor.attemptsTo(openGroup("Alpha"));
        await expect(groupPage.title).toHaveText("Alpha");
        await expect(groupPage.priceDisplay).toHaveText(nbsp("UAH_250.00"));
        await expect(groupPage.participantsDisplay).toHaveText("4");
        await expect(groupPage.usualTimesDisplay).toHaveText("Mon 17:00");
        await expect(groupPage.usualMinutesDisplay).toHaveText("90 minutes");
        await expect(
          groupPage.section.getByRole("heading", { name: "Months" }),
        ).toBeVisible();
        await expect(page.getByTestId("month-name")).toHaveText([
          "July 2026",
          "June 2026",
        ]);
        await expect(monthlyOverrides.totalText("2026-06")).toHaveText(
          nbsp("UAH_1,000.00"),
        );
        await expect(monthlyOverrides.lessonCount("2026-06")).toHaveText(
          "each person, 4 lessons",
        );
        await expect(monthlyOverrides.perLessonText("2026-07")).toHaveText(
          nbsp("Per lesson: UAH_300.00"),
        );
      },
    );

    teacher(
      "The name of a month opens its dates, and Cancel leads back to the group",
      async ({ actor }) => {
        const { groupPage, calendarEditor, monthlyOverrides } =
          actor.abilityTo(BrowseTheWeb);
        await actor.attemptsTo(openGroup("Alpha"));
        await monthlyOverrides.openDatesButton("2026-07").click();
        await expect(calendarEditor.monthSelect).toHaveValue("6");
        await expect(groupPage.priceDisplay).toHaveCount(0);
        await actor.attemptsTo(cancelDateChanges());
        await expect(groupPage.priceDisplay).toBeVisible();
      },
    );

    teacher(
      "Copy message there names the group and the month too",
      async ({ actor }) => {
        const { monthlyOverrides, reviewModal } = actor.abilityTo(BrowseTheWeb);
        await actor.attemptsTo(openGroup("Alpha"));
        await monthlyOverrides.copyPaymentMessage("2026-07");
        await expect(reviewModal.panel).toContainText("Alpha, July 2026");
      },
    );
  },
);

const empty = configureTest({ serverState: plannerState({ groups: [] }) });

empty.describe("10.3 C15 no groups yet — equivalence partitioning", () => {
  for (const [place, open] of [
    ["Calendar", openCalendar()],
    ["Groups", openGroups()],
  ] as const) {
    empty(`${place} says so and offers the first one`, async ({ actor }) => {
      const {
        planner: screen,
        groupsPage,
        groupPage,
      } = actor.abilityTo(BrowseTheWeb);
      await actor.attemptsTo(open);
      await expect(screen.emptyState).toBeVisible();
      await groupsPage.addFirstGroupButton.click();
      await expect(groupPage.title).toHaveText("Add Group");
      await expect(groupPage.groupNameInput).toBeFocused();
      await groupPage.cancelGroupEdit();
      await expect(groupsPage.addFirstGroupButton).toBeVisible();
    });
  }
});

const LONG =
  "Conversation and Grammar for Adults, Tuesday and Friday Evenings, GroupWithOneVeryLongWordWithNoSpaceInIt";
const longName = configureTest({
  serverState: plannerState({
    groups: [
      buildTaughtGroup({
        name: LONG,
        price: 250,
        currency: "UAH",
        dates: JUNE,
      }),
    ],
  }),
});

longName.describe("10.3 C15 a long name — equivalence partitioning", () => {
  for (const width of [320, 375, 1280]) {
    longName(
      `At ${String(width)} pixels it wraps, in its row and on its page`,
      async ({ actor, page }) => {
        const { groupsPage, groupPage } = actor.abilityTo(BrowseTheWeb);
        await page.setViewportSize({ width, height: 667 });
        const sideways = () =>
          page.evaluate(
            () =>
              document.documentElement.scrollWidth -
              document.documentElement.clientWidth,
          );
        await actor.attemptsTo(openGroups());
        await groupsPage.copyButton(LONG).scrollIntoViewIfNeeded();
        await expect(groupsPage.copyButton(LONG)).toBeInViewport({ ratio: 1 });
        expect(await sideways()).toBe(0);
        await groupsPage.nameButton(LONG).click();
        await expect(groupPage.title).toHaveText(LONG);
        expect(await sideways()).toBe(0);
      },
    );
  }
});

teacher.describe("10.3 C16 Delete Group — state transition testing", () => {
  const ask: Task = async (actor) => {
    await actor.attemptsTo(openGroup("Beta"));
    await actor.abilityTo(BrowseTheWeb).groupPage.deleteGroup();
  };

  for (const [way, answer] of [
    ["Keep the group", answerQuestion("Keep the group")],
    [
      "Escape",
      async (actor) => {
        await actor.abilityTo(BrowseTheWeb).page.keyboard.press("Escape");
      },
    ],
  ] as [string, Task][]) {
    teacher(
      `It asks in the app, and ${way} deletes nothing`,
      async ({ actor, request, sessionToken }) => {
        const { accountPage, groupPage } = actor.abilityTo(BrowseTheWeb);
        await actor.attemptsTo(ask);
        await expect(accountPage.question).toContainText("Delete “Beta”?");
        await expect(
          accountPage.question.getByRole("button", { name: "Keep the group" }),
        ).toBeFocused();
        await actor.attemptsTo(answer);
        await expect(accountPage.question).toHaveCount(0);
        await expect(groupPage.title).toHaveText("Beta");
        expect(
          (await serverItems(request, tokenOf(sessionToken))).groups,
        ).toHaveLength(3);
      },
    );
  }

  teacher(
    "Delete group deletes it with its lessons, and shows Groups",
    async ({ actor, page, request, sessionToken }) => {
      const { groupsPage } = actor.abilityTo(BrowseTheWeb);
      const answer = nextSaveAnswer(page);
      await actor.attemptsTo(ask, answerQuestion("Delete group"));
      await expect(groupsPage.rows).toHaveCount(2);
      await expect(page).toHaveURL(/#\/groups$/);
      expect((await answer).status()).toBe(200);
      const items = await serverItems(request, tokenOf(sessionToken));
      expect(items.groups.map(({ name }) => name)).toEqual(["Alpha", "Gamma"]);
      expect(items.lessons).toHaveLength(9);
    },
  );
});
