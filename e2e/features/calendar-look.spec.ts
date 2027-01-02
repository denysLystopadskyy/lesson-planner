import type { Locator, Page } from "@playwright/test";
import { configureTest, expect } from "../ui/fixtures/test";
import { brokenWords } from "../ui/support/broken-words";
import {
  boardGroups,
  LAPTOP,
  openWith,
  PHONE,
  type SeedGroup,
} from "../ui/support/calendar-data";

/**
 * The calendar looks like the demo that the owner approved — plan batch 10.4, test
 * condition C36 (docs/plan/p10-04-calendar.md).
 *
 * The first build did not. On a question card of 2027-01-02 the owner chose
 * "Like the demo (Recommended)". The planner is the one of the boards, and the
 * numbers are those of the boards and of the card of 2027-01-01.
 */

const signedIn = configureTest();

const boxOf = async (part: Locator) => {
  const box = await part.boundingBox();
  if (box === null) throw new Error("not on the page");
  return {
    top: box.y,
    bottom: box.y + box.height,
    left: box.x,
    right: box.x + box.width,
    height: box.height,
  };
};

const placesOf = (page: Page): Locator =>
  page.getByRole("navigation", { name: "Places" });

const colorOf = (part: Locator, property: string): Promise<string> =>
  part.evaluate(
    (element, name) => getComputedStyle(element).getPropertyValue(name),
    property,
  );

/** A colour token as the browser writes it, "rgb(33, 31, 26)". */
const tokenOf = (page: Page, token: string): Promise<string> =>
  page.evaluate((name) => {
    const probe = document.createElement("i");
    probe.style.color = `var(${name})`;
    document.body.append(probe);
    const { color } = getComputedStyle(probe);
    probe.remove();
    return color;
  }, token);

signedIn.describe(
  "10.4 C36 the approved look on a phone — checklist-based testing",
  () => {
    signedIn(
      "375 × 667: the first lesson is at 339 or higher, five whole lessons are in view, and Enter it stands on the line of its sentence",
      async ({ page, request, sessionToken }) => {
        const calendar = await openWith(boardGroups(), {
          page,
          request,
          sessionToken,
          size: PHONE,
        });
        const bar = (await boxOf(placesOf(page))).top;
        const rows = await Promise.all(
          (await calendar.lessons.all()).map((row) => boxOf(row)),
        );
        expect(Math.round(rows[0]?.top ?? NaN)).toBeLessThanOrEqual(339);
        expect(
          rows.filter(({ bottom }) => bottom <= bar).length,
        ).toBeGreaterThanOrEqual(5);
        const line = calendar.money.getByText("have no number of people");
        expect((await boxOf(line)).height).toBeLessThan(40);
      },
    );

    signedIn(
      "375 × 812: the whole week is in view with no scroll",
      async ({ page, request, sessionToken }) => {
        const calendar = await openWith(boardGroups(), {
          page,
          request,
          sessionToken,
          size: { width: 375, height: 812 },
        });
        expect((await boxOf(calendar.weekList)).bottom).toBeLessThanOrEqual(
          (await boxOf(placesOf(page))).top,
        );
      },
    );

    signedIn(
      "Each lesson of the week has a frame in the colour of its sign, and the sign stands before the time",
      async ({ page, request, sessionToken }) => {
        const calendar = await openWith(boardGroups(), {
          page,
          request,
          sessionToken,
          size: PHONE,
        });
        await expect(calendar.lessons).toHaveCount(7);
        for (const row of await calendar.lessons.all()) {
          const letters = await row.evaluate((element) => {
            const [badge] = [...element.querySelectorAll("span")].filter(
              (part) => /^[A-Z]{2}$/.test(part.textContent),
            );
            const time = [...element.querySelectorAll("span")].find(
              (part) =>
                part.childElementCount === 0 &&
                /^(\d\d:\d\d|no time)$/i.test(part.textContent),
            );
            if (badge === undefined || time === undefined) return null;
            return {
              color: getComputedStyle(badge).backgroundColor,
              isFirst:
                badge.getBoundingClientRect().left <
                time.getBoundingClientRect().left,
            };
          });
          expect(letters?.isFirst).toBe(true);
          expect(await colorOf(row, "border-top-width")).toBe("2px");
          expect(await colorOf(row, "border-top-color")).toBe(letters?.color);
        }
      },
    );

    signedIn(
      "The amounts stand at the right of the money, and Show is a link that says what is shown",
      async ({ page, request, sessionToken }) => {
        const calendar = await openWith(boardGroups(), {
          page,
          request,
          sessionToken,
          size: PHONE,
        });
        const card = await boxOf(calendar.money);
        for (const amount of await calendar.amounts.all()) {
          expect(
            await amount.evaluate((element) => {
              const range = document.createRange();
              range.selectNodeContents(element);
              return range.getBoundingClientRect().right;
            }),
          ).toBeGreaterThan(card.right - 20);
        }
        const show = calendar.money.getByRole("button", { name: "Show: all" });
        expect(await colorOf(show, "text-decoration-line")).toBe("underline");
        expect((await boxOf(show)).height).toBe(44);
        await show.click();
        const sheet = calendar.panel("Show groups");
        await calendar.settled();
        await sheet.getByLabel("Teens Club").uncheck();
        await sheet.getByRole("button", { name: "Done" }).click();
        await expect(
          calendar.money.getByRole("button", { name: "Show: 4 of 5" }),
        ).toBeVisible();
      },
    );

    signedIn(
      "The month has the letters of two groups on a day, or of one and the number of the others, and Payment messages is in the money and ends at 370 or higher",
      async ({ page, request, sessionToken }) => {
        const third: SeedGroup = {
          name: "Third One",
          lessons: [
            ["2026-06-16", "20:00"],
            ["2026-06-23", "20:00"],
          ],
        };
        const calendar = await openWith([...boardGroups(), third], {
          page,
          request,
          sessionToken,
          size: PHONE,
        });
        await calendar.showView("Month");
        const day = (name: RegExp) =>
          calendar.monthGrid.getByRole("button", { name });
        await expect(day(/^Wed 17 June, 1 lesson$/)).toHaveText(/^17\s*EC$/);
        await expect(day(/^Tue 16 June, 3 lessons$/)).toHaveText(
          /^16\s*ET\s*\+2$/,
        );
        await expect(day(/^Tue 23 June, 2 lessons$/)).toHaveText(
          /^23\s*TC\s*TO$/,
        );
        await expect(day(/^Sun 21 June, no lessons$/)).toHaveText("21");
        const payments = calendar.money.getByRole("button", {
          name: "Payment messages",
        });
        expect(Math.round((await boxOf(payments)).bottom)).toBeLessThanOrEqual(
          370,
        );
      },
    );

    signedIn(
      "The bar with Undo is a dark strip over the whole width, and it stands on the three places",
      async ({ page, request, sessionToken }) => {
        const calendar = await openWith(boardGroups(), {
          page,
          request,
          sessionToken,
          size: PHONE,
        });
        await calendar.addLessonButton.click();
        await calendar.fillNewLesson({
          group: "Beginners A",
          day: "2026-06-16",
        });
        await calendar
          .panel("Add lesson")
          .getByRole("button", { name: "Add lesson" })
          .click();
        const bar = await boxOf(calendar.undoBar);
        expect([bar.left, bar.right]).toEqual([0, 375]);
        expect(bar.bottom).toBe((await boxOf(placesOf(page))).top);
        expect(await colorOf(calendar.undoBar, "background-color")).toBe(
          await tokenOf(page, "--text-strong"),
        );
      },
    );

    signedIn(
      "A long word for a state stands under the name, and nothing breaks inside a word, at 375 and 320 pixels",
      async ({ page, request, sessionToken }) => {
        const closed = {
          closedAt: "2026-06-15T10:00:00.000Z",
          earned: { priceMinor: 25_000, participants: 4, currency: "UAH" },
        };
        const calendar = await openWith(
          [
            {
              name: "Conversation",
              lessons: [
                [
                  "2026-06-16",
                  "11:00",
                  {
                    ...closed,
                    status: "cancelled",
                    stillPaid: true,
                    calledOff: "participants-late",
                  },
                ],
                ["2026-06-18", "13:00", { status: "postponed" }],
                ["2026-06-15", "09:00", { ...closed, status: "completed" }],
              ],
            },
          ],
          { page, request, sessionToken, size: PHONE },
        );
        for (const width of [375, 320]) {
          await page.setViewportSize({ width, height: 667 });
          await expect(calendar.lessons).toHaveCount(3);
          expect(await brokenWords(calendar.lessons), String(width)).toEqual(
            [],
          );
        }
        // An outline fills in when the lesson is given; a dashed edge: cancelled.
        const given = calendar.lesson("Conversation, 09:00");
        expect(await colorOf(given, "background-color")).toBe(
          await tokenOf(page, "--group-sea"),
        );
        expect(
          await colorOf(
            calendar.lesson("Conversation, 11:00"),
            "border-top-style",
          ),
        ).toBe("dashed");
      },
    );

    signedIn(
      "The month: Enter it and Payment messages have 8 pixels between them, and Payment messages still ends at 370 or higher",
      async ({ page, request, sessionToken }) => {
        const calendar = await openWith(boardGroups(), {
          page,
          request,
          sessionToken,
          size: PHONE,
        });
        await calendar.showView("Month");
        const enter = calendar.money.getByRole("button", { name: "Enter it" });
        const payments = calendar.money.getByRole("button", {
          name: "Payment messages",
        });
        for (const width of [375, 320]) {
          await page.setViewportSize({ width, height: 667 });
          const between =
            (await boxOf(payments)).top - (await boxOf(enter)).bottom;
          expect(Math.round(between), String(width)).toBeGreaterThanOrEqual(8);
          expect(Math.round((await boxOf(enter)).height)).toBe(44);
        }
        await page.setViewportSize(PHONE);
        expect(Math.round((await boxOf(payments)).bottom)).toBeLessThanOrEqual(
          370,
        );
      },
    );

    signedIn(
      "In a low window a refused day stands under the title of the sheet, and not behind it",
      async ({ page, request, sessionToken }) => {
        const calendar = await openWith(boardGroups(), {
          page,
          request,
          sessionToken,
          // As low as with a keyboard on the screen.
          size: { width: 375, height: 300 },
        });
        await calendar.addLessonButton.click();
        await calendar.fillNewLesson({
          group: "Beginners A",
          day: "2026-06-15",
        });
        const sheet = calendar.panel("Add lesson");
        await sheet.getByRole("button", { name: "Add lesson" }).click();
        await expect(sheet.getByRole("alert")).toBeInViewport();
        const day = sheet.getByLabel("Day");
        await expect(day).toBeFocused();
        const close = sheet.getByRole("button", { name: "Close" });
        await expect(close).toBeInViewport({ ratio: 1 });
        await expect
          .poll(
            async () => (await boxOf(day)).top - (await boxOf(close)).bottom,
          )
          .toBeGreaterThanOrEqual(0);
      },
    );

    signedIn(
      "From 320 to 430 pixels the toolbar has two lines, and Add lesson is beside Today",
      async ({ page, request, sessionToken }) => {
        const calendar = await openWith(boardGroups(), {
          page,
          request,
          sessionToken,
          size: PHONE,
        });
        for (const width of [320, 359, 360, 361, 362, 375, 390, 412, 430]) {
          await page.setViewportSize({ width, height: 740 });
          const today = calendar.section.getByRole("button", { name: "Today" });
          expect(
            (await boxOf(calendar.addLessonButton)).top,
            String(width),
          ).toBe((await boxOf(today)).top);
        }
      },
    );

    signedIn(
      "320 and 360 pixels: the amounts stand beside their label, and not under it",
      async ({ page, request, sessionToken }) => {
        const calendar = await openWith(boardGroups(), {
          page,
          request,
          sessionToken,
          size: { width: 320, height: 568 },
        });
        const label = calendar.money.getByText("If every lesson is given");
        for (const width of [320, 360]) {
          await page.setViewportSize({ width, height: 568 });
          const [words, amount] = [
            await boxOf(label),
            await boxOf(calendar.amounts.first()),
          ];
          expect(amount.top, String(width)).toBeLessThan(words.bottom);
          expect(amount.left, String(width)).toBeGreaterThan(words.left + 90);
        }
        // At 320 the sentence under the amounts can need a second line: a phone
        // whose letters are a little wider than here has no room for it.
        expect(
          Math.round((await boxOf(calendar.lessons.first())).top),
        ).toBeLessThanOrEqual(339);
      },
    );

    signedIn(
      "With text at 200 % the amounts stay in the money card, and nothing goes sideways",
      async ({ page, request, sessionToken }) => {
        const calendar = await openWith(boardGroups(), {
          page,
          request,
          sessionToken,
          size: PHONE,
        });
        await page.evaluate(() => {
          document.documentElement.style.fontSize = "200%";
        });
        for (const width of [375, 360]) {
          await page.setViewportSize({ width, height: 667 });
          for (const view of ["Week", "Month"] as const) {
            await calendar.showView(view);
            const card = await boxOf(calendar.money);
            for (const amount of await calendar.amounts.all()) {
              expect(
                (await boxOf(amount)).right,
                `${view}, ${String(width)}`,
              ).toBeLessThanOrEqual(card.right);
            }
            expect(
              await page.evaluate(() => document.documentElement.scrollWidth),
              `${view}, ${String(width)}`,
            ).toBe(width);
          }
        }
      },
    );

    signedIn(
      "The day: a lesson of an hour is 44 pixels high, and both lessons of an evening are in view at 375 × 667",
      async ({ page, request, sessionToken }) => {
        const calendar = await openWith(
          [
            ...boardGroups(),
            {
              name: "Short One",
              lessons: [["2026-06-23", "17:00", { minutes: 60 }]],
            },
          ],
          { page, request, sessionToken, size: PHONE },
        );
        await calendar.showView("Day");
        await page.goto("/#/day/2026-06-16");
        const bar = (await boxOf(placesOf(page))).top;
        await expect(calendar.lessons).toHaveCount(2);
        for (const lesson of await calendar.lessons.all()) {
          expect((await boxOf(lesson)).bottom).toBeLessThanOrEqual(bar);
        }
        await page.goto("/#/day/2026-06-23");
        expect(
          Math.round(
            (await boxOf(calendar.lessonOn("Short One", "2026-06-23"))).height,
          ),
        ).toBeGreaterThanOrEqual(44);
      },
    );
  },
);

signedIn.describe(
  "10.4 C36 the approved look on a laptop — checklist-based testing",
  () => {
    signedIn(
      "1280 × 720: all five Copy message buttons are in view, and the panel starts beside the toolbar",
      async ({ page, request, sessionToken }) => {
        const calendar = await openWith(boardGroups(), {
          page,
          request,
          sessionToken,
          size: LAPTOP,
        });
        await calendar.showView("Month");
        await calendar.money
          .getByRole("button", { name: "Payment messages" })
          .click();
        const panel = calendar.panel("Payment messages");
        await expect(panel).toContainText("June 2026: what each person pays");
        const copy = panel.getByRole("button", { name: /^Copy message/ });
        await expect(copy).toHaveCount(5);
        for (const button of await copy.all()) {
          await expect(button).toBeInViewport({ ratio: 1 });
        }
        expect(await page.evaluate(() => window.scrollY)).toBe(0);
        const beside = await boxOf(calendar.previousButton);
        expect((await boxOf(panel)).top).toBeLessThanOrEqual(beside.top);
      },
    );

    signedIn(
      "The arrows and Today stand before the title, and the views and Add lesson at the right",
      async ({ page, request, sessionToken }) => {
        const calendar = await openWith(boardGroups(), {
          page,
          request,
          sessionToken,
          size: LAPTOP,
        });
        const lefts = await Promise.all(
          [
            calendar.previousButton,
            calendar.todayButton,
            calendar.nextButton,
            calendar.title,
            calendar.view("Day"),
            calendar.addLessonButton,
          ].map(async (part) => (await boxOf(part)).left),
        );
        expect(lefts).toEqual([...lefts].sort((a, b) => a - b));
        expect(lefts[4]).toBeGreaterThan(900);
        expect((await boxOf(calendar.addLessonButton)).right).toBe(1264);
      },
    );

    signedIn(
      "The groups stand in a row of their own under the money, each with a tick, and a hidden one has none",
      async ({ page, request, sessionToken }) => {
        const calendar = await openWith(boardGroups(), {
          page,
          request,
          sessionToken,
          size: LAPTOP,
        });
        const row = calendar.section.getByRole("group", {
          name: "Show groups",
        });
        expect((await boxOf(row)).top).toBeGreaterThanOrEqual(
          (await boxOf(calendar.money)).bottom,
        );
        await expect(row.locator("svg")).toHaveCount(5);
        await row.getByRole("button", { name: "Teens Club" }).click();
        await expect(row.locator("svg")).toHaveCount(4);
      },
    );

    signedIn(
      "A lesson of the next month is pale, and its day has a darker ground",
      async ({ page, request, sessionToken }) => {
        const calendar = await openWith(boardGroups(), {
          page,
          request,
          sessionToken,
          size: LAPTOP,
        });
        await calendar.showView("Month");
        const next = calendar.lessonOn("Evening Talk", "2026-07-02");
        const own = calendar.lessonOn("Evening Talk", "2026-06-25");
        expect(await colorOf(next, "color")).toBe(
          await tokenOf(page, "--text-muted"),
        );
        expect(await colorOf(next, "border-top-width")).toBe("1px");
        expect(await colorOf(own, "color")).toBe(
          await tokenOf(page, "--text-strong"),
        );
        expect(
          await colorOf(
            calendar.section.locator('[data-date="2026-07-02"]').first(),
            "background-color",
          ),
        ).toBe(await tokenOf(page, "--surface-sunken"));
      },
    );

    signedIn(
      "The words of the boards: what the amount leaves out, an empty period, and a lesson with no time in the month",
      async ({ page, request, sessionToken }) => {
        const calendar = await openWith(boardGroups(), {
          page,
          request,
          sessionToken,
          size: LAPTOP,
        });
        await expect(calendar.money).toContainText(
          "2 groups have no number of people, so they are not in this amount.",
        );
        await expect(calendar.section).not.toContainText("No lessons this");
        await calendar.showView("Month");
        await expect(
          calendar.lessonOn("Exam Course", "2026-06-17"),
        ).toContainText("No time");
        for (const [hash, name] of [
          ["#/week/2026-08-03", "week"],
          ["#/month/2026-08", "month"],
          ["#/day/2026-08-03", "day"],
        ] as const) {
          await page.goto(`/${hash}`);
          await expect(
            calendar.section.getByText(`No lessons this ${name}.`),
          ).toBeVisible();
        }
      },
    );

    signedIn(
      "A lesson of 60 minutes shows its whole name and the word of its state, in the week and in the day",
      async ({ page, request, sessionToken }) => {
        const calendar = await openWith(
          [
            {
              name: "Evening Yoga",
              usualMinutes: 60,
              lessons: [
                [
                  "2026-06-15",
                  "18:00",
                  {
                    status: "completed",
                    closedAt: "2026-06-15T10:00:00.000Z",
                    earned: {
                      priceMinor: 25_000,
                      participants: 4,
                      currency: "UAH",
                    },
                  },
                ],
              ],
            },
            {
              name: "Conversation and Grammar",
              usualMinutes: 60,
              lessons: [["2026-06-16", "18:00", { status: "postponed" }]],
            },
          ],
          { page, request, sessionToken, size: LAPTOP },
        );
        for (const view of ["Week", "Day"] as const) {
          await calendar.showView(view);
          const lesson = calendar.lesson("Evening Yoga, 18:00");
          for (const words of ["Evening Yoga", "Given"]) {
            const part = lesson
              .locator("[aria-hidden] span", { hasText: words })
              .last();
            await expect
              .poll(
                async () =>
                  (await boxOf(lesson)).bottom - (await boxOf(part)).bottom,
                { message: `${view}: ${words}` },
              )
              .toBeGreaterThanOrEqual(2);
          }
        }
        await calendar.showView("Week");
        const long = calendar.lesson("Conversation and Grammar, 18:00");
        const word = long.locator("[aria-hidden] span", {
          hasText: "Needs a new date",
        });
        // The library places a lesson a moment after it has drawn it.
        await expect
          .poll(
            async () =>
              (await boxOf(long)).bottom - (await boxOf(word.last())).bottom,
          )
          .toBeGreaterThanOrEqual(2);
      },
    );
  },
);

signedIn(
  "10.4 C36 a long sheet — checklist-based testing: its title and its way out stay in view",
  async ({ page, request, sessionToken }) => {
    const calendar = await openWith(boardGroups(), {
      page,
      request,
      sessionToken,
      size: { width: 320, height: 568 },
    });
    await calendar.showView("Month");
    await calendar.money
      .getByRole("button", { name: "Payment messages" })
      .click();
    const sheet = calendar.panel("Payment messages");
    await calendar.settled();
    await sheet
      .getByRole("button", { name: /^Copy message/ })
      .last()
      .scrollIntoViewIfNeeded();
    await expect(sheet.getByRole("button", { name: "Close" })).toBeInViewport({
      ratio: 1,
    });
  },
);

signedIn.describe(
  "10.4 C36 the way out of a panel — checklist-based testing: the word Close, as in the demo",
  () => {
    for (const size of [PHONE, LAPTOP]) {
      signedIn(
        `${String(size.width)} × ${String(size.height)}: a lesson, Add lesson and Payment messages say "Close" at the top right`,
        async ({ page, request, sessionToken }) => {
          const calendar = await openWith(boardGroups(), {
            page,
            request,
            sessionToken,
            size,
          });
          const saysClose = async (name: string | RegExp) => {
            const panel = calendar.panel(name);
            const close = panel.getByRole("button", { name: "Close" });
            await calendar.settled();
            await expect(close).toHaveText("Close");
            await expect(close.locator("svg")).toHaveCount(0);
            const [title, out] = [
              await boxOf(panel.getByRole("heading").first()),
              await boxOf(close),
            ];
            expect(out.left).toBeGreaterThanOrEqual(title.right);
            expect(out.top).toBeLessThan(title.bottom);
            expect(out.height).toBeGreaterThanOrEqual(32);
            await close.click();
            await expect(panel).toBeHidden();
          };
          await calendar.lessonOn("Teens Club", "2026-06-16").click();
          await saysClose(/^Teens Club/);
          await calendar.addLessonButton.click();
          await saysClose("Add lesson");
          await calendar.showView("Month");
          await calendar.money
            .getByRole("button", { name: "Payment messages" })
            .click();
          await saysClose("Payment messages");
        },
      );
    }
  },
);
