import { configureTest, expect } from "../ui/fixtures/test";
import {
  demoGroups,
  LAPTOP,
  openWith,
  PHONE,
  type SeedGroup,
} from "../ui/support/calendar-data";
import { nextSaveAnswer } from "../ui/support/save-signal";
import { editServer, serverItems, tokenOf } from "../ui/support/server-state";

/**
 * A lesson on the calendar: add one, open one, give it another time, and take
 * either back — plan batch 10.4, test conditions C21, C22, C23 and C28
 * (docs/plan/p10-04-calendar.md).
 *
 * The clock is fixed at Monday 15 June 2026, 12:00 UTC. All groups, prices and
 * dates are invented. Alpha is usually at 17:00 on Mondays and Wednesdays, and
 * Beta has no usual times.
 */

const signedIn = configureTest();
const SIZES = [
  ["laptop", LAPTOP],
  ["phone", PHONE],
] as const;

const alpha: SeedGroup = {
  name: "Alpha",
  usualTimes: { "1": "17:00", "3": "17:00" },
  lessons: [
    ["2026-06-15", "17:00"],
    ["2026-06-17", "19:15"],
  ],
};
const beta: SeedGroup = {
  name: "Beta",
  usualTimes: {},
  participants: null,
  lessons: [["2026-06-16", null]],
};

signedIn.describe(
  "10.4 C21 Add lesson — decision table testing: the day free or taken × with or without usual times × from the button or from a day",
  () => {
    for (const [name, size] of SIZES) {
      signedIn(
        `${name}: a free day with a usual time; the calendar goes to the new lesson, and it is saved`,
        async ({ page, request, sessionToken }) => {
          const calendar = await openWith([alpha, beta], {
            page,
            request,
            sessionToken,
            size,
          });
          const answer = nextSaveAnswer(page);
          await calendar.addLessonButton.click();
          await calendar.fillNewLesson({ group: "Alpha", day: "2026-07-01" });
          const panel = calendar.panel("Add lesson");
          await expect(panel).toContainText("17:00, the usual time");
          await panel.getByRole("button", { name: "Add lesson" }).click();

          await expect(panel).toBeHidden();
          await expect(calendar.title).toHaveText("29 Jun – 5 Jul 2026");
          await expect(calendar.lessons).toHaveCount(1);
          expect(await calendar.drawn()).toEqual([
            ["2026-07-01", "Alpha, 17:00, planned"],
          ]);
          await expect(calendar.undoBar).toContainText(
            "Alpha: lesson added on Wed 1 Jul, 17:00.",
          );
          // So that the keyboard goes on from there.
          await expect(calendar.lesson("Alpha, 17:00")).toBeFocused();
          expect((await answer).status()).toBe(200);
          const { lessons } = await serverItems(request, tokenOf(sessionToken));
          expect(
            lessons.find(({ localDate }) => localDate === "2026-07-01"),
          ).toMatchObject({ startTime: "17:00", minutes: 90 });
        },
      );
    }

    signedIn(
      "A group with no usual times gets a lesson with no time",
      async ({ page, request, sessionToken }) => {
        const calendar = await openWith([alpha, beta], {
          page,
          request,
          sessionToken,
        });
        await calendar.addLessonButton.click();
        await calendar.fillNewLesson({ group: "Beta", day: "2026-06-18" });
        const panel = calendar.panel("Add lesson");
        await expect(panel).toContainText("The lesson has no time");
        await panel.getByRole("button", { name: "Add lesson" }).click();
        await expect(calendar.lesson("Beta, no time")).toHaveCount(2);
      },
    );

    signedIn(
      "A day with a lesson of the group is refused, the reason is there, and another day works",
      async ({ page, request, sessionToken }) => {
        const calendar = await openWith([alpha, beta], {
          page,
          request,
          sessionToken,
        });
        await calendar.addLessonButton.click();
        const panel = calendar.panel("Add lesson");
        const add = panel.getByRole("button", { name: "Add lesson" });
        await add.click();
        await expect(panel.getByRole("alert")).toHaveText("Choose a group.");
        await calendar.fillNewLesson({ group: "Alpha", day: "2026-06-17" });
        await add.click();
        await expect(panel.getByRole("alert")).toHaveText(
          "Alpha has a lesson on Wed 17 Jun already. Choose another day.",
        );
        await expect(panel.getByLabel("Day")).toBeFocused();
        // A day that the field cannot read reaches the app as an empty text.
        await calendar.fillNewLesson({ day: "2026-06-19" });
        await panel.getByLabel("Day").press("Backspace");
        await add.click();
        await expect(panel.getByRole("alert")).toHaveText(
          "Choose a day from 2000 to 2100.",
        );
        await calendar.fillNewLesson({ day: "2026-06-19" });
        await add.click();
        await expect(panel).toBeHidden();
        await expect(calendar.lessons).toHaveCount(4);
      },
    );

    signedIn(
      "A click on a free day of the week and of the month opens it with that day",
      async ({ page, request, sessionToken }) => {
        const calendar = await openWith([alpha, beta], {
          page,
          request,
          sessionToken,
        });
        const day = calendar.panel("Add lesson").getByLabel("Day");
        const cell = calendar.grid.locator(
          '[role="cell"][data-date="2026-06-19"]',
        );
        await cell.last().click();
        await expect(day).toHaveValue("2026-06-19");
        await page.keyboard.press("Escape");
        await expect(day).toBeHidden();
        await calendar.showView("Month");
        await cell.click();
        await expect(day).toHaveValue("2026-06-19");
      },
    );
  },
);

signedIn.describe(
  "10.4 C22 the panel of a lesson — equivalence partitioning",
  () => {
    for (const [name, size] of SIZES) {
      signedIn(
        `${name}: what it says, and a new start time that is saved`,
        async ({ page, request, sessionToken }) => {
          const calendar = await openWith([alpha, beta], {
            page,
            request,
            sessionToken,
            size,
          });
          await calendar.lesson("Alpha, 19:15").click();
          const panel = calendar.panel("Alpha, Wed 17 Jun");
          await expect(panel).toContainText("19:15");
          await expect(panel).toContainText("90 minutes");
          await expect(panel).toContainText(
            "UAH\u00a0250.00 × 4 people = UAH\u00a01,000.00",
          );
          await calendar.settled();
          const answer = nextSaveAnswer(page);
          await panel
            .getByRole("button", { name: "Change the start time" })
            .click();
          await expect(panel.getByLabel("Start time")).toHaveValue("19:15");
          await panel.getByLabel("Start time").fill("18:30");
          await panel.getByRole("button", { name: "Save" }).click();

          await expect(panel).toBeHidden();
          await expect(calendar.undoBar).toContainText(
            "Alpha, Wed 17 Jun: now at 18:30.",
          );
          await expect(calendar.lesson("Alpha, 18:30")).toBeFocused();
          expect((await answer).status()).toBe(200);
          const { lessons } = await serverItems(request, tokenOf(sessionToken));
          expect(
            lessons.map(({ localDate, startTime }) => [localDate, startTime]),
          ).toEqual([
            ["2026-06-15", "17:00"],
            ["2026-06-16", null],
            ["2026-06-17", "18:30"],
          ]);
        },
      );
    }

    signedIn(
      "An empty time is no time, and a time typed only in part is refused",
      async ({ page, request, sessionToken }) => {
        const calendar = await openWith([alpha], {
          page,
          request,
          sessionToken,
        });
        await calendar.lesson("Alpha, 19:15").click();
        const panel = calendar.panel("Alpha, Wed 17 Jun");
        await panel
          .getByRole("button", { name: "Change the start time" })
          .click();
        const field = panel.getByLabel("Start time");
        await field.focus();
        await page.keyboard.press("Backspace");
        await panel.getByRole("button", { name: "Save" }).click();
        await expect(panel.getByRole("alert")).toHaveText(
          "The time is not complete. Type a time such as 17:00, or leave it empty.",
        );
        await expect(field).toBeFocused();
        await field.fill("");
        await panel.getByRole("button", { name: "Save" }).click();
        await expect(calendar.undoBar).toContainText("now with no time");
        await expect(calendar.lesson("Alpha, no time")).toHaveCount(1);
      },
    );

    signedIn(
      "A group with no usual times and no number of people, and a past lesson",
      async ({ page, request, sessionToken }) => {
        const calendar = await openWith(
          [alpha, { ...beta, lessons: [["2026-06-08", null]] }],
          { page, request, sessionToken, hash: "#/week/2026-06-08" },
        );
        await calendar.lesson("Beta, no time").click();
        const panel = calendar.panel("Beta, Mon 8 Jun");
        await expect(panel).toContainText("No number of people");
        await expect(panel).toContainText("UAH\u00a0250.00");
        await expect(
          panel.getByRole("button", { name: "Change the start time" }),
        ).toHaveCount(0);
        await expect(panel).toContainText("no usual time yet");
        // The word comes with batch 8.8b (call 2 of the approved demo).
        await expect(calendar.section).not.toContainText("To confirm");
        await panel.getByRole("button", { name: "Open the group" }).click();
        await expect(page.getByRole("heading", { name: "Beta" })).toBeVisible();
      },
    );

    signedIn(
      "A given lesson keeps its time, and a lesson that does not count shows no price",
      async ({ page, request, sessionToken }) => {
        const calendar = await openWith(
          [
            {
              ...alpha,
              lessons: [
                [
                  "2026-06-15",
                  "17:00",
                  {
                    status: "completed",
                    closedAt: "2026-06-15T19:00:00.000Z",
                    earned: {
                      priceMinor: 30_000,
                      participants: 2,
                      currency: "UAH",
                    },
                  },
                ],
                ["2026-06-17", "17:00", { status: "postponed" }],
              ],
            },
          ],
          { page, request, sessionToken },
        );
        await calendar.lesson("Alpha, 17:00, given").click();
        const given = calendar.panel("Alpha, Mon 15 Jun");
        await expect(given).toContainText("Given");
        // What was saved on it, and not what the group says now.
        await expect(given).toContainText("UAH\u00a0300.00 × 2 people");
        await expect(
          given.getByRole("button", { name: "Change the start time" }),
        ).toHaveCount(0);

        await calendar.lesson("Alpha, 17:00, needs a new date").click();
        const waiting = calendar.panel("Alpha, Wed 17 Jun");
        await expect(waiting).toContainText("Needs a new date");
        await expect(waiting).not.toContainText("UAH");
      },
    );

    signedIn(
      "An old link to a lesson opens its panel on its own week",
      async ({ page, request, sessionToken }) => {
        const calendar = await openWith(
          [{ ...alpha, lessons: [["2026-07-01", "17:00"]] }],
          { page, request, sessionToken },
        );
        const { lessons } = await serverItems(request, tokenOf(sessionToken));
        await page.goto(`/#/lesson/${lessons[0]?.id ?? ""}`);
        await page.reload();
        await expect(calendar.panel("Alpha, Wed 1 Jul")).toBeVisible();
        await expect(calendar.title).toHaveText("29 Jun – 5 Jul 2026");
      },
    );
  },
);

signedIn.describe(
  "10.4 C22 leaving a form with something typed — decision table testing: changed or not × the way out",
  () => {
    for (const way of ["Escape", "Cancel", "beside", "Back"] as const) {
      signedIn(
        `phone, ${way}: with nothing typed it closes; with a new time it asks first`,
        async ({ page, request, sessionToken }) => {
          const calendar = await openWith([alpha], {
            page,
            request,
            sessionToken,
            size: PHONE,
          });
          const panel = calendar.panel("Alpha, Wed 17 Jun");
          const field = panel.getByLabel("Start time");
          const question = page.getByRole("alertdialog");
          const openForm = async () => {
            await calendar.lesson("Alpha, 19:15").click();
            await expect(panel).toBeVisible();
            await calendar.settled();
            await panel
              .getByRole("button", { name: "Change the start time" })
              .click();
            await expect(field).toBeVisible();
          };
          const leave = async () => {
            if (way === "Escape") await page.keyboard.press("Escape");
            else if (way === "Cancel")
              await panel.getByRole("button", { name: "Cancel" }).click();
            else if (way === "Back") await page.goBack();
            else await page.mouse.click(180, 20);
          };

          await openForm();
          await leave();
          await expect(field).toBeHidden();
          await expect(question).toHaveCount(0);
          if (await panel.isVisible()) {
            await panel.getByRole("button", { name: "Close" }).click();
          }
          await expect(panel).toBeHidden();

          await openForm();
          await field.fill("18:30");
          await leave();
          await expect(question).toBeVisible();
          await calendar.settled();
          await question.getByRole("button", { name: "Keep editing" }).click();
          await expect(field).toHaveValue("18:30");
          await leave();
          await expect(question).toBeVisible();
          await calendar.settled();
          await question.getByRole("button", { name: "Discard it" }).click();
          await expect(field).toBeHidden();
          await expect(calendar.lesson("Alpha, 19:15")).toHaveCount(1);
        },
      );
    }

    signedIn(
      "laptop: an arrow, another lesson and another place ask too",
      async ({ page, request, sessionToken }) => {
        const calendar = await openWith([alpha], {
          page,
          request,
          sessionToken,
        });
        await calendar.addLessonButton.click();
        const panel = calendar.panel("Add lesson");
        await calendar.fillNewLesson({ day: "2026-06-20" });
        const question = page.getByRole("alertdialog");
        for (const press of [
          calendar.nextButton,
          calendar.todayButton,
          calendar.lesson("Alpha, 17:00"),
          page.getByRole("button", { name: "Groups", exact: true }),
        ]) {
          await press.click();
          await expect(question).toBeVisible();
          await calendar.settled();
          await question.getByRole("button", { name: "Keep editing" }).click();
          await expect(panel.getByLabel("Day")).toHaveValue("2026-06-20");
        }
        await expect(calendar.title).toHaveText("15–21 Jun 2026");
        await calendar.nextButton.click();
        await expect(question).toBeVisible();
        await calendar.settled();
        await question.getByRole("button", { name: "Discard it" }).click();
        await expect(calendar.title).toHaveText("22–28 Jun 2026");
        await expect(panel).toBeHidden();
      },
    );
  },
);

signedIn.describe(
  "10.4 C23 the bar with Undo — state transition testing",
  () => {
    const addOn = async (
      calendar: Awaited<ReturnType<typeof openWith>>,
      day: string,
    ) => {
      await calendar.addLessonButton.click();
      await calendar.fillNewLesson({ group: "Alpha", day });
      await calendar
        .panel("Add lesson")
        .getByRole("button", { name: "Add lesson" })
        .click();
      await expect(calendar.undoBar).toBeVisible();
    };

    signedIn(
      "Undo of an added lesson, from another week: the lesson goes, the bar goes, and the server has the planner of before",
      async ({ page, request, sessionToken }) => {
        const token = tokenOf(sessionToken);
        const calendar = await openWith([alpha], {
          page,
          request,
          sessionToken,
        });
        const before = await serverItems(request, token);
        await addOn(calendar, "2026-07-01");
        await calendar.todayButton.click();
        await expect(calendar.title).toHaveText("15–21 Jun 2026");
        await calendar.undoButton.click();
        // The calendar shows the day of the lesson that went.
        await expect(calendar.title).toHaveText("29 Jun – 5 Jul 2026");
        await expect(calendar.lessons).toHaveCount(0);
        await expect(calendar.undoBar).toHaveCount(0);
        await expect(calendar.addLessonButton).toBeFocused();
        await expect
          .poll(async () => (await serverItems(request, token)).lessons.length)
          .toBe(before.lessons.length);
        const after = await serverItems(request, token);
        expect(after.groups.map(({ months }) => months)).toEqual(
          before.groups.map(({ months }) => months),
        );
      },
    );

    signedIn(
      "Undo of a new time; a second step takes the place of the first",
      async ({ page, request, sessionToken }) => {
        const calendar = await openWith([alpha], {
          page,
          request,
          sessionToken,
        });
        await addOn(calendar, "2026-06-19");
        await calendar.lesson("Alpha, 19:15").click();
        const panel = calendar.panel("Alpha, Wed 17 Jun");
        await panel
          .getByRole("button", { name: "Change the start time" })
          .click();
        await panel.getByLabel("Start time").fill("18:30");
        await panel.getByRole("button", { name: "Save" }).click();
        await expect(calendar.undoBar).toContainText("now at 18:30");
        await calendar.undoButton.click();
        await expect(calendar.lesson("Alpha, 19:15")).toBeFocused();
        // The added lesson stays: one step back, and not two.
        await expect(calendar.lessons).toHaveCount(3);
        await expect(calendar.undoBar).toHaveCount(0);
      },
    );

    signedIn(
      "It waits while she is on another place, and an edit there ends it",
      async ({ page, request, sessionToken }) => {
        const calendar = await openWith([alpha], {
          page,
          request,
          sessionToken,
        });
        const places = page.getByRole("navigation", { name: "Places" });
        const go = (name: string) =>
          places.getByRole("button", { name, exact: true }).click();
        await addOn(calendar, "2026-06-19");
        await go("Groups");
        await expect(page.locator("#groupsPage")).toBeVisible();
        await expect(calendar.undoBar).toHaveCount(0);
        await go("Calendar");
        await expect(calendar.undoBar).toBeVisible();
        await go("Groups");
        await page.getByRole("button", { name: "Alpha", exact: true }).click();
        await page.getByRole("button", { name: "Edit group details" }).click();
        await page.getByLabel("Group Name").fill("Alpha 2");
        await page.getByRole("button", { name: "Save", exact: true }).click();
        await go("Calendar");
        await expect(calendar.lesson("Alpha 2, ")).toHaveCount(3);
        await expect(calendar.undoBar).toHaveCount(0);
      },
    );

    signedIn(
      "She closes it, and a change from another device takes it away",
      async ({ page, request, sessionToken }) => {
        const token = tokenOf(sessionToken);
        const calendar = await openWith([alpha], {
          page,
          request,
          sessionToken,
        });
        await addOn(calendar, "2026-06-19");
        await calendar.undoBar.getByRole("button", { name: "Close" }).click();
        await expect(calendar.undoBar).toHaveCount(0);
        await expect(calendar.lessons).toHaveCount(3);

        const answer = nextSaveAnswer(page);
        await addOn(calendar, "2026-06-20");
        await answer;
        await editServer(request, token, (items) => ({
          ...items,
          lessons: items.lessons.filter(
            ({ localDate }) => localDate !== "2026-06-15",
          ),
        }));
        // The tab was away for more than a minute, so it loads again.
        await page.evaluate(() => {
          const show = (state: string) => {
            Object.defineProperty(document, "visibilityState", {
              configurable: true,
              get: () => state,
            });
            document.dispatchEvent(new Event("visibilitychange"));
          };
          show("hidden");
          const now = Date.now();
          Date.now = () => now + 61_000;
          show("visible");
        });
        await expect(calendar.lessons).toHaveCount(3);
        await expect(calendar.undoBar).toHaveCount(0);
      },
    );

    signedIn(
      "phone: the bar stands above the three places, and nothing ends under it",
      async ({ page, request, sessionToken }) => {
        const calendar = await openWith([alpha], {
          page,
          request,
          sessionToken,
          size: PHONE,
        });
        await addOn(calendar, "2026-06-19");
        const bar = await calendar.undoBar.boundingBox();
        const places = await page
          .getByRole("navigation", { name: "Places" })
          .boundingBox();
        expect((bar?.y ?? 0) + (bar?.height ?? 0)).toBeLessThanOrEqual(
          places?.y ?? 0,
        );
        await page.evaluate(() => {
          window.scrollTo(0, document.body.scrollHeight);
        });
        const last = await calendar.weekList
          .locator("[data-date]")
          .last()
          .boundingBox();
        const at = await calendar.undoBar.boundingBox();
        expect((last?.y ?? 0) + (last?.height ?? 0)).toBeLessThanOrEqual(
          at?.y ?? 0,
        );
      },
    );
  },
);

signedIn.describe(
  "10.4 C23 the bar with Undo hides nothing for good — checklist-based testing",
  () => {
    for (const [name, size] of SIZES) {
      signedIn(
        `${name}: at the end of the page the whole calendar stands above the bar`,
        async ({ page, request, sessionToken }) => {
          const calendar = await openWith(demoGroups(), {
            page,
            request,
            sessionToken,
            size,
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
          await expect(calendar.undoBar).toBeVisible();
          await page.evaluate(() => {
            window.scrollTo(0, document.documentElement.scrollHeight);
          });
          const days = name === "phone" ? calendar.weekList : calendar.grid;
          await expect
            .poll(async () => {
              const end = await days.boundingBox();
              const bar = await calendar.undoBar.boundingBox();
              return (end?.y ?? NaN) + (end?.height ?? NaN) <= (bar?.y ?? NaN);
            })
            .toBe(true);
        },
      );
    }
  },
);

signedIn.describe("10.4 C28 the keyboard — checklist-based testing", () => {
  for (const [name, size] of SIZES) {
    signedIn(
      `${name}: in each view Tab reaches each lesson in its order, Enter opens it, and closing gives the focus back`,
      async ({ page, request, sessionToken }) => {
        const calendar = await openWith([alpha, beta], {
          page,
          request,
          sessionToken,
          size,
        });
        // A phone shows the lessons of one day of the month, today at first.
        for (const [view, count] of [
          ["Day", 1],
          ["Week", 3],
          ["Month", name === "phone" ? 1 : 3],
        ] as const) {
          await calendar.showView(view);
          await expect(calendar.view(view)).toBeChecked();
          await expect(calendar.lessons).toHaveCount(count);
          const names = (await calendar.drawn()).map(([, text]) => text);
          await calendar.addLessonButton.focus();
          const reached: string[] = [];
          for (let n = 0; n < 60 && reached.length < names.length; n += 1) {
            await page.keyboard.press("Tab");
            const text = await page.evaluate(
              () =>
                document.activeElement?.querySelector(
                  '[data-testid="calendar-lesson"] .sr-only, [data-testid="calendar-lesson"].sr-only',
                )?.textContent ?? null,
            );
            if (text !== null) reached.push(text);
          }
          expect(reached).toEqual(names);
          await page.keyboard.press("Enter");
          const panel = calendar.panel(/, (Mon|Tue|Wed) \d+ Jun$/);
          await expect(panel).toBeVisible();
          await expect
            .poll(() =>
              panel.evaluate((element) =>
                element.contains(document.activeElement),
              ),
            )
            .toBe(true);
          await page.keyboard.press("Escape");
          await expect(panel).toBeHidden();
          await expect(
            calendar.lesson(names.at(-1) ?? "").last(),
          ).toBeFocused();
        }
      },
    );
  }
});
