import { promises as fs } from "fs";
import type { BrowserContext, Page } from "@playwright/test";
import { configureTest, expect } from "../ui/fixtures/test";
import { plannerState } from "../ui/support/planner-state";
import { readServer, tokenOf } from "../ui/support/server-state";
import { stubSession } from "../ui/support/sign-in";
import { buildGroup } from "../ui/support/test-data";
import { Actor } from "../ui/screenplay/actor";
import { BrowseTheWeb } from "../ui/screenplay/abilities/browse-the-web";
import {
  addGroup,
  closeModalWithEscape,
  editGroupInfo,
  openGroupCard,
} from "../ui/screenplay/tasks/group-tasks";
import { importBackup } from "../ui/screenplay/tasks/csv-tasks";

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
): Promise<{ page: Page; actor: Actor }> => {
  const page = await context.newPage();
  await stubSession(page, { signedIn: true, token });
  await page.goto(url);
  await expect(page.getByTestId("group-card-name")).toHaveText([
    "Monday Beginners",
  ]);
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
          closeModalWithEscape(),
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
          openGroupCard("Monday Beginners"),
          editGroupInfo({
            name: "Monday Beginners",
            price: 320,
            currency: "UAH",
          }),
          closeModalWithEscape(),
        );

        // Then its save goes through, it sees that the planner moved on, and
        // it loads it: the first tab's group appears there too.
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
          openGroupCard("Monday Beginners"),
          editGroupInfo({
            name: "From The First Tab",
            price: 300,
            currency: "UAH",
          }),
          closeModalWithEscape(),
        );
        await expect(page.getByTestId("group-card-name")).toHaveText([
          "From The First Tab",
        ]);
        await expect(page.locator("#syncIndicator")).toHaveText(SAVED);

        // When the second tab renames the same group,
        await other.actor.attemptsTo(
          openGroupCard("Monday Beginners"),
          editGroupInfo({
            name: "From The Second Tab",
            price: 300,
            currency: "UAH",
          }),
          closeModalWithEscape(),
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

signedIn.describe(
  "C12 one tab replaces the planner, the other has an unsent change — scenario-based testing",
  () => {
    signedIn(
      "A group renamed in the other tab: it can only reload, and the group is there once",
      async ({ actor, page, context, request, sessionToken }, testInfo) => {
        const token = tokenOf(sessionToken);
        const other = await secondTab(context, page.url(), token);

        // Given the first tab loads a backup file, and it is saved,
        const file = testInfo.outputPath("backup.json");
        await writeBackup(file);
        page.on("dialog", (dialog) => void dialog.accept());
        await actor.attemptsTo(importBackup(file));
        await expect
          .poll(async () => (await readServer(request, token)).template?.body)
          .toBe("From the file");

        // when the other tab, still on the old planner, renames its group
        // (the group's own dialog stays open),
        await other.actor.attemptsTo(
          openGroupCard("Monday Beginners"),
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

    signedIn(
      "An editor opened before the answer is closed by Reload, so its old copy is never saved",
      async ({ actor, page, context, request, sessionToken }, testInfo) => {
        const token = tokenOf(sessionToken);
        const other = await secondTab(context, page.url(), token);
        const file = testInfo.outputPath("backup.json");
        await writeBackup(file);
        page.on("dialog", (dialog) => void dialog.accept());
        await actor.attemptsTo(importBackup(file));
        await expect
          .poll(async () => (await readServer(request, token)).template?.body)
          .toBe("From the file");

        // Given the other tab's save is on its way,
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
          openGroupCard("Monday Beginners"),
          editGroupInfo({
            name: "Renamed Too Late",
            price: 300,
            currency: "UAH",
          }),
          closeModalWithEscape(),
        );
        await sent;

        // when she opens the template editor, which copies the old template,
        await other.page.getByRole("button", { name: "Edit Template" }).click();
        const editor = other.page.locator("#templateModal");
        await expect(editor).toBeVisible();
        // and the answer comes: the planner was replaced,
        release();
        const dialog = other.page.getByRole("dialog", {
          name: "Replaced on another device",
        });
        await expect(dialog).toBeVisible();
        let answer = (): void => undefined;
        const loading = new Promise<void>((resolve) => {
          answer = resolve;
        });
        await other.page.route("**/api/planner/open", async (route) => {
          await loading;
          await route.continue();
        });
        await dialog.getByRole("button", { name: "Reload" }).click();

        // then the editor closes at once, under the dialog, so there is no
        // moment in which it stands over the loaded planner,
        await expect(editor).toHaveCount(0);
        await expect(dialog).toBeVisible();
        answer();

        // and the file's template stays.
        await expect(dialog).toHaveCount(0);
        await expect(other.page.locator("#syncIndicator")).toHaveText(SAVED);
        expect((await readServer(request, token)).template?.body).toBe(
          "From the file",
        );
      },
    );
  },
);

/**
 * Batch 8.6c, test condition C17 (DEF-064): a group's form is open under the
 * conflict dialog. She takes the saved version, which puts the other
 * device's values and versions on this screen. The form still held a copy of
 * the old values, so its Save wrote them over the other device's save,
 * without a question.
 */
signedIn.describe(
  "C17 an editor open under the conflict dialog — scenario-based testing",
  () => {
    signedIn(
      "Use the saved version closes it, so the other device's price is not written over",
      async ({ actor, page, context, request, sessionToken }) => {
        const token = tokenOf(sessionToken);
        const other = await secondTab(context, page.url(), token);

        // Given the first tab saves a new price,
        await actor.attemptsTo(
          openGroupCard("Monday Beginners"),
          editGroupInfo({
            name: "Monday Beginners",
            price: 450,
            currency: "UAH",
          }),
          closeModalWithEscape(),
        );
        await expect(page.locator("#syncIndicator")).toHaveText(SAVED);

        // and the other tab renames the group; while that save is out,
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
          openGroupCard("Monday Beginners"),
          editGroupInfo({ name: "Renamed", price: 300, currency: "UAH" }),
        );
        await sent;
        // she opens the form again, which copies the price of this screen,
        await other.page.locator("#editGroupInfoBtn").click();
        await expect(other.page.locator("#groupPriceInput")).toHaveValue("300");

        // when the conflict comes and she takes the saved version,
        release();
        await other.page
          .getByRole("button", { name: "Use the saved version" })
          .click();
        await expect(other.page.locator("#conflictModal")).toHaveCount(0);

        // then no form with the old price is left to save.
        await expect(other.page.locator("#groupModal")).toHaveCount(0);
        await expect(other.page.locator("#syncIndicator")).toHaveText(SAVED);
        const groups = (await readServer(request, token)).data?.body as {
          name: string;
          price: number;
        }[];
        expect(groups.map(({ name, price }) => ({ name, price }))).toEqual([
          { name: "Monday Beginners", price: 450 },
        ]);
      },
    );
  },
);
