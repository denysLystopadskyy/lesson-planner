import { promises as fs } from "fs";
import type { APIRequestContext, Page } from "@playwright/test";
import { PlacesBar } from "../ui/pages/places-bar";
import { configureTest, expect } from "../ui/fixtures/test";
import { plannerState } from "../ui/support/planner-state";
import { plannerKeys } from "../ui/support/planner-keys";
import {
  openServer,
  putServerDocument,
  readServer,
  replaceServer,
  tokenOf,
} from "../ui/support/server-state";
import { buildGroup } from "../ui/support/test-data";
import { AccountPage } from "../ui/pages/account-page";
import type { Actor } from "../ui/screenplay/actor";
import { BrowseTheWeb } from "../ui/screenplay/abilities/browse-the-web";
import {
  answerQuestion,
  backToPlanner,
  openAccount,
  typeMessageText,
} from "../ui/screenplay/tasks/account-tasks";
import {
  chooseBackup,
  chooseCsv,
  importBackup,
  importCsv,
  undoImport,
} from "../ui/screenplay/tasks/csv-tasks";
import { addGroup, openGroup } from "../ui/screenplay/tasks/group-tasks";
import { openCalendar } from "../ui/screenplay/tasks/place-tasks";
import { openPaymentMessageForMonth } from "../ui/screenplay/tasks/payment-tasks";

/**
 * Import and undo in remote mode — plan batch 6.3, test conditions C6 and C7,
 * and the confirmation of DEF-029 and DEF-030 in remote mode.
 *
 * Signed in, **Load Backup** and **Load CSV** replace the planner in her
 * account after a confirmation, and **Undo** puts the previous planner back
 * from memory. Nothing is written to `localStorage`, so no `.pre-import.*` copy
 * is left behind (DEF-030), and the undo works on an **empty** planner
 * (DEF-029), which is the state the cutover of batch 4.3 puts her in.
 *
 * Every spec ends by reading the **server**, through the API.
 */

const accountPlanner = () =>
  plannerState({
    groups: [
      buildGroup({ name: "Monday Beginners", price: 300, currency: "UAH" }),
      buildGroup({ name: "Thursday Advanced", price: 400, currency: "UAH" }),
    ],
    defaultCurrency: "UAH",
    template: "Account template",
  });

/** A backup file with three groups and her template, written by hand. */
const writeBackup = async (path: string): Promise<void> => {
  const group = (name: string) => ({
    name,
    price: 250,
    currency: "UAH",
    dates: ["2030-05-06"],
    monthlyOverrides: { "2030-05": { price: 250, dates: ["2030-05-06"] } },
  });
  await fs.writeFile(
    path,
    JSON.stringify({
      format: "group-lesson-planner-backup",
      schemaVersion: 1,
      exportedAt: "2026-11-01T10:00:00.000Z",
      source: { origin: "https://example.test" },
      data: {
        groupLessonPlannerData: [group("Alpha"), group("Beta"), group("Gamma")],
        groupLessonPlannerSettings: { defaultCurrency: "UAH" },
        paymentTemplate: "From her file",
      },
    }),
  );
};

const writeCsv = async (path: string): Promise<void> => {
  const row = (cells: string[]) => cells.map((cell) => `"${cell}"`).join(",");
  await fs.writeFile(
    path,
    [
      row([
        "Name",
        "Default Price",
        "Currency",
        "Month",
        "Month Price",
        "Dates",
      ]),
      row([
        "From Csv",
        "275",
        "UAH",
        "2030-06",
        "275",
        "2030-06-03 2030-06-10",
      ]),
    ].join("\r\n"),
  );
};

const namesOnServer = async (
  read: () => ReturnType<typeof readServer>,
): Promise<string[]> =>
  ((await read()).data?.body as { name: string }[] | undefined)?.map(
    (group) => group.name,
  ) ?? [];

const indicator = (page: Page) => page.locator("#syncIndicator");
const SAVED = /^Saved \d\d:\d\d$/;

/* ---------------------------------------------------------------------------
 * C6 — a non-empty account
 * ------------------------------------------------------------------------- */

const nonEmpty = configureTest({
  serverState: accountPlanner(),
});

nonEmpty.describe("C6 Import in remote mode — scenario-based", () => {
  nonEmpty(
    "Load Backup replaces the account's planner after a confirmation, and Undo restores it",
    async ({ actor, page, request, sessionToken, storagePrefix }, testInfo) => {
      if (sessionToken === null) throw new Error("signed in without a token");
      const read = () => readServer(request, sessionToken);
      const file = testInfo.outputPath("her-backup.json");
      await writeBackup(file);
      await expect(indicator(page)).toHaveText(SAVED);
      const { question } = actor.abilityTo(BrowseTheWeb).accountPage;

      // When she chooses the backup file, the question says what would be
      // replaced,
      await actor.attemptsTo(chooseBackup(file));
      await expect(question).toContainText(
        "The file replaces all groups, lessons, defaults and the message text.",
      );
      await expect(question).toContainText("2 groups");
      await expect(question).toContainText("3 groups");

      // and when she says yes, the server holds the file's groups and template,
      await actor.attemptsTo(answerQuestion("Replace my planner"));
      await expect
        .poll(() => namesOnServer(read))
        .toEqual(["Alpha", "Beta", "Gamma"]);
      expect((await read()).template?.body).toBe("From her file");
      await expect(indicator(page)).toHaveText(SAVED);

      // When she undoes the import,
      await actor.attemptsTo(undoImport());

      // Then the server holds her previous planner again,
      await expect
        .poll(() => namesOnServer(read))
        .toEqual(["Monday Beginners", "Thursday Advanced"]);
      expect((await read()).template?.body).toBe("Account template");
      // and nothing was ever written to this browser (DEF-030).
      expect(await plannerKeys(page, storagePrefix)).toEqual([]);
    },
  );

  nonEmpty(
    "Saying no to the confirmation changes nothing",
    async ({ actor, page, request, sessionToken }, testInfo) => {
      if (sessionToken === null) throw new Error("signed in without a token");
      const file = testInfo.outputPath("her-backup.json");
      await writeBackup(file);

      await actor.attemptsTo(
        chooseBackup(file),
        answerQuestion("Keep my planner"),
        backToPlanner(),
      );

      await new PlacesBar(page).openGroups();
      await expect(page.getByTestId("group-card-name")).toHaveText([
        "Monday Beginners",
        "Thursday Advanced",
      ]);
      expect(
        await namesOnServer(() => readServer(request, sessionToken)),
      ).toEqual(["Monday Beginners", "Thursday Advanced"]);
      await expect(page.locator("#undoImportBtn")).toHaveCount(0);
    },
  );

  nonEmpty(
    "Load CSV replaces the groups in her account, keeps her template, and Undo restores them",
    async ({ actor, page, request, sessionToken, storagePrefix }, testInfo) => {
      if (sessionToken === null) throw new Error("signed in without a token");
      const read = () => readServer(request, sessionToken);
      const file = testInfo.outputPath("groups.csv");
      await writeCsv(file);
      await expect(indicator(page)).toHaveText(SAVED);

      await actor.attemptsTo(importCsv(file));

      await expect.poll(() => namesOnServer(read)).toEqual(["From Csv"]);
      // A CSV never carries the template, so hers is kept.
      expect((await read()).template?.body).toBe("Account template");

      await actor.attemptsTo(undoImport());

      await expect
        .poll(() => namesOnServer(read))
        .toEqual(["Monday Beginners", "Thursday Advanced"]);
      expect(await plannerKeys(page, storagePrefix)).toEqual([]);
    },
  );
});

nonEmpty.describe(
  "C6 Undo cannot overwrite newer data — state transition testing",
  () => {
    nonEmpty(
      "An import, a conflict, then Reload: the undo is gone, and the newer data stays",
      async ({ actor, page, request, sessionToken }, testInfo) => {
        const token = tokenOf(sessionToken);
        const read = () => readServer(request, token);
        const file = testInfo.outputPath("her-backup.json");
        await writeBackup(file);
        await expect(indicator(page)).toHaveText(SAVED);

        // Given another device saves a newer planner to her account,
        await putServerDocument(request, token, "data", [
          {
            name: "From Another Device",
            price: 100,
            currency: "UAH",
            dates: [],
            monthlyOverrides: {},
          },
        ]);

        // When she loads a backup, and its replacement meets the newer
        // revision (batch 8.6b: a replacement names the revision it replaces),
        await actor.attemptsTo(
          chooseBackup(file),
          answerQuestion("Replace my planner"),
        );
        await expect(page.locator("#conflictModal")).toBeVisible();
        await expect(page.locator("#conflictModal")).toContainText(
          "nothing was replaced",
        );

        // and she reloads,
        await page.getByRole("button", { name: "Reload" }).click();

        // Then there is nothing left to undo: an undo would send the planner
        // from before the import over the newer data she has just been shown.
        await expect(page.locator("#undoImportBtn")).toHaveCount(0);
        await actor.attemptsTo(backToPlanner());
        await new PlacesBar(page).openGroups();
        await expect(page.getByTestId("group-card-name")).toHaveText([
          "From Another Device",
        ]);
        expect(await namesOnServer(read)).toEqual(["From Another Device"]);
      },
    );

    // Scoped review 1 of 8.6b, finding 4: a Reload whose load fails keeps
    // the dialog, and says why nothing changed.
    nonEmpty(
      "A Reload whose load fails says so, and a second Reload shows the newer data",
      async ({ actor, page, request, sessionToken }, testInfo) => {
        const token = tokenOf(sessionToken);
        const file = testInfo.outputPath("her-backup.json");
        await writeBackup(file);
        await expect(indicator(page)).toHaveText(SAVED);
        await putServerDocument(request, token, "data", [
          {
            name: "From Another Device",
            price: 100,
            currency: "UAH",
            dates: [],
            monthlyOverrides: {},
          },
        ]);
        await actor.attemptsTo(
          chooseBackup(file),
          answerQuestion("Replace my planner"),
        );
        const dialog = page.locator("#conflictModal");
        await expect(dialog).toContainText("nothing was replaced");

        // When her first Reload gets no answer,
        await page.route(
          "**/api/planner/open",
          (route) => route.abort("internetdisconnected"),
          { times: 1 },
        );
        await dialog.getByRole("button", { name: "Reload" }).click();

        // then the dialog stays and says the planner could not be loaded,
        await expect(dialog).toContainText(
          "The saved planner could not be loaded.",
        );

        // and a second Reload shows the newer data.
        await dialog.getByRole("button", { name: "Reload" }).click();
        await expect(dialog).toHaveCount(0);
        await actor.attemptsTo(backToPlanner());
        await new PlacesBar(page).openGroups();
        await expect(page.getByTestId("group-card-name")).toHaveText([
          "From Another Device",
        ]);
      },
    );
  },
);

/* ---------------------------------------------------------------------------
 * C29 — an old copy and a Reload (DEF-064)
 *
 * Her import was refused, so the dialog offers only Reload. The states:
 * refused, loading (she clicked Reload), then loaded or failed. The saved
 * planner is drawn when the load answers, not at her click, so an editor can
 * also be opened while it loads. Its copy is of the planner on screen then.
 *
 * Until batch 10.2 the editor here was the dialog of the template. Its text is
 * a form on Account now, which is an editor while something is typed in it.
 * What can open over the conflict dialog is a dialog with an address, so those
 * cases use the group and the time zone.
 * ------------------------------------------------------------------------- */

type RefusedImport = {
  actor: Actor;
  page: Page;
  request: APIRequestContext;
  token: string;
  file: string;
};

/**
 * Another device saved a template, and her import of a file is refused.
 * `meanwhile` is what she does after the import and before its answer.
 */
const refusedImport = async (
  { actor, page, request, token, file }: RefusedImport,
  meanwhile: () => Promise<void>,
) => {
  await writeBackup(file);
  await expect(indicator(page)).toHaveText(SAVED);
  await putServerDocument(request, token, "template", "From elsewhere");
  let release = (): void => undefined;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/api/planner", async (route) => {
    await held;
    await route.continue();
  });
  const sent = page.waitForRequest("**/api/planner");
  await actor.attemptsTo(importBackup(file));
  await sent;
  await meanwhile();
  release();
  await expect(page.locator("#conflictModal")).toContainText(
    "nothing was replaced",
  );
};

/** Clicks Reload; the load is out until `answer` is called. */
const reloadOnItsWay = async (page: Page) => {
  let answer = (): void => undefined;
  const held = new Promise<void>((resolve) => {
    answer = resolve;
  });
  await page.route("**/api/planner/open", async (route) => {
    await held;
    await route.continue();
  });
  const loading = page.waitForRequest("**/api/planner/open");
  await page.getByRole("button", { name: "Reload" }).click();
  await loading;
  return { answer };
};

type Watched = Window & { uncovered?: boolean };

/**
 * Waits `ms`, to show that something did *not* happen: no event marks that.
 * The save loop sends an edit after a wait of one second, so the caller waits
 * longer. A rule of ESLint forbids a fixed wait; this is the one place where
 * the test is about the absence of a request.
 */
const quietFor = async (page: Page, ms: number) => {
  // eslint-disable-next-line playwright/no-wait-for-timeout
  await page.waitForTimeout(ms);
};

/** The requests to the planner routes from now on, as "METHOD /path". */
const plannerRequests = (page: Page): string[] => {
  const sent: string[] = [];
  page.on("request", (request) => {
    const { pathname } = new URL(request.url());
    if (pathname.startsWith("/api/planner")) {
      sent.push(`${request.method()} ${pathname}`);
    }
  });
  return sent;
};

nonEmpty.describe(
  "C29 an old copy and a Reload after a refused import — state transition testing",
  () => {
    nonEmpty(
      "Text that she typed before the refusal of her import is dropped by Reload",
      async ({ actor, page, request, sessionToken }, testInfo) => {
        const token = tokenOf(sessionToken);
        const file = testInfo.outputPath("her-backup.json");
        const { accountPage } = actor.abilityTo(BrowseTheWeb);
        await refusedImport({ actor, page, request, token, file }, () =>
          actor.attemptsTo(openAccount(), typeMessageText("Typed by her")),
        );

        await page.getByRole("button", { name: "Reload" }).click();

        // Then the form shows what was loaded, and nothing asks about a copy
        // that is gone.
        await expect(page.locator("#conflictModal")).toHaveCount(0);
        await expect(accountPage.textInput).toHaveValue("From elsewhere");
        await actor.attemptsTo(backToPlanner());
        expect((await readServer(request, token)).template?.body).toBe(
          "From elsewhere",
        );
      },
    );

    nonEmpty(
      "A payment message made from the refused import is closed by Reload, with its group",
      async ({ actor, page, request, sessionToken }, testInfo) => {
        const token = tokenOf(sessionToken);
        const file = testInfo.outputPath("her-backup.json");
        const message = page.locator("#reviewTextarea");
        await refusedImport({ actor, page, request, token, file }, async () => {
          await actor.attemptsTo(
            openGroup("Alpha"),
            openPaymentMessageForMonth("2030-05"),
          );
          await expect(message).toHaveValue("From her file");
        });

        await page.getByRole("button", { name: "Reload" }).click();

        await expect(page.locator("#conflictModal")).toHaveCount(0);
        await expect(page.locator("#reviewModal")).toHaveCount(0);
        await expect(page.locator("#groupPage")).toHaveCount(0);
      },
    );

    nonEmpty(
      "An editor opened with Forward while the planner loads cannot save its old copy",
      async ({ actor, page, request, sessionToken }, testInfo) => {
        const token = tokenOf(sessionToken);
        const file = testInfo.outputPath("her-backup.json");
        const { groupPage } = actor.abilityTo(BrowseTheWeb);
        // Given the refused import, and the form of its group that she left
        // with Back,
        await refusedImport({ actor, page, request, token, file }, async () => {
          await actor.attemptsTo(openGroup("Alpha"));
          await groupPage.enterEditMode();
        });
        await page.goBack();
        await expect(groupPage.groupNameInput).toHaveCount(0);

        // when she clicks Reload, and goes Forward to the form,
        const { answer } = await reloadOnItsWay(page);
        await page.goForward();
        await expect(groupPage.groupNameInput).toHaveValue("Alpha");
        // and the load answers, and she presses Save if it is there,
        answer();
        await expect(page.locator("#conflictModal")).toHaveCount(0);
        await page.evaluate(() => {
          document.querySelector<HTMLElement>("#saveGroupBtn")?.click();
        });

        // then her account has the groups of the other device, without it.
        await expect(indicator(page)).toHaveText(SAVED);
        expect(await namesOnServer(() => readServer(request, token))).toEqual([
          "Monday Beginners",
          "Thursday Advanced",
        ]);
        // The address is the one of a group that is gone, so Groups is shown.
        await expect(groupPage.groupNameInput).toHaveCount(0);
        await expect(page.locator("#groupsPage")).toBeVisible();
      },
    );

    // The dialog and the editor go in one step: a step later is a moment in
    // which the old copy can be saved.
    nonEmpty(
      "There is no moment in which an editor opened from its address stands without the dialog",
      async ({ actor, page, request, sessionToken }, testInfo) => {
        const token = tokenOf(sessionToken);
        const file = testInfo.outputPath("her-backup.json");
        await refusedImport({ actor, page, request, token, file }, () =>
          Promise.resolve(),
        );
        const { answer } = await reloadOnItsWay(page);
        await page.evaluate(() => {
          window.location.hash = "#/account/time-zone";
        });
        await expect(page.locator("#timeZoneModal")).toBeVisible();
        await page.evaluate(() => {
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

        answer();
        await expect(page.locator("#conflictModal")).toHaveCount(0);

        expect(await page.evaluate(() => (window as Watched).uncovered)).toBe(
          false,
        );
      },
    );

    nonEmpty(
      "A Reload that fails replaces nothing, so the page keeps what she typed until a load is drawn",
      async ({ actor, page, request, sessionToken }, testInfo) => {
        const token = tokenOf(sessionToken);
        const file = testInfo.outputPath("her-backup.json");
        const text = new AccountPage(page).textInput;
        await refusedImport({ actor, page, request, token, file }, () =>
          actor.attemptsTo(openAccount(), typeMessageText("Typed by her")),
        );
        const dialog = page.locator("#conflictModal");

        // When her first Reload gets no answer,
        await page.route(
          "**/api/planner/open",
          (route) => route.abort("internetdisconnected"),
          { times: 1 },
        );
        await dialog.getByRole("button", { name: "Reload" }).click();
        await expect(dialog).toContainText(
          "The saved planner could not be loaded.",
        );

        // then her text is still there, under the dialog,
        await expect(page.locator("#messageText")).toHaveValue("Typed by her");

        // and it goes with the load that replaces the planner.
        await dialog.getByRole("button", { name: "Reload" }).click();
        await expect(dialog).toHaveCount(0);
        await expect(text).toHaveValue("From elsewhere");
      },
    );

    // What she can do while the dialog is up: an editor opened from its
    // address sits over the dialog and works. Its Save must reach nothing:
    // not the server on the old versions, and not the new ones after the
    // load. (Found by the scoped re-read of 043e259; it holds from the
    // refusal on.)
    nonEmpty(
      "A Save pressed in an editor opened before her click on Reload sends nothing, and the load shows the other device's text",
      async ({ actor, page, request, sessionToken }, testInfo) => {
        const token = tokenOf(sessionToken);
        const file = testInfo.outputPath("her-backup.json");
        await refusedImport({ actor, page, request, token, file }, () =>
          Promise.resolve(),
        );
        const sent = plannerRequests(page);
        const account = new AccountPage(page);

        // Given an editor opened from its address, over the dialog,
        await page.evaluate(() => {
          window.location.hash = "#/account/time-zone";
        });
        await account.timeZoneSelect.selectOption("Asia/Tokyo");

        // when she presses Save and then Reload,
        await account.saveTimeZoneButton.click();
        await expect(account.timeZoneDialog).toHaveCount(0);
        // (an edit is sent after a wait of one second, so wait longer)
        await quietFor(page, 1500);
        await page.getByRole("button", { name: "Reload" }).click();
        await expect(page.locator("#conflictModal")).toHaveCount(0);
        await expect(indicator(page)).toHaveText(SAVED);

        // then only the load went out, and nothing was written.
        expect(sent).toEqual(["POST /api/planner/open"]);
        expect((await openServer(request, token)).timeZone.value).toBe("UTC");
        await actor.attemptsTo(openAccount());
        await expect(account.textInput).toHaveValue("From elsewhere");
        await expect(account.section).toContainText("UTC");
      },
    );

    nonEmpty(
      "A Save pressed in an editor opened while the load is out sends nothing, and the load shows the other device's text",
      async ({ actor, page, request, sessionToken }, testInfo) => {
        const token = tokenOf(sessionToken);
        const file = testInfo.outputPath("her-backup.json");
        await refusedImport({ actor, page, request, token, file }, () =>
          Promise.resolve(),
        );
        const sent = plannerRequests(page);
        const account = new AccountPage(page);

        // Given her Reload is on its way and an editor is opened over the
        // dialog,
        const { answer } = await reloadOnItsWay(page);
        await page.evaluate(() => {
          window.location.hash = "#/account/time-zone";
        });
        await account.timeZoneSelect.selectOption("Asia/Tokyo");

        // when she presses Save, and then the load answers,
        await account.saveTimeZoneButton.click();
        await expect(account.timeZoneDialog).toHaveCount(0);
        await quietFor(page, 1500);
        answer();
        await expect(page.locator("#conflictModal")).toHaveCount(0);
        await expect(indicator(page)).toHaveText(SAVED);

        // then only the load went out, and nothing was written.
        expect(sent).toEqual(["POST /api/planner/open"]);
        expect((await openServer(request, token)).timeZone.value).toBe("UTC");
        await actor.attemptsTo(openAccount());
        await expect(account.textInput).toHaveValue("From elsewhere");
        await expect(account.section).toContainText("UTC");
      },
    );

    // The browser's Back is done in a later task. A Back that is still on its
    // way is slowed here to 300 ms, to make the gap long enough to hit.
    nonEmpty(
      "An editor closed by her while the load is drawn takes her one step back, not two",
      async ({ actor, page, request, sessionToken }, testInfo) => {
        nonEmpty.fixme(
          true,
          "DEF-068: the load is drawn before her Back lands, so the drop calls close() a second time and she leaves the app",
        );
        const token = tokenOf(sessionToken);
        const file = testInfo.outputPath("her-backup.json");
        await refusedImport({ actor, page, request, token, file }, () =>
          actor.attemptsTo(openGroup("Alpha")),
        );
        await page.goBack();
        const { answer } = await reloadOnItsWay(page);
        await page.goForward();
        await expect(page.locator("#groupPage")).toBeVisible();
        await page.evaluate(() => {
          const back = window.history.back.bind(window.history);
          window.history.back = () => {
            setTimeout(back, 300);
          };
        });

        // When she closes the group and the load is drawn at once,
        await page.keyboard.press("Escape");
        answer();
        await expect(page.locator("#conflictModal")).toHaveCount(0);

        // then she is still in the app, on the planner.
        await quietFor(page, 1000);
        expect(page.url()).toMatch(/^http:\/\/localhost:4173\//);
        await new PlacesBar(page).openGroups();
        await expect(page.getByTestId("group-card-name")).toHaveCount(2);
      },
    );
  },
);

/* ---------------------------------------------------------------------------
 * C6 + C7 — the empty account, which is the teacher's cutover (DEF-029)
 * ------------------------------------------------------------------------- */

const emptyAccount = configureTest({
  serverState: null,
});

emptyAccount.describe("C7 The teacher's cutover path — scenario-based", () => {
  emptyAccount(
    "Signed in, empty account, Load Backup: the server holds her counts, and Undo works on the empty planner",
    async ({ actor, page, request, sessionToken, storagePrefix }, testInfo) => {
      if (sessionToken === null) throw new Error("signed in without a token");
      const read = () => readServer(request, sessionToken);
      const file = testInfo.outputPath("her-backup.json");
      await writeBackup(file);

      // Given she is signed in and her account is empty,
      await expect(page.getByText("No groups yet")).toBeVisible();

      // When she loads her backup file,
      await actor.attemptsTo(importBackup(file));

      // Then the server holds the file's groups and template,
      await expect
        .poll(() => namesOnServer(read))
        .toEqual(["Alpha", "Beta", "Gamma"]);
      expect((await read()).template?.body).toBe("From her file");
      // and the undo is offered, as the question promised.
      await expect(page.locator("#undoImportBtn")).toBeVisible();

      // When she undoes it (DEF-029: on an empty planner, in remote mode),
      await actor.attemptsTo(undoImport());

      // Then the account is empty again.
      await expect(page.getByText("No groups yet")).toBeVisible();
      await expect.poll(() => namesOnServer(read)).toEqual([]);
      await expect(indicator(page)).toHaveText(SAVED);
      expect(await plannerKeys(page, storagePrefix)).toEqual([]);
    },
  );

  emptyAccount(
    "Load CSV on an empty account, then Undo: the account is empty again",
    async ({ actor, request, sessionToken }, testInfo) => {
      if (sessionToken === null) throw new Error("signed in without a token");
      const read = () => readServer(request, sessionToken);
      const file = testInfo.outputPath("groups.csv");
      await writeCsv(file);

      await actor.attemptsTo(importCsv(file));
      await expect.poll(() => namesOnServer(read)).toEqual(["From Csv"]);

      await actor.attemptsTo(undoImport());
      await expect.poll(() => namesOnServer(read)).toEqual([]);
    },
  );
});

/* ---------------------------------------------------------------------------
 * Batch 8.6c, C3 (DEF-062): the Undo of an import ends when the tab loads
 * another device's changes, and only then.
 * ------------------------------------------------------------------------- */

nonEmpty.describe(
  "C3 The Undo of an import and another device — state transition testing",
  () => {
    nonEmpty(
      "Another device saves after her import: once this tab loads it, Undo is gone",
      async ({ actor, page, request, sessionToken }, testInfo) => {
        const token = tokenOf(sessionToken);
        const file = testInfo.outputPath("her-backup.json");
        await writeBackup(file);
        await expect(indicator(page)).toHaveText(SAVED);
        await actor.attemptsTo(importBackup(file));
        await expect(page.locator("#undoImportBtn")).toBeVisible();
        await expect(indicator(page)).toHaveText(SAVED);

        // Given another device saves after her import,
        const before = await readServer(request, token);
        await putServerDocument(request, token, "data", [
          ...((before.data?.body as unknown[] | undefined) ?? []),
          buildGroup({ name: "From Another Device", dates: [] }),
        ]);

        // when her next save shows it and the tab loads it,
        await actor.attemptsTo(
          addGroup({ name: "Friday Juniors", price: 250, currency: "UAH" }),
          openCalendar(),
        );
        await new PlacesBar(page).openGroups();
        await expect(page.getByTestId("group-card-name")).toContainText([
          "From Another Device",
        ]);

        // then Undo is no longer offered: it would replace that change.
        await expect(page.locator("#undoImportBtn")).toHaveCount(0);
      },
    );

    // Independent review, finding 1: the revision of a new planner starts at
    // 0 again, so it is below what this tab knows. Undo would put the deleted
    // planner back over the new one.
    nonEmpty(
      "Everything was deleted on another device and started new: once this tab loads that, Undo is gone",
      async ({ actor, page, request, sessionToken }, testInfo) => {
        const token = tokenOf(sessionToken);
        const file = testInfo.outputPath("her-backup.json");
        await writeBackup(file);
        await expect(indicator(page)).toHaveText(SAVED);
        await actor.attemptsTo(importBackup(file));
        await expect(page.locator("#undoImportBtn")).toBeVisible();
        await expect(indicator(page)).toHaveText(SAVED);

        // Given she left the tab, and on another device she deleted her data
        // and opened a new planner,
        await page.evaluate(() => {
          const state = window as unknown as { shownState: string };
          state.shownState = "hidden";
          Object.defineProperty(document, "visibilityState", {
            configurable: true,
            get: () => state.shownState,
          });
          document.dispatchEvent(new Event("visibilitychange"));
        });
        await replaceServer(
          request,
          token,
          plannerState({
            groups: [buildGroup({ name: "New Start", dates: [] })],
            defaultCurrency: "UAH",
          }),
        );
        await readServer(request, token);

        // when she comes back after more than a minute, and the tab loads it,
        await page.evaluate(() => {
          const now = Date.now.bind(Date);
          Date.now = () => now() + 61_000;
          (window as unknown as { shownState: string }).shownState = "visible";
          document.dispatchEvent(new Event("visibilitychange"));
        });
        await new PlacesBar(page).openGroups();
        await expect(page.getByTestId("group-card-name")).toHaveText([
          "New Start",
        ]);

        // then Undo is no longer offered.
        await expect(page.locator("#undoImportBtn")).toHaveCount(0);
      },
    );

    nonEmpty(
      "A load from another device before her import does not end its Undo",
      async ({ actor, page, request, sessionToken }, testInfo) => {
        const token = tokenOf(sessionToken);
        await expect(indicator(page)).toHaveText(SAVED);

        // Given the tab loaded another device's save before the import,
        const before = await readServer(request, token);
        await putServerDocument(request, token, "data", [
          ...((before.data?.body as unknown[] | undefined) ?? []),
          buildGroup({ name: "From Another Device", dates: [] }),
        ]);
        await actor.attemptsTo(
          addGroup({ name: "Friday Juniors", price: 250, currency: "UAH" }),
          openCalendar(),
        );
        await new PlacesBar(page).openGroups();
        await expect(page.getByTestId("group-card-name")).toContainText([
          "From Another Device",
        ]);
        await expect(indicator(page)).toHaveText(SAVED);

        // when she imports a file and edits on,
        const file = testInfo.outputPath("her-backup.json");
        await writeBackup(file);
        await actor.attemptsTo(importBackup(file));
        await expect(indicator(page)).toHaveText(SAVED);
        await actor.attemptsTo(
          addGroup({ name: "Saturday Seniors", price: 250, currency: "UAH" }),
          openCalendar(),
        );
        await expect(indicator(page)).toHaveText(SAVED);

        // then Undo is still offered.
        await expect(page.locator("#undoImportBtn")).toBeVisible();
      },
    );

    nonEmpty(
      "Only she edits after her import: Undo is still offered",
      async ({ actor, page }, testInfo) => {
        const file = testInfo.outputPath("her-backup.json");
        await writeBackup(file);
        await expect(indicator(page)).toHaveText(SAVED);
        await actor.attemptsTo(importBackup(file));
        await expect(indicator(page)).toHaveText(SAVED);

        await actor.attemptsTo(
          addGroup({ name: "Friday Juniors", price: 250, currency: "UAH" }),
          openCalendar(),
        );
        await expect(indicator(page)).toHaveText(SAVED);

        await expect(page.locator("#undoImportBtn")).toBeVisible();
      },
    );
  },
);

/* ---------------------------------------------------------------------------
 * Batch 8.6c, C18 (second review, point 4): a file is read in a task of its own, so
 * the planner can be loaded between her choice of the file and the import.
 * ------------------------------------------------------------------------- */

type HeldRead = Window & { readTheFile?: () => void };

nonEmpty.describe(
  "C18 An import and a load at the same time — scenario-based testing",
  () => {
    nonEmpty(
      "A load while a CSV file is read: the import keeps the template that was loaded, and Undo gives the loaded planner back",
      async ({ actor, page, request, sessionToken }, testInfo) => {
        const token = tokenOf(sessionToken);
        const read = () => readServer(request, token);
        const file = testInfo.outputPath("groups.csv");
        await writeCsv(file);
        await expect(indicator(page)).toHaveText(SAVED);

        // Given another device saves a new template and a new group,
        await putServerDocument(request, token, "template", "From elsewhere");
        const before = await read();
        await putServerDocument(request, token, "data", [
          ...((before.data?.body as unknown[] | undefined) ?? []),
          buildGroup({ name: "From Another Device", dates: [] }),
        ]);
        // and this tab's next save shows it: the load is on its way,
        let release = (): void => undefined;
        const held = new Promise<void>((resolve) => {
          release = resolve;
        });
        await page.route("**/api/planner/open", async (route) => {
          await held;
          await route.continue();
        });
        const loading = page.waitForRequest("**/api/planner/open");
        await actor.attemptsTo(
          addGroup({ name: "Friday Juniors", price: 250, currency: "UAH" }),
          openCalendar(),
        );
        await loading;

        // when she chooses a CSV file, and the load is drawn while it is read,
        await page.evaluate(() => {
          const readAsText = Object.getOwnPropertyDescriptor(
            FileReader.prototype,
            "readAsText",
          )?.value as (this: FileReader, blob: Blob) => void;
          FileReader.prototype.readAsText = function (blob) {
            (window as HeldRead).readTheFile = () => {
              readAsText.call(this, blob);
            };
          };
        });
        await actor.attemptsTo(chooseCsv(file));
        release();
        await expect(
          actor.abilityTo(BrowseTheWeb).accountPage.textInput,
        ).toHaveValue("From elsewhere");
        await page.evaluate(() => {
          (window as HeldRead).readTheFile?.();
        });
        await actor.attemptsTo(answerQuestion("Replace my planner"));

        // then the import replaces the groups and keeps the new template,
        await expect.poll(() => namesOnServer(read)).toEqual(["From Csv"]);
        expect((await read()).template?.body).toBe("From elsewhere");

        // and Undo gives back the planner she saw when she said yes.
        await actor.attemptsTo(undoImport());
        await expect
          .poll(async () => (await namesOnServer(read)).sort())
          .toEqual([
            "Friday Juniors",
            "From Another Device",
            "Monday Beginners",
            "Thursday Advanced",
          ]);
        expect((await read()).template?.body).toBe("From elsewhere");
      },
    );
  },
);
