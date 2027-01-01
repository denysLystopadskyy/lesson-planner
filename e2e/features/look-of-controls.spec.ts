import type { Locator, Page } from "@playwright/test";
import { configureTest, expect } from "../ui/fixtures/test";
import { plannerState } from "../ui/support/planner-state";
import {
  editServer,
  giveUsualTimes,
  tokenOf,
} from "../ui/support/server-state";
import { buildGroup } from "../ui/support/test-data";
import { BrowseTheWeb } from "../ui/screenplay/abilities/browse-the-web";
import type { Task } from "../ui/screenplay/actor";
import {
  openAccount,
  openTimeZoneDialog,
  saveDefaults,
  typeDefaults,
} from "../ui/screenplay/tasks/account-tasks";
import { askToClearAllData } from "../ui/screenplay/tasks/data-reset-tasks";
import { startGroupSetup } from "../ui/screenplay/tasks/group-setup-tasks";
import { openGroupCard } from "../ui/screenplay/tasks/group-tasks";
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
  await actor.attemptsTo(openGroupCard(GROUP));
  await actor.abilityTo(BrowseTheWeb).groupModal.enterEditMode();
};

const openWholeSetup = (): Task => async (actor) => {
  // The setup with everything that it can show at once.
  const { groupModal } = actor.abilityTo(BrowseTheWeb);
  await actor.attemptsTo(startGroupSetup());
  await groupModal.addDayButton.click();
  await groupModal.changeLengthButton.click();
};

const openTextFromMessage = (): Task => async (actor) => {
  await actor.attemptsTo(
    openGroupCard(GROUP),
    openPaymentMessageForMonth(MONTH),
  );
  await actor.abilityTo(BrowseTheWeb).reviewModal.editTextButton.click();
};

const SCREENS: [string, Task[]][] = [
  ["The main screen", []],
  ["The group dialog", [openGroupCard(GROUP)]],
  ["The group edit form", [openEditForm()]],
  ["The setup of a group", [openWholeSetup()]],
  ["The calendar", [openGroupCard(GROUP), openScheduleEditor()]],
  [
    "The review dialog",
    [openGroupCard(GROUP), openPaymentMessageForMonth(MONTH)],
  ],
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
    // The review dialog opens above the group dialog: take the top one.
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
    // The heading of a card holds a button that covers the whole card.
    const boxes = controls.filter((element) => !element.closest("h2"));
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
          const words = document.createRange();
          words.selectNodeContents(element);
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
      await expect(
        page.getByRole("heading", { level: 2, name: GROUP }),
      ).toBeVisible();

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
 * The owner's decision of 2027-01-01 ("Fix the phone first"): on a phone of 375
 * pixels the first group is not lower than before the new look. The limits are
 * its places before batch 10.1, measured on `ae06422` with the same cards and
 * rounded down. Batch 10.2 made the header one line shorter and lowered both
 * limits by 52, which is that line, so that the gain is kept. Only 375 × 667 is held here: at 320, 331 to 345, 393 and 412
 * pixels the group is lower than before (the batch page has the numbers). A
 * change that pushes the groups down again fails; do not raise a limit without
 * the owner.
 */
const firstGroup = configureTest({ serverState: planner() });

firstGroup.describe(
  "The first group on a phone — boundary value analysis",
  () => {
    for (const [state, setUp, limit] of [
      ["with the start card", false, 382],
      ["without the start card", true, 311],
    ] as const) {
      firstGroup(
        `${state}, it is in view without a scroll`,
        async ({ page, request, sessionToken }) => {
          // Given groups that still need their details, or that have them
          if (setUp) {
            await editServer(request, tokenOf(sessionToken), (items) => ({
              ...items,
              groups: items.groups.map((group) => ({
                ...group,
                participants: 4,
                usualTimes: { "1": "17:00" },
              })),
            }));
            await page.reload();
          }
          const card = page.locator("[data-group-name]").first();
          await expect(card).toBeVisible();
          await expect(
            page.getByRole("heading", { name: "Set up your groups" }),
          ).toHaveCount(setUp ? 0 : 1);
          await expect(page.locator("#syncIndicator")).toHaveText(/^Saved /);

          // When she opens the app on a small phone
          await page.setViewportSize({ width: 375, height: 667 });
          await page.evaluate(async () => {
            await document.fonts.ready;
          });

          // Then the first group is as high as before, and all of it shows
          const box = await card.boundingBox();
          expect(box?.y).toBeLessThanOrEqual(limit);
          expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(667);
        },
      );
    }
  },
);

/**
 * Batch 10.2: the header has one button and the way to Account. They stand in
 * one line under the title on a phone, and the phone demo that the owner
 * approved has Account at the right edge.
 */
const header = configureTest({ serverState: planner() });

header.describe("The header on a phone — equivalence partitioning", () => {
  for (const width of [320, 360, 375, 393, 540]) {
    header(
      `at ${String(width)} pixels it has two lines, and Account is at the right edge`,
      async ({ actor, page }) => {
        const { planner: screen, accountPage } = actor.abilityTo(BrowseTheWeb);
        await page.setViewportSize({ width, height: 667 });
        const title = await screen.pageTitle.boundingBox();
        const add = await screen.addGroupButton.boundingBox();
        const account = await accountPage.link.boundingBox();

        expect(add?.y).toBeGreaterThanOrEqual(
          (title?.y ?? 0) + (title?.height ?? 0),
        );
        expect(account?.y).toBeCloseTo(add?.y ?? 0, 0);
        expect((account?.x ?? 0) + (account?.width ?? 0)).toBeCloseTo(
          width - 16,
          0,
        );
      },
    );
  }
});

/**
 * "Saving…" is a shorter word than "Saved 12:00". If the line gets narrower,
 * the buttons after it move under her finger (found by the review of batch
 * 10.1, when they were **Backup** and **Clear All Data**).
 */
const whileSaving = configureTest({ serverState: planner() });

whileSaving.describe(
  "The header on a phone while a change is saved — state transition testing",
  () => {
    whileSaving(
      "At 393 pixels Add Group and Account keep their place",
      async ({ actor, page }) => {
        const {
          groupModal,
          planner: screen,
          accountPage,
        } = actor.abilityTo(BrowseTheWeb);
        await page.setViewportSize({ width: 393, height: 812 });
        const indicator = page.locator("#syncIndicator");
        await expect(indicator).toHaveText(/^Saved \d\d:\d\d$/);
        const places = async () => {
          const add = await screen.addGroupButton.boundingBox();
          const account = await accountPage.link.boundingBox();
          return [add?.x, add?.y, account?.x, account?.y].map(Number);
        };
        const saved = await places();
        // Half a pixel is no move that a person can see.
        const same = saved.map((at): unknown => expect.closeTo(at, 0));

        // When a change is on its way and the server has not answered yet
        let answer = (): void => undefined;
        const held = new Promise<void>((resolve) => {
          answer = resolve;
        });
        await page.route("**/api/planner/changes", async (route) => {
          await held;
          await route.continue();
        });
        await actor.attemptsTo(openGroupCard("Wednesday Advanced"));
        await groupModal.enterEditMode();
        await groupModal.groupPriceInput.fill("310");
        await groupModal.saveButton.click();
        await page.keyboard.press("Escape");
        await expect(groupModal.modal).toBeHidden();
        await expect(indicator).toHaveText("Saving…");

        // Then both stand where they stood, and also after the answer
        expect(await places()).toEqual(same);
        answer();
        await expect(indicator).toHaveText(/^Saved \d\d:\d\d$/);
        expect(await places()).toEqual(same);
      },
    );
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
      const { groupModal } = actor.abilityTo(BrowseTheWeb);
      await actor.attemptsTo(openEditForm());
      const cancel = groupModal.cancelButton;

      expect(await styleOf(cancel, "border-top-color")).toBe(
        "rgba(0, 0, 0, 0)",
      );
      expect(await styleOf(cancel, "text-decoration-line")).toBe("underline");
      expect(await styleOf(cancel, "color")).toBe(
        await colourOf(page, "accent"),
      );
    },
  );

  states("A disabled button has a dashed edge", async ({ actor, page }) => {
    // Given a group with no lesson, so there is no message to copy
    const { groupModal } = actor.abilityTo(BrowseTheWeb);
    await actor.attemptsTo(openGroupCard("Wednesday Advanced"));
    const copy = groupModal.modal.getByTestId("copy-payment-message");

    await expect(copy.first()).toBeDisabled();
    expect(await styleOf(copy.first(), "border-top-style")).toBe("dashed");
    expect(await styleOf(copy.first(), "background-color")).toBe(
      await colourOf(page, "surface-sunken"),
    );
  });

  states(
    "A refused field has a thicker red edge, and its words are red",
    async ({ actor, page }) => {
      const { groupModal } = actor.abilityTo(BrowseTheWeb);
      await actor.attemptsTo(openEditForm());
      const price = groupModal.groupPriceInput;
      expect(await styleOf(price, "border-top-width")).toBe("1px");

      await price.fill("-1");
      await groupModal.saveButton.click();

      const danger = await colourOf(page, "danger");
      await expect(groupModal.priceError).toBeVisible();
      await expect(price).toHaveAttribute("aria-invalid", "true");
      expect(await styleOf(price, "border-top-width")).toBe("2px");
      expect(await styleOf(price, "border-top-color")).toBe(danger);
      expect(await styleOf(groupModal.priceError, "color")).toBe(danger);
    },
  );

  states(
    "The focus mark is two rings, and the header has a light one",
    async ({ actor, page }) => {
      const { planner: screen } = actor.abilityTo(BrowseTheWeb);
      const start = page.getByRole("button", { name: "Start" });

      // Focus arrives by Tab, or Chromium shows no ring.
      await page.keyboard.press("Tab");
      await expect(screen.addGroupButton).toBeFocused();
      expect(await styleOf(screen.addGroupButton, "outline-color")).toBe(
        await colourOf(page, "focus-on-cover"),
      );

      // Two more: Account, Start.
      await page.keyboard.press("Tab");
      await page.keyboard.press("Tab");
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
        await expect(
          page.getByRole("heading", { level: 2, name: LETTERS }),
        ).toBeVisible();

        // Then the name of a group is drawn by the serif, and text by the sans
        const title = '[data-testid="group-card-name"] button';
        expect(await fontsOf(page, title)).toEqual([
          expect.stringMatching(/^EB Garamond[^(]*$/),
        ]);
        expect(await fontsOf(page, '[data-testid="week-lesson"]')).toEqual([
          expect.stringMatching(/^Source Sans 3[^(]*$/),
        ]);

        // And the payment message has the same letters in its own field
        await actor.attemptsTo(
          openGroupCard(LETTERS),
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
