import type { Locator, Page } from "@playwright/test";
import { configureTest, expect } from "../ui/fixtures/test";
import {
  demoGroups,
  LAPTOP,
  openWith,
  PHONE,
} from "../ui/support/calendar-data";
import { brokenWords } from "../ui/support/broken-words";
import type { CalendarPage } from "../ui/pages/calendar-page";
import { BrowseTheWeb } from "../ui/screenplay/abilities/browse-the-web";
import type { Actor } from "../ui/screenplay/actor";
import {
  answerQuestion,
  openAccount,
  saveDefaults,
  typeDefaults,
} from "../ui/screenplay/tasks/account-tasks";
import { chooseBackup } from "../ui/screenplay/tasks/csv-tasks";
import { openCalendar } from "../ui/screenplay/tasks/place-tasks";

/**
 * Where things stand on a phone, and how big they are — plan batch 10.4, test
 * conditions C28 and C30 (docs/plan/p10-04-calendar.md).
 *
 * The owner approved these places with the demo on 2027-01-01 (call 13): at
 * 375 × 667 the first lesson of the week stands at 339 or higher, and Payment
 * messages ends above the bar at the bottom. Do not raise a limit without the
 * owner. The planner has two currencies, which is the higher of her two cases.
 * The three other limits, with a message at the top of the page, were on no card.
 * They are the places of 2027-01-02, so that nothing moves without a notice.
 */

const signedIn = configureTest();

/** A change that the server answers in one way, so that its message shows. */
const saveIsAnswered =
  (status: number, words: string) => async (page: Page, actor: Actor) => {
    await page.route("**/api/planner/changes", (route) =>
      route.fulfill({
        status,
        contentType: "application/json",
        body: JSON.stringify({ error: "price out of range" }),
      }),
    );
    await actor.attemptsTo(
      openAccount(),
      typeDefaults({ price: "310" }),
      saveDefaults(),
    );
    await expect(page.getByRole("alert")).toContainText(words);
    await actor.attemptsTo(openCalendar());
  };

const importAFile = async (page: Page, actor: Actor) => {
  const { accountPage, planner } = actor.abilityTo(BrowseTheWeb);
  await actor.attemptsTo(openAccount());
  const saving = page.waitForEvent("download");
  await accountPage.saveBackupButton.click();
  await actor.attemptsTo(
    chooseBackup(await (await saving).path()),
    answerQuestion("Replace my planner"),
    openCalendar(),
  );
  await expect(planner.undoImportButton).toBeVisible();
};

const boxOf = async (part: Locator) => {
  const box = await part.boundingBox();
  if (box === null) throw new Error("not on the page");
  return { top: box.y, bottom: box.y + box.height, height: box.height };
};

/** The top of the three places, the bar at the bottom of a phone. */
const barTop = async (page: Page): Promise<number> =>
  (await boxOf(page.getByRole("navigation", { name: "Places" }))).top;

signedIn.describe("10.4 C30 the first screen — checklist-based testing", () => {
  for (const [state, before, limit] of [
    ["as it is most of the time", null, 339],
    ["after an import", importAFile, 427],
    ["after a refused save", saveIsAnswered(400, "could not be saved"), 511],
    ["“Sign in to save”", saveIsAnswered(401, "Sign in to save."), 535],
  ] as const) {
    signedIn(
      `375 × 667, ${state}: the first lesson at ${String(limit)} or higher, and every button of the page above the bar`,
      async ({ actor, page, request, sessionToken }) => {
        const calendar = await openWith(demoGroups(), {
          page,
          request,
          sessionToken,
          size: PHONE,
        });
        if (before !== null) await before(page, actor);
        await page.evaluate(() => document.fonts.ready.then(() => null));
        expect(await page.evaluate(() => window.scrollY)).toBe(0);
        const bar = await barTop(page);
        const first = await boxOf(calendar.lessons.first());
        expect(Math.round(first.top)).toBeLessThanOrEqual(limit);
        expect(first.bottom).toBeLessThanOrEqual(bar);
        for (const button of [
          calendar.previousButton,
          calendar.nextButton,
          calendar.todayButton,
          calendar.addLessonButton,
          page.getByRole("button", { name: "Show", exact: true }),
        ]) {
          expect((await boxOf(button)).bottom).toBeLessThanOrEqual(bar);
        }

        await calendar.showView("Month");
        const payments = page.getByRole("button", {
          name: "Payment messages",
        });
        expect((await boxOf(payments)).bottom).toBeLessThanOrEqual(bar);
      },
    );
  }

  signedIn(
    "375 × 667: a row is 44 pixels high, and six whole lessons are in view",
    async ({ page, request, sessionToken }) => {
      const calendar = await openWith(demoGroups(), {
        page,
        request,
        sessionToken,
        size: PHONE,
      });
      const bar = await barTop(page);
      const rows = await Promise.all(
        (await calendar.lessons.all()).map((row) => boxOf(row)),
      );
      expect(rows.map(({ height }) => height)).toEqual(rows.map(() => 44));
      // The card said 5 of 7. The built page shows 6.
      expect(rows.filter(({ bottom }) => bottom <= bar)).toHaveLength(6);
    },
  );

  signedIn(
    "375 × 812: the whole week is in view with no scroll",
    async ({ page, request, sessionToken }) => {
      const calendar = await openWith(demoGroups(), {
        page,
        request,
        sessionToken,
        size: { width: 375, height: 812 },
      });
      const { bottom } = await boxOf(calendar.weekList);
      expect(bottom).toBeLessThanOrEqual(await barTop(page));
    },
  );

  signedIn(
    "A laptop of 1280 × 720: a week of ten hours is in view with no scroll",
    async ({ page, request, sessionToken }) => {
      const calendar = await openWith(demoGroups(), {
        page,
        request,
        sessionToken,
        size: LAPTOP,
      });
      await expect(calendar.lessons).toHaveCount(7);
      expect(
        await page.evaluate(() => document.documentElement.scrollHeight),
      ).toBe(720);
    },
  );

  signedIn(
    "320 × 568: nothing goes sideways in any view, a name breaks only between words, and a lesson opens as a sheet inside the screen",
    async ({ page, request, sessionToken }) => {
      const calendar = await openWith(demoGroups(), {
        page,
        request,
        sessionToken,
        size: { width: 320, height: 568 },
      });
      for (const view of ["Day", "Month", "Week"] as const) {
        await calendar.showView(view);
        await expect(calendar.view(view)).toBeChecked();
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
          view,
        ).toBe(320);
      }
      expect(await brokenWords(calendar.lessons)).toEqual([]);
      await calendar.lessons.first().click();
      const sheet = page.getByRole("dialog", { name: /^Beginners A/ });
      await expect(sheet).toBeVisible();
      await calendar.settled();
      for (const part of [
        sheet.getByRole("heading"),
        sheet.getByRole("button", { name: "Close" }),
        sheet.getByRole("button", { name: "Open the group" }),
      ]) {
        await expect(part).toBeInViewport({ ratio: 1 });
      }
    },
  );
});

/** Whatever takes a press inside the calendar, and is lower or narrower. */
const tooSmall = (calendar: CalendarPage, limit: number): Promise<string[]> =>
  calendar.section.evaluate(
    (section, least) =>
      [
        ...section.querySelectorAll<HTMLElement>(
          'button, input, select, [role="button"]',
        ),
      ]
        .map((control) => ({
          name: control.textContent || control.id,
          box: control.getBoundingClientRect(),
        }))
        .filter(
          ({ box }) =>
            box.width > 0 && (box.width < least || box.height < least),
        )
        .map(
          ({ name, box }) =>
            `${name}: ${String(box.width)} × ${String(box.height)}`,
        ),
    limit,
  );

signedIn.describe(
  "10.4 C28 the size of what she presses — checklist-based testing",
  () => {
    for (const [name, size] of [
      ["laptop", LAPTOP],
      ["768 pixels", { width: 768, height: 1024 }],
      ["phone", PHONE],
    ] as const) {
      signedIn(
        `${name}: at least 24 × 24 pixels in each view`,
        async ({ page, request, sessionToken }) => {
          const calendar = await openWith(
            [
              ...demoGroups(),
              // Two more at 17:00 on Wednesday: “+1” and “2 more” show.
              ...["Fifth", "Sixth"].map((group) => ({
                name: group,
                lessons: [["2026-06-17", "17:00"] as [string, string]],
              })),
            ],
            { page, request, sessionToken, size },
          );
          for (const view of ["Day", "Week", "Month"] as const) {
            await calendar.showView(view);
            await expect(calendar.view(view)).toBeChecked();
            expect(await tooSmall(calendar, 24), view).toEqual([]);
          }
        },
      );
    }
  },
);
