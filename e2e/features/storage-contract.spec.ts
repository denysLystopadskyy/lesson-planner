import { configureTest, expect } from "../ui/fixtures/test";
import { APP_STORAGE_PREFIX } from "../ui/support/environment";
import {
  readStorageFixture,
  storageStateFromFixture,
} from "../ui/support/storage-fixtures";

/**
 * The storage contract in the browser (storage-data-contract.md).
 *
 * Until batch 7.5 this file checked what the planner kept in this browser:
 * what it read from the three keys, what it wrote back, and what it did with
 * broken data. That planner is gone (issue #104, option B). The app now reads
 * and writes no planner key at all; `sign-in-screen.spec.ts` C5 checks that an
 * old copy is left byte for byte, and the shape checks of the account's
 * documents are unit tests (`app/src/storage.test.ts`,
 * `api/validation-parity.test.ts`). The tests that went are listed on the
 * batch 7.5 page with their reasons. What stays is the empty case.
 */

/**
 * The origin the seeded storage state is attached to. It must match the origin
 * the app is served from, or the browser hands the app an empty localStorage.
 */
const BASE_URL = process.env.PW_BASE_URL ?? "http://localhost:4173";

const emptyPlanner = configureTest({
  signedIn: false,
  storageOverride: storageStateFromFixture(
    BASE_URL,
    readStorageFixture("empty"),
    APP_STORAGE_PREFIX,
  ),
});

emptyPlanner.describe("Storage contract", () => {
  emptyPlanner(
    "Shows the sign-in screen when nothing is stored, and writes nothing",
    async ({ page }) => {
      // Signed out is the sign-in screen (batch 6.3; since batch 7.5 whatever
      // this browser holds), and not an empty planner.
      await expect(page.getByTestId("sign-in-screen")).toBeVisible();
      // Showing it must not write a key: nothing was stored, nothing is.
      const keys = await page.evaluate(() => Object.keys(localStorage));
      expect(keys).toEqual([]);
    },
  );
});
