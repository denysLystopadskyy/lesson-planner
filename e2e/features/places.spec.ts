import type { Page } from "@playwright/test";
import { configureTest, expect } from "../ui/fixtures/test";
import { comeBackAfterAMinute } from "../ui/support/come-back";
import { plannerState } from "../ui/support/planner-state";
import { nextSaveAnswer } from "../ui/support/save-signal";
import { editServer, serverItems, tokenOf } from "../ui/support/server-state";
import { buildTaughtGroup } from "../ui/support/test-data";
import type { Actor, Task } from "../ui/screenplay/actor";
import { BrowseTheWeb } from "../ui/screenplay/abilities/browse-the-web";
import {
  answerQuestion,
  openAccount,
  typeDefaults,
  typeMessageText,
} from "../ui/screenplay/tasks/account-tasks";
import { chooseCsv, importBackup } from "../ui/screenplay/tasks/csv-tasks";
import {
  skipGroup,
  startGroupSetup,
  typeTimes,
} from "../ui/screenplay/tasks/group-setup-tasks";
import { openAddGroup, openGroup } from "../ui/screenplay/tasks/group-tasks";
import { openCalendar, openGroups } from "../ui/screenplay/tasks/place-tasks";
import {
  cancelDateChanges,
  openScheduleEditor,
  saveDateChanges,
  selectCalendarDay,
} from "../ui/screenplay/tasks/schedule-tasks";
import {
  goBackInHistory,
  showNextWeek,
} from "../ui/screenplay/tasks/week-tasks";

/**
 * The three places, and what happens to her work on the way between them — plan
 * batch 10.3, test conditions C5 to C8 and C12 (docs/plan/p10-03-three-places.md).
 *
 * The clock is fixed at Monday 15 June 2026, in UTC. Both groups need details.
 */

const planner = () =>
  plannerState({
    groups: [
      buildTaughtGroup({
        name: "Alpha",
        price: 250,
        currency: "UAH",
        dates: ["2026-06-08", "2026-06-15"],
      }),
      buildTaughtGroup({
        name: "Beta",
        price: 300,
        currency: "UAH",
        dates: ["2026-06-18"],
      }),
    ],
  });

const teacher = configureTest({ serverState: planner() });

const hashOf = (page: Page): string => new URL(page.url()).hash;

// ---------------------------------------------------------------------------
// C5
// ---------------------------------------------------------------------------

const PLACES = ["Calendar", "Groups", "Account"] as const;
type PlaceName = (typeof PLACES)[number];

const goTo = (actor: Actor, place: PlaceName) => {
  const { places } = actor.abilityTo(BrowseTheWeb);
  return {
    Calendar: places.calendarButton,
    Groups: places.groupsButton,
    Account: places.accountButton,
  }[place].click();
};

/** What only that place shows. */
const signOf = (actor: Actor, place: PlaceName) => {
  const { calendarPage, groupsPage, accountPage } =
    actor.abilityTo(BrowseTheWeb);
  return {
    Calendar: calendarPage.section,
    Groups: groupsPage.section,
    Account: accountPage.section,
  }[place];
};

teacher.describe("10.3 C5 three places — state transition testing", () => {
  for (const from of PLACES) {
    for (const to of PLACES.filter((place) => place !== from)) {
      teacher(
        `From ${from} to ${to}, and Back to ${from}`,
        async ({ actor, page }) => {
          const { places } = actor.abilityTo(BrowseTheWeb);
          await goTo(actor, from);
          await expect(signOf(actor, from)).toBeVisible();

          await goTo(actor, to);
          await expect(signOf(actor, to)).toBeVisible();
          await expect(signOf(actor, from)).toHaveCount(0);
          await expect(places.current).toHaveText(to);

          await page.goBack();
          await expect(signOf(actor, from)).toBeVisible();
          await expect(places.current).toHaveText(from);
        },
      );
    }
  }

  teacher(
    "The page of a group belongs to Groups, and a tap on Groups leads to the list",
    async ({ actor, page }) => {
      const { places, groupPage, groupsPage } = actor.abilityTo(BrowseTheWeb);
      await actor.attemptsTo(openGroup("Alpha"));
      await expect(groupPage.title).toHaveText("Alpha");
      await expect(places.current).toHaveText("Groups");

      await places.groupsButton.click();
      await expect(groupsPage.heading).toBeVisible();
      await expect(groupPage.section).toHaveCount(0);
      expect(hashOf(page)).toBe("#/groups");
    },
  );

  teacher(
    "A second tap on the place she is on adds nothing to go back to",
    async ({ actor, page }) => {
      const { places } = actor.abilityTo(BrowseTheWeb);
      await actor.attemptsTo(openGroups());
      const entries = await page.evaluate(() => window.history.length);
      await places.groupsButton.click();
      expect(await page.evaluate(() => window.history.length)).toBe(entries);
    },
  );

  for (const [way, leave] of [
    ["Back", goBackInHistory()],
    [
      "All groups",
      async (actor: Actor) => {
        await actor.abilityTo(BrowseTheWeb).groupPage.allGroupsButton.click();
      },
    ],
  ] as const) {
    teacher(
      `${way} leads from a group to its row, and the row has the focus`,
      async ({ actor, page }) => {
        const { groupsPage } = actor.abilityTo(BrowseTheWeb);
        await actor.attemptsTo(openGroup("Beta"), leave);
        await expect(groupsPage.nameButton("Beta")).toBeFocused();
        expect(hashOf(page)).toBe("#/groups");
      },
    );
  }

  teacher("Calendar shows the week that she looked at", async ({ actor }) => {
    const { calendarPage } = actor.abilityTo(BrowseTheWeb);
    await actor.attemptsTo(showNextWeek());
    await expect(calendarPage.title).toHaveText("22–28 Jun 2026");
    await actor.attemptsTo(openGroups(), openCalendar());
    await expect(calendarPage.title).toHaveText("22–28 Jun 2026");
  });
});

const twelve = configureTest({
  clipboard: "working",
  serverState: plannerState({
    groups: Array.from({ length: 12 }, (_, index) =>
      buildTaughtGroup({
        name: `Group ${String(index + 1)}`,
        price: 250,
        currency: "UAH",
        dates: ["2026-06-15"],
      }),
    ),
    // A text of her own: with the one of the app, the step has a line more.
    template: "{{month}}: {{lessons}} lessons, {{total}}",
  }),
});

twelve.describe("10.3 C5 three places — state transition testing", () => {
  twelve(
    "On a phone, Back from the last group leads to the same part of the list",
    async ({ actor, page }) => {
      const { groupsPage } = actor.abilityTo(BrowseTheWeb);
      await page.setViewportSize({ width: 375, height: 667 });
      await actor.attemptsTo(openGroups());
      await groupsPage.nameButton("Group 12").scrollIntoViewIfNeeded();
      const top = await page.evaluate(() => window.scrollY);
      expect(top).toBeGreaterThan(500);

      await groupsPage.nameButton("Group 12").click();
      await expect(groupsPage.section).toHaveCount(0);
      expect(await page.evaluate(() => window.scrollY)).toBe(0);

      await page.goBack();
      await expect(groupsPage.nameButton("Group 12")).toBeInViewport();
      await expect
        .poll(() => page.evaluate(() => window.scrollY))
        .toBeCloseTo(top, -1);
    },
  );
});

/** Known defects of the way back, found by the review of the batch. */
twelve.describe("10.3 C5 three places — error guessing", () => {
  twelve(
    "A second tap on Copy message does not copy before she can read it",
    async ({ actor, page, request, sessionToken }) => {
      twelve.fixme(
        true,
        "DEF-089: the second tap of a double tap lands on Copy & Close",
      );
      const { groupsPage, reviewModal } = actor.abilityTo(BrowseTheWeb);
      await editServer(request, tokenOf(sessionToken), (items) => ({
        ...items,
        groups: items.groups.map((group) => ({
          ...group,
          participants: 4,
          usualTimes: { "1": "17:00" },
        })),
      }));
      await page.reload();
      await page.setViewportSize({ width: 375, height: 667 });
      await actor.attemptsTo(openGroups());
      const third = groupsPage.rows
        .nth(2)
        .getByRole("button", { name: /^Copy message/ });
      const box = await third.boundingBox();
      if (box === null) throw new Error("the third row has no button");
      const at = [box.x + box.width / 2, box.y + box.height / 2] as const;

      await page.mouse.click(...at);
      await expect(reviewModal.modal).toBeVisible();
      await page.mouse.click(...at);

      // The dialog stays for a moment after a copy, so the clipboard tells it.
      await page.evaluate(
        () => new Promise((resolve) => setTimeout(resolve, 300)),
      );
      expect(await page.evaluate(() => window.__copiedText)).toBe("");
    },
  );

  twelve(
    "Back to a row that moved: its Copy message is above the bar too",
    async ({ actor, page }) => {
      twelve.fixme(
        true,
        "DEF-090: only the name of the row is brought into view",
      );
      const { groupsPage, groupPage, places } = actor.abilityTo(BrowseTheWeb);
      await page.setViewportSize({ width: 375, height: 667 });
      await actor.attemptsTo(openGroup("Group 1"));
      await groupPage.enterEditMode();
      await groupPage.groupNameInput.fill("Zebra");
      await groupPage.saveGroup();
      await expect(groupPage.title).toHaveText("Zebra");
      await page.goBack();

      await expect(groupsPage.nameButton("Zebra")).toBeFocused();
      const copy = await groupsPage.copyButton("Zebra").boundingBox();
      const bar = await places.calendarButton.boundingBox();
      expect((copy?.y ?? NaN) + (copy?.height ?? NaN)).toBeLessThanOrEqual(
        bar?.y ?? NaN,
      );
    },
  );

  twelve(
    "Back with a payment message open closes the message and stays on Groups",
    async ({ actor, page }) => {
      twelve.fixme(
        true,
        "DEF-091: Back goes to the page before, and the message has no address",
      );
      const { groupsPage, reviewModal } = actor.abilityTo(BrowseTheWeb);
      await actor.attemptsTo(openGroups());
      await groupsPage.copyButton("Group 1").click();
      await expect(reviewModal.modal).toBeVisible();
      await page.goBack();
      await expect(reviewModal.modal).toHaveCount(0);
      await expect(groupsPage.section).toBeVisible();
    },
  );
});

// ---------------------------------------------------------------------------
// C6
// ---------------------------------------------------------------------------

const GONE = "aaaaaaaa-0000-4000-8000-aaaaaaaaaaa1";

teacher.describe(
  "10.3 C6 a link as the first page of a visit — equivalence partitioning",
  () => {
    const openLink = async (page: Page, hash: string) => {
      await page.goto(`/${hash}`);
      await page.reload();
    };
    const idOf = async (
      request: Parameters<typeof serverItems>[0],
      token: string | null,
      name: string,
    ) => {
      const { groups } = await serverItems(request, tokenOf(token));
      return groups.find((group) => group.name === name)?.id ?? "";
    };

    teacher("A week", async ({ actor, page }) => {
      const { calendarPage, places } = actor.abilityTo(BrowseTheWeb);
      await openLink(page, "#/week/2026-06-24");
      await expect(calendarPage.title).toHaveText("22–28 Jun 2026");
      await expect(places.current).toHaveText("Calendar");
    });

    for (const [page_, tail, leave, landsOn] of [
      ["A group", "", "All groups", "groups"],
      ["The form of a group", "/edit", "Cancel", "group"],
      ["The dates of a group", "/dates/2026-07", "Cancel", "group"],
      ["The details of a group", "/details", "Cancel", "groups"],
    ] as const) {
      teacher(
        `${page_}; “${leave}” stays in the app`,
        async ({ actor, page, request, sessionToken }) => {
          const { groupPage, groupsPage, calendarEditor } =
            actor.abilityTo(BrowseTheWeb);
          const id = await idOf(request, sessionToken, "Alpha");
          await openLink(page, `#/group/${id}${tail}`);
          await expect(groupPage.title).toHaveText("Alpha");
          if (tail.startsWith("/dates")) {
            await expect(calendarEditor.monthSelect).toHaveValue("6");
          }

          await groupPage.section.getByRole("button", { name: leave }).click();
          if (landsOn === "groups") {
            await expect(groupsPage.heading).toBeVisible();
            expect(hashOf(page)).toBe("#/groups");
          } else {
            await expect(groupPage.editInfoButton).toBeVisible();
            expect(hashOf(page)).toBe(`#/group/${id}`);
          }
        },
      );
    }

    for (const hash of [
      "#/groups",
      `#/group/${GONE}`,
      `#/group/${GONE}/edit`,
      `#/group/${GONE}/dates`,
    ]) {
      teacher(
        `${hash.replace(GONE, "<a group that is gone>")} shows Groups`,
        async ({ actor, page }) => {
          const { groupsPage, groupPage } = actor.abilityTo(BrowseTheWeb);
          await openLink(page, hash);
          await expect(groupsPage.rows).toHaveCount(2);
          await expect(groupPage.section).toHaveCount(0);
        },
      );
    }

    teacher(
      "A number in place of an id shows Calendar",
      async ({ actor, page }) => {
        const { calendarPage } = actor.abilityTo(BrowseTheWeb);
        await openLink(page, "#/group/1");
        await expect(calendarPage.section).toBeVisible();
      },
    );

    teacher(
      "The round, and the round with nothing to do",
      async ({ actor, page, request, sessionToken }) => {
        const { groupPage, groupsPage } = actor.abilityTo(BrowseTheWeb);
        await openLink(page, "#/setup");
        await expect(groupPage.counter).toHaveText("1 of 2");

        await editServer(request, tokenOf(sessionToken), (items) => ({
          ...items,
          groups: items.groups.map((group) => ({
            ...group,
            participants: 4,
            usualTimes: { "1": "17:00" },
          })),
        }));
        await page.reload();
        await expect(groupsPage.rows).toHaveCount(2);
        await expect(groupPage.section).toHaveCount(0);
      },
    );

    teacher("Account", async ({ actor, page }) => {
      const { accountPage, places } = actor.abilityTo(BrowseTheWeb);
      await openLink(page, "#/account");
      await expect(accountPage.section).toBeVisible();
      await expect(places.current).toHaveText("Account");
    });
  },
);

// ---------------------------------------------------------------------------
// C7 and C8
// ---------------------------------------------------------------------------

type Editor = {
  open: Task[];
  type: Task[];
  /** What she typed is still on the page. */
  isThere: (actor: Actor) => Promise<void>;
  asks: string;
  discard: string;
  /** Where the browser's Back leads. */
  before: "group" | "groups";
  /** The button that leaves without saving. */
  cancel: Task;
};

const typeName: Task = async (actor) => {
  await actor.abilityTo(BrowseTheWeb).groupPage.groupNameInput.fill("Typed");
};
const nameIsThere = (actor: Actor) =>
  expect(actor.abilityTo(BrowseTheWeb).groupPage.groupNameInput).toHaveValue(
    "Typed",
  );
const peopleAreThere = (actor: Actor) =>
  expect(actor.abilityTo(BrowseTheWeb).groupPage.participantsInput).toHaveValue(
    "4",
  );
const pressCancel: Task = (actor) =>
  actor.abilityTo(BrowseTheWeb).groupPage.cancelGroupEdit();
const WORDS = { asks: "Discard what you typed?", discard: "Discard it" };

const EDITORS: Record<string, Editor> = {
  "The form of a group": {
    open: [
      openGroup("Alpha"),
      (actor) => actor.abilityTo(BrowseTheWeb).groupPage.enterEditMode(),
    ],
    type: [typeName],
    isThere: nameIsThere,
    ...WORDS,
    before: "group",
    cancel: pressCancel,
  },
  "The lesson dates": {
    open: [openGroup("Alpha"), openScheduleEditor()],
    type: [selectCalendarDay(2026, 5, 22)],
    isThere: (actor) =>
      expect(
        actor.abilityTo(BrowseTheWeb).calendarEditor.dayCell(2026, 5, 22),
      ).toHaveAttribute("aria-selected", "true"),
    asks: "Discard the dates you have picked?",
    discard: "Discard them",
    before: "group",
    cancel: cancelDateChanges(),
  },
  "A new group": {
    open: [openAddGroup()],
    type: [typeName],
    isThere: nameIsThere,
    ...WORDS,
    before: "groups",
    cancel: pressCancel,
  },
  "Enter details": {
    open: [
      openGroups(),
      (actor) =>
        actor
          .abilityTo(BrowseTheWeb)
          .groupsPage.enterDetailsButton("Alpha")
          .click(),
    ],
    type: [typeTimes({ participants: "4" })],
    isThere: peopleAreThere,
    ...WORDS,
    before: "groups",
    cancel: pressCancel,
  },
  "The round": {
    open: [openGroups(), startGroupSetup()],
    type: [typeTimes({ participants: "4" })],
    isThere: peopleAreThere,
    ...WORDS,
    before: "groups",
    cancel: skipGroup(),
  },
};

const pressCalendar: Task = (actor) =>
  actor.abilityTo(BrowseTheWeb).places.calendarButton.click();

/** Alpha and Beta are as they were: nothing that she typed was saved. */
const nothingSaved = async (
  page: Page,
  request: Parameters<typeof serverItems>[0],
  token: string,
) => {
  // A save leaves a second after its edit. From the edit until the answer the
  // line does not say "Saved" (DEF-043), so this waits for a save that there
  // should not be, and the read below then finds it.
  await expect(page.locator("#syncIndicator")).toHaveText(/^Saved \d\d:\d\d$/);
  const { groups, lessons } = await serverItems(request, token);
  expect(groups.map(({ name, participants }) => [name, participants])).toEqual([
    ["Alpha", null],
    ["Beta", null],
  ]);
  expect(lessons).toHaveLength(3);
};

teacher.describe("10.3 C7 what she typed — decision table testing", () => {
  for (const [name, editor] of Object.entries(EDITORS)) {
    for (const [way, leave] of [
      ["another place", pressCalendar],
      ["the browser's Back", goBackInHistory()],
    ] as const) {
      teacher(
        `${name}, with something typed, and ${way}: it asks, and Keep editing keeps it all`,
        async ({ actor }) => {
          const { accountPage, calendarPage, groupsPage, groupPage } =
            actor.abilityTo(BrowseTheWeb);
          await actor.attemptsTo(...editor.open, ...editor.type, leave);
          await expect(accountPage.question).toContainText(editor.asks);
          await editor.isThere(actor);

          await actor.attemptsTo(answerQuestion("Keep editing"));
          await expect(accountPage.question).toHaveCount(0);
          await editor.isThere(actor);

          // And a second time, she lets it go.
          await actor.attemptsTo(leave, answerQuestion(editor.discard));
          await expect(accountPage.question).toHaveCount(0);
          await expect(
            leave === pressCalendar
              ? calendarPage.section
              : editor.before === "groups"
                ? groupsPage.heading
                : groupPage.editInfoButton,
          ).toBeVisible();
        },
      );

      teacher(
        `${name}, with nothing typed, and ${way}: no question`,
        async ({ actor }) => {
          const { accountPage, calendarPage, groupsPage, groupPage } =
            actor.abilityTo(BrowseTheWeb);
          await actor.attemptsTo(...editor.open, leave);
          await expect(
            leave === pressCalendar
              ? calendarPage.section
              : editor.before === "groups"
                ? groupsPage.heading
                : groupPage.editInfoButton,
          ).toBeVisible();
          await expect(accountPage.question).toHaveCount(0);
        },
      );
    }

    teacher(
      `${name}, with something typed: the button beside Save asks too, and nothing is saved`,
      async ({ actor, page, request, sessionToken }) => {
        const { accountPage } = actor.abilityTo(BrowseTheWeb);
        await actor.attemptsTo(...editor.open, ...editor.type, editor.cancel);
        await expect(accountPage.question).toContainText(editor.asks);
        await actor.attemptsTo(answerQuestion("Keep editing"));
        await editor.isThere(actor);
        await actor.attemptsTo(editor.cancel, answerQuestion(editor.discard));
        await expect(accountPage.question).toHaveCount(0);
        await nothingSaved(page, request, tokenOf(sessionToken));
      },
    );
  }

  teacher(
    "Back twice while it asks: the page still stays, and Keep editing keeps it",
    async ({ actor, page }) => {
      const { accountPage, groupPage, groupsPage } =
        actor.abilityTo(BrowseTheWeb);
      const edit = EDITORS["The form of a group"];
      if (edit === undefined) throw new Error("no form");
      await actor.attemptsTo(...edit.open, ...edit.type);
      await page.goBack();
      await expect(accountPage.question).toBeVisible();
      await page.goBack();
      await edit.isThere(actor);
      await actor.attemptsTo(answerQuestion("Keep editing"));
      await edit.isThere(actor);

      // And it can still be saved. Back had gone past the page of the group.
      await groupPage.saveGroup();
      await expect(groupsPage.nameButton("Typed")).toBeVisible();
      await expect(accountPage.question).toHaveCount(0);
    },
  );

  // Back holds the page, and Forward leads to the same address again. Then the
  // page is no longer held: fix round 1 of the batch.
  for (const [name, editor] of Object.entries(EDITORS)) {
    teacher(
      `${name}: Back, then Forward, and a tap on Calendar asks once`,
      async ({ actor, page }) => {
        const { accountPage, calendarPage } = actor.abilityTo(BrowseTheWeb);
        await actor.attemptsTo(...editor.open, ...editor.type);
        await page.goBack();
        await expect(accountPage.question).toBeVisible();
        await page.goForward();
        await expect(accountPage.question).toHaveCount(0);
        await editor.isThere(actor);

        await actor.attemptsTo(pressCalendar, answerQuestion(editor.discard));
        await expect(calendarPage.section).toBeVisible();
        await expect(accountPage.question).toHaveCount(0);
      },
    );

    teacher(
      `${name}: its button asks, she presses Back, and the answer leads one page back`,
      async ({ actor, page }) => {
        const { accountPage, groupsPage, groupPage } =
          actor.abilityTo(BrowseTheWeb);
        await actor.attemptsTo(
          openCalendar(),
          ...editor.open,
          ...editor.type,
          editor.cancel,
        );
        await expect(accountPage.question).toBeVisible();
        const before =
          editor.before === "groups" ? groupsPage.section : groupPage.section;
        await page.goBack();
        await expect(page).not.toHaveURL(/edit|dates|details|setup|new/);
        const address = page.url();

        await actor.attemptsTo(answerQuestion(editor.discard));
        await expect(accountPage.question).toHaveCount(0);
        await expect(before).toBeVisible();
        // A Back too many lands in a task of its own, some milliseconds later.
        await page.evaluate(
          () => new Promise((resolve) => setTimeout(resolve, 300)),
        );
        expect(page.url()).toBe(address);
      },
    );
  }

  teacher(
    "Its button asks, she presses Back, and one Keep editing keeps the page",
    async ({ actor, page }) => {
      const { accountPage } = actor.abilityTo(BrowseTheWeb);
      const edit = EDITORS["The form of a group"];
      if (edit === undefined) throw new Error("no form");
      await actor.attemptsTo(...edit.open, ...edit.type, edit.cancel);
      await page.goBack();
      await actor.attemptsTo(answerQuestion("Keep editing"));
      await expect(accountPage.question).toHaveCount(0);
      await edit.isThere(actor);
    },
  );

  teacher(
    "A new group after Back and Forward: Next leads to its dates",
    async ({ actor, page }) => {
      const { accountPage, calendarEditor, groupPage } =
        actor.abilityTo(BrowseTheWeb);
      await actor.attemptsTo(openAddGroup(), typeName);
      await page.goBack();
      await expect(accountPage.question).toBeVisible();
      await page.goForward();
      await expect(accountPage.question).toHaveCount(0);

      await groupPage.saveGroup();

      await expect(calendarEditor.container).toBeVisible();
      await expect(groupPage.title).toHaveText("Typed");
      await expect(accountPage.question).toHaveCount(0);
    },
  );

  teacher(
    "A price alone counts as typed in the lesson dates",
    async ({ actor }) => {
      const { accountPage, calendarEditor, groupPage } =
        actor.abilityTo(BrowseTheWeb);
      const words = "Discard the dates you have picked?";
      await actor.attemptsTo(openGroup("Alpha"), openScheduleEditor());
      await calendarEditor.setBulkPrice(260);

      await actor.attemptsTo(pressCalendar);
      await expect(accountPage.question).toContainText(words);
      await actor.attemptsTo(answerQuestion("Keep editing"), goBackInHistory());
      await expect(accountPage.question).toContainText(words);
      await actor.attemptsTo(answerQuestion("Discard them"));
      await expect(groupPage.editInfoButton).toBeVisible();
    },
  );

  teacher(
    "A time typed only in part counts as typed, also for Back",
    async ({ actor, page }) => {
      const { accountPage, groupPage } = actor.abilityTo(BrowseTheWeb);
      await actor.attemptsTo(openGroups(), startGroupSetup());
      await groupPage.dayInput("Monday").focus();
      await page.keyboard.type("05");
      await page.goBack();
      await expect(accountPage.question).toContainText(WORDS.asks);
      await expect(groupPage.title).toHaveText("Alpha");
    },
  );

  teacher(
    "After Save, nothing asks, and Back does not lead into the form again",
    async ({ actor, page }) => {
      const { accountPage, groupPage, groupsPage } =
        actor.abilityTo(BrowseTheWeb);
      await actor.attemptsTo(openGroup("Alpha"));
      await groupPage.enterEditMode();
      await actor.attemptsTo(typeName);
      await groupPage.saveGroup();
      await expect(groupPage.title).toHaveText("Typed");
      await page.goBack();
      await expect(groupsPage.nameButton("Typed")).toBeFocused();
      await expect(accountPage.question).toHaveCount(0);
    },
  );

  teacher(
    "Typed on Account, and a tap on Groups: the same question",
    async ({ actor }) => {
      const { accountPage, places, groupsPage } = actor.abilityTo(BrowseTheWeb);
      await actor.attemptsTo(openAccount(), typeMessageText("Typed"));
      await places.groupsButton.click();
      await actor.attemptsTo(answerQuestion("Keep editing"));
      await expect(accountPage.textInput).toHaveValue("Typed");
      await places.groupsButton.click();
      await actor.attemptsTo(answerQuestion("Discard it"));
      await expect(groupsPage.heading).toBeVisible();
    },
  );
});

/** The loads that the page asks for from now on. */
const loadsFromNowOn = (page: Page): string[] => {
  const opened: string[] = [];
  page.on("request", (sent) => {
    if (sent.url().endsWith("/api/planner/open")) opened.push(sent.url());
  });
  return opened;
};

teacher.describe(
  "10.3 C8 a load and the pages — state transition testing",
  () => {
    const renameBeta =
      (request: Parameters<typeof editServer>[0], token: string) => () =>
        editServer(request, token, (items) => ({
          ...items,
          groups: items.groups.map((group) =>
            group.name === "Beta" ? { ...group, name: "Beta Renamed" } : group,
          ),
        }));

    for (const [name, editor] of Object.entries(EDITORS)) {
      teacher(
        `${name}: the load waits, and comes when she has left`,
        async ({ actor, page, request, sessionToken }) => {
          const { groupsPage, places } = actor.abilityTo(BrowseTheWeb);
          await actor.attemptsTo(...editor.open, ...editor.type);
          const opened = loadsFromNowOn(page);
          await comeBackAfterAMinute(
            page,
            renameBeta(request, tokenOf(sessionToken)),
          );
          await page.evaluate(
            () => new Promise((resolve) => setTimeout(resolve, 300)),
          );
          await editor.isThere(actor);
          expect(opened).toEqual([]);

          await places.groupsButton.click();
          await actor.attemptsTo(answerQuestion(editor.discard));
          await expect(groupsPage.row("Beta Renamed")).toBeVisible();
        },
      );
    }

    teacher(
      "The page of a group holds no copy: a load is drawn there",
      async ({ actor, page, request, sessionToken }) => {
        const { groupPage } = actor.abilityTo(BrowseTheWeb);
        await actor.attemptsTo(openGroup("Beta"));
        await comeBackAfterAMinute(
          page,
          renameBeta(request, tokenOf(sessionToken)),
        );
        await expect(groupPage.title).toHaveText("Beta Renamed");
      },
    );

    teacher(
      "A load that deletes the group on the page shows Groups",
      async ({ actor, page, request, sessionToken }) => {
        const { groupPage, groupsPage } = actor.abilityTo(BrowseTheWeb);
        await actor.attemptsTo(openGroup("Beta"));
        await comeBackAfterAMinute(page, () =>
          editServer(request, tokenOf(sessionToken), (items) => {
            const beta = items.groups.find((group) => group.name === "Beta");
            return {
              ...items,
              groups: items.groups.filter((group) => group !== beta),
              lessons: items.lessons.filter(
                (lesson) => lesson.groupId !== beta?.id,
              ),
            };
          }),
        );
        await expect(groupsPage.rows).toHaveCount(1);
        await expect(groupPage.section).toHaveCount(0);
      },
    );

    teacher(
      "A message under review on Groups: the load waits",
      async ({ actor, page, request, sessionToken }) => {
        const { groupsPage, reviewModal } = actor.abilityTo(BrowseTheWeb);
        await actor.attemptsTo(openGroups());
        await groupsPage.copyButton("Alpha").click();
        await reviewModal.textarea.fill("Mine");
        const opened = loadsFromNowOn(page);
        await comeBackAfterAMinute(
          page,
          renameBeta(request, tokenOf(sessionToken)),
        );
        await page.evaluate(
          () => new Promise((resolve) => setTimeout(resolve, 300)),
        );
        await expect(reviewModal.textarea).toHaveValue("Mine");
        // The field keeps its own text whatever is drawn behind it, so the
        // request is the evidence that nothing was.
        expect(opened).toEqual([]);
        await reviewModal.cancel();
        await actor.attemptsTo(answerQuestion("Discard it"));
        await expect(groupsPage.row("Beta Renamed")).toBeVisible();
      },
    );
  },
);

/** Loads the planner as it is from a CSV file: every group has a new id. */
const replaceByCsv = async (actor: Actor, page: Page, file: string) => {
  const saving = page.waitForEvent("download");
  await actor.attemptsTo(openAccount());
  await actor.abilityTo(BrowseTheWeb).accountPage.saveCsvButton.click();
  await (await saving).saveAs(file);
  await actor.attemptsTo(chooseCsv(file), answerQuestion("Replace my planner"));
};

/**
 * "Undo the import" replaces the whole planner, like a load. While a form was a
 * dialog nobody could press it (fix round 1 of the batch).
 */
teacher.describe(
  "10.3 C8 the undo of an import and the pages — decision table testing",
  () => {
    for (const [name, editor] of Object.entries(EDITORS)) {
      teacher(
        `${name}: no undo is offered there, and it is back when she has left`,
        async ({ actor, page }, testInfo) => {
          const { planner: screen } = actor.abilityTo(BrowseTheWeb);
          await replaceByCsv(actor, page, testInfo.outputPath("planner.csv"));
          await expect(screen.undoImportButton).toBeVisible();

          await actor.attemptsTo(...editor.open);
          await expect(screen.undoImportButton).toHaveCount(0);

          await actor.attemptsTo(pressCalendar);
          await expect(screen.undoImportButton).toBeVisible();
        },
      );
    }

    teacher(
      "An old backup, its lesson dates opened, then the undo: the newer lesson is back",
      async ({ actor, page, request, sessionToken }, testInfo) => {
        const { accountPage, planner: screen } = actor.abilityTo(BrowseTheWeb);
        const days = async () =>
          (await serverItems(request, tokenOf(sessionToken))).lessons
            .map(({ localDate }) => localDate)
            .sort();
        const mine = ["2026-06-08", "2026-06-15", "2026-06-18", "2026-06-22"];
        // Given a backup, and a lesson that she added after it,
        const file = testInfo.outputPath("backup.json");
        const saving = page.waitForEvent("download");
        await actor.attemptsTo(openAccount());
        await accountPage.saveBackupButton.click();
        await (await saving).saveAs(file);
        await actor.attemptsTo(
          openGroup("Alpha"),
          openScheduleEditor(),
          selectCalendarDay(2026, 5, 22),
          saveDateChanges(),
        );
        await expect.poll(days).toEqual(mine);

        // when she loads the old file and looks at the dates of the group,
        await actor.attemptsTo(
          importBackup(file),
          openGroup("Alpha"),
          openScheduleEditor(),
        );
        // then the days of the file cannot be saved over an undone import.
        await expect(screen.undoImportButton).toHaveCount(0);
        await actor.attemptsTo(cancelDateChanges());
        await screen.undoImport();
        await expect.poll(days).toEqual(mine);
      },
    );
  },
);

// ---------------------------------------------------------------------------
// C12
// ---------------------------------------------------------------------------

/** The four kinds of page, each reached by the bar or by a row. */
const PAGES: Record<string, Task> = {
  Calendar: openCalendar(),
  Groups: openGroups(),
  "The page of a group": openGroup("Beta"),
  Account: openAccount(),
};

/** Changes her default price: an edit that a server can refuse. */
const changeDefaults: Task = async (actor) => {
  await actor.attemptsTo(openAccount(), typeDefaults({ price: "310" }));
  await actor.abilityTo(BrowseTheWeb).accountPage.saveDefaultsButton.click();
};

teacher.describe(
  "10.3 C12 how the save stands, on every page — combinatorial testing, every pair",
  () => {
    teacher("Saved", async ({ actor, page }) => {
      for (const open of Object.values(PAGES)) {
        await actor.attemptsTo(open);
        await expect(page.locator("#syncIndicator")).toHaveText(
          /^Saved \d\d:\d\d$/,
        );
      }
    });

    for (const [state, status, body, words] of [
      [
        "Refused",
        400,
        { error: "price out of range" },
        "Your last change could not be saved",
      ],
      ["Sign in to save", 401, { error: "invalid token" }, "Sign in to save."],
    ] as const) {
      teacher(state, async ({ actor, page }) => {
        await page.route("**/api/planner/changes", (route) =>
          route.fulfill({
            status,
            contentType: "application/json",
            body: JSON.stringify(body),
          }),
        );
        await actor.attemptsTo(changeDefaults);
        for (const [name, open] of Object.entries(PAGES)) {
          await actor.attemptsTo(open);
          await expect(page.getByRole("alert"), name).toContainText(words);
          await expect(page.locator("#syncIndicator"), name).toHaveText(
            /^Not saved/,
          );
        }
      });
    }

    for (const [name, open] of Object.entries(PAGES)) {
      teacher(
        `Changed on another device: the question opens over ${name}`,
        async ({ actor, page, request, sessionToken }) => {
          const { groupPage } = actor.abilityTo(BrowseTheWeb);
          // Given the server holds another price of Alpha, and her own change
          // is on its way,
          await editServer(request, tokenOf(sessionToken), (items) => ({
            ...items,
            groups: items.groups.map((group) =>
              group.name === "Alpha" ? { ...group, priceMinor: 26000 } : group,
            ),
          }));
          let release = (): void => undefined;
          const held = new Promise<void>((resolve) => {
            release = resolve;
          });
          await page.route("**/api/planner/changes", async (route) => {
            await held;
            await route.continue();
          });
          await actor.attemptsTo(openGroup("Alpha"));
          await groupPage.enterEditMode();
          await groupPage.groupPriceInput.fill("270");
          const answer = nextSaveAnswer(page);
          await groupPage.saveGroup();
          await expect(groupPage.editInfoButton).toBeVisible();
          // when the answer comes on this page,
          await actor.attemptsTo(open);
          release();
          expect((await answer).status()).toBe(409);
          // then it asks there.
          const dialog = page.getByRole("dialog");
          await expect(dialog).toContainText(/another device/i);
          await dialog
            .getByRole("button", { name: "Use the saved version" })
            .click();
          await expect(dialog).toHaveCount(0);
        },
      );
    }

    teacher(
      "Undo after an import",
      async ({ actor, page, request, sessionToken }, testInfo) => {
        const { planner: screen } = actor.abilityTo(BrowseTheWeb);
        await replaceByCsv(actor, page, testInfo.outputPath("planner.csv"));
        for (const [name, open] of Object.entries(PAGES)) {
          await actor.attemptsTo(open);
          await expect(screen.undoImportButton, name).toBeVisible();
        }
        const answer = nextSaveAnswer(page);
        await screen.undoImport();
        expect((await answer).status()).toBe(200);
        await nothingSaved(page, request, tokenOf(sessionToken));
      },
    );
  },
);
