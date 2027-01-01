import type { Page } from "@playwright/test";

type Hidden = Window & { shownState: string };

/**
 * She left the tab, and comes back after more than a minute: the app then asks
 * the server for the planner again (batch 8.6b). `meanwhile` is what another
 * device does while the tab is hidden.
 */
export const comeBackAfterAMinute = async (
  page: Page,
  meanwhile: () => Promise<unknown>,
): Promise<void> => {
  await page.evaluate(() => {
    const state = window as unknown as Hidden;
    state.shownState = "hidden";
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => state.shownState,
    });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await meanwhile();
  await page.evaluate(() => {
    const now = Date.now.bind(Date);
    Date.now = () => now() + 61_000;
    (window as unknown as Hidden).shownState = "visible";
    document.dispatchEvent(new Event("visibilitychange"));
  });
};
