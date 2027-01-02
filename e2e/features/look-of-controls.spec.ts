import type { Locator, Page } from "@playwright/test";
import { configureTest, expect } from "../ui/fixtures/test";
import { plannerState } from "../ui/support/planner-state";
import {
  giveDetails,
  giveUsualTimes,
  tokenOf,
} from "../ui/support/server-state";
import { buildGroup, buildTaughtGroup } from "../ui/support/test-data";
import { BrowseTheWeb } from "../ui/screenplay/abilities/browse-the-web";
import type { Actor, Task } from "../ui/screenplay/actor";
import {
  answerQuestion,
  openAccount,
  openTimeZoneDialog,
  saveDefaults,
  typeDefaults,
} from "../ui/screenplay/tasks/account-tasks";
import { askToClearAllData } from "../ui/screenplay/tasks/data-reset-tasks";
import { startGroupSetup } from "../ui/screenplay/tasks/group-setup-tasks";
import { openAddGroup, openGroup } from "../ui/screenplay/tasks/group-tasks";
import { chooseBackup } from "../ui/screenplay/tasks/csv-tasks";
import { openGroups } from "../ui/screenplay/tasks/place-tasks";
import { openPaymentMessageForMonth } from "../ui/screenplay/tasks/payment-tasks";
import { openScheduleEditor } from "../ui/screenplay/tasks/schedule-tasks";
import { openLessonTime } from "../ui/screenplay/tasks/week-tasks";

/**
 * The look of the shared controls — plan batch 10.1.
 *
 * The design system gives each control a size and a look in every state
 * (docs/superpowers/specs/2026-12-31-design-system.md). `visual-layout.spec.ts`
 * holds pictures; this file holds the rules that a picture cannot explain: 44
 * pixels on a phone, no sideways scrolling, no text under 13 pixels, the states
 * of a button and a field, and which font draws the letters.
 *
 * A colour is compared with the token of the page, never with a value written
 * here. The values themselves are in `contrast.test.ts`.
 */

const MONTH = "2026-06";
const GROUP = "Monday Beginners";

const planner = (template = "Lessons for {{month}}: {{total}}.") =>
  plannerState({
    groups: [
      buildGroup({
        name: GROUP,
        price: 250,
        currency: "UAH",
        monthlyOverrides: {
          [MONTH]: { price: 250, dates: ["2026-06-08", "2026-06-15"] },
        },
      }),
      buildGroup({ name: "Wednesday Advanced", price: 300, currency: "UAH" }),
    ],
    template,
  });

const PHONE = { width: 375, height: 812 };
const LAPTOP = { width: 1280, height: 720 };

const openEditForm = (): Task => async (actor) => {
  await actor.attemptsTo(openGroup(GROUP));
  await actor.abilityTo(BrowseTheWeb).groupPage.enterEditMode();
};

const openWholeSetup = (): Task => async (actor) => {
  // The setup with everything that it can show at once.
  const { groupPage } = actor.abilityTo(BrowseTheWeb);
  await actor.attemptsTo(startGroupSetup());
  await groupPage.addDayButton.click();
  await groupPage.changeLengthButton.click();
};

const openTextFromMessage = (): Task => async (actor) => {
  await actor.attemptsTo(openGroup(GROUP), openPaymentMessageForMonth(MONTH));
  await actor.abilityTo(BrowseTheWeb).reviewModal.editTextButton.click();
};

const SCREENS: [string, Task[]][] = [
  ["Calendar", []],
  ["Groups", [openGroups()]],
  ["The page of a group", [openGroup(GROUP)]],
  ["The form of a group", [openEditForm()]],
  ["The form of a new group", [openAddGroup()]],
  ["The setup of a group", [openWholeSetup()]],
  ["The lesson dates", [openGroup(GROUP), openScheduleEditor()]],
  ["The review dialog", [openGroup(GROUP), openPaymentMessageForMonth(MONTH)]],
  ["The time of a lesson", [openLessonTime(GROUP, "Mon 15 Jun")]],
  ["The account page", [openAccount()]],
  [
    "The account page with two refused fields",
    [
      openAccount(),
      typeDefaults({ price: "1,5", minutes: "4" }),
      saveDefaults(),
    ],
  ],
  ["A question of the account page", [askToClearAllData()]],
  ["The text, on the way from a message", [openTextFromMessage()]],
  ["The time zone dialog", [openAccount(), openTimeZoneDialog()]],
];

/** What breaks a rule of the system on the screen as it is now. */
const measure = (page: Page) =>
  page.evaluate(() => {
    // A question can open above a dialog: take the top one.
    const scope =
      [...document.querySelectorAll("dialog[open]")].at(-1) ?? document.body;
    const all = [scope, ...scope.querySelectorAll("*")].filter((element) => {
      const { width, height } = element.getBoundingClientRect();
      return width > 1 && height > 1;
    });
    const named = (element: Element): string =>
      (element.textContent.trim() || element.id).slice(0, 40);
    const controls = all.filter((element) =>
      element.matches("button, input, select, textarea"),
    );
    const boxes = controls;
    const inAToolbar = (element: Element): boolean =>
      element.closest("header") !== null ||
      element.closest('[aria-labelledby="week-heading"]') !== null ||
      // The line above the days in the calendar editor.
      element.parentElement?.querySelector("#monthSelect") != null;
    // The week list goes with the redesign, so its rows keep their height.
    const inTheWeekList = (element: Element): boolean =>
      element.closest('[data-testid="week-lesson"]') !== null;
    const under = (limit: number, elements: Element[]): string[] =>
      elements
        .map((element) => ({
          name: named(element),
          height: element.getBoundingClientRect().height,
        }))
        .filter(({ height }) => height < limit - 0.5)
        .map(({ name, height }) => `${name}: ${String(height)}`);
    return {
      sideways: [document.documentElement, ...all]
        .filter(
          (element) =>
            element === document.documentElement ||
            /auto|scroll/.test(getComputedStyle(element).overflowX),
        )
        .filter((element) => element.scrollWidth > element.clientWidth)
        .map(
          (element) =>
            `${element.tagName}: ${String(element.scrollWidth - element.clientWidth)}`,
        ),
      smallText: all
        .filter((element) =>
          [...element.childNodes].some(
            (node) =>
              node.nodeType === Node.TEXT_NODE &&
              (node.textContent ?? "").trim() !== "",
          ),
        )
        .filter(
          (element) => parseFloat(getComputedStyle(element).fontSize) < 13,
        )
        .map(named),
      // A control that is squeezed hides a part of its own text or value.
      cut: controls
        .filter(
          (element) =>
            !element.matches("textarea") &&
            element.scrollWidth > element.clientWidth + 1,
        )
        .map(named),
      controls: controls.length,
      // A header or a row that squeezes its buttons breaks their words.
      twoLines: boxes
        .filter(
          (element) =>
            element.matches("button:not(.link)") &&
            element.closest("header, [aria-labelledby='account-heading']") !==
              null,
        )
        .filter((element) => {
          // The words alone: a place has a sign above its word on a phone.
          const text = [...element.childNodes].filter(
            (node) => node.nodeType === Node.TEXT_NODE,
          );
          if (text[0] === undefined) return false;
          const words = document.createRange();
          words.setStartBefore(text[0]);
          words.setEndAfter(text[text.length - 1] ?? text[0]);
          const { lineHeight } = getComputedStyle(element);
          return (
            words.getBoundingClientRect().height > 1.5 * parseFloat(lineHeight)
          );
        })
        .map(named),
      under24: under(24, controls),
      under44: under(
        44,
        boxes.filter((element) => !inTheWeekList(element)),
      ),
      under44OutsideAToolbar: under(
        44,
        boxes.filter((element) => !inAToolbar(element)),
      ),
      under32: under(
        32,
        boxes.filter((element) => !inTheWeekList(element)),
      ),
    };
  });

const screens = configureTest({ serverState: planner() });

screens.describe("Sizes on every screen — checklist-based testing", () => {
  for (const [name, tasks] of SCREENS) {
    screens(name, async ({ actor, page, request, sessionToken }) => {
      // Given a group with a usual time, so that its lesson has a button
      await giveUsualTimes(request, tokenOf(sessionToken), GROUP, {
        "1": "17:00",
      });
      await page.reload();
      await expect(page.getByTestId("week-lesson")).toHaveCount(1);

      // When she opens the screen on a phone
      await page.setViewportSize(PHONE);
      await actor.attemptsTo(...tasks);

      // Then every control is easy to touch, and nothing goes sideways
      const phone = await measure(page);
      expect(phone.controls).toBeGreaterThan(0);
      expect(phone.sideways).toEqual([]);
      expect(phone.cut).toEqual([]);
      expect(phone.twoLines).toEqual([]);
      expect(phone.smallText).toEqual([]);
      expect(phone.under44).toEqual([]);
      expect(phone.under24).toEqual([]);

      // And on a laptop only the three toolbars are lower
      await page.setViewportSize(LAPTOP);
      const laptop = await measure(page);
      expect(laptop.sideways).toEqual([]);
      expect(laptop.cut).toEqual([]);
      expect(laptop.twoLines).toEqual([]);
      expect(laptop.smallText).toEqual([]);
      expect(laptop.under44OutsideAToolbar).toEqual([]);
      expect(laptop.under32).toEqual([]);
    });
  }
});

/**
 * Plan batch 10.3, C13. The owner approved these places with the demo on
 * 2027-01-01 (call 10): on a phone of 375 × 667 the first group stands at 206
 * pixels on Groups, and at 280 with the start card, and its **Copy message** is
 * above the bar, also under a message at the top of the page. Do not raise a limit
 * without the owner. It replaces the limits of batch 10.1 for the first group on
 * the main page, which the groups have left.
 */
const firstGroup = configureTest({ serverState: planner() });

/** A change that the server refuses, so that its message is on every page. */
const refuseASave: Task = async (actor) => {
  const { page } = actor.abilityTo(BrowseTheWeb);
  await page.route("**/api/planner/changes", (route) =>
    route.fulfill({
      status: 400,
      contentType: "application/json",
      body: JSON.stringify({ error: "price out of range" }),
    }),
  );
  await actor.attemptsTo(
    openAccount(),
    typeDefaults({ price: "310" }),
    saveDefaults(),
  );
  await expect(page.getByRole("alert")).toContainText("could not be saved");
};

const importAFile: Task = async (actor) => {
  const { page, accountPage, planner: screen } = actor.abilityTo(BrowseTheWeb);
  await actor.attemptsTo(openAccount());
  const saving = page.waitForEvent("download");
  await accountPage.saveBackupButton.click();
  await actor.attemptsTo(
    chooseBackup(await (await saving).path()),
    answerQuestion("Replace my planner"),
  );
  await expect(screen.undoImportButton).toBeVisible();
};

firstGroup.describe(
  "10.3 C13 the first group on a phone — boundary value analysis",
  () => {
    for (const [state, details, before, limit] of [
      ["as it is most of the time", true, null, 206],
      ["with the start card", false, null, 280],
      ["after an import", true, importAFile, 296],
      ["after a refused save", true, refuseASave, 380],
    ] as const) {
      firstGroup(
        `${state}, it is at ${String(limit)}, and its Copy message is in view without a scroll`,
        async ({ actor, page, request, sessionToken }) => {
          const { groupsPage, groupSetup, places } =
            actor.abilityTo(BrowseTheWeb);
          if (details) {
            for (const name of [GROUP, "Wednesday Advanced"]) {
              await giveDetails(request, tokenOf(sessionToken), name);
            }
          }
          await page.setViewportSize({ width: 375, height: 667 });
          await page.reload();
          if (before !== null) await actor.attemptsTo(before);
          await actor.attemptsTo(openGroups());
          await expect(groupSetup.card).toHaveCount(details ? 0 : 1);
          await page.evaluate(async () => {
            await document.fonts.ready;
          });

          const row = await groupsPage.row(GROUP).boundingBox();
          const copy = await groupsPage.copyButton(GROUP).boundingBox();
          const bar = await places.calendarButton.boundingBox();
          expect(await page.evaluate(() => window.scrollY)).toBe(0);
          expect(Math.round(row?.y ?? NaN)).toBeLessThanOrEqual(limit);
          expect((copy?.y ?? NaN) + (copy?.height ?? NaN)).toBeLessThanOrEqual(
            bar?.y ?? NaN,
          );
        },
      );
    }
  },
);

/**
 * Plan batch 10.3, C14: the three places. Under 640 pixels they are a bar at the
 * foot of the screen, and from there on they stand in the header.
 */
const places = configureTest({ serverState: planner() });

places.describe("10.3 C14 the three places — boundary value analysis", () => {
  for (const [width, isBar] of [
    [320, true],
    [375, true],
    [639, true],
    [640, false],
    [1280, false],
  ] as const) {
    places(
      `at ${String(width)} pixels they are ${isBar ? "a bar at the foot of the screen" : "in the header"}`,
      async ({ actor, page }) => {
        const { places: bar, planner: screen } = actor.abilityTo(BrowseTheWeb);
        await page.setViewportSize({ width, height: 667 });
        const boxes = await Promise.all(
          [bar.calendarButton, bar.groupsButton, bar.accountButton].map(
            (button) => button.boundingBox(),
          ),
        );
        const title = await screen.pageTitle.boundingBox();
        const middle = (box: typeof title) =>
          (box?.y ?? NaN) + (box?.height ?? NaN) / 2;
        for (const box of boxes) {
          expect(box?.y).toBeGreaterThanOrEqual(isBar ? 610 : 0);
          expect((box?.y ?? NaN) + (box?.height ?? NaN)).toBeLessThanOrEqual(
            isBar ? 667 : 73,
          );
          // In the header they are on the line of the title.
          if (!isBar) {
            expect(Math.abs(middle(box) - middle(title))).toBeLessThan(1);
          }
        }
        const [first, , last] = boxes;
        expect(last?.x).toBeGreaterThan((first?.x ?? NaN) + 100);
        // Three equal parts of the whole width, or Account at the right edge.
        expect((last?.x ?? NaN) + (last?.width ?? NaN)).toBeCloseTo(
          isBar ? width : width - 16,
          0,
        );
        // Nothing of the page is wider than the screen.
        expect(
          await page.evaluate(
            () =>
              document.documentElement.scrollWidth -
              document.documentElement.clientWidth,
          ),
        ).toBe(0);
      },
    );
  }

  /** Confirmation testing of DEF-083: a failed save moved the buttons. */
  places(
    "On a phone they keep their place while a change is saved, and when it fails",
    async ({ actor, page }) => {
      const { places: bar } = actor.abilityTo(BrowseTheWeb);
      await page.setViewportSize({ width: 375, height: 667 });
      const indicator = page.locator("#syncIndicator");
      await expect(indicator).toHaveText(/^Saved \d\d:\d\d$/);
      const where = () =>
        Promise.all(
          [bar.calendarButton, bar.groupsButton, bar.accountButton].map(
            (button) => button.boundingBox(),
          ),
        );
      const saved = await where();

      let fail = (): void => undefined;
      const held = new Promise<void>((resolve) => {
        fail = resolve;
      });
      await page.route("**/api/planner/changes", async (route) => {
        await held;
        await route.abort();
      });
      await actor.attemptsTo(
        openAccount(),
        typeDefaults({ price: "310" }),
        saveDefaults(),
      );
      await expect(indicator).toHaveText("Saving…");
      expect(await where()).toEqual(saved);
      fail();
      await expect(indicator).toHaveText(/^Not saved/);
      expect(await where()).toEqual(saved);
    },
  );
});

/**
 * Fix round 1 of plan batch 10.3: a tablet, or a narrow window of a laptop. The
 * sizes before it were up to 640 and from 1280, and between them a name broke
 * inside a word and the title of the app took two lines.
 */
const between = configureTest({
  serverState: plannerState({
    groups: ["Wednesday Conversation", GROUP, "Intermediate Preparation"].map(
      (name) =>
        buildTaughtGroup({
          name,
          price: 2500,
          currency: "UAH",
          dates: ["2026-06-15", "2026-06-16", "2026-06-17", "2026-06-18"],
        }),
    ),
  }),
});

/** The words inside `part` that stand on more than one line. */
const brokenWords = (part: Locator): Promise<string[]> =>
  part.evaluateAll((parts) =>
    parts.flatMap((element) => {
      const broken: string[] = [];
      const texts = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
      while (texts.nextNode() !== null) {
        const text = texts.currentNode;
        for (const word of (text.textContent ?? "").matchAll(/\S+/g)) {
          const range = document.createRange();
          range.setStart(text, word.index);
          range.setEnd(text, word.index + word[0].length);
          const lines = new Set(
            [...range.getClientRects()].map((box) => Math.round(box.top)),
          );
          if (lines.size > 1) broken.push(word[0]);
        }
      }
      return broken;
    }),
  );

between.describe(
  "10.3 C13 between a phone and a laptop — boundary value analysis",
  () => {
    for (const width of [640, 700, 768, 800, 863, 864]) {
      between(
        `rows: at ${String(width)} a name breaks only between words, and the amount fits its column`,
        async ({ actor, page, request, sessionToken }) => {
          const { groupsPage } = actor.abilityTo(BrowseTheWeb);
          // A row with Enter details, and rows without it.
          for (const name of [GROUP, "Intermediate Preparation"]) {
            await giveDetails(request, tokenOf(sessionToken), name);
          }
          await page.setViewportSize({ width, height: 1024 });
          await page.reload();
          await actor.attemptsTo(openGroups());
          await expect(
            groupsPage.enterDetailsButton("Wednesday Conversation"),
          ).toBeVisible();
          await expect(groupsPage.enterDetailsButton(GROUP)).toHaveCount(0);
          await page.evaluate(async () => {
            await document.fonts.ready;
          });

          expect(
            await brokenWords(groupsPage.rows.getByRole("button")),
          ).toEqual([]);
          const amounts = groupsPage.rows.getByText(/^UAH\s10,000\.00$/);
          await expect(amounts).toHaveCount(3);
          expect(
            await amounts.evaluateAll((all) =>
              all.map((amount) => {
                const range = document.createRange();
                range.selectNodeContents(amount);
                const text = range.getBoundingClientRect();
                const column = amount.getBoundingClientRect();
                return text.height < 30 && text.right <= column.right + 0.5;
              }),
            ),
          ).toEqual([true, true, true]);
          expect(
            await page.evaluate(
              () => document.documentElement.scrollWidth - window.innerWidth,
            ),
          ).toBeLessThanOrEqual(0);
        },
      );
    }

    between(
      "months: the columns of a month keep the gap of a laptop",
      async ({ actor, page }) => {
        const { monthlyOverrides } = actor.abilityTo(BrowseTheWeb);
        await actor.attemptsTo(openGroup(GROUP));
        const gaps: string[] = [];
        for (const width of [640, 768, 863, 864]) {
          await page.setViewportSize({ width, height: 1024 });
          // The amount ends where its column ends, and the last one begins at
          // the left edge of the button.
          gaps.push(
            await monthlyOverrides.copyButton("2026-06").evaluate((button) => {
              const row = button.closest("li");
              const sum = row?.querySelector("strong")?.parentElement;
              const gap =
                button.getBoundingClientRect().right -
                156 -
                (sum?.getBoundingClientRect().right ?? NaN);
              return String(Math.round(gap));
            }),
          );
        }
        expect(gaps).toEqual(["24", "24", "24", "24"]);
      },
    );

    for (const state of ["saved", "not saved"] as const) {
      between(
        `header: one line and 72 high from 640 on, when the planner is ${state}`,
        async ({ actor, page }) => {
          const { planner: screen } = actor.abilityTo(BrowseTheWeb);
          const indicator = page.locator("#syncIndicator");
          await expect(indicator).toHaveText(/^Saved \d\d:\d\d$/);
          if (state === "not saved") {
            await page.route("**/api/planner/changes", (route) =>
              route.abort(),
            );
            await actor.attemptsTo(
              openAccount(),
              typeDefaults({ price: "310" }),
              saveDefaults(),
            );
            await expect(indicator).toHaveText("Not saved — retrying");
          }
          await page.evaluate(async () => {
            await document.fonts.ready;
          });
          const sizes: string[] = [];
          for (const width of [640, 700, 719, 720, 768, 799, 800, 1024, 1280]) {
            await page.setViewportSize({ width, height: 1024 });
            const header = await page.locator("header").boundingBox();
            const title = await screen.pageTitle.boundingBox();
            const lines =
              (title?.height ?? NaN) < 45 ? "one line" : "two lines";
            const over = await page.evaluate(
              () => document.documentElement.scrollWidth - window.innerWidth,
            );
            sizes.push(
              `${String(width)}: ${String(Math.round(header?.height ?? NaN))}, ${lines}, ${String(over)} too wide`,
            );
          }
          expect(sizes).toEqual(
            [640, 700, 719, 720, 768, 799, 800, 1024, 1280].map(
              (width) => `${String(width)}: 72, one line, 0 too wide`,
            ),
          );
        },
      );
    }
  },
);

/** A browser keeps `:hover` on what a finger touched last. */
const withFinger = configureTest({ serverState: planner() });
withFinger.describe("10.3 C14 a tap on a place — error guessing", () => {
  // In the group: at the top it would hold for the whole file.
  withFinger.use({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 375, height: 667 },
  });

  withFinger(
    "After Back, the place that she tapped does not look chosen",
    async ({ actor, page }) => {
      const { places: bar } = actor.abilityTo(BrowseTheWeb);
      await expect(bar.current).toHaveText("Calendar");
      await bar.groupsButton.tap();
      await expect(bar.current).toHaveText("Groups");
      await page.goBack();
      await expect(bar.current).toHaveText("Calendar");
      // The finger has gone and the browser still says `:hover`: this is the
      // moment that the test is about. Without the wait for both, a slow machine
      // reads the colour before the tap has changed it.
      await expect
        .poll(() =>
          bar.groupsButton.evaluate(
            (el) => el.matches(":hover") && !el.matches(":active"),
          ),
        )
        .toBe(true);
      const look = (button: typeof bar.groupsButton) =>
        button.evaluate(async (element) => {
          await Promise.all(
            element.getAnimations().map((fade) => fade.finished),
          );
          return getComputedStyle(element).backgroundColor;
        });
      expect(await look(bar.groupsButton)).toBe(await look(bar.accountButton));
    },
  );
});

const manyGroups = configureTest({
  serverState: plannerState({
    groups: Array.from({ length: 12 }, (_, index) =>
      buildGroup({
        name: `Group ${String(index + 1)}`,
        price: 250,
        currency: "UAH",
        dates: ["2026-06-15"],
      }),
    ),
  }),
});

manyGroups.describe(
  "10.3 C14 the bar and the focus — checklist-based testing",
  () => {
    for (const [name, open, least] of [
      // The focus starts on the title of a page, so the stops after it count.
      ["Groups", openGroups(), 24],
      ["The page of a group", openGroup("Group 1"), 4],
      ["Account", openAccount(), 10],
    ] as const) {
      manyGroups(
        `${name}: the bar never covers a control that has the focus`,
        async ({ actor, page }) => {
          await page.setViewportSize({ width: 375, height: 667 });
          await actor.attemptsTo(open);
          const hidden: string[] = [];
          let stops = 0;
          for (let press = 0; press < 90; press += 1) {
            await page.keyboard.press("Tab");
            const stop = await page.evaluate(() => {
              const element = document.activeElement;
              const bar = document.querySelector("nav button");
              if (element === null || element === document.body) return null;
              if (bar === null || element.closest("nav") !== null) return "";
              const { top, bottom } = element.getBoundingClientRect();
              const isHidden =
                bottom > bar.getBoundingClientRect().top || top < 0;
              return isHidden && bottom - top < 400
                ? (element.textContent || element.id).trim()
                : "";
            });
            if (stop === null) break;
            stops += 1;
            if (stop !== "") hidden.push(stop);
          }
          expect(stops).toBeGreaterThanOrEqual(least);
          expect(hidden).toEqual([]);
        },
      );
    }
  },
);

/**
 * The line of the start card had 0.4 pixels to spare on one machine, and broke
 * in two on another: 32 pixels that the first group stood lower.
 */
manyGroups.describe(
  "10.3 C13 the first group on a phone — boundary value analysis",
  () => {
    manyGroups(
      "with twelve groups to set up, the start card is one line, and it is at 280",
      async ({ actor, page }) => {
        const { groupsPage, groupSetup } = actor.abilityTo(BrowseTheWeb);
        await page.setViewportSize({ width: 375, height: 667 });
        await actor.attemptsTo(openGroups());
        await expect(groupSetup.card).toContainText("12 to go");
        const row = await groupsPage.row("Group 1").boundingBox();
        expect(Math.round(row?.y ?? NaN)).toBeLessThanOrEqual(280);
      },
    );
  },
);

const calendarOnPhone = configureTest({ serverState: planner() });

calendarOnPhone.describe(
  "10.3 C14 the lesson dates on a phone — checklist-based testing",
  () => {
    calendarOnPhone(
      "A day and a weekday are 44 pixels high, and Done is in view at 375 × 812",
      async ({ actor, page }) => {
        const { calendarEditor, places: bar } = actor.abilityTo(BrowseTheWeb);
        await page.setViewportSize(PHONE);
        await actor.attemptsTo(openGroup(GROUP), openScheduleEditor());
        const day = await calendarEditor.dayCell(2026, 5, 10).boundingBox();
        const weekday = await calendarEditor.weekdayHeader(0).boundingBox();
        expect(day?.height).toBeGreaterThanOrEqual(44);
        expect(weekday?.height).toBeGreaterThanOrEqual(44);
        const done = await calendarEditor.saveButton.boundingBox();
        const foot = await bar.calendarButton.boundingBox();
        expect((done?.y ?? NaN) + (done?.height ?? NaN)).toBeLessThanOrEqual(
          foot?.y ?? NaN,
        );
      },
    );

    // Confirmation testing of DEF-084: the dialog cut it off.
    calendarOnPhone(
      "In a low window of a laptop Done is in view too",
      async ({ actor, page }) => {
        const { calendarEditor } = actor.abilityTo(BrowseTheWeb);
        await page.setViewportSize({ width: 1366, height: 650 });
        await actor.attemptsTo(openGroup(GROUP), openScheduleEditor());
        await expect(calendarEditor.saveButton).toBeInViewport({ ratio: 1 });
      },
    );
  },
);

/** Fix round 1, B3: at 320 × 568 the foot of Copy & Close was cut off. */
const messageOnPhone = configureTest({ serverState: planner() });

messageOnPhone.describe(
  "10.3 C14 the message step on a phone — boundary value analysis",
  () => {
    for (const [width, height, top] of [
      [320, 568, null],
      [360, 740, null],
      // Where the owner approved it: here it must not move.
      [375, 667, 536],
      [375, 812, 608],
    ] as const) {
      messageOnPhone(
        `at ${String(width)} × ${String(height)} Copy & Close is in full view with no scroll`,
        async ({ actor, page }) => {
          const { groupsPage, reviewModal } = actor.abilityTo(BrowseTheWeb);
          await page.setViewportSize({ width, height });
          await actor.attemptsTo(openGroups());
          await groupsPage.copyButton(GROUP).click();
          await expect(reviewModal.textarea).toBeFocused();
          await page.evaluate(async () => {
            await document.fonts.ready;
          });
          await expect(reviewModal.copyButton).toBeInViewport({ ratio: 1 });
          expect(
            await reviewModal.panel.evaluate(
              (panel) => panel.scrollHeight - panel.clientHeight,
            ),
          ).toBe(0);
          if (top !== null) {
            const button = await reviewModal.copyButton.boundingBox();
            expect(Math.abs((button?.y ?? NaN) - top)).toBeLessThanOrEqual(1);
          }
        },
      );
    }
  },
);

/**
 * The message with the text of the app has a warning line, so the panel scrolls
 * on a small phone. Her way out must be in view all the same (DEF-092).
 */
const messageWith = (clipboard: "working" | "failing") =>
  configureTest({
    serverState: plannerState({
      groups: [
        buildTaughtGroup({
          name: GROUP,
          price: 250,
          currency: "UAH",
          dates: ["2026-06-15"],
        }),
      ],
    }),
    clipboard,
  });

const openTheMessage = async (
  actor: Actor,
  page: Page,
  [width, height]: readonly [number, number],
) => {
  const { groupsPage, reviewModal } = actor.abilityTo(BrowseTheWeb);
  await page.setViewportSize({ width, height });
  await actor.attemptsTo(openGroups());
  await groupsPage.copyButton(GROUP).click();
  await expect(reviewModal.placeholderWarning).toBeAttached();
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  return reviewModal;
};

const bottomOf = async (locator: Locator): Promise<number> => {
  const box = await locator.boundingBox();
  return box === null ? NaN : box.y + box.height;
};

const messageOfTheApp = messageWith("working");
messageOfTheApp.describe(
  "DEF-102 C3 the ways out of a message that scrolls — boundary value analysis",
  () => {
    // The last one is as low as a phone with its keyboard. It is no keyboard.
    for (const size of [
      [320, 568],
      [375, 667],
      [375, 300],
    ] as const) {
      messageOfTheApp(
        `at ${size.join(" × ")} the close icon, Cancel and Copy & Close are in full view, and the last two stay`,
        async ({ actor, page }) => {
          const message = await openTheMessage(actor, page, size);
          const scroll = () =>
            message.panel.evaluate((panel) => {
              panel.scrollTop = panel.scrollHeight;
              return panel.scrollTop;
            });

          await expect(message.cancelButton).toBeInViewport({ ratio: 1 });
          await expect(message.copyButton).toBeInViewport({ ratio: 1 });
          await expect(message.closeButton).toBeInViewport({ ratio: 1 });
          const cross = await message.closeButton.boundingBox();
          expect([cross?.width, cross?.height]).toEqual([44, 44]);
          // One line: with two, everything under it moves down.
          const title = await message.title.boundingBox();
          expect(title?.height).toBe(34);
          // The title is in line with the text, and the icon is at the right.
          const text = await message.textarea.boundingBox();
          const panel = await message.panel.boundingBox();
          expect(title?.x).toBe(text?.x);
          const toTheEdge =
            (panel?.x ?? NaN) +
            (panel?.width ?? NaN) -
            ((cross?.x ?? NaN) + (cross?.width ?? NaN));
          expect(toTheEdge).toBe(2);

          expect(await scroll()).toBeGreaterThan(0);
          await expect(message.cancelButton).toBeInViewport({ ratio: 1 });
          await expect(message.copyButton).toBeInViewport({ ratio: 1 });
        },
      );
    }

    messageOfTheApp(
      "Reached with Tab, “Edit the text” is above the buttons and not behind them",
      async ({ actor, page }) => {
        const message = await openTheMessage(actor, page, [375, 667]);
        await expect(message.textarea).toBeFocused();
        await page.keyboard.press("Tab");
        await expect(message.editTextButton).toBeFocused();
        expect(await bottomOf(message.editTextButton)).toBeLessThanOrEqual(
          (await message.copyButton.boundingBox())?.y ?? NaN,
        );
      },
    );
  },
);

const refusedCopy = messageWith("failing");
refusedCopy.describe(
  "DEF-102 C4 a refused copy of a message that scrolls — error guessing",
  () => {
    // The buttons are in view with no scroll, so the line must come to her.
    for (const size of [
      [320, 568],
      [375, 667],
    ] as const) {
      refusedCopy(
        `at ${size.join(" × ")} the red line is in full view, above the buttons`,
        async ({ actor, page }) => {
          const message = await openTheMessage(actor, page, size);
          await message.copyAndClose();
          await expect(message.copyError).toBeInViewport({ ratio: 1 });
          expect(await bottomOf(message.copyError)).toBeLessThanOrEqual(
            (await message.copyButton.boundingBox())?.y ?? NaN,
          );
        },
      );
    }
  },
);

/** DEF-103, found while the ways out of every dialog were measured. */
const erasing = configureTest({ serverState: planner() });
erasing.describe(
  "DEF-103 the way out of Delete my account — boundary value analysis",
  () => {
    erasing("at 375 × 667 Cancel is in full view", async ({ actor, page }) => {
      erasing.fixme(true, "DEF-103: 13 of the 44 pixels of Cancel show");
      const { accountPage } = actor.abilityTo(BrowseTheWeb);
      await page.setViewportSize({ width: 375, height: 667 });
      await accountPage.open();
      await accountPage.section
        .getByRole("button", { name: /^Delete my account/ })
        .click();
      const dialog = page.getByRole("dialog", {
        name: "Delete your account and data?",
      });
      await expect(
        dialog.getByRole("button", { name: "Cancel" }),
      ).toBeInViewport({ ratio: 1 });
    });
  },
);

/** The colour of a token on this page, in the form that a style reports. */
const colourOf = (page: Page, token: string): Promise<string> =>
  page.evaluate((name) => {
    const probe = document.createElement("span");
    probe.style.color = `var(--${name})`;
    document.body.append(probe);
    const { color } = getComputedStyle(probe);
    probe.remove();
    return color;
  }, token);

const styleOf = (control: Locator, property: string): Promise<string> =>
  control.evaluate(
    (element, name) => getComputedStyle(element).getPropertyValue(name),
    property,
  );

const states = configureTest({ serverState: planner() });

states.describe("States of a control — state transition testing", () => {
  states(
    "The main button: at rest, under the pointer, pressed",
    async ({ actor, page }) => {
      const { planner: screen } = actor.abilityTo(BrowseTheWeb);
      await actor.attemptsTo(openGroups());
      const button = screen.addGroupButton;
      const fill = () => styleOf(button, "background-color");

      expect(await fill()).toBe(await colourOf(page, "accent"));

      await button.hover();
      await expect.poll(fill).toBe(await colourOf(page, "accent-hover"));

      await page.mouse.down();
      await expect.poll(fill).toBe(await colourOf(page, "accent-pressed"));
    },
  );

  states(
    "A quiet button has no edge and a line under its word",
    async ({ actor, page }) => {
      const { groupPage } = actor.abilityTo(BrowseTheWeb);
      await actor.attemptsTo(openEditForm());
      const cancel = groupPage.cancelButton;

      expect(await styleOf(cancel, "border-top-color")).toBe(
        "rgba(0, 0, 0, 0)",
      );
      expect(await styleOf(cancel, "text-decoration-line")).toBe("underline");
      expect(await styleOf(cancel, "color")).toBe(
        await colourOf(page, "accent"),
      );
    },
  );

  states("A disabled field has a dashed edge", async ({ actor, page }) => {
    // Given no picked day, so there is no price to set. No button of the app is
    // disabled at rest since batch 10.3: a month with no lesson has no message,
    // and Groups offers Edit Schedule in its place.
    const { calendarEditor } = actor.abilityTo(BrowseTheWeb);
    await actor.attemptsTo(
      openGroup("Wednesday Advanced"),
      openScheduleEditor(),
    );
    const price = calendarEditor.selectedDatesPriceInput;

    await expect(price).toBeDisabled();
    expect(await styleOf(price, "border-top-style")).toBe("dashed");
    expect(await styleOf(price, "background-color")).toBe(
      await colourOf(page, "surface-sunken"),
    );
  });

  states(
    "A refused field has a thicker red edge, and its words are red",
    async ({ actor, page }) => {
      const { groupPage } = actor.abilityTo(BrowseTheWeb);
      await actor.attemptsTo(openEditForm());
      const price = groupPage.groupPriceInput;
      expect(await styleOf(price, "border-top-width")).toBe("1px");

      await price.fill("-1");
      await groupPage.saveButton.click();

      const danger = await colourOf(page, "danger");
      await expect(groupPage.priceError).toBeVisible();
      await expect(price).toHaveAttribute("aria-invalid", "true");
      expect(await styleOf(price, "border-top-width")).toBe("2px");
      expect(await styleOf(price, "border-top-color")).toBe(danger);
      expect(await styleOf(groupPage.priceError, "color")).toBe(danger);
    },
  );

  states(
    "The focus mark is two rings, and the header has a light one",
    async ({ actor, page }) => {
      const { places: bar } = actor.abilityTo(BrowseTheWeb);
      const start = page.getByRole("button", { name: "Previous week" });

      // Focus arrives by Tab, or Chromium shows no ring.
      await page.keyboard.press("Tab");
      await expect(bar.calendarButton).toBeFocused();
      expect(await styleOf(bar.calendarButton, "outline-color")).toBe(
        await colourOf(page, "focus-on-cover"),
      );

      // Three more: Groups, Account, Previous week.
      for (let press = 0; press < 3; press += 1) {
        await page.keyboard.press("Tab");
      }
      await expect(start).toBeFocused();
      expect(await styleOf(start, "outline-color")).toBe(
        await colourOf(page, "focus"),
      );
      expect(await styleOf(start, "outline-width")).toBe("2px");
      expect(await styleOf(start, "outline-offset")).toBe("2px");
      expect(await styleOf(start, "box-shadow")).toContain(
        await colourOf(page, "focus-gap"),
      );
    },
  );

  states(
    "Nothing moves for a person who asked for less motion",
    async ({ actor, page }) => {
      const { planner: screen } = actor.abilityTo(BrowseTheWeb);
      await actor.attemptsTo(openGroups());
      expect(
        parseFloat(await styleOf(screen.addGroupButton, "transition-duration")),
      ).toBeGreaterThan(0);

      await page.emulateMedia({ reducedMotion: "reduce" });

      expect(await styleOf(screen.addGroupButton, "transition-duration")).toBe(
        "0s",
      );
    },
  );
});

/**
 * The fonts that drew the letters of an element, as Chromium reports them. A
 * `unicode-range` only claims a letter; this shows that the file has it.
 */
const fontsOf = async (page: Page, selector: string): Promise<string[]> => {
  await page.evaluate(() => document.fonts.ready);
  const browser = await page.context().newCDPSession(page);
  await browser.send("DOM.enable");
  await browser.send("CSS.enable");
  const { root } = await browser.send("DOM.getDocument");
  const { nodeId } = await browser.send("DOM.querySelector", {
    nodeId: root.nodeId,
    selector,
  });
  const { fonts } = await browser.send("CSS.getPlatformFontsForNode", {
    nodeId,
  });
  // Chromium reports a font once for each of its files.
  const names = fonts.map(
    ({ familyName, isCustomFont }) =>
      `${familyName}${isCustomFont ? "" : " (of the computer)"}`,
  );
  return [...new Set(names)];
};

const LETTERS =
  "Оплата за уроки: Ґанок, їжак, єдність. Łódź, żółw. 100 ₴, 20 €";
const letters = configureTest({
  serverState: plannerState({
    groups: [
      buildGroup({
        name: LETTERS,
        price: 250,
        currency: "UAH",
        monthlyOverrides: { [MONTH]: { price: 250, dates: ["2026-06-15"] } },
      }),
    ],
    template: LETTERS,
  }),
});

letters.describe(
  "Which font draws the letters — equivalence partitioning",
  () => {
    letters(
      "The app's own fonts draw Latin, Ukrainian and Polish letters",
      async ({ actor, page }) => {
        // Given the files that the page asks for
        const asked: string[] = [];
        page.on("request", (request) => {
          if (request.resourceType() === "font") asked.push(request.url());
        });
        await page.reload();
        await expect(page.getByTestId("week-lesson")).toHaveCount(1);

        // Then text is drawn by the sans, and the name of a group by the serif
        expect(await fontsOf(page, '[data-testid="week-lesson"]')).toEqual([
          expect.stringMatching(/^Source Sans 3[^(]*$/),
        ]);
        await actor.attemptsTo(openGroups());
        const title = '[data-testid="group-card-name"] button';
        expect(await fontsOf(page, title)).toEqual([
          expect.stringMatching(/^EB Garamond[^(]*$/),
        ]);

        // And the payment message has the same letters in its own field
        await actor.attemptsTo(
          openGroup(LETTERS),
          openPaymentMessageForMonth(MONTH),
        );
        await expect(
          page.getByRole("textbox", { name: "Payment message" }),
        ).toHaveValue(LETTERS);

        // And every font file is the app's own
        expect(asked.length).toBeGreaterThan(0);
        const own = new URL(page.url()).origin;
        expect(asked.filter((url) => !url.startsWith(`${own}/`))).toEqual([]);
      },
    );
  },
);
