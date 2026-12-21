import { promises as fs } from "fs";
import type { Page } from "@playwright/test";
import { configureTest, expect } from "../ui/fixtures/test";
import { plannerState } from "../ui/support/planner-state";
import { plannerKeys } from "../ui/support/planner-keys";
import {
  putServerDocument,
  readServer,
  tokenOf,
} from "../ui/support/server-state";
import { buildGroup } from "../ui/support/test-data";
import {
  importBackup,
  importCsv,
  undoImport,
} from "../ui/screenplay/tasks/csv-tasks";
import {
  addGroup,
  closeModalWithEscape,
} from "../ui/screenplay/tasks/group-tasks";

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

/** Accepts every confirm and records what each one asked. */
const answerConfirms = (page: Page) => {
  const asked: string[] = [];
  page.on("dialog", (dialog) => {
    asked.push(dialog.message());
    void dialog.accept();
  });
  return asked;
};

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
      const asked = answerConfirms(page);

      // When she loads the backup file and confirms,
      await actor.attemptsTo(importBackup(file));

      // Then the confirmation said what would be replaced, and where,
      await expect.poll(() => asked.length).toBe(1);
      expect(asked[0]).toContain("This replaces the planner in your account");
      expect(asked[0]).toContain("2 groups");
      expect(asked[0]).toContain("3 groups");

      // and the server holds the file's groups and template,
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
      page.on("dialog", (dialog) => {
        void dialog.dismiss();
      });

      await actor.attemptsTo(importBackup(file));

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
      const asked = answerConfirms(page);

      await actor.attemptsTo(importCsv(file));

      await expect.poll(() => asked.length).toBe(1);
      expect(asked[0]).toContain("This replaces the planner in your account");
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
        answerConfirms(page);

        // When she loads a backup, and its replacement meets the newer
        // revision (batch 8.6b: a replacement names the revision it replaces),
        await actor.attemptsTo(importBackup(file));
        await expect(page.locator("#conflictModal")).toBeVisible();
        await expect(page.locator("#conflictModal")).toContainText(
          "nothing was replaced",
        );

        // and she reloads,
        await page.getByRole("button", { name: "Reload" }).click();

        // Then there is nothing left to undo: an undo would send the planner
        // from before the import over the newer data she has just been shown.
        await expect(page.locator("#undoImportBtn")).toHaveCount(0);
        await expect(page.getByTestId("group-card-name")).toHaveText([
          "From Another Device",
        ]);
        expect(await namesOnServer(read)).toEqual(["From Another Device"]);
      },
    );

    // Batch 8.6c, C12: Reload shows another planner, so an editor that holds
    // a copy of the old one closes with it. The loop's own dialog of 8.6b
    // had the same gap.
    nonEmpty(
      "An editor opened before the refusal of her import is closed by Reload",
      async ({ actor, page, request, sessionToken }, testInfo) => {
        const token = tokenOf(sessionToken);
        const file = testInfo.outputPath("her-backup.json");
        await writeBackup(file);
        await expect(indicator(page)).toHaveText(SAVED);
        await putServerDocument(request, token, "template", "From elsewhere");
        answerConfirms(page);

        // Given her import is on its way,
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

        // when she opens the template editor, and the refusal comes,
        await page.getByRole("button", { name: "Edit Template" }).click();
        const editor = page.locator("#templateModal");
        await expect(editor).toBeVisible();
        release();
        await expect(page.locator("#conflictModal")).toContainText(
          "nothing was replaced",
        );
        await page.getByRole("button", { name: "Reload" }).click();

        // then the editor is gone, and the saved template stays.
        await expect(page.locator("#conflictModal")).toHaveCount(0);
        await expect(editor).toHaveCount(0);
        expect((await readServer(request, token)).template?.body).toBe(
          "From elsewhere",
        );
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
        answerConfirms(page);
        await actor.attemptsTo(importBackup(file));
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
        await expect(page.getByTestId("group-card-name")).toHaveText([
          "From Another Device",
        ]);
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
      const asked = answerConfirms(page);

      // When she loads her backup file,
      await actor.attemptsTo(importBackup(file));

      // Then the server holds the file's groups and template,
      await expect
        .poll(() => namesOnServer(read))
        .toEqual(["Alpha", "Beta", "Gamma"]);
      expect((await read()).template?.body).toBe("From her file");
      // and the confirmation promised an undo, which is offered.
      expect(asked[0]).toContain("This replaces the planner in your account");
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
    async ({ actor, page, request, sessionToken }, testInfo) => {
      if (sessionToken === null) throw new Error("signed in without a token");
      const read = () => readServer(request, sessionToken);
      const file = testInfo.outputPath("groups.csv");
      await writeCsv(file);
      answerConfirms(page);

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
        answerConfirms(page);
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
          closeModalWithEscape(),
        );
        await expect(page.getByTestId("group-card-name")).toContainText([
          "From Another Device",
        ]);

        // then Undo is no longer offered: it would replace that change.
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
          closeModalWithEscape(),
        );
        await expect(page.getByTestId("group-card-name")).toContainText([
          "From Another Device",
        ]);
        await expect(indicator(page)).toHaveText(SAVED);

        // when she imports a file and edits on,
        const file = testInfo.outputPath("her-backup.json");
        await writeBackup(file);
        answerConfirms(page);
        await actor.attemptsTo(importBackup(file));
        await expect(indicator(page)).toHaveText(SAVED);
        await actor.attemptsTo(
          addGroup({ name: "Saturday Seniors", price: 250, currency: "UAH" }),
          closeModalWithEscape(),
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
        answerConfirms(page);
        await actor.attemptsTo(importBackup(file));
        await expect(indicator(page)).toHaveText(SAVED);

        await actor.attemptsTo(
          addGroup({ name: "Friday Juniors", price: 250, currency: "UAH" }),
          closeModalWithEscape(),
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
        answerConfirms(page);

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
          closeModalWithEscape(),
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
        await actor.attemptsTo(importCsv(file));
        release();
        await expect(page.getByTestId("group-card-name")).toContainText([
          "From Another Device",
        ]);
        await page.evaluate(() => {
          (window as HeldRead).readTheFile?.();
        });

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
