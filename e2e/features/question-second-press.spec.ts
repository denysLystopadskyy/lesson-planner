import type { Locator, Page } from "@playwright/test";
import { configureTest, expect } from "../ui/fixtures/test";
import { FIXED_NOW } from "../ui/support/clock";
import { plannerState } from "../ui/support/planner-state";
import { serverGroupNames, tokenOf } from "../ui/support/server-state";
import { buildGroup } from "../ui/support/test-data";
import { AccountPage } from "../ui/pages/account-page";

/**
 * A second press that she did not mean for the question — plan batch 10.2,
 * test condition C22 (docs/plan/p10-02-account.md, "Fix round 1").
 *
 * A question opens over the page, and one of its answers can lie right over the
 * button that she pressed. Before the guard, a double tap on **Clear All Data**
 * deleted everything before she could read the question.
 *
 * **The browser's clock stands still here**, and the spec moves it. So a press
 * comes exactly 499 or 500 milliseconds after the question, on any machine, and
 * nothing waits for real time (testing.md §2.5).
 */

const WAIT_MS = 500;
const GROUPS = ["Monday Beginners", "Wednesday Advanced"];

const teacher = configureTest({
  serverState: plannerState({
    groups: GROUPS.map((name) =>
      buildGroup({ name, price: 250, currency: "UAH", dates: ["2026-06-15"] }),
    ),
    defaultCurrency: "UAH",
  }),
});

type Question = {
  /** The button of Account that asks it. */
  opener: (page: Page) => Locator;
  /** The answer that she must not give by accident. */
  yes: string;
  dialog: (page: Page) => Locator;
  /** What only that answer does. */
  done: (page: Page) => Locator;
  sizes: { width: number; height: number }[];
};

const QUESTIONS: Record<string, Question> = {
  "Clear All Data": {
    opener: (page) => page.locator("#clearDataBtn"),
    yes: "Yes, clear all data",
    dialog: (page) => page.locator("#clearDataQuestion"),
    done: (page) => page.getByText("All groups and lessons are deleted."),
    sizes: [
      { width: 375, height: 667 },
      { width: 320, height: 568 },
    ],
  },
  "Sign out": {
    opener: (page) => new AccountPage(page).signOutButton,
    yes: "Sign out",
    dialog: (page) => page.locator("#signOutQuestion"),
    done: (page) => page.getByTestId("sign-in-screen"),
    sizes: [
      { width: 375, height: 812 },
      { width: 1280, height: 720 },
    ],
  },
  "Delete my account and data": {
    opener: (page) =>
      page.getByRole("button", {
        name: "Delete my account and data",
        exact: true,
      }),
    yes: "Yes, delete my account and data",
    dialog: (page) => page.locator("#eraseAccountModal"),
    done: (page) =>
      page.getByRole("heading", { name: "Your account and data are deleted" }),
    sizes: [{ width: 375, height: 667 }],
  },
};

const boxOf = async (locator: Locator) => {
  const box = await locator.boundingBox();
  if (box === null) throw new Error("the button is not on the screen");
  return box;
};

/**
 * Scrolls until the button that asks lies under the dangerous answer, as far
 * as the page allows, and returns a point that is on both.
 */
const pointOnBoth = async (page: Page, question: Question) => {
  const opener = question.opener(page);
  const dialog = question.dialog(page);
  await opener.click();
  const answer = await boxOf(
    dialog.getByRole("button", { name: question.yes, exact: true }),
  );
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);

  const before = await boxOf(opener);
  await page.evaluate((by) => {
    window.scrollBy({ top: by, behavior: "instant" });
  }, before.y - answer.y);
  const button = await boxOf(opener);

  const left = Math.max(button.x, answer.x);
  const right = Math.min(button.x + button.width, answer.x + answer.width);
  const top = Math.max(button.y, answer.y);
  const bottom = Math.min(button.y + button.height, answer.y + answer.height);
  // Without an overlap the second press would prove nothing.
  expect(right - left).toBeGreaterThan(4);
  expect(bottom - top).toBeGreaterThan(4);
  return { x: (left + right) / 2, y: (top + bottom) / 2 };
};

/** Account is open, and time stands still. */
const openAccount = async (page: Page) => {
  await new AccountPage(page).open();
  await page.clock.pauseAt(new Date(FIXED_NOW.getTime() + 60_000));
};

for (const [name, question] of Object.entries(QUESTIONS)) {
  teacher.describe(
    `10.2 C22 a second press on “${name}” — boundary value analysis`,
    () => {
      for (const size of question.sizes) {
        for (const delay of [80, 150, 250, 350, WAIT_MS - 1]) {
          teacher(
            `${String(size.width)} × ${String(size.height)}: ${String(delay)} ms later it answers nothing`,
            async ({ page, request, sessionToken }) => {
              await page.setViewportSize(size);
              await openAccount(page);
              const { x, y } = await pointOnBoth(page, question);

              await page.mouse.click(x, y);
              await expect(question.dialog(page)).toBeVisible();
              await page.clock.runFor(delay);
              await page.mouse.click(x, y);

              // Time for a save to leave, if there were one.
              await page.clock.runFor(5_000);
              // Still asking: an erasure on its way disables the answer.
              await expect(
                question
                  .dialog(page)
                  .getByRole("button", { name: question.yes, exact: true }),
              ).toBeEnabled();
              await expect(question.done(page)).toHaveCount(0);
              expect(
                await serverGroupNames(request, tokenOf(sessionToken)),
              ).toEqual(GROUPS);
            },
          );
        }
      }

      teacher(
        `${String(WAIT_MS)} ms later it is an answer`,
        async ({ page }) => {
          const [size] = question.sizes;
          if (size === undefined) throw new Error("a question needs a size");
          await page.setViewportSize(size);
          await openAccount(page);
          const { x, y } = await pointOnBoth(page, question);

          await page.mouse.click(x, y);
          await expect(question.dialog(page)).toBeVisible();
          await page.clock.runFor(WAIT_MS);
          // The clock still stands, so this is the page catching up, not time.
          await expect(question.dialog(page)).not.toHaveAttribute(
            "data-too-early",
          );
          await page.mouse.click(x, y);
          await page.clock.resume();

          await expect(question.done(page)).toBeVisible();
        },
      );
    },
  );
}

teacher.describe(
  "10.2 C22 more presses, and the other ways out — state transition testing",
  () => {
    const clear = QUESTIONS["Clear All Data"];
    if (clear === undefined) throw new Error("the question is not listed");

    teacher(
      "A third press 300 ms after the second answers nothing either",
      async ({ page, request, sessionToken }) => {
        await page.setViewportSize({ width: 375, height: 667 });
        await openAccount(page);
        const { x, y } = await pointOnBoth(page, clear);

        await page.mouse.click(x, y);
        for (const delay of [300, 300]) {
          await expect(clear.dialog(page)).toBeVisible();
          await page.clock.runFor(delay);
          await page.mouse.click(x, y);
        }

        await page.clock.runFor(5_000);
        await expect(clear.dialog(page)).toBeVisible();
        expect(await serverGroupNames(request, tokenOf(sessionToken))).toEqual(
          GROUPS,
        );
      },
    );

    teacher(
      "A press that begins before the time and ends after it answers nothing",
      async ({ page }) => {
        await page.setViewportSize({ width: 375, height: 667 });
        await openAccount(page);
        const { x, y } = await pointOnBoth(page, clear);

        await page.mouse.click(x, y);
        await expect(clear.dialog(page)).toBeVisible();
        await page.clock.runFor(WAIT_MS - 50);
        await page.mouse.down();
        await page.clock.runFor(100);
        await page.mouse.up();

        await expect(clear.dialog(page)).toBeVisible();
      },
    );

    teacher(
      "A second press beside the question does not close it before she sees it",
      async ({ page }) => {
        await openAccount(page);
        await clear.opener(page).click();
        await expect(clear.dialog(page)).toBeVisible();

        await page.clock.runFor(WAIT_MS - 1);
        await page.mouse.click(5, 5);
        await expect(clear.dialog(page)).toBeVisible();

        await page.clock.runFor(WAIT_MS);
        await page.mouse.click(5, 5);
        await expect(clear.dialog(page)).toHaveCount(0);
      },
    );

    teacher("Escape is safe, so it works at once", async ({ page }) => {
      await openAccount(page);
      await clear.opener(page).click();
      await expect(clear.dialog(page)).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(clear.dialog(page)).toHaveCount(0);
    });
  },
);
