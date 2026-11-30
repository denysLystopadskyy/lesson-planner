import type { BrowserContextOptions, Page } from "@playwright/test";

/**
 * Which planner keys this origin's `localStorage` holds — plan batch 6.3.
 *
 * Shared by the specs that prove the move cleans up (`move-local-data`) and
 * that remote mode writes nothing (`remote-import`). A key counts as the
 * planner's when it starts with one of the four names, which also catches the
 * `.pre-import.*`, `.pre-v*.*` and `.corrupt.backup` copies.
 */
const PLANNER_KEYS = [
  "groupLessonPlannerData",
  "groupLessonPlannerSettings",
  "paymentTemplate",
  "groupLessonPlannerLastBackup",
];

export const plannerKeys = (page: Page, prefix = ""): Promise<string[]> =>
  page.evaluate(
    ({ names, prefix }) =>
      Object.keys(window.localStorage)
        .filter((key) =>
          names.some((name) => key.startsWith(`${prefix}${name}`)),
        )
        .sort(),
    { names: PLANNER_KEYS, prefix },
  );

/** Every key in `localStorage`, planner or not, with its raw value. */
export const allStoredItems = (page: Page): Promise<Record<string, string>> =>
  page.evaluate(() =>
    Object.fromEntries(
      Object.keys(window.localStorage).map((key) => [
        key,
        window.localStorage.getItem(key) ?? "",
      ]),
    ),
  );

/**
 * A browser profile holding exactly these raw entries, for a spec that needs a
 * shape `plannerState` cannot express: a copy the planner made, a foreign key,
 * or a stored value that needs a repair.
 */
export const profileWith = (
  baseURL: string,
  entries: Record<string, string>,
): BrowserContextOptions["storageState"] => ({
  cookies: [],
  origins: [
    {
      origin: baseURL,
      localStorage: Object.entries(entries).map(([name, value]) => ({
        name,
        value,
      })),
    },
  ],
});
