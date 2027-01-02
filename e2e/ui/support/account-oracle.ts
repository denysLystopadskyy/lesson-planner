import { expect, type APIRequestContext, type Page } from "@playwright/test";
import { PlacesBar } from "../pages/places-bar";
import { serverGroupNames } from "./server-state";

/**
 * The oracle for "nothing changed" in remote mode.
 *
 * A spec that says a refused, dismissed or undone action left her groups alone
 * has no event to wait for: a save is debounced, so a read of the server right
 * after the action passes whatever the app did with the edit. And `localStorage`
 * is always empty in remote mode, so a check of it passes with nothing tested.
 *
 * So the check has two halves, and the first is the one that counts:
 *
 * 1. **The screen.** The app saves what it holds, so the page Groups that
 *    still shows the same groups means nothing different can be on its way to
 *    the server. The rows are sorted for display, so both sides are compared
 *    sorted.
 * 2. **The server.** The account still holds the seeded groups, in stored
 *    (insertion) order.
 */
export const expectAccountKeeps = async (
  page: Page,
  request: APIRequestContext,
  token: string,
  names: string[],
): Promise<void> => {
  await new PlacesBar(page).openGroups();
  await expect
    .poll(async () =>
      (await page.getByTestId("group-card-name").allTextContents()).sort(),
    )
    .toEqual([...names].sort());
  expect(await serverGroupNames(request, token)).toEqual(names);
};
