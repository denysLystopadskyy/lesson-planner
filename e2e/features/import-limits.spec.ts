import { promises as fs } from "fs";
import type { Page } from "@playwright/test";
import { configureTest, expect } from "../ui/fixtures/test";
import { plannerState } from "../ui/support/planner-state";
import { buildGroup } from "../ui/support/test-data";
import { backToPlanner } from "../ui/screenplay/tasks/account-tasks";
import { chooseBackup, chooseCsv } from "../ui/screenplay/tasks/csv-tasks";
import { expectAccountKeeps } from "../ui/support/account-oracle";
import { tokenOf } from "../ui/support/server-state";

/**
 * An import with a value that breaks a limit (batch 8.2).
 *
 * ISTQB technique: equivalence partitioning on the file — a CSV file with a new
 * break, and a backup file with a new break. (A file that holds only values
 * already in the planner went in batch 8.6b: see the note at the end.)
 */

const HEADER = "Name,Default Price,Currency,Month,Month Price,Dates";

const existing = () =>
  plannerState({
    groups: [buildGroup({ name: "KeepMe", price: 10, currency: "UAH" })],
  });

/** Writes a file, chooses it, and gives the words of the refusal. */
const refusalOf = async (
  page: Page,
  filePath: string,
  content: string,
  choose: () => Promise<unknown>,
): Promise<string> => {
  await fs.writeFile(filePath, content, "utf-8");
  const told = page.waitForEvent("dialog");
  const chosen = choose();
  const alert = await told;
  const words = alert.message();
  await alert.accept();
  await chosen;
  return words;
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
  const csv = configureTest({ serverState: existing() });

  csv.describe("Import limits — equivalence partitioning", () => {
    csv(
      `A CSV file with ${label} is refused whole`,
      async ({ actor, page, request, sessionToken }, testInfo) => {
        const file = testInfo.outputPath("limits.csv");
        const refusal = await refusalOf(
          page,
          file,
          `${HEADER}\r\n"Fine","5","UAH","","",""\r\n${row}`,
          () => actor.attemptsTo(chooseCsv(file)),
        );

        expect(refusal).toContain(message);
        await actor.attemptsTo(backToPlanner());
        await expectAccountKeeps(page, request, tokenOf(sessionToken), [
          "KeepMe",
        ]);
      },
    );
  });
}

const backup = configureTest({ serverState: existing() });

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
      const refusal = await refusalOf(page, file, content, () =>
        actor.attemptsTo(chooseBackup(file)),
      );

      // Since batch 8.6b a version 1 file is converted as the move converts
      // the old document, and that conversion names the refused value.
      expect(refusal).toContain(
        'In group 1 ("Kunze"), the price 1000000.01 is not allowed.',
      );
      expect(refusal).toContain("Nothing has been changed.");
      await actor.attemptsTo(backToPlanner());
      await expectAccountKeeps(page, request, tokenOf(sessionToken), [
        "KeepMe",
      ]);
    },
  );
});

/*
 * Batch 8.6b removed two cases of batch 8.2 here: "A file that holds only the
 * stored value is loaded" and "Her own CSV loads when the first group holds a
 * stored bad currency". Both started from an account that already holds a
 * value that breaks a limit. The move refuses such a value
 * (`stored-limit-values.spec.ts`), so after the switch no planner holds one,
 * and a file with it is refused like any other new break. The 8.6b page
 * lists the titles.
 */
