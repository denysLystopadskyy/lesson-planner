import { promises as fs } from "fs";
import type { Page } from "@playwright/test";
import { configureTest, expect } from "../ui/fixtures/test";
import { plannerState } from "../ui/support/planner-state";
import { buildGroup } from "../ui/support/test-data";
import { importBackup, importCsv } from "../ui/screenplay/tasks/csv-tasks";
import { expectAccountKeeps } from "../ui/support/account-oracle";
import {
  readServer,
  seedStored,
  serverGroups,
  tokenOf,
} from "../ui/support/server-state";

/**
 * An import with a value that breaks a limit (batch 8.2).
 *
 * ISTQB technique: equivalence partitioning on the file — a CSV file with a new
 * break, a backup file with a new break, and a file that holds only values
 * already in the planner.
 */

const HEADER = "Name,Default Price,Currency,Month,Month Price,Dates";

const existing = () =>
  plannerState({
    groups: [buildGroup({ name: "KeepMe", price: 10, currency: "UAH" })],
  });

/** Writes a file, imports it with `choose`, and returns every dialog text. */
const importFile = async (
  page: Page,
  filePath: string,
  content: string,
  choose: () => Promise<unknown>,
): Promise<string[]> => {
  await fs.writeFile(filePath, content, "utf-8");
  const asked: string[] = [];
  page.on("dialog", (dialog) => {
    asked.push(dialog.message());
    void dialog.accept();
  });
  await Promise.all([page.waitForEvent("dialog"), choose()]);
  return asked;
};

const refusedCsv: readonly (readonly [string, string, string])[] = [
  [
    "a negative month price",
    `"Kunze","100","UAH","2026-07","-5","2026-07-06"`,
    "“Kunze”, July 2026: the price -5 is not allowed.",
  ],
  [
    "a currency that is not a code",
    `"Kunze","100","zł","","",""`,
    '“Kunze”: the currency "zł" is not allowed.',
  ],
];

for (const [label, row, message] of refusedCsv) {
  const csv = configureTest({ signedIn: true, serverState: existing() });

  csv.describe("Import limits — equivalence partitioning", () => {
    csv(
      `A CSV file with ${label} is refused whole`,
      async ({ actor, page, request, sessionToken }, testInfo) => {
        const file = testInfo.outputPath("limits.csv");
        const asked = await importFile(
          page,
          file,
          `${HEADER}\r\n"Fine","5","UAH","","",""\r\n${row}`,
          () => actor.attemptsTo(importCsv(file)),
        );

        expect(asked[0]).toContain(message);
        await expectAccountKeeps(page, request, tokenOf(sessionToken), [
          "KeepMe",
        ]);
      },
    );
  });
}

const backup = configureTest({ signedIn: true, serverState: existing() });

backup.describe("Import limits — equivalence partitioning", () => {
  backup(
    "A backup file with a price above the limit is refused whole",
    async ({ actor, page, request, sessionToken }, testInfo) => {
      const file = testInfo.outputPath("limits.json");
      const content = JSON.stringify({
        format: "group-lesson-planner-backup",
        schemaVersion: 1,
        data: {
          groupLessonPlannerData: [
            { name: "Kunze", price: 1000000.01, currency: "UAH", dates: [] },
          ],
          groupLessonPlannerSettings: { defaultCurrency: "UAH" },
          paymentTemplate: null,
        },
      });
      const asked = await importFile(page, file, content, () =>
        actor.attemptsTo(importBackup(file)),
      );

      expect(asked[0]).toContain(
        "“Kunze”: the price 1000000.01 is not allowed.",
      );
      await expectAccountKeeps(page, request, tokenOf(sessionToken), [
        "KeepMe",
      ]);
    },
  );
});

const stored = configureTest({ signedIn: true });

stored.describe("Import limits — equivalence partitioning", () => {
  stored(
    "A file that holds only the stored value is loaded",
    async ({ actor, page, request, sessionToken }, testInfo) => {
      const token = tokenOf(sessionToken);
      await seedStored(request, token, "data", [
        { name: "Kunze", price: -5, currency: "UAH", dates: [] },
      ]);
      await seedStored(request, token, "settings", { defaultCurrency: "UAH" });
      await page.reload();
      await expect(page.getByTestId("group-card-name")).toHaveCount(1);
      const file = testInfo.outputPath("stored.csv");

      const asked = await importFile(
        page,
        file,
        `${HEADER}\r\n"Kunze","-5","UAH","","",""\r\n"Fine","5","UAH","","",""`,
        () => actor.attemptsTo(importCsv(file)),
      );

      expect(asked[0]).toContain("Replace everything");
      await expect
        .poll(async () =>
          (await serverGroups(request, token)).map((group) => group.name),
        )
        .toEqual(["Kunze", "Fine"]);
    },
  );
});

/**
 * A CSV file has no default currency of its own: the app takes the first
 * group's. A stored bad code there must not make her own export unloadable.
 */
const ownExport = configureTest({ signedIn: true });

ownExport.describe("Import limits — equivalence partitioning", () => {
  ownExport(
    "Her own CSV loads when the first group holds a stored bad currency",
    async ({ actor, page, request, sessionToken }, testInfo) => {
      const token = tokenOf(sessionToken);
      await seedStored(request, token, "data", [
        { name: "Kunze", price: 5, currency: "zł", dates: [] },
      ]);
      await seedStored(request, token, "settings", { defaultCurrency: "UAH" });
      await page.reload();
      await expect(page.getByTestId("group-card-name")).toHaveCount(1);
      const file = testInfo.outputPath("own.csv");

      const asked = await importFile(
        page,
        file,
        `${HEADER}\r\n"Kunze","5","zł","","",""\r\n"Fine","5","UAH","","",""`,
        () => actor.attemptsTo(importCsv(file)),
      );

      expect(asked[0]).toContain("Replace everything");
      await expect
        .poll(async () =>
          (await serverGroups(request, token)).map((group) => group.name),
        )
        .toEqual(["Kunze", "Fine"]);
      await expect(page.locator("#syncIndicator")).toContainText("Saved");
      expect((await readServer(request, token)).settings?.body).toEqual({
        defaultCurrency: "UAH",
      });
    },
  );
});
