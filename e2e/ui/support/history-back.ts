import type { Page } from "@playwright/test";

/**
 * The browser's Back is done in a later task (DEF-068). In Chromium it lands
 * about 1 ms after `history.back()`, which is too short to hit. This makes
 * every later `history.back()` of the page start `ms` milliseconds late.
 *
 * It delays the call, not the traversal: a Back of her own (`page.goBack()`)
 * made in that time lands before the delayed one starts, which is the reverse
 * of the real order. A test that mixes the two may only assert what holds in
 * both orders.
 */
export const slowHistoryBack = async (page: Page, ms = 300) => {
  await page.evaluate((delay) => {
    const back = window.history.back.bind(window.history);
    window.history.back = () => {
      setTimeout(back, delay);
    };
  }, ms);
};

/**
 * Waits `ms`, to show that something did *not* happen: no event marks that.
 * The save loop sends an edit after a wait of one second, and a slowed Back
 * starts 300 ms late, so the caller waits longer. A rule of ESLint forbids a
 * fixed wait; this is the one place where a test is about an absence.
 */
export const quietFor = async (page: Page, ms: number) => {
  // eslint-disable-next-line playwright/no-wait-for-timeout
  await page.waitForTimeout(ms);
};

/**
 * Takes the Navigation API away, as in a browser without it (Firefox 146
 * has none: a probe, 2026-12-22). Done for this document and for every
 * later load of the page, so a reload keeps it away.
 */
export const withoutNavigationApi = async (page: Page) => {
  const remove = () => {
    const holders: object[] = [Window.prototype, window];
    for (const holder of holders) {
      Reflect.deleteProperty(holder, "navigation");
    }
  };
  await page.addInitScript(remove);
  await page.evaluate(remove);
  if (await page.evaluate(() => "navigation" in window)) {
    throw new Error("the Navigation API is still there");
  }
};
