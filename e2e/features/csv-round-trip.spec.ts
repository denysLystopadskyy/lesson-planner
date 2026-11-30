import { configureTest, expect } from "../ui/fixtures/test";
import { plannerState } from "../ui/support/planner-state";
import { buildGroup } from "../ui/support/test-data";
import { exportCsv, importCsv } from "../ui/screenplay/tasks/csv-tasks";
import { storedGroups, storedTemplate } from "../ui/support/planner-storage";

/**
 * The round trip: export, wipe, import, compare.
 *
 * This is the promise the CSV feature makes — that it is a backup. The test
 * checks the promise for the part of the data CSV carries, and says plainly
 * which part it does not.
 */

const roundTripState = () =>
  plannerState({
    groups: [
      buildGroup({
        name: "Група, «А»",
        price: 250,
        currency: "UAH",
        monthlyOverrides: {
          "2026-07": { price: 250, dates: ["2026-07-06", "2026-07-13"] },
          "2026-08": { price: 300, dates: ["2026-08-03"] },
        },
      }),
      buildGroup({ name: "Second", price: 90, currency: "PLN" }),
    ],
    template: "Привіт {{month}} {{lessons}} {{total}}",
  });

/**
 * Wipes what the app stores and reloads, leaving one placeholder group.
 *
 * These specs are about the local planner and the CSV file. A browser holding
 * nothing now shows the sign-in screen (batch 6.3), so "empty" here is one
 * throw-away group that the import then replaces. It carries no template,
 * which is what the second spec asserts about the result.
 */
const wipeLeavingPlaceholder = async (
  page: import("@playwright/test").Page,
  prefix: string,
): Promise<void> => {
  await page.evaluate((key) => {
    localStorage.clear();
    localStorage.setItem(
      key,
      JSON.stringify([{ name: "Placeholder", price: 1, dates: [] }]),
    );
  }, `${prefix}groupLessonPlannerData`);
  await page.reload();
};

const roundTrip = configureTest({ plannerState: roundTripState() });

roundTrip.describe("CSV round trip", () => {
  roundTrip(
    "Groups, months, prices and dates survive export and re-import",
    async ({ actor, page, storagePrefix }, testInfo) => {
      const before = await storedGroups(page, storagePrefix);

      // Export
      const file = testInfo.outputPath("backup.csv");
      const [download] = await Promise.all([
        page.waitForEvent("download"),
        actor.attemptsTo(exportCsv()),
      ]);
      await download.saveAs(file);

      // Wipe everything the app stores, then reload with one placeholder group
      await wipeLeavingPlaceholder(page, storagePrefix);
      expect(await storedGroups(page, storagePrefix)).toHaveLength(1);

      // Re-import the backup
      acceptImportConfirm(page);
      await actor.attemptsTo(importCsv(file));
      await expect
        .poll(async () => (await storedGroups(page, storagePrefix)).length)
        .toBe(before.length);

      // Group structure comes back identical, including the Cyrillic name, the
      // comma inside it, two separate months with different prices, and the
      // per-group currency.
      expect(await storedGroups(page, storagePrefix)).toEqual(before);
    },
  );
});

/**
 * Accepts the import confirmation added in batch 3.4b (DEF-004).
 *
 * A round trip is the case where replacing everything is exactly what the user
 * came for, so these specs say yes. The "no" branch — and the assertion that
 * declining keeps the data — lives in `csv-import-safety.spec.ts`.
 */
const acceptImportConfirm = (page: import("@playwright/test").Page): void => {
  page.on("dialog", (dialog) => {
    void dialog.accept();
  });
};

const templateLost = configureTest({ plannerState: roundTripState() });

templateLost.describe("CSV round trip", () => {
  templateLost(
    "The template does not survive the round trip, and nothing says so",
    async ({ actor, page, storagePrefix }, testInfo) => {
      const file = testInfo.outputPath("backup.csv");
      const [download] = await Promise.all([
        page.waitForEvent("download"),
        actor.attemptsTo(exportCsv()),
      ]);
      await download.saveAs(file);

      await wipeLeavingPlaceholder(page, storagePrefix);
      acceptImportConfirm(page);
      await actor.attemptsTo(importCsv(file));
      await expect
        .poll(async () => (await storedGroups(page, storagePrefix)).length)
        .toBe(2);

      // A CSV round trip does not carry the template, and since batch 3.3 that
      // is the decided split rather than DEF-005: the CSV moves groups into a
      // spreadsheet, and the JSON backup is what restores the app. Asserted so
      // the boundary between the two formats cannot drift by accident — see
      // `backup-round-trip.spec.ts` for the format that does carry it.
      const template = await storedTemplate(page, storagePrefix);
      expect(template).toBeNull();
    },
  );
});
