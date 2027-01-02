import type { Page } from "@playwright/test";
import { configureTest, expect } from "../ui/fixtures/test";
import {
  demoGroups,
  LAPTOP,
  openWith,
  PHONE,
  type SeedGroup,
} from "../ui/support/calendar-data";

/**
 * The calendar in day, week and month, and the money of the period — plan batch
 * 10.4, test conditions C15 to C19 (docs/plan/p10-04-calendar.md).
 *
 * The clock is fixed at Monday 15 June 2026, 12:00 UTC. All groups, prices and
 * dates are invented.
 */

const SIZES = [
  ["laptop", LAPTOP],
  ["phone", PHONE],
] as const;

const signedIn = configureTest();
const goTo = async (page: Page, hash: string) => {
  await page.evaluate((next) => {
    window.location.hash = next;
  }, hash);
};

const uah = (amount: string) => `UAH\u00a0${amount}`;
const pln = (amount: string) => `PLN\u00a0${amount}`;

/** One person at UAH 100, so the money is the number of lessons × 100. */
const boundaries: SeedGroup = {
  name: "Solo",
  priceMinor: 10_000,
  participants: 1,
  lessons: [
    "2026-05-31",
    "2026-06-01",
    "2026-06-14",
    "2026-06-15",
    "2026-06-16",
    "2026-06-21",
    "2026-06-22",
    "2026-06-30",
    "2026-07-01",
  ].map((date) => [date, "17:00"]),
};

signedIn.describe(
  "10.4 C15 the money fits the period on screen — 3-value boundary value analysis",
  () => {
    for (const [name, size] of SIZES) {
      signedIn(
        `${name}: day, week and month, and the periods beside them`,
        async ({ page, request, sessionToken }) => {
          const calendar = await openWith([boundaries], {
            page,
            request,
            sessionToken,
            size,
          });
          const shows = async (title: string, amount: string) => {
            await expect(calendar.title).toHaveText(title);
            await expect(calendar.amounts).toHaveText([uah(amount)]);
          };

          await shows("15–21 Jun 2026", "300.00");
          await calendar.previousButton.click();
          await shows("8–14 Jun 2026", "100.00");
          await calendar.nextButton.click();
          await calendar.nextButton.click();
          await shows("22–28 Jun 2026", "100.00");
          await calendar.todayButton.click();
          await shows("15–21 Jun 2026", "300.00");

          await calendar.showView("Day");
          await shows("Mon 15 Jun 2026", "100.00");
          await calendar.previousButton.click();
          await shows("Sun 14 Jun 2026", "100.00");
          await calendar.previousButton.click();
          await shows("Sat 13 Jun 2026", "0.00");
          await calendar.todayButton.click();

          // 31 May and 1 July are drawn with June on a laptop, and do not count.
          await calendar.showView("Month");
          await shows("June 2026", "700.00");
          await calendar.nextButton.click();
          await shows("July 2026", "100.00");
          await calendar.previousButton.click();
          await calendar.previousButton.click();
          await shows("May 2026", "100.00");
        },
      );
    }

    signedIn(
      "Two currencies, hers first, and a group with no number of people",
      async ({ page, request, sessionToken }) => {
        const calendar = await openWith(demoGroups({ participants: null }), {
          page,
          request,
          sessionToken,
        });
        await expect(calendar.money).toHaveAccessibleName("Money, 15–21 Jun");
        await expect(calendar.money).toContainText("If every lesson is given");
        // 2 × 4 × 250 and 2 × 5 × 300; 2 × 3 × 60.
        await expect(calendar.amounts).toHaveText([
          uah("5,000.00"),
          pln("360.00"),
        ]);
        await expect(calendar.money).toContainText(
          "Exam Prep has no number of people, so it is not in this amount.",
        );
      },
    );

    signedIn(
      "Enter it leads to the people and the times of that group, and back",
      async ({ page, request, sessionToken }) => {
        const calendar = await openWith(demoGroups({ participants: null }), {
          page,
          request,
          sessionToken,
        });
        await calendar.money.getByRole("button", { name: "Enter it" }).click();
        await expect(
          page.getByRole("heading", { name: "Exam Prep" }),
        ).toBeVisible();
        await page.getByLabel("How many people?").fill("2");
        await page.getByRole("button", { name: "Save", exact: true }).click();
        await expect(calendar.amounts).toHaveText([
          uah("5,800.00"),
          pln("360.00"),
        ]);
        await expect(calendar.money).not.toContainText("number of people");
      },
    );
  },
);

signedIn.describe(
  "10.4 C16 the live library shows the days of the app — boundary value analysis",
  () => {
    signedIn(
      "Weeks and months at their ends, at the ends of a year and where the clocks change",
      async ({ page, request, sessionToken }) => {
        const calendar = await openWith([boundaries], {
          page,
          request,
          sessionToken,
        });
        const ends = async () => {
          const days = await calendar.days();
          return [days[0], days.at(-1), days.length];
        };
        for (const [date, title, first, last] of [
          ["2026-06-14", "8–14 Jun 2026", "2026-06-08", "2026-06-14"],
          ["2026-06-22", "22–28 Jun 2026", "2026-06-22", "2026-06-28"],
          [
            "2027-01-01",
            "28 Dec 2026 – 3 Jan 2027",
            "2026-12-28",
            "2027-01-03",
          ],
          ["2027-03-28", "22–28 Mar 2027", "2027-03-22", "2027-03-28"],
          ["2026-10-25", "19–25 Oct 2026", "2026-10-19", "2026-10-25"],
        ] as const) {
          await goTo(page, `#/week/${date}`);
          await expect(calendar.title).toHaveText(title);
          await expect.poll(ends).toEqual([first, last, 7]);
        }
        // A month is drawn from a Monday to a Sunday.
        for (const [month, title, first, last, count] of [
          ["2026-06", "June 2026", "2026-06-01", "2026-07-05", 35],
          ["2026-12", "December 2026", "2026-11-30", "2027-01-03", 35],
          ["2027-02", "February 2027", "2027-02-01", "2027-02-28", 28],
          ["2027-03", "March 2027", "2027-03-01", "2027-04-04", 35],
          ["2026-08", "August 2026", "2026-07-27", "2026-09-06", 42],
        ] as const) {
          await goTo(page, `#/month/${month}`);
          await expect(calendar.title).toHaveText(title);
          await expect.poll(ends).toEqual([first, last, count]);
        }
        for (const date of ["2026-12-31", "2027-03-28"]) {
          await goTo(page, `#/day/${date}`);
          await expect.poll(ends).toEqual([date, date, 1]);
        }
      },
    );
  },
);

signedIn.describe(
  "10.4 C17 the calendar opens in the view used last — state transition testing",
  () => {
    signedIn(
      "First the week; then each view that she chose, on today, after a reload",
      async ({ page, request, sessionToken }) => {
        const calendar = await openWith([boundaries], {
          page,
          request,
          sessionToken,
        });
        await expect(calendar.view("Week")).toBeChecked();
        for (const [view, title] of [
          ["Month", "June 2026"],
          ["Day", "Mon 15 Jun 2026"],
          ["Week", "15–21 Jun 2026"],
        ] as const) {
          await calendar.showView(view);
          await expect(calendar.title).toHaveText(title);
          await page.reload();
          await expect(calendar.view(view)).toBeChecked();
          await expect(calendar.title).toHaveText(title);
        }
      },
    );

    signedIn(
      "Another view of a period without today opens on its first day, and Back leads to the page before",
      async ({ page, request, sessionToken }) => {
        const calendar = await openWith([boundaries], {
          page,
          request,
          sessionToken,
        });
        await calendar.nextButton.click();
        await calendar.showView("Day");
        await expect(calendar.title).toHaveText("Mon 22 Jun 2026");
        // One step back is the page before the arrow, in the view of now.
        await page.goBack();
        await expect(calendar.title).toHaveText("Mon 15 Jun 2026");
        await page.goForward();
        await expect(calendar.title).toHaveText("Mon 22 Jun 2026");
        await calendar.showView("Month");
        // June has today in it, so this is the calendar of today again.
        await expect(calendar.title).toHaveText("June 2026");
        await calendar.showView("Week");
        await expect(calendar.title).toHaveText("15–21 Jun 2026");
      },
    );
  },
);

const warsaw = configureTest({
  accountTimeZone: "Europe/Warsaw",
  timezoneId: "America/Los_Angeles",
  // Sunday 23:30 in Warsaw in summer, and 14:30 on the device.
  now: new Date("2026-06-21T21:30:00.000Z"),
});

warsaw(
  "10.4 C17 today is the day of the account, one minute and half an hour before midnight — boundary value analysis",
  async ({ page, request, sessionToken }) => {
    const calendar = await openWith([boundaries], {
      page,
      request,
      sessionToken,
    });
    await expect(calendar.title).toHaveText("15–21 Jun 2026");
    await expect(
      calendar.grid.locator('[aria-current="date"]').first(),
    ).toHaveAttribute("data-date", "2026-06-21");
    await page.clock.setFixedTime(new Date("2026-06-21T22:00:00.000Z"));
    await page.reload();
    await expect(calendar.title).toHaveText("22–28 Jun 2026");
  },
);

signedIn.describe(
  "10.4 C18 each lesson stands at its own day and time — equivalence partitioning",
  () => {
    const states: SeedGroup = {
      name: "Alpha",
      lessons: [
        ["2026-06-15", "17:00"],
        ["2026-06-16", null],
        [
          "2026-06-17",
          "17:00",
          {
            status: "completed",
            closedAt: "2026-06-17T19:00:00.000Z",
            earned: { priceMinor: 25_000, participants: 4, currency: "UAH" },
          },
        ],
        ["2026-06-18", "17:00", { status: "cancelled" }],
        ["2026-06-19", "17:00", { status: "postponed" }],
        // It ends at 01:00 on Monday of the next week.
        ["2026-06-21", "23:30"],
      ],
    };
    const DRAWN = [
      ["2026-06-15", "Alpha, 17:00, planned"],
      ["2026-06-16", "Alpha, no time, planned"],
      ["2026-06-17", "Alpha, 17:00, given"],
      ["2026-06-18", "Alpha, 17:00, cancelled"],
      ["2026-06-19", "Alpha, 17:00, needs a new date"],
      ["2026-06-21", "Alpha, 23:30, planned"],
    ];

    for (const [name, size] of SIZES) {
      signedIn(
        `${name}: with and without a time, in each state, and one that ends after midnight`,
        async ({ page, request, sessionToken }) => {
          const calendar = await openWith([states], {
            page,
            request,
            sessionToken,
            size,
          });
          await expect(calendar.lessons).toHaveCount(DRAWN.length);
          const inOrder = (drawn: string[][]) => [...drawn].sort();
          expect(inOrder(await calendar.drawn())).toEqual(inOrder(DRAWN));
          await calendar.nextButton.click();
          await expect(calendar.title).toHaveText("22–28 Jun 2026");
          await expect(calendar.lessons).toHaveCount(0);
        },
      );
    }

    signedIn(
      "A lesson with a time stands beside its hour, and one with none in the row No time",
      async ({ page, request, sessionToken }) => {
        const calendar = await openWith([states], {
          page,
          request,
          sessionToken,
        });
        const hour = await calendar.grid
          .getByText("17:00", { exact: true })
          .first()
          .boundingBox();
        const lesson = await calendar
          .lesson("Alpha, 17:00, planned")
          .boundingBox();
        expect(Math.abs((hour?.y ?? 0) - (lesson?.y ?? 99))).toBeLessThan(12);
        const row = calendar.grid.getByRole("row", { name: /^No time/ });
        await expect(
          row.getByRole("button", { name: "Alpha, no time, planned" }),
        ).toBeVisible();
      },
    );
  },
);

const clockChange = configureTest({
  accountTimeZone: "Europe/Warsaw",
  timezoneId: "America/Los_Angeles",
});
clockChange(
  "10.4 C18 a lesson at 02:30 on the days when the clocks change, seen from another zone — error guessing",
  async ({ page, request, sessionToken }) => {
    const calendar = await openWith(
      [
        {
          name: "Night",
          lessons: [
            ["2026-10-25", "02:30"],
            ["2027-03-14", "02:30"],
            ["2027-03-28", "02:30"],
          ],
        },
      ],
      { page, request, sessionToken, hash: "#/week/2026-10-25" },
    );
    await expect(calendar.lessons).toHaveCount(1);
    expect(await calendar.drawn()).toEqual([
      ["2026-10-25", "Night, 02:30, planned"],
    ]);
    await goTo(page, "#/week/2027-03-28");
    await expect(calendar.title).toHaveText("22–28 Mar 2027");
    await expect
      .poll(() => calendar.drawn())
      .toEqual([["2027-03-28", "Night, 02:30, planned"]]);

    // On this night the clock of the device has no 02:30, and hers has one.
    await goTo(page, "#/week/2027-03-14");
    await expect(calendar.title).toHaveText("8–14 Mar 2027");
    await expect(calendar.lessons).toHaveCount(1);
    const two = await calendar.grid
      .getByText("02:00", { exact: true })
      .boundingBox();
    const lesson = await calendar.lessons.boundingBox();
    // Half an hour is half of the 38 pixels of an hour.
    const below = (lesson?.y ?? NaN) - (two?.y ?? NaN);
    expect(below).toBeGreaterThan(10);
    expect(below).toBeLessThan(30);
  },
);

signedIn.describe(
  "10.4 C19 lessons at the same time — 3-value boundary value analysis",
  () => {
    const atOnce = (count: number): SeedGroup[] =>
      Array.from({ length: count }, (_, at) => ({
        name: `Group ${String(at + 1)}`,
        lessons: [["2026-06-17", "17:00"]],
      }));

    for (const [count, side, more] of [
      [1, 1, null],
      [2, 2, null],
      [3, 3, null],
      [4, 3, "1 more lesson"],
      [5, 3, "2 more lessons"],
    ] as const) {
      signedIn(
        `${String(count)} at once: ${String(side)} side by side${more === null ? "" : `, and “${more}” opens the day`}`,
        async ({ page, request, sessionToken }) => {
          const calendar = await openWith(atOnce(count), {
            page,
            request,
            sessionToken,
          });
          await expect(calendar.lessons).toHaveCount(side);
          const boxes = await calendar.lessons.evaluateAll((lessons) =>
            lessons.map((lesson) => {
              const { left, right, top } = lesson.getBoundingClientRect();
              return { left, right, top };
            }),
          );
          boxes.slice(1).forEach((box, at) => {
            // Side by side and not over each other; a browser rounds to 1/64.
            expect(box.left).toBeGreaterThan((boxes[at]?.right ?? 0) - 0.1);
            expect(box.top).toBe(boxes[0]?.top);
          });
          const button = calendar.grid.getByRole("button", {
            name: /more lessons?/,
          });
          await expect(button).toHaveCount(more === null ? 0 : 1);
          // In the month a cell holds three, in the same way.
          await calendar.showView("Month");
          await expect(calendar.lessons).toHaveCount(side);
          if (more === null) return;
          await expect(button).toHaveAccessibleName(new RegExp(more));
          await button.click();
          const day = calendar.panel("Wed 17 Jun");
          await expect(
            day.getByRole("button", { name: /^Group \d, 17:00/ }),
          ).toHaveCount(count);
          // And only ours opens, not the list that the library has of its own.
          await expect(
            page.getByRole("button", { name: /^Group \d, 17:00/ }),
          ).toHaveCount(side + count);
        },
      );
    }
  },
);

signedIn.describe(
  "10.4 C30 the phone, 375 × 667 — checklist-based testing",
  () => {
    signedIn(
      "The week is a list of all seven days, with “No lessons” on a free one",
      async ({ page, request, sessionToken }) => {
        const calendar = await openWith(demoGroups(), {
          page,
          request,
          sessionToken,
          size: PHONE,
        });
        await expect(calendar.weekList.locator("[data-date]")).toHaveCount(7);
        await expect(
          calendar.weekList.locator('[data-date="2026-06-21"]'),
        ).toContainText("No lessons");
        expect(await calendar.drawn()).toEqual([
          ["2026-06-15", "Beginners A, 17:00, planned"],
          ["2026-06-16", "Teens Club, 18:00, planned"],
          ["2026-06-17", "Beginners A, 17:00, planned"],
          ["2026-06-17", "Conversation, 17:30, planned"],
          ["2026-06-18", "Teens Club, 18:00, planned"],
          ["2026-06-19", "Exam Prep, no time, planned"],
          ["2026-06-20", "Conversation, 10:00, planned"],
        ]);
      },
    );

    signedIn(
      "The month is a grid of days; a tap on a day shows its lessons",
      async ({ page, request, sessionToken }) => {
        const calendar = await openWith(demoGroups(), {
          page,
          request,
          sessionToken,
          size: PHONE,
          hash: "#/month/2026-06",
        });
        const day = calendar.monthGrid.getByRole("button", {
          name: "Wed 17 June, 2 lessons",
        });
        await day.click();
        await expect(day).toHaveAttribute("aria-pressed", "true");
        await expect(calendar.lesson("Conversation, 17:30")).toBeInViewport();
        expect(await calendar.drawn()).toEqual([
          ["2026-06-17", "Beginners A, 17:00, planned"],
          ["2026-06-17", "Conversation, 17:30, planned"],
        ]);
      },
    );
  },
);
