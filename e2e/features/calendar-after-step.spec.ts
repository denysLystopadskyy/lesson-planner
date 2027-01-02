import type { Locator, Page } from "@playwright/test";
import { configureTest, expect } from "../ui/fixtures/test";
import type { CalendarPage } from "../ui/pages/calendar-page";
import { brokenWords } from "../ui/support/broken-words";
import { comeBackAfterAMinute } from "../ui/support/come-back";
import { nextSaveAnswer } from "../ui/support/save-signal";
import { editServer, tokenOf } from "../ui/support/server-state";
import {
  boardGroups,
  LAPTOP,
  openWith,
  PHONE,
  type SeedGroup,
} from "../ui/support/calendar-data";

/**
 * Where she is after a step on the calendar — plan batch 10.4, test conditions C37
 * to C39 (docs/plan/p10-04-calendar.md). The two reviews of the first build found
 * that the changed lesson could stand under the bar with Undo, that the month of a
 * phone did not show a new lesson, and that the focus or a press of Back was lost.
 */

const signedIn = configureTest();

const edge = async (part: Locator, side: "top" | "bottom") => {
  const box = await part.boundingBox();
  if (box === null) throw new Error("not on the page");
  return side === "top" ? box.y : box.y + box.height;
};

const openPlace = (page: Page, name: string) =>
  page
    .getByRole("navigation", { name: "Places" })
    .getByRole("button", { name, exact: true })
    .click();

const addLesson = async (calendar: CalendarPage, group: string, day = "") => {
  await calendar.addLessonButton.click();
  await calendar.fillNewLesson({ group, day });
  const panel = calendar.panel("Add lesson");
  await panel.getByRole("button", { name: "Add lesson" }).click();
  await expect(panel).toBeHidden();
};

const changeTime = async (calendar: CalendarPage, lesson: Locator) => {
  await lesson.click();
  await calendar.settled();
  await calendar.changeTimeButton.click();
  await calendar.timeInput.fill("18:15");
  await calendar.saveTimeButton.click();
  await expect(calendar.undoBar).toBeVisible();
};

signedIn.describe(
  "10.4 C37 the lesson of the last step is in view — state transition testing",
  () => {
    for (const size of [PHONE, { width: 320, height: 568 }]) {
      signedIn(
        `${String(size.width)} × ${String(size.height)}: after a new start time it stands above the bar with Undo`,
        async ({ page, request, sessionToken }) => {
          const calendar = await openWith(boardGroups(), {
            page,
            request,
            sessionToken,
            size,
          });
          const lesson = calendar.lessonOn("Evening Talk", "2026-06-18");
          await changeTime(calendar, lesson);
          await expect(lesson).toBeFocused();
          await expect
            .poll(
              async () =>
                (await edge(lesson, "bottom")) <=
                (await edge(calendar.undoBar, "top")),
            )
            .toBe(true);
        },
      );
    }

    for (const [day, title] of [
      ["2026-06-27", "June 2026"],
      ["2026-07-09", "July 2026"],
    ] as const) {
      signedIn(
        `The month on a phone: a lesson added on ${day} is in the list, and it has the focus; Undo leaves that day chosen`,
        async ({ page, request, sessionToken }) => {
          const calendar = await openWith(boardGroups(), {
            page,
            request,
            sessionToken,
            size: PHONE,
          });
          await calendar.showView("Month");
          await addLesson(calendar, "Exam Course", day);
          await expect(calendar.title).toHaveText(title);
          const lesson = calendar.lessonOn("Exam Course", day);
          await expect(lesson).toBeFocused();
          await expect
            .poll(
              async () =>
                (await edge(lesson, "bottom")) <=
                (await edge(calendar.undoBar, "top")),
            )
            .toBe(true);
          await calendar.undoButton.click();
          await expect(lesson).toHaveCount(0);
          await expect(
            calendar.section.locator(`section[data-date="${day}"]`),
          ).toBeVisible();
        },
      );
    }

    signedIn(
      "The month on a phone: Add lesson offers the day that she chose, and a lesson opened by its address has its own day behind it",
      async ({ page, request, sessionToken }) => {
        const calendar = await openWith(boardGroups(), {
          page,
          request,
          sessionToken,
          size: PHONE,
        });
        await calendar.showView("Month");
        await calendar.monthGrid
          .getByRole("button", { name: /^Wed 24 June/ })
          .click();
        await calendar.addLessonButton.click();
        await expect(
          calendar.panel("Add lesson").getByLabel("Day"),
        ).toHaveValue("2026-06-24");
        await calendar.settled();
        await page.keyboard.press("Escape");

        const lesson = calendar.lessonOn("Exam Course", "2026-06-24");
        await lesson.click();
        await page.reload();
        await expect(calendar.panel(/^Exam Course/)).toBeVisible();
        await calendar.settled();
        await page.keyboard.press("Escape");
        await expect(calendar.panel(/^Exam Course/)).toBeHidden();
        await expect(lesson).toBeFocused();
      },
    );

    signedIn(
      "The month on a phone: Today chooses today again",
      async ({ page, request, sessionToken }) => {
        const calendar = await openWith(boardGroups(), {
          page,
          request,
          sessionToken,
          size: PHONE,
        });
        await calendar.showView("Month");
        await calendar.monthGrid
          .getByRole("button", { name: /^Wed 24 June/ })
          .click();
        const list = (day: string) =>
          calendar.section.locator(`section[data-date="${day}"]`);
        await expect(list("2026-06-24")).toBeVisible();
        await calendar.section.getByRole("button", { name: "Today" }).click();
        await expect(list("2026-06-15")).toBeVisible();
        await expect(list("2026-06-24")).toHaveCount(0);
      },
    );

    signedIn(
      "She comes back from Groups: the page is at its top, and the focus does not jump to the lesson of before",
      async ({ page, request, sessionToken }) => {
        const calendar = await openWith(boardGroups(), {
          page,
          request,
          sessionToken,
          size: PHONE,
        });
        const lesson = calendar.lessonOn("Evening Talk", "2026-06-18");
        await changeTime(calendar, lesson);
        await openPlace(page, "Groups");
        await expect(page.locator("#groupsPage")).toBeVisible();
        await openPlace(page, "Calendar");
        await expect(calendar.undoBar).toBeVisible();
        await expect(lesson).toBeVisible();
        await expect(lesson).not.toBeFocused();
        expect(await page.evaluate(() => window.scrollY)).toBe(0);
      },
    );
  },
);

signedIn.describe(
  "10.4 C38 the focus on a laptop after a step — state transition testing",
  () => {
    signedIn(
      "The bar with Undo closed by the keyboard: the focus goes to the title of the period",
      async ({ page, request, sessionToken }) => {
        const calendar = await openWith(boardGroups(), {
          page,
          request,
          sessionToken,
        });
        await changeTime(
          calendar,
          calendar.lessonOn("Evening Talk", "2026-06-18"),
        );
        await calendar.undoBar.getByRole("button", { name: "Close" }).focus();
        await page.keyboard.press("Enter");
        await expect(calendar.undoBar).toHaveCount(0);
        await expect(calendar.title).toBeFocused();
      },
    );

    for (const view of ["Week", "Month"] as const) {
      signedIn(
        `${view}: it goes to the new lesson`,
        async ({ page, request, sessionToken }) => {
          const calendar = await openWith(boardGroups(), {
            page,
            request,
            sessionToken,
            size: LAPTOP,
          });
          await calendar.showView(view);
          await addLesson(calendar, "Beginners A", "2026-06-17");
          await expect(
            calendar.lessonOn("Beginners A", "2026-06-17"),
          ).toBeFocused();
        },
      );
    }

    signedIn(
      "A lesson that stands behind “2 more”: after it is closed the focus is on that button",
      async ({ page, request, sessionToken }) => {
        const busy = ["One", "Two", "Three", "Four", "Five"].map(
          (name): SeedGroup => ({
            name,
            lessons: [["2026-06-17", "17:00"]],
          }),
        );
        const calendar = await openWith(busy, {
          page,
          request,
          sessionToken,
          size: LAPTOP,
        });
        await calendar.showView("Month");
        const more = calendar.section.getByRole("button", {
          name: /2 more lessons/,
        });
        await more.click();
        const day = calendar.panel("Wed 17 Jun");
        await day.getByRole("button", { name: /Two, 17:00/ }).click();
        await expect(calendar.panel(/^Two, /)).toBeVisible();
        await page.keyboard.press("Escape");
        await expect(calendar.panel(/^Two, /)).toBeHidden();
        await expect(more).toBeFocused();
      },
    );

    signedIn(
      "A lesson of the next month, opened from this month and closed: this month again, and the focus is on the lesson",
      async ({ page, request, sessionToken }) => {
        const calendar = await openWith(boardGroups(), {
          page,
          request,
          sessionToken,
          size: LAPTOP,
        });
        await calendar.showView("Month");
        const lesson = calendar.lessonOn("Evening Talk", "2026-07-02");
        await lesson.click();
        await expect(calendar.panel(/^Evening Talk/)).toBeVisible();
        await page.keyboard.press("Escape");
        await expect(calendar.title).toHaveText("June 2026");
        await expect(lesson).toBeFocused();
      },
    );
  },
);

signedIn.describe(
  "10.4 C39 each press of Back does something — state transition testing",
  () => {
    signedIn(
      "Groups, Calendar, the next week, and the month of today: one press of Back leads to Groups",
      async ({ page, request, sessionToken }) => {
        const calendar = await openWith(boardGroups(), {
          page,
          request,
          sessionToken,
        });
        await openPlace(page, "Groups");
        await openPlace(page, "Calendar");
        await calendar.nextButton.click();
        await expect(calendar.title).toHaveText("22–28 Jun 2026");
        await calendar.showView("Month");
        await expect(calendar.title).toHaveText("June 2026");
        await page.goBack();
        await expect(page.locator("#groupsPage")).toBeVisible();
      },
    );

    signedIn(
      "A lesson, and then Add lesson beside it: one press of Back leads to Groups",
      async ({ page, request, sessionToken }) => {
        const calendar = await openWith(boardGroups(), {
          page,
          request,
          sessionToken,
        });
        await openPlace(page, "Groups");
        await openPlace(page, "Calendar");
        await calendar.lessonOn("Teens Club", "2026-06-16").click();
        await expect(calendar.panel(/^Teens Club/)).toBeVisible();
        await calendar.addLessonButton.click();
        await expect(calendar.panel("Add lesson")).toBeVisible();
        await expect(calendar.panel(/^Teens Club/)).toBeHidden();
        await page.goBack();
        await expect(page.locator("#groupsPage")).toBeVisible();
      },
    );

    signedIn(
      "Undo of an added lesson whose panel is open: Back does not lead to the lesson that is gone",
      async ({ page, request, sessionToken }) => {
        const calendar = await openWith(boardGroups(), {
          page,
          request,
          sessionToken,
        });
        await openPlace(page, "Groups");
        await openPlace(page, "Calendar");
        await addLesson(calendar, "Beginners A", "2026-06-17");
        await calendar.lessonOn("Beginners A", "2026-06-17").click();
        await expect(calendar.panel(/^Beginners A/)).toBeVisible();
        await calendar.undoButton.click();
        await expect(calendar.panel(/^Beginners A/)).toBeHidden();
        await page.goBack();
        await expect(page.locator("#groupsPage")).toBeVisible();
      },
    );

    signedIn(
      "July, a lesson, Back, Week, Forward, Month: July stands there again",
      async ({ page, request, sessionToken }) => {
        signedIn.fixme(
          true,
          "DEF-107: an entry remembers an address that is gone",
        );
        const calendar = await openWith(boardGroups(), {
          page,
          request,
          sessionToken,
        });
        await calendar.showView("Month");
        await calendar.nextButton.click();
        await expect(calendar.title).toHaveText("July 2026");
        await calendar.lessonOn("Evening Talk", "2026-07-02").click();
        await expect(calendar.panel(/^Evening Talk/)).toBeVisible();
        await page.goBack();
        await expect(calendar.panel(/^Evening Talk/)).toBeHidden();
        await calendar.showView("Week");
        await page.goForward();
        await expect(calendar.panel(/^Evening Talk/)).toBeVisible();

        await calendar.showView("Month");

        await expect(calendar.title).toHaveText("July 2026");
      },
    );

    for (const [button, title] of [
      ["Payment messages", "Payment messages"],
      ["Add lesson", "Add lesson"],
    ] as const) {
      signedIn(
        `${title} on a phone: Back closes the sheet, and the month stays`,
        async ({ page, request, sessionToken }) => {
          signedIn.fixme(true, "DEF-106: a sheet has no entry in the history");
          const calendar = await openWith(boardGroups(), {
            page,
            request,
            sessionToken,
            size: PHONE,
          });
          await openPlace(page, "Groups");
          await openPlace(page, "Calendar");
          await calendar.showView("Month");
          await page.getByRole("button", { name: button, exact: true }).click();
          await expect(calendar.panel(title)).toBeVisible();

          await page.goBack();

          await expect(calendar.panel(title)).toBeHidden();
          await expect(calendar.title).toHaveText("June 2026");
        },
      );
    }
  },
);

signedIn.describe(
  "10.4 C40 the groups that need a number — scenario-based testing",
  () => {
    signedIn(
      "Enter it: one group after another, with its place in the round, and then the calendar with both in the money",
      async ({ page, request, sessionToken }) => {
        const calendar = await openWith(boardGroups(), {
          page,
          request,
          sessionToken,
          size: PHONE,
        });
        await calendar.money.getByRole("button", { name: "Enter it" }).click();
        for (const [name, place] of [
          ["Exam Course", "1 of 2"],
          ["Saturday Starters", "2 of 2"],
        ] as const) {
          await expect(
            page.getByRole("heading", { name, level: 2 }),
          ).toBeVisible();
          await expect(page.getByText(place, { exact: true })).toBeVisible();
          await page.getByLabel("How many people?").fill("2");
          await expect(page.locator("[data-too-early]")).toHaveCount(0);
          await page.getByRole("button", { name: /^Save/ }).click();
        }
        await expect(calendar.title).toBeVisible();
        await expect(calendar.money).not.toContainText("number of people");
        // 4 × 250 and 2 × 6 × 300 of before, and 2 × 400 and 2 × 200.
        await expect(calendar.amounts.first()).toHaveText("UAH 5,800.00");
      },
    );

    signedIn(
      "A lesson of a group with no usual time leads to its details in one press",
      async ({ page, request, sessionToken }) => {
        const calendar = await openWith(boardGroups(), {
          page,
          request,
          sessionToken,
        });
        await calendar.lessonOn("Exam Course", "2026-06-17").click();
        const panel = calendar.panel(/^Exam Course/);
        await panel.getByRole("button", { name: "Enter details" }).click();
        await expect(page.getByLabel("How many people?")).toBeVisible();
      },
    );
  },
);

signedIn.describe(
  "10.4 C40 the names on Groups when a group needs details — boundary value analysis of the width",
  () => {
    for (const width of [320, 375]) {
      signedIn(
        `${String(width)} pixels: no name breaks inside a word${width === 375 ? ", and “Exam Course” has one line" : ""}`,
        async ({ page, request, sessionToken }) => {
          await openWith(boardGroups(), {
            page,
            request,
            sessionToken,
            size: { width, height: 667 },
          });
          await openPlace(page, "Groups");
          const names = page.getByTestId("group-card-name");
          await expect(names).toHaveCount(5);
          expect(await brokenWords(names)).toEqual([]);
          if (width === 375) {
            const exam = names.filter({ hasText: "Exam Course" });
            expect(
              await exam.getByRole("button").evaluate((name) => {
                const range = document.createRange();
                range.selectNodeContents(name);
                return range.getClientRects().length;
              }),
            ).toBe(1);
          }
        },
      );
    }
  },
);

signedIn.describe(
  "10.4 C41 another device saves while a panel is open — state transition testing",
  () => {
    signedIn(
      "No load comes in under an open Add lesson; it comes when the panel is closed",
      async ({ page, request, sessionToken }) => {
        const token = tokenOf(sessionToken);
        const calendar = await openWith(boardGroups(), {
          page,
          request,
          sessionToken,
        });
        await expect(calendar.lessons).toHaveCount(7);
        await calendar.addLessonButton.click();
        const panel = calendar.panel("Add lesson");
        await panel.getByLabel("Group").selectOption("Teens Club");
        await comeBackAfterAMinute(page, () =>
          editServer(request, token, (items) => ({
            ...items,
            lessons: items.lessons.filter(
              ({ localDate }) => localDate !== "2026-06-15",
            ),
          })),
        );
        await expect(panel.getByLabel("Group")).toHaveValue(/./);
        await expect(calendar.lessons).toHaveCount(7);
        await panel.getByRole("button", { name: "Cancel" }).click();
        await expect(
          page.getByRole("button", { name: "Discard it" }),
        ).toBeVisible();
        await calendar.settled();
        await page.getByRole("button", { name: "Discard it" }).click();
        await expect(calendar.lessons).toHaveCount(6);
      },
    );

    signedIn(
      "Use the saved version closes the panel and ends the offer of Undo",
      async ({ page, request, sessionToken }) => {
        const token = tokenOf(sessionToken);
        const calendar = await openWith(boardGroups(), {
          page,
          request,
          sessionToken,
        });
        // The signs are stored first, so that only the lesson is in question.
        const first = nextSaveAnswer(page);
        await addLesson(calendar, "Beginners A", "2026-06-19");
        await first;
        await editServer(request, token, (items) => ({
          ...items,
          lessons: items.lessons.map((lesson) =>
            lesson.localDate === "2026-06-18"
              ? { ...lesson, startTime: "20:00" }
              : lesson,
          ),
        }));
        await changeTime(
          calendar,
          calendar.lessonOn("Evening Talk", "2026-06-18"),
        );
        await calendar.addLessonButton.click();
        await expect(calendar.panel("Add lesson")).toBeVisible();
        await page
          .getByRole("button", { name: "Use the saved version" })
          .click();
        await expect(calendar.panel("Add lesson")).toBeHidden();
        await expect(calendar.undoBar).toHaveCount(0);
        await expect(
          calendar.lessonOn("Evening Talk", "2026-06-18"),
        ).toContainText("20:00");
      },
    );
  },
);

const inWarsaw = configureTest({
  accountTimeZone: "Europe/Warsaw",
  timezoneId: "America/New_York",
});
inWarsaw(
  "10.4 C18 the line of now — equivalence partitioning: it stands at the time of the account, and not of the device",
  async ({ page, request, sessionToken }) => {
    // 12:00 UTC is 14:00 in Warsaw and 08:00 in New York.
    const calendar = await openWith(boardGroups(), {
      page,
      request,
      sessionToken,
    });
    const line = calendar.section.locator('[class*="nowLine"]');
    await expect(line).toBeVisible();
    const hour = calendar.section.getByText("14:00", { exact: true });
    await expect
      .poll(async () =>
        Math.abs((await edge(line, "top")) - (await edge(hour, "top"))),
      )
      .toBeLessThan(12);
  },
);
