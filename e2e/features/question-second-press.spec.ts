import type { Locator, Page } from "@playwright/test";
import { configureTest, expect } from "../ui/fixtures/test";
import { FIXED_NOW } from "../ui/support/clock";
import { plannerState } from "../ui/support/planner-state";
import { serverGroupNames, tokenOf } from "../ui/support/server-state";
import { buildGroup } from "../ui/support/test-data";
import { AccountPage } from "../ui/pages/account-page";
import { PlacesBar } from "../ui/pages/places-bar";
import { PlannerPage } from "../ui/pages/planner-page";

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

/** Where the page ends for a finger: at the bar, or at the end of the screen. */
const footOf = async (page: Page) => {
  const height = page.viewportSize()?.height ?? 0;
  const bar = await boxOf(new PlacesBar(page).calendarButton);
  return bar.y > height / 2 ? bar.y : height;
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
  // What lies under the bar of the three places cannot be pressed (10.3), so
  // the button is brought to the answer, but not under the bar.
  const foot = await footOf(page);
  await page.evaluate(
    (by) => {
      window.scrollBy({ top: by, behavior: "instant" });
    },
    before.y - Math.min(answer.y, foot - before.height),
  );
  const button = await boxOf(opener);

  const left = Math.max(button.x, answer.x);
  const right = Math.min(button.x + button.width, answer.x + answer.width);
  const top = Math.max(button.y, answer.y);
  const bottom = Math.min(
    button.y + button.height,
    answer.y + answer.height,
    foot,
  );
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

/** A finger or the mouse, pressed and released at a point of the window. */
type Pointer = { down: () => Promise<void>; up: () => Promise<void> };

const mouseAt = (page: Page, at: { x: number; y: number }): Pointer => ({
  down: async () => {
    await page.mouse.move(at.x, at.y);
    await page.mouse.down();
  },
  up: () => page.mouse.up(),
});

const touchOf = async (page: Page) => {
  const browser = await page.context().newCDPSession(page);
  await browser.send("Emulation.setTouchEmulationEnabled", { enabled: true });
  return (type: "touchStart" | "touchEnd" | "touchCancel", at?: object) =>
    browser.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: at === undefined ? [] : [at as { x: number; y: number }],
    });
};

const fingerAt = async (
  page: Page,
  at: { x: number; y: number },
): Promise<Pointer> => {
  const touch = await touchOf(page);
  return {
    down: async () => {
      await touch("touchStart", at);
    },
    up: async () => {
      await touch("touchEnd");
    },
  };
};

/**
 * The second press begins too early, and its release comes after the time. It
 * starts the time again, so a press that is held longer than that was an
 * answer when it ended (fix round 2).
 */
for (const name of ["Clear All Data", "Sign out"]) {
  const question = QUESTIONS[name];
  const size = question?.sizes[0];
  if (question === undefined || size === undefined) {
    throw new Error("the question is not listed");
  }
  teacher.describe(
    `10.2 C22 a long second press on “${name}” — boundary value analysis`,
    () => {
      for (const [kind, startsAt] of [
        ["mouse", 300],
        ["finger", 100],
      ] as const) {
        for (const held of [100, 499, 500, 700, 900, 1200]) {
          teacher(
            `The ${kind}, pressed ${String(startsAt)} ms after the question and held ${String(held)} ms, answers nothing; the next press does`,
            async ({ page, request, sessionToken }) => {
              await page.setViewportSize(size);
              await openAccount(page);
              const at = await pointOnBoth(page, question);
              const pointer =
                kind === "mouse" ? mouseAt(page, at) : await fingerAt(page, at);
              await page.mouse.click(at.x, at.y);
              const yes = question
                .dialog(page)
                .getByRole("button", { name: question.yes, exact: true });
              await expect(yes).toBeVisible();

              await page.clock.runFor(startsAt);
              await pointer.down();
              await page.clock.runFor(held);
              await pointer.up();

              await page.clock.runFor(5_000);
              await expect(yes).toBeEnabled();
              await expect(question.done(page)).toHaveCount(0);
              expect(
                await serverGroupNames(request, tokenOf(sessionToken)),
              ).toEqual(GROUPS);

              // It was that one press: a later one is hers.
              await pointer.down();
              await pointer.up();
              await page.clock.resume();
              await expect(question.done(page)).toBeVisible();
            },
          );
        }
      }
    },
  );
}

/**
 * A browser gives the focus to the button under a `mousedown`. So an early
 * press that the question ignored still moved the focus from the safe answer to
 * "Yes, clear all data", and the next Enter deleted everything (fix round 2).
 * After a touch the browser sends its `mousedown` when the finger leaves.
 */
const SAFE: Record<
  string,
  { answer: string; afterEnter: (page: Page) => Promise<void> }
> = {
  "Clear All Data": {
    answer: "Save a backup first",
    afterEnter: (page) =>
      expect(page.getByText("Backup saved in your downloads")).toBeVisible(),
  },
  "Sign out": {
    answer: "Stay signed in",
    afterEnter: (page) =>
      expect(page.locator("#signOutQuestion")).toHaveCount(0),
  },
};

for (const [name, safe] of Object.entries(SAFE)) {
  const question = QUESTIONS[name];
  if (question === undefined) throw new Error("the question is not listed");
  teacher.describe(
    `10.2 C22 a second press on “${name}”, then Enter — decision table testing`,
    () => {
      for (const size of [
        { width: 375, height: 667 },
        { width: 1280, height: 720 },
      ]) {
        for (const [kind, held] of [
          ["double click", 0],
          ["double tap", 0],
          ["tap and a long touch", 700],
        ] as const) {
          teacher(
            `${String(size.width)} × ${String(size.height)}, ${kind}: the safe answer keeps the focus, and Enter gives it`,
            async ({ page, request, sessionToken }) => {
              await page.setViewportSize(size);
              await openAccount(page);
              // On a laptop "Yes, clear all data" does not reach its button:
              // the second click lands beside the answers, and took the focus
              // from the safe one.
              const button = question.opener(page);
              let at = { x: 0, y: 0 };
              if (name === "Clear All Data" && size.width === 1280) {
                await button.scrollIntoViewIfNeeded();
                const box = await boxOf(button);
                at = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
              } else {
                at = await pointOnBoth(page, question);
              }
              const pointer =
                kind === "double click"
                  ? mouseAt(page, at)
                  : await fingerAt(page, at);
              const answer = question
                .dialog(page)
                .getByRole("button", { name: safe.answer });

              await pointer.down();
              await pointer.up();
              await expect(answer).toBeFocused();
              await page.clock.runFor(150);
              await pointer.down();
              await page.clock.runFor(held);
              await pointer.up();
              await page.clock.runFor(WAIT_MS);
              await expect(question.dialog(page)).not.toHaveAttribute(
                "data-too-early",
              );

              await expect(answer).toBeFocused();
              await page.keyboard.press("Enter");
              await safe.afterEnter(page);
              await page.clock.runFor(5_000);
              await expect(question.done(page)).toHaveCount(0);
              expect(
                await serverGroupNames(request, tokenOf(sessionToken)),
              ).toEqual(GROUPS);
            },
          );
        }

        teacher(
          `${String(size.width)} × ${String(size.height)}: after the half second a press on the other answer has the focus and works at once`,
          async ({ page }) => {
            await page.setViewportSize(size);
            await openAccount(page);
            await question.opener(page).click();
            await page.clock.runFor(WAIT_MS);
            await expect(question.dialog(page)).not.toHaveAttribute(
              "data-too-early",
            );
            const yes = question
              .dialog(page)
              .getByRole("button", { name: question.yes, exact: true });

            await yes.hover();
            await page.mouse.down();
            await expect(yes).toBeFocused();
            await page.mouse.up();
            await page.clock.resume();
            await expect(question.done(page)).toBeVisible();
          },
        );
      }
    },
  );
}

teacher.describe(
  "10.2 C22 more presses, the keyboard, and the other ways out — state transition testing",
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

    const backupSaved = (page: Page) =>
      clear.dialog(page).getByText("Backup saved in your downloads");

    teacher(
      "Enter does nothing in the first half second, and after it Enter is an answer",
      async ({ page }) => {
        await openAccount(page);
        await clear.opener(page).click();
        const safe = clear
          .dialog(page)
          .getByRole("button", { name: "Save a backup first" });
        await expect(safe).toBeFocused();

        await page.clock.runFor(WAIT_MS - 1);
        await page.keyboard.press("Enter");
        await page.clock.runFor(1);
        await expect(clear.dialog(page)).not.toHaveAttribute("data-too-early");
        await expect(backupSaved(page)).toHaveCount(0);

        await page.keyboard.press("Enter");
        await expect(backupSaved(page)).toBeVisible();
      },
    );

    // An early press can end without a click: the finger slides away, or the
    // phone takes the touch. Nothing that she does later may pay for it.
    for (const [later, act] of [
      [
        "one Enter",
        async (page: Page) => {
          await page.keyboard.press("Enter");
        },
      ],
      [
        "one press",
        async (page: Page) => {
          await clear
            .dialog(page)
            .getByRole("button", { name: "Save a backup first" })
            .click();
        },
      ],
    ] as const) {
      teacher(
        `An early touch that ends without a click does not swallow ${later} later`,
        async ({ page }) => {
          await page.setViewportSize({ width: 375, height: 667 });
          await openAccount(page);
          const at = await pointOnBoth(page, clear);
          const touch = await touchOf(page);
          await page.mouse.click(at.x, at.y);
          await expect(clear.dialog(page)).toBeVisible();

          await page.clock.runFor(100);
          await touch("touchStart", at);
          await touch("touchCancel");
          await page.clock.runFor(WAIT_MS);
          await expect(clear.dialog(page)).not.toHaveAttribute(
            "data-too-early",
          );

          await act(page);
          await expect(backupSaved(page)).toBeVisible();
        },
      );
    }

    teacher("Escape is safe, so it works at once", async ({ page }) => {
      await openAccount(page);
      await clear.opener(page).click();
      await expect(clear.dialog(page)).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(clear.dialog(page)).toHaveCount(0);
    });
  },
);

/**
 * Batch 10.3: until then the browser's own box asked this. **Delete Group** is
 * the last control of its page, so on no screen does it lie under the answer,
 * and the press is given on the answer itself.
 */
teacher.describe(
  "10.3 C16 an early press on “Delete group” — boundary value analysis",
  () => {
    teacher(
      `${String(WAIT_MS - 1)} ms after the question it answers nothing, and a later press does`,
      async ({ page, request, sessionToken }) => {
        const planner = new PlannerPage(page);
        await page.setViewportSize({ width: 375, height: 667 });
        await planner.openGroup("Monday Beginners");
        await page.clock.pauseAt(new Date(FIXED_NOW.getTime() + 60_000));
        await page.locator("#deleteGroupBtn").click();
        const dialog = page.locator("#deleteGroupQuestion");
        const yes = await boxOf(
          dialog.getByRole("button", { name: "Delete group", exact: true }),
        );
        const press = () =>
          page.mouse.click(yes.x + yes.width / 2, yes.y + yes.height / 2);

        await page.clock.runFor(WAIT_MS - 1);
        await press();
        await page.clock.runFor(5_000);
        await expect(dialog).toBeVisible();
        expect(await serverGroupNames(request, tokenOf(sessionToken))).toEqual(
          GROUPS,
        );

        await press();
        await page.clock.resume();
        await expect(dialog).toHaveCount(0);
        await expect
          .poll(() => serverGroupNames(request, tokenOf(sessionToken)))
          .toEqual(["Wednesday Advanced"]);
      },
    );
  },
);
