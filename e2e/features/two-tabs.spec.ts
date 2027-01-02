import { promises as fs } from "fs";
import type { BrowserContext, Locator, Page } from "@playwright/test";
import { PlacesBar } from "../ui/pages/places-bar";
import { configureTest, expect } from "../ui/fixtures/test";
import { plannerState } from "../ui/support/planner-state";
import { nextSaveAnswer } from "../ui/support/save-signal";
import {
  editServer,
  giveUsualTimes,
  openServer,
  readServer,
  tokenOf,
} from "../ui/support/server-state";
import { stubSession } from "../ui/support/sign-in";
import { buildGroup } from "../ui/support/test-data";
import { AccountPage } from "../ui/pages/account-page";
import { Actor } from "../ui/screenplay/actor";
import { BrowseTheWeb } from "../ui/screenplay/abilities/browse-the-web";
import {
  addGroup,
  editGroupInfo,
  openGroup,
} from "../ui/screenplay/tasks/group-tasks";
import { openCalendar, openGroups } from "../ui/screenplay/tasks/place-tasks";
import {
  saveEditor,
  startGroupSetup,
  typeTimes,
} from "../ui/screenplay/tasks/group-setup-tasks";
import { openLessonTime } from "../ui/screenplay/tasks/week-tasks";
import {
  openAccount,
  typeMessageText,
} from "../ui/screenplay/tasks/account-tasks";
import { importBackup } from "../ui/screenplay/tasks/csv-tasks";
import { openPaymentMessageForMonth } from "../ui/screenplay/tasks/payment-tasks";
import {
  openScheduleEditor,
  selectCalendarDay,
  setCalendarMonthYear,
} from "../ui/screenplay/tasks/schedule-tasks";

/**
 * Batch 8.6b, test condition C25: **two tabs** of the switched-on app on one
 * account (the plan, 8.6 "Test focus"; the design, "Two devices").
 *
 * Each tab saves the items it changed, on their versions, and follows the
 * planner's revision (batch 8.5's rule): a tab whose save answer shows that
 * another tab saved too loads the planner again, so it does not stay old.
 * Two tabs that change the same item meet a conflict, and the second one to
 * save chooses.
 *
 * Both tabs are real pages in one browser context, with the same session and
 * the same local server. State transition testing: the second tab goes from
 * current to behind (the other tab saved) and back to current (it loaded).
 */

const SAVED = /^Saved \d\d:\d\d$/;

const signedIn = configureTest({
  serverState: plannerState({
    groups: [
      buildGroup({ name: "Monday Beginners", price: 300, currency: "UAH" }),
    ],
    defaultCurrency: "UAH",
  }),
});

/** A second tab of the same account, open on the planner. */
const secondTab = async (
  context: BrowserContext,
  url: string,
  token: string,
  names: string[] = ["Monday Beginners"],
): Promise<{ page: Page; actor: Actor }> => {
  const page = await context.newPage();
  await stubSession(page, { signedIn: true, token });
  await page.goto(url);
  await new PlacesBar(page).openGroups();
  await expect(page.getByTestId("group-card-name")).toHaveText(names);
  return {
    page,
    actor: Actor.named("Second tab").whoCan(BrowseTheWeb.using(page)),
  };
};

signedIn.describe(
  "C25 two tabs of one planner — state transition testing",
  () => {
    signedIn(
      "A group added in one tab appears in the other once that one saves",
      async ({ actor, page, context, request, sessionToken }) => {
        const token = tokenOf(sessionToken);
        const other = await secondTab(context, page.url(), token);

        // Given the first tab adds a group and saves it,
        await actor.attemptsTo(
          addGroup({ name: "Friday Juniors", price: 250, currency: "UAH" }),
          openCalendar(),
        );
        await expect(page.locator("#syncIndicator")).toHaveText(SAVED);
        await expect
          .poll(async () =>
            (
              (await readServer(request, token)).data?.body as {
                name: string;
              }[]
            )
              .map((group) => group.name)
              .sort(),
          )
          .toEqual(["Friday Juniors", "Monday Beginners"]);

        // When the second tab, still on the old planner, changes its group,
        await other.actor.attemptsTo(
          openGroup("Monday Beginners"),
          editGroupInfo({
            name: "Monday Beginners",
            price: 320,
            currency: "UAH",
          }),
          openCalendar(),
        );

        // Then its save goes through, it sees that the planner moved on, and
        // it loads it: the first tab's group appears there too.
        await new PlacesBar(other.page).openGroups();
        await expect(other.page.getByTestId("group-card-name")).toHaveText([
          "Friday Juniors",
          "Monday Beginners",
        ]);
        await expect(other.page.locator("#syncIndicator")).toHaveText(SAVED);
        const groups = (await readServer(request, token)).data?.body as {
          name: string;
          price: number;
        }[];
        expect(
          groups.find((group) => group.name === "Monday Beginners")?.price,
        ).toBe(320);
        expect(groups.map((group) => group.name).sort()).toEqual([
          "Friday Juniors",
          "Monday Beginners",
        ]);
      },
    );

    signedIn(
      "Both tabs change the same group: the second to save is asked, and keeps its version",
      async ({ actor, page, context, request, sessionToken }) => {
        const token = tokenOf(sessionToken);
        const other = await secondTab(context, page.url(), token);

        // Given the first tab renames the group and saves it,
        await actor.attemptsTo(
          openGroup("Monday Beginners"),
          editGroupInfo({
            name: "From The First Tab",
            price: 300,
            currency: "UAH",
          }),
          openCalendar(),
        );
        await new PlacesBar(page).openGroups();
        await expect(page.getByTestId("group-card-name")).toHaveText([
          "From The First Tab",
        ]);
        await expect(page.locator("#syncIndicator")).toHaveText(SAVED);

        // When the second tab renames the same group,
        await other.actor.attemptsTo(
          openGroup("Monday Beginners"),
          editGroupInfo({
            name: "From The Second Tab",
            price: 300,
            currency: "UAH",
          }),
          openCalendar(),
        );

        // Then it is asked, and nothing is overwritten yet,
        const dialog = other.page.getByRole("dialog", {
          name: "Changed on another device",
        });
        await expect(dialog).toContainText(
          "The group “From The Second Tab” was changed on another device.",
        );
        expect(
          (
            (await readServer(request, token)).data?.body as { name: string }[]
          )[0]?.name,
        ).toBe("From The First Tab");

        // and when it keeps its screen, its version is saved.
        await dialog.getByRole("button", { name: "Keep this screen" }).click();
        await expect(other.page.locator("#syncIndicator")).toHaveText(SAVED);
        await expect
          .poll(
            async () =>
              (
                (await readServer(request, token)).data?.body as {
                  name: string;
                }[]
              )[0]?.name,
          )
          .toBe("From The Second Tab");
      },
    );
  },
);

/**
 * Batch 8.6b, test condition C29 (DEF-064): something is open under the
 * conflict dialog that was made from the old values: a group's form, the
 * calendar, a payment message. She takes the saved version, which puts the
 * other device's values and versions on this screen. The old copy went on: a
 * Save wrote it over the other device's change without a question, and a
 * payment message could be copied with the old price.
 */
const withLessons = configureTest({
  serverState: plannerState({
    groups: [
      buildGroup({
        name: "Monday Beginners",
        price: 300,
        currency: "UAH",
        monthlyOverrides: {
          "2026-06": { price: 300, dates: ["2026-06-15", "2026-06-22"] },
        },
      }),
    ],
    defaultCurrency: "UAH",
  }),
});

/**
 * The first tab saves a price of 450. The other tab renames the group on the
 * old version, and its save is on its way: `release` lets it arrive, and the
 * answer is a conflict. The group's dialog is open there.
 */
const renameOnItsWay = async (
  first: { page: Page; actor: Actor },
  other: { page: Page; actor: Actor },
) => {
  await first.actor.attemptsTo(
    openGroup("Monday Beginners"),
    editGroupInfo({ name: "Monday Beginners", price: 450, currency: "UAH" }),
    openCalendar(),
  );
  await expect(first.page.locator("#syncIndicator")).toHaveText(SAVED);
  let release = (): void => undefined;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await other.page.route("**/api/planner/changes", async (route) => {
    await held;
    await route.continue();
  });
  const sent = other.page.waitForRequest("**/api/planner/changes");
  await other.actor.attemptsTo(
    openGroup("Monday Beginners"),
    editGroupInfo({ name: "Renamed", price: 300, currency: "UAH" }),
  );
  await sent;
  return { release };
};

/** The one group on the server, as the first tab saved it. */
const FIRST_TAB_SAVED = {
  name: "Monday Beginners",
  price: 450,
  dates: ["2026-06-15", "2026-06-22"],
};

const theGroups = async (
  request: Parameters<typeof readServer>[0],
  token: string,
) =>
  (
    (await readServer(request, token)).data?.body as {
      name: string;
      price: number;
      dates: string[];
    }[]
  ).map(({ name, price, dates }) => ({ name, price, dates }));

const useSaved = (page: Page) =>
  page.getByRole("button", { name: "Use the saved version" });

withLessons.describe(
  "C29 an old copy open under the conflict dialog — scenario-based testing",
  () => {
    withLessons(
      "Use the saved version closes a group's form with the old price",
      async ({ actor, page, context, request, sessionToken }) => {
        const token = tokenOf(sessionToken);
        const other = await secondTab(context, page.url(), token);
        const { release } = await renameOnItsWay({ page, actor }, other);
        // Given she opens the form again, which copies this screen's price,
        await other.page.locator("#editGroupInfoBtn").click();
        await expect(other.page.locator("#groupPriceInput")).toHaveValue("300");

        // when the conflict comes and she takes the saved version,
        release();
        await useSaved(other.page).click();
        await expect(other.page.locator("#conflictModal")).toHaveCount(0);

        // then no form with the old price is left to save. She is on the page
        // of the group, which shows the saved price.
        await expect(other.page.locator("#groupPriceInput")).toHaveCount(0);
        await expect(other.page.locator("#groupPriceDisplay")).toContainText(
          "450",
        );
        await expect(other.page.locator("#syncIndicator")).toHaveText(SAVED);
        expect(await theGroups(request, token)).toEqual([FIRST_TAB_SAVED]);
      },
    );

    // Back had left the form, and Forward had brought it back: it is an open
    // form like any other (fix round 1 of batch 10.3).
    withLessons(
      "Use the saved version closes a form that she left with Back and opened again with Forward",
      async ({ actor, page, context, request, sessionToken }) => {
        const token = tokenOf(sessionToken);
        const other = await secondTab(context, page.url(), token);
        const { release } = await renameOnItsWay({ page, actor }, other);
        await other.page.locator("#editGroupInfoBtn").click();
        await other.page.locator("#groupPriceInput").fill("777");
        await other.page.goBack();
        await expect(other.page.getByRole("alertdialog")).toBeVisible();
        await other.page.goForward();
        await expect(other.page.getByRole("alertdialog")).toHaveCount(0);

        release();
        await useSaved(other.page).click();
        await expect(other.page.locator("#conflictModal")).toHaveCount(0);

        await expect(other.page.locator("#groupPriceInput")).toHaveCount(0);
        await expect(other.page.locator("#syncIndicator")).toHaveText(SAVED);
        expect(await theGroups(request, token)).toEqual([FIRST_TAB_SAVED]);
      },
    );

    // The dialog and the form go in one step. The Back that ends the form's
    // route is a task of its own, some milliseconds later.
    withLessons(
      "There is no moment in which the form can be saved without the dialog over it",
      async ({ actor, page, context, request, sessionToken }) => {
        const token = tokenOf(sessionToken);
        const other = await secondTab(context, page.url(), token);
        const { release } = await renameOnItsWay({ page, actor }, other);
        await other.page.locator("#editGroupInfoBtn").click();
        release();
        await expect(useSaved(other.page)).toBeVisible();

        // When a script takes the saved version and tries to save the form
        // at every step that comes before the next task of the page,
        const saved = await other.page.evaluate(async () => {
          const button = [
            ...document.querySelectorAll<HTMLElement>("#conflictModal button"),
          ].find((item) => item.textContent === "Use the saved version");
          button?.click();
          for (let i = 0; i < 200; i += 1) {
            await Promise.resolve();
            const save = document.querySelector<HTMLElement>("#saveGroupBtn");
            if (save && !document.querySelector("#conflictModal")) {
              save.click();
              return true;
            }
          }
          return false;
        });

        // then it never finds the form uncovered, and nothing is saved.
        expect(saved).toBe(false);
        await expect(other.page.locator("#syncIndicator")).toHaveText(SAVED);
        expect(await theGroups(request, token)).toEqual([FIRST_TAB_SAVED]);
      },
    );

    // The editor she uses most. The form of a new group is the same dialog on
    // another route, and has no case of its own.
    withLessons(
      "Use the saved version closes the calendar with a day marked in it",
      async ({ actor, page, context, request, sessionToken }) => {
        const token = tokenOf(sessionToken);
        const other = await secondTab(context, page.url(), token);
        const { release } = await renameOnItsWay({ page, actor }, other);
        await other.actor.attemptsTo(
          openScheduleEditor(),
          setCalendarMonthYear(2026, 5),
          selectCalendarDay(2026, 5, 29),
        );
        const calendar = other.page.locator("#calendar-container");
        await expect(calendar).toBeVisible();

        release();
        await useSaved(other.page).click();

        await expect(other.page.locator("#conflictModal")).toHaveCount(0);
        await expect(calendar).toHaveCount(0);
        await expect(other.page.locator("#syncIndicator")).toHaveText(SAVED);
        expect(await theGroups(request, token)).toEqual([FIRST_TAB_SAVED]);
      },
    );

    withLessons(
      "Use the saved version closes a payment message made from the old price",
      async ({ actor, page, context, sessionToken }) => {
        const token = tokenOf(sessionToken);
        const other = await secondTab(context, page.url(), token);
        const { release } = await renameOnItsWay({ page, actor }, other);
        await other.actor.attemptsTo(openPaymentMessageForMonth("2026-06"));
        const message = other.page.locator("#reviewModal");
        await expect(other.page.locator("#reviewTextarea")).toHaveValue(/600/);

        release();
        await useSaved(other.page).click();

        await expect(other.page.locator("#conflictModal")).toHaveCount(0);
        await expect(message).toHaveCount(0);
        await expect(other.page.locator("#syncIndicator")).toHaveText(SAVED);
        // and the message she opens now has the saved price.
        await other.actor.attemptsTo(
          openGroup("Monday Beginners"),
          openPaymentMessageForMonth("2026-06"),
        );
        await expect(other.page.locator("#reviewTextarea")).toHaveValue(/900/);
      },
    );

    // `editing` also keeps a load away from the screen under an open editor.
    // Her choice ends it in the render that takes the editor away, so the
    // load that waited can run; an editor she opens next is a new one, on
    // the same group, and holds the load off again.
    withLessons(
      "After the form is closed the waiting load runs, and it waits again for a form she opens on the same group",
      async ({ actor, page, context, request, sessionToken }) => {
        const token = tokenOf(sessionToken);
        const other = await secondTab(context, page.url(), token);
        const names = other.page.getByTestId("group-card-name");
        // Given the first tab also added a group, which only a load can show,
        await actor.attemptsTo(
          addGroup({ name: "Friday Juniors", price: 250, currency: "UAH" }),
          openCalendar(),
        );
        const { release } = await renameOnItsWay({ page, actor }, other);
        await other.page.locator("#editGroupInfoBtn").click();
        let answer = (): void => undefined;
        const loading = new Promise<void>((resolve) => {
          answer = resolve;
        });
        const opened: string[] = [];
        await other.page.route("**/api/planner/open", async (route) => {
          opened.push(route.request().url());
          await loading;
          await route.continue();
        });

        // when she takes the saved version, the form goes and the load starts,
        release();
        await expect(useSaved(other.page)).toBeVisible();
        expect(opened).toHaveLength(0);
        await useSaved(other.page).click();
        await expect(other.page.locator("#groupPriceInput")).toHaveCount(0);
        await expect.poll(() => opened.length).toBe(1);

        // and when she opens the same group's form before the load answers,
        await other.actor.attemptsTo(openGroup("Monday Beginners"));
        await other.page.locator("#editGroupInfoBtn").click();
        await expect(other.page.locator("#groupPriceInput")).toHaveValue("450");
        const answered = other.page.waitForResponse("**/api/planner/open");
        answer();
        await (await answered).finished();

        // then the form stays open and the load is not drawn under it,
        await expect(other.page.locator("#syncIndicator")).toHaveText(SAVED);
        await expect(other.page.locator("#groupPriceInput")).toBeVisible();
        expect(opened).toHaveLength(1);

        // until she closes it. The answer that came under the form was thrown
        // away, so the planner is asked for again. (With the answer drawn under
        // the form there would be no second request.)
        await other.actor.attemptsTo(openGroups());
        await expect.poll(() => opened.length).toBe(2);
        await expect(names).toHaveText(["Friday Juniors", "Monday Beginners"]);
        await expect(other.page.locator("#syncIndicator")).toHaveText(SAVED);
        expect(
          (await theGroups(request, token)).map(({ name }) => name).sort(),
        ).toEqual(["Friday Juniors", "Monday Beginners"]);
      },
    );

    // Closing an editor is the browser's Back. With no editor open, a Back
    // would take her off the page she is on.
    withLessons(
      "Use the saved version with no editor open leaves her on the week she was looking at",
      async ({ actor, page, context, sessionToken }) => {
        const token = tokenOf(sessionToken);
        const other = await secondTab(context, page.url(), token);
        const { release } = await renameOnItsWay({ page, actor }, other);
        await other.actor.attemptsTo(openCalendar());
        await expect(other.page.locator("#groupPage")).toHaveCount(0);
        await other.page.getByRole("button", { name: "Next week" }).click();
        await expect(other.page).toHaveURL(/#\/week\//);
        const week = other.page.url();

        release();
        await useSaved(other.page).click();

        await expect(other.page.locator("#conflictModal")).toHaveCount(0);
        await expect(other.page.locator("#syncIndicator")).toHaveText(SAVED);
        await expect(other.page).toHaveURL(week);
      },
    );

    // Her screen stays, so nothing on it is an old copy.
    withLessons(
      "Keep this screen leaves a group's form open",
      async ({ actor, page, context, sessionToken }) => {
        const token = tokenOf(sessionToken);
        const other = await secondTab(context, page.url(), token);
        const { release } = await renameOnItsWay({ page, actor }, other);
        await other.page.locator("#editGroupInfoBtn").click();

        release();
        await other.page
          .getByRole("button", { name: "Keep this screen" })
          .click();

        await expect(other.page.locator("#conflictModal")).toHaveCount(0);
        await expect(other.page.locator("#syncIndicator")).toHaveText(SAVED);
        await expect(other.page.locator("#groupPriceInput")).toHaveValue("300");
      },
    );
  },
);

const withTwoGroups = configureTest({
  serverState: plannerState({
    groups: [
      buildGroup({ name: "Monday Beginners", price: 300, currency: "UAH" }),
      buildGroup({ name: "Tuesday", price: 300, currency: "UAH" }),
    ],
    defaultCurrency: "UAH",
  }),
});

/**
 * Batch 8.7, test condition C19: the setup is an editor like the others. No
 * load may replace the planner under it, also not between two groups, and "Use
 * the saved version" must take it away.
 */
withLessons.describe(
  "8.7 C19 the setup and another device — state transition testing",
  () => {
    withLessons(
      "Use the saved version closes the setup with the old values",
      async ({ actor, page, context, request, sessionToken }) => {
        const token = tokenOf(sessionToken);
        const other = await secondTab(context, page.url(), token);
        const { groupPage } = other.actor.abilityTo(BrowseTheWeb);
        const { release } = await renameOnItsWay({ page, actor }, other);
        // Given she starts the setup, which copies this screen,
        await other.actor.attemptsTo(
          openCalendar(),
          startGroupSetup(),
          typeTimes({ participants: "4" }),
        );
        await expect(groupPage.title).toHaveText("Renamed");

        // when the conflict comes and she takes the saved version,
        release();
        await useSaved(other.page).click();

        // then the editor is gone, and nothing of it was saved.
        await expect(other.page.locator("#conflictModal")).toHaveCount(0);
        await expect(groupPage.section).toHaveCount(0);
        await expect(other.page.locator("#syncIndicator")).toHaveText(SAVED);
        expect(await theGroups(request, token)).toEqual([FIRST_TAB_SAVED]);
      },
    );

    withLessons(
      "Use the saved version closes the time of one lesson too",
      async ({ actor, page, context, request, sessionToken }) => {
        const token = tokenOf(sessionToken);
        await giveUsualTimes(request, token, "Monday Beginners", {
          "1": "17:00",
        });
        await page.reload();
        const other = await secondTab(context, page.url(), token);
        const { calendarPage } = other.actor.abilityTo(BrowseTheWeb);
        const { release } = await renameOnItsWay({ page, actor }, other);
        await other.actor.attemptsTo(
          openCalendar(),
          openLessonTime("Renamed", "2026-06-15"),
        );
        await calendarPage.timeInput.fill("10:00");

        release();
        await useSaved(other.page).click();

        await expect(other.page.locator("#conflictModal")).toHaveCount(0);
        await expect(calendarPage.timeForm).toHaveCount(0);
        await expect(other.page.locator("#syncIndicator")).toHaveText(SAVED);
        expect(await theGroups(request, token)).toEqual([FIRST_TAB_SAVED]);
      },
    );
  },
);

withTwoGroups.describe(
  "8.7 C19 the setup and a load — state transition testing",
  () => {
    withTwoGroups(
      "A load waits until the setup is closed, also after Save and next",
      async ({ actor, page, context, request, sessionToken }) => {
        const token = tokenOf(sessionToken);
        // The groups have their signs, or the first tab's save gives them: then
        // the answer to the second tab is a 409 first, and nothing is asked.
        await editServer(request, token, (items) => ({
          ...items,
          groups: items.groups.map((group, at) => ({
            ...group,
            color: at + 1,
            letters: `G${String(at + 1)}`,
          })),
        }));
        await page.reload();
        const other = await secondTab(context, page.url(), token, [
          "Monday Beginners",
          "Tuesday",
        ]);
        const { groupPage } = other.actor.abilityTo(BrowseTheWeb);
        const names = other.page.getByTestId("group-card-name");
        // Given the first tab added a group, and the second tab's own save is
        // on its way: its answer will say that another tab saved,
        const added = nextSaveAnswer(page);
        await actor.attemptsTo(
          addGroup({ name: "Friday Juniors", price: 250, currency: "UAH" }),
          openCalendar(),
        );
        expect((await added).status()).toBe(200);
        let release = (): void => undefined;
        const held = new Promise<void>((resolve) => {
          release = resolve;
        });
        await other.page.route("**/api/planner/changes", async (route) => {
          await held;
          await route.continue();
        });
        const opened: string[] = [];
        other.page.on("request", (sent) => {
          if (sent.url().endsWith("/api/planner/open")) opened.push(sent.url());
        });
        await other.actor.attemptsTo(
          openGroup("Monday Beginners"),
          editGroupInfo({
            name: "Monday Beginners",
            price: 320,
            currency: "UAH",
          }),
          openCalendar(),
          startGroupSetup(),
        );
        await expect(groupPage.title).toHaveText("Monday Beginners");

        // when the answer comes while the setup is open,
        const answer = nextSaveAnswer(other.page);
        release();
        expect((await answer).status()).toBe(200);
        await expect(other.page.locator("#syncIndicator")).toHaveText(SAVED);

        // then nothing is loaded under it,
        await expect(groupPage.section).toBeVisible();
        expect(opened).toHaveLength(0);

        // nor when she goes on to the second group,
        const next = nextSaveAnswer(other.page);
        await other.actor.attemptsTo(
          typeTimes({ participants: "4" }),
          saveEditor(),
        );
        expect((await next).status()).toBe(200);
        await expect(groupPage.title).toHaveText("Tuesday");
        await expect(other.page.locator("#syncIndicator")).toHaveText(SAVED);
        expect(opened).toHaveLength(0);

        // and the load runs once it is closed.
        await other.actor.attemptsTo(openGroups());
        await expect(names).toHaveText([
          "Friday Juniors",
          "Monday Beginners",
          "Tuesday",
        ]);
      },
    );
  },
);

/**
 * Batch 8.6c, test condition C12 (DEF-059): one tab loads a backup file, and
 * the other still holds the planner from before it. Every item of the file
 * has a new id, so nothing the other tab holds can be kept: it says so and
 * offers only Reload. Before, "Keep this screen" saved the group twice.
 */

/** A version 1 backup of the same group, with its own date and template. */
const writeBackup = async (path: string): Promise<void> => {
  await fs.writeFile(
    path,
    JSON.stringify({
      format: "group-lesson-planner-backup",
      schemaVersion: 1,
      exportedAt: "2026-11-01T10:00:00.000Z",
      source: { origin: "https://example.test" },
      data: {
        groupLessonPlannerData: [
          {
            name: "Monday Beginners",
            price: 250,
            currency: "UAH",
            dates: ["2030-05-06"],
            monthlyOverrides: {
              "2030-05": { price: 250, dates: ["2030-05-06"] },
            },
          },
        ],
        groupLessonPlannerSettings: { defaultCurrency: "UAH" },
        paymentTemplate: "From the file",
      },
    }),
  );
};

type Tab = { page: Page; actor: Actor };
type Watched = Window & { uncovered?: boolean };

/**
 * This tab loads a backup file, and the other tab's rename, made on the old
 * planner, is refused. `meanwhile` is what she does in the other tab before
 * that answer. Gives the dialog of the refusal.
 */
const replacedUnder = async (
  {
    actor,
    request,
    token,
    file,
  }: {
    actor: Actor;
    request: Parameters<typeof readServer>[0];
    token: string;
    file: string;
  },
  other: Tab,
  meanwhile: () => Promise<void>,
) => {
  await writeBackup(file);
  await actor.attemptsTo(importBackup(file));
  await expect
    .poll(async () => (await readServer(request, token)).template?.body)
    .toBe("From the file");
  let release = (): void => undefined;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await other.page.route("**/api/planner/changes", async (route) => {
    await held;
    await route.continue();
  });
  const sent = other.page.waitForRequest("**/api/planner/changes");
  await other.actor.attemptsTo(
    openGroup("Monday Beginners"),
    editGroupInfo({ name: "Renamed Too Late", price: 300, currency: "UAH" }),
    openCalendar(),
  );
  await sent;
  await meanwhile();
  release();
  const dialog = other.page.getByRole("dialog", {
    name: "Replaced on another device",
  });
  await expect(dialog).toBeVisible();
  return dialog;
};

/** Clicks Reload; the load is out until `answer` is called. */
const reloadOnItsWay = async (page: Page, dialog: Locator) => {
  let answer = (): void => undefined;
  const held = new Promise<void>((resolve) => {
    answer = resolve;
  });
  await page.route("**/api/planner/open", async (route) => {
    await held;
    await route.continue();
  });
  const loading = page.waitForRequest("**/api/planner/open");
  await dialog.getByRole("button", { name: "Reload" }).click();
  await loading;
  return { answer };
};

signedIn.describe(
  "C12 one tab replaces the planner, the other has an unsent change — scenario-based and state transition testing",
  () => {
    signedIn(
      "A group renamed in the other tab: it can only reload, and the group is there once",
      async ({ actor, page, context, request, sessionToken }, testInfo) => {
        const token = tokenOf(sessionToken);
        const other = await secondTab(context, page.url(), token);

        // Given the first tab loads a backup file, and it is saved,
        const file = testInfo.outputPath("backup.json");
        await writeBackup(file);
        await actor.attemptsTo(importBackup(file));
        await expect
          .poll(async () => (await readServer(request, token)).template?.body)
          .toBe("From the file");

        // when the other tab, still on the old planner, renames its group
        // (the group's own dialog stays open),
        await other.actor.attemptsTo(
          openGroup("Monday Beginners"),
          editGroupInfo({
            name: "Renamed Too Late",
            price: 300,
            currency: "UAH",
          }),
        );

        // then it says what happened and what is lost, and offers one way on,
        const dialog = other.page.getByRole("dialog", {
          name: "Replaced on another device",
        });
        await expect(dialog).toContainText(
          "your unsaved changes on this device",
        );
        await expect(dialog.getByRole("button")).toHaveText(["Reload"]);
        await dialog.getByRole("button", { name: "Reload" }).click();

        // and it shows the planner of the file, with no dialog left open.
        await expect(other.page.getByRole("dialog")).toHaveCount(0);
        await new PlacesBar(other.page).openGroups();
        await expect(other.page.getByTestId("group-card-name")).toHaveText([
          "Monday Beginners",
        ]);
        await expect(other.page.locator("#syncIndicator")).toHaveText(SAVED);

        // The server holds the group once, as the file has it.
        const groups = (await readServer(request, token)).data?.body as {
          name: string;
          price: number;
          dates: string[];
        }[];
        expect(
          groups.map(({ name, price, dates }) => ({ name, price, dates })),
        ).toEqual([
          { name: "Monday Beginners", price: 250, dates: ["2030-05-06"] },
        ]);
      },
    );

    // Reload draws the saved planner when its load answers, not at her click
    // (DEF-064, as after her own refused import: C29 in
    // `remote-import.spec.ts`). The states here: refused, loading, then
    // loaded or failed.
    signedIn(
      "Text typed before the answer stays while Reload loads, and goes with the planner it was made from",
      async ({ actor, page, context, request, sessionToken }, testInfo) => {
        const token = tokenOf(sessionToken);
        const other = await secondTab(context, page.url(), token);
        const text = other.page.locator("#messageText");
        // Given the text of the old planner, changed and not saved, was on the
        // screen when the answer came: the planner was replaced,
        const dialog = await replacedUnder(
          { actor, request, token, file: testInfo.outputPath("backup.json") },
          other,
          () =>
            other.actor.attemptsTo(
              openAccount(),
              typeMessageText("Typed by her"),
            ),
        );

        // when she clicks Reload,
        const { answer } = await reloadOnItsWay(other.page, dialog);
        // then nothing is replaced yet, so what she typed is still there,
        await expect(text).toHaveValue("Typed by her");
        await expect(dialog).toBeVisible();

        // and when the load answers, it goes, and the file's text stays.
        answer();
        await expect(dialog).toHaveCount(0);
        await expect(text).toHaveValue("From the file");
        await expect(other.page.locator("#syncIndicator")).toHaveText(SAVED);
        expect((await readServer(request, token)).template?.body).toBe(
          "From the file",
        );
      },
    );

    signedIn(
      "An editor opened while Reload loads never stands without the dialog, and its old copy is not saved",
      async ({ actor, page, context, request, sessionToken }, testInfo) => {
        const token = tokenOf(sessionToken);
        const other = await secondTab(context, page.url(), token);
        const account = new AccountPage(other.page);
        const dialog = await replacedUnder(
          { actor, request, token, file: testInfo.outputPath("backup.json") },
          other,
          () => Promise.resolve(),
        );
        const zone = (await openServer(request, token)).timeZone.value;

        // Given her Reload is on its way, and an editor is opened from its
        // address,
        const { answer } = await reloadOnItsWay(other.page, dialog);
        await other.page.evaluate(() => {
          window.location.hash = "#/account/time-zone";
        });
        await account.timeZoneSelect.selectOption("Asia/Tokyo");
        await other.page.evaluate(() => {
          (window as Watched).uncovered = false;
          new MutationObserver(() => {
            if (
              document.querySelector("#conflictModal") === null &&
              document.querySelector("#timeZoneModal") !== null
            ) {
              (window as Watched).uncovered = true;
            }
          }).observe(document.body, { childList: true, subtree: true });
        });

        // when the load answers, and she presses Save if it is there,
        answer();
        await expect(dialog).toHaveCount(0);
        await other.page.evaluate(() => {
          document
            .querySelector<HTMLElement>("#timeZoneModal [type=submit]")
            ?.click();
        });

        // then the editor went with the dialog, and nothing was written.
        expect(
          await other.page.evaluate(() => (window as Watched).uncovered),
        ).toBe(false);
        await expect(account.timeZoneDialog).toHaveCount(0);
        await expect(other.page.locator("#syncIndicator")).toHaveText(SAVED);
        expect((await openServer(request, token)).timeZone.value).toBe(zone);
      },
    );

    signedIn(
      "A Reload that fails replaces nothing, so the page keeps what she typed until a load is drawn",
      async ({ actor, page, context, request, sessionToken }, testInfo) => {
        const token = tokenOf(sessionToken);
        const other = await secondTab(context, page.url(), token);
        const text = other.page.locator("#messageText");
        const dialog = await replacedUnder(
          { actor, request, token, file: testInfo.outputPath("backup.json") },
          other,
          () =>
            other.actor.attemptsTo(
              openAccount(),
              typeMessageText("Typed by her"),
            ),
        );

        // When her first Reload gets no answer,
        await other.page.route(
          "**/api/planner/open",
          (route) => route.abort("internetdisconnected"),
          { times: 1 },
        );
        await dialog.getByRole("button", { name: "Reload" }).click();
        await expect(dialog).toContainText(
          "The saved planner could not be loaded.",
        );

        // then her text is still there,
        await expect(text).toHaveValue("Typed by her");

        // and it goes with the load that replaces the planner.
        await dialog.getByRole("button", { name: "Reload" }).click();
        await expect(dialog).toHaveCount(0);
        await expect(text).toHaveValue("From the file");
      },
    );
  },
);
