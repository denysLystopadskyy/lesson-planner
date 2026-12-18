import { configureTest, expect } from "../ui/fixtures/test";
import { plannerState } from "../ui/support/planner-state";
import { buildGroup } from "../ui/support/test-data";
import { exportCsv, importCsv } from "../ui/screenplay/tasks/csv-tasks";
import {
  replaceServer,
  serverGroups,
  serverTemplate,
  tokenOf,
} from "../ui/support/server-state";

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
 * Wipes her account and reloads, leaving one placeholder group.
 *
 * These specs are about the planner and the CSV file. "Empty" here is one
 * throw-away group that the import then replaces, as it was when the planner
 * lived in the browser. The wipe goes through the API and removes the template
 * too (not only the groups), which is what the second spec relies on.
 */
const wipeLeavingPlaceholder = async (
  page: import("@playwright/test").Page,
  request: import("@playwright/test").APIRequestContext,
  sessionToken: string | null,
): Promise<void> => {
  await replaceServer(
    request,
    tokenOf(sessionToken),
    plannerState({
      groups: [buildGroup({ name: "Placeholder", price: 1, currency: "UAH" })],
    }),
  );
  await page.reload();
};

const roundTrip = configureTest({
  signedIn: true,
  serverState: roundTripState(),
});

roundTrip.describe("CSV round trip", () => {
  roundTrip(
    "Groups, months, prices and dates survive export and re-import",
    async ({ actor, page, request, sessionToken }, testInfo) => {
      const token = tokenOf(sessionToken);
      const before = await serverGroups(request, token);

      // Export
      const file = testInfo.outputPath("backup.csv");
      const [download] = await Promise.all([
        page.waitForEvent("download"),
        actor.attemptsTo(exportCsv()),
      ]);
      await download.saveAs(file);

      // Wipe everything her account holds, then reload with one placeholder
      // group
      await wipeLeavingPlaceholder(page, request, sessionToken);
      await expect(page.getByTestId("group-card-name")).toHaveText([
        "Placeholder",
      ]);
      expect(await serverGroups(request, token)).toHaveLength(1);

      // Re-import the backup
      acceptImportConfirm(page);
      await actor.attemptsTo(importCsv(file));
      await expect
        .poll(async () => (await serverGroups(request, token)).length)
        .toBe(before.length);

      // Group structure comes back identical in her account, including the
      // Cyrillic name, the comma inside it, two separate months with different
      // prices, and the per-group currency.
      expect(await serverGroups(request, token)).toEqual(before);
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

const templateLost = configureTest({
  signedIn: true,
  serverState: roundTripState(),
});

templateLost.describe("CSV round trip", () => {
  templateLost(
    "The template does not survive the round trip, and nothing says so",
    async ({ actor, page, request, sessionToken }, testInfo) => {
      const token = tokenOf(sessionToken);
      // Given the account holds a template before the export
      expect(await serverTemplate(request, token)).not.toBeNull();
      const file = testInfo.outputPath("backup.csv");
      const [download] = await Promise.all([
        page.waitForEvent("download"),
        actor.attemptsTo(exportCsv()),
      ]);
      await download.saveAs(file);

      await wipeLeavingPlaceholder(page, request, sessionToken);
      acceptImportConfirm(page);
      await actor.attemptsTo(importCsv(file));
      await expect
        .poll(async () => (await serverGroups(request, token)).length)
        .toBe(2);

      // A CSV round trip does not carry the template, and since batch 3.3 that
      // is the decided split rather than DEF-005: the CSV moves groups into a
      // spreadsheet, and the JSON backup is what restores the app. Asserted so
      // the boundary between the two formats cannot drift by accident — see
      // `backup-round-trip.spec.ts` for the format that does carry it.
      expect(await serverTemplate(request, token)).toBeNull();
    },
  );
});
