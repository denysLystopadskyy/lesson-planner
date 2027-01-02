import AxeBuilder from "@axe-core/playwright";
import { configureTest, expect } from "../ui/fixtures/test";
import {
  demoGroups,
  LAPTOP,
  openWith,
  PHONE,
  type SeedGroup,
} from "../ui/support/calendar-data";
import { serverItems, tokenOf } from "../ui/support/server-state";

/**
 * The groups on the calendar: the payment messages of the month, **Show**, and
 * the letters — plan batch 10.4, test conditions C24 to C27, C29 and C32
 * (docs/plan/p10-04-calendar.md).
 *
 * The clock is fixed at Monday 15 June 2026, 12:00 UTC. All groups, prices and
 * dates are invented.
 */

const signedIn = configureTest({ clipboard: "working" });
const SIZES = [
  ["laptop", LAPTOP],
  ["phone", PHONE],
] as const;

signedIn.describe(
  "10.4 C24 the payment message through the month — scenario-based testing",
  () => {
    for (const [name, size] of SIZES) {
      signedIn(
        `${name}: 4 taps through the month, and the text is the one of Groups`,
        async ({ page, request, sessionToken }) => {
          const calendar = await openWith(demoGroups(), {
            page,
            request,
            sessionToken,
            size,
          });
          const message = page.getByRole("textbox", {
            name: "Payment message",
          });
          // 1. Month, 2. Payment messages, 3. Copy message, 4. Copy & Close.
          await calendar.showView("Month");
          await calendar.section
            .getByRole("button", { name: "Payment messages" })
            .click();
          const panel = calendar.panel("Payment messages, June");
          await expect(panel.getByRole("listitem")).toHaveCount(4);
          await calendar.settled();
          const row = panel
            .getByRole("listitem")
            .filter({ hasText: "Beginners A" });
          await expect(row).toContainText("9 lessons");
          await expect(row).toContainText("UAH\u00a02,250.00");
          await row.getByRole("button", { name: /^Copy message/ }).click();
          const text = await message.inputValue();
          expect(text).toContain("In June, we will have 9 lessons");
          expect(text).toContain("UAH\u00a02,250.00");
          await page.getByRole("button", { name: "Copy & Close" }).click();
          await expect(message).toBeHidden();
          // She is back at the list, for the next group.
          await expect(row).toBeVisible();
          await panel.getByRole("button", { name: "Close" }).click();

          await page
            .getByRole("button", { name: "Groups", exact: true })
            .click();
          await page
            .getByRole("button", { name: "Copy message: Beginners A" })
            .click();
          await expect(message).toHaveValue(text);
        },
      );
    }

    for (const [name, size] of SIZES) {
      signedIn(
        `${name}: the payment message has the same title and the same buttons in the same places as on Groups`,
        async ({ page, request, sessionToken }) => {
          const calendar = await openWith(demoGroups(), {
            page,
            request,
            sessionToken,
            size,
          });
          const dialog = page.getByRole("dialog", {
            name: "Payment message",
            exact: true,
          });
          const partsOf = async () => {
            await expect(dialog).toBeVisible();
            await calendar.settled();
            const parts = dialog
              .getByRole("heading")
              .or(dialog.getByRole("button"));
            return Promise.all(
              (await parts.all()).map(async (part) => ({
                name:
                  (await part.getAttribute("aria-label")) ??
                  (await part.textContent()),
                box: await part.boundingBox(),
              })),
            );
          };
          await calendar.showView("Month");
          await calendar.section
            .getByRole("button", { name: "Payment messages" })
            .click();
          const panel = calendar.panel("Payment messages, June");
          await calendar.settled();
          await panel
            .getByRole("button", { name: "Copy message: Beginners A" })
            .click();
          const fromCalendar = await partsOf();
          expect(fromCalendar.length).toBeGreaterThanOrEqual(4);
          await page.keyboard.press("Escape");
          await expect(dialog).toBeHidden();
          await panel.getByRole("button", { name: "Close" }).click();
          await page
            .getByRole("button", { name: "Groups", exact: true })
            .click();
          await page
            .getByRole("button", { name: "Copy message: Beginners A" })
            .click();
          expect(await partsOf()).toEqual(fromCalendar);
        },
      );
    }

    signedIn(
      "A month with a lesson and no price of its own, a moved lesson, and a month with none",
      async ({ page, request, sessionToken }) => {
        const groups: SeedGroup[] = [
          {
            name: "Alpha",
            months: {},
            lessons: [
              ["2026-06-17", "17:00"],
              // It was planned for June, so June pays for it.
              ["2026-07-01", "17:00", { chargedMonth: "2026-06" }],
            ],
          },
        ];
        const calendar = await openWith(groups, {
          page,
          request,
          sessionToken,
          hash: "#/month/2026-06",
        });
        const open = calendar.section.getByRole("button", {
          name: "Payment messages",
        });
        await open.click();
        await expect(calendar.panel("Payment messages, June")).toContainText(
          "2 lessons",
        );
        await calendar
          .panel("Payment messages, June")
          .getByRole("button", { name: /^Copy message/ })
          .click();
        await expect(
          page.getByRole("textbox", { name: "Payment message" }),
        ).toHaveValue(/In June, we will have 2 lessons/);
        await page.getByRole("button", { name: "Cancel" }).click();
        await calendar
          .panel("Payment messages, June")
          .getByRole("button", { name: "Close" })
          .click();
        await calendar.nextButton.click();
        await open.click();
        await expect(calendar.panel("Payment messages, July")).toContainText(
          "No lessons to pay for in July 2026.",
        );
        // The row on Groups says the same as the message.
        await page.getByRole("button", { name: "Groups", exact: true }).click();
        await expect(page.getByTestId("group-card-lesson-count")).toHaveText(
          "each person, 2 lessons",
        );
      },
    );
  },
);

signedIn.describe(
  "10.4 C24 what Payment messages lists — equivalence partitioning",
  () => {
    signedIn(
      "A month with a price of its own: the list and the message have that price",
      async ({ page, request, sessionToken }) => {
        const calendar = await openWith(
          [
            {
              name: "Alpha",
              priceMinor: 25_000,
              months: { "2026-06": 31_000 },
              lessons: [
                ["2026-06-15", "17:00"],
                ["2026-06-17", "17:00"],
              ],
            },
          ],
          { page, request, sessionToken, hash: "#/month/2026-06" },
        );
        await calendar.section
          .getByRole("button", { name: "Payment messages" })
          .click();
        const panel = calendar.panel("Payment messages");
        await expect(panel).toContainText("UAH\u00a0620.00");
        await panel.getByRole("button", { name: /^Copy message/ }).click();
        await expect(
          page.getByRole("textbox", { name: "Payment message" }),
        ).toHaveValue(/UAH\u00a0620\.00/);
      },
    );

    signedIn(
      "A group that Show hides is in the list too",
      async ({ page, request, sessionToken }) => {
        const calendar = await openWith(demoGroups(), {
          page,
          request,
          sessionToken,
          hash: "#/month/2026-06",
        });
        await calendar.section
          .getByRole("group", { name: "Show groups" })
          .getByRole("button", { name: "Teens Club" })
          .click();
        await calendar.section
          .getByRole("button", { name: "Payment messages" })
          .click();
        await expect(
          calendar.panel("Payment messages").getByRole("listitem"),
        ).toHaveText([
          /Beginners A/,
          /Conversation/,
          /Exam Prep/,
          /Teens Club/,
        ]);
      },
    );
  },
);

signedIn.describe(
  "10.4 C25 Show hides a group — state transition testing",
  () => {
    for (const [name, size] of SIZES) {
      signedIn(
        `${name}: one hidden, all hidden, shown again, and all back after a reload`,
        async ({ page, request, sessionToken }) => {
          const calendar = await openWith(demoGroups(), {
            page,
            request,
            sessionToken,
            size,
          });
          const isPhone = size === PHONE;
          const toggle = async (group: string) => {
            if (!isPhone) {
              await calendar.section
                .getByRole("group", { name: "Show groups" })
                .getByRole("button", { name: group })
                .click();
              return;
            }
            await calendar.section
              .getByRole("button", { name: /^Show/ })
              .click();
            const sheet = calendar.panel("Show groups");
            await expect(sheet).toBeVisible();
            await calendar.settled();
            await sheet.getByRole("checkbox", { name: group }).click();
            await sheet.getByRole("button", { name: "Done" }).click();
            await expect(sheet).toBeHidden();
          };
          await expect(calendar.lessons).toHaveCount(7);
          await toggle("Teens Club");
          await expect(calendar.lessons).toHaveCount(5);
          await expect(calendar.money).toHaveAccessibleName(
            "Money, 15–21 Jun, 3 of 4 groups",
          );
          // 2 × 4 × 250 and 1 × 2 × 400.
          await expect(calendar.amounts).toHaveText([
            "UAH\u00a02,800.00",
            "PLN\u00a0360.00",
          ]);
          for (const group of ["Beginners A", "Conversation", "Exam Prep"]) {
            await toggle(group);
          }
          await expect(calendar.lessons).toHaveCount(0);
          await expect(calendar.money).toHaveAccessibleName(
            "Money, 15–21 Jun, 0 of 4 groups",
          );
          await toggle("Teens Club");
          await expect(calendar.lessons).toHaveCount(2);
          await page.reload();
          await expect(calendar.lessons).toHaveCount(7);
          await expect(calendar.money).toHaveAccessibleName("Money, 15–21 Jun");
        },
      );
    }

    signedIn(
      "A lesson added to a hidden group shows the group again",
      async ({ page, request, sessionToken }) => {
        const calendar = await openWith(demoGroups(), {
          page,
          request,
          sessionToken,
        });
        await calendar.section
          .getByRole("group", { name: "Show groups" })
          .getByRole("button", { name: "Beginners A" })
          .click();
        await expect(calendar.lessons).toHaveCount(5);
        await calendar.addLessonButton.click();
        await calendar.fillNewLesson({
          group: "Beginners A",
          day: "2026-06-18",
        });
        await calendar
          .panel("Add lesson")
          .getByRole("button", { name: "Add lesson" })
          .click();
        await expect(calendar.lessons).toHaveCount(8);
      },
    );
  },
);

signedIn.describe(
  "10.4 C26 the letters in Edit — 3-value boundary value analysis and equivalence partitioning",
  () => {
    signedIn(
      "0, 1, 2 and 3 letters, a space, letters of another group, and a new name",
      async ({ page, request, sessionToken }) => {
        const calendar = await openWith(demoGroups(), {
          page,
          request,
          sessionToken,
        });
        const badge = calendar
          .lesson("Beginners A, 17:00")
          .first()
          .getByText("BA", { exact: true });
        await expect(badge).toBeVisible();
        await page.getByRole("button", { name: "Groups", exact: true }).click();
        const row = page.locator('[data-group-name="Beginners A"]');
        await expect(row).toContainText("BA");
        await row
          .getByRole("button", { name: "Beginners A", exact: true })
          .click();
        await page.getByRole("button", { name: "Edit group details" }).click();
        const letters = page.getByLabel("Letters");
        const save = page.getByRole("button", { name: "Save", exact: true });
        await expect(letters).toHaveValue("BA");
        for (const [text, reason] of [
          ["", "Type one or two letters or digits, for example TC."],
          ["ABC", "Type one or two letters or digits, for example TC."],
          ["A B", "Type one or two letters or digits, for example TC."],
          ["tc", "“Teens Club” has these letters. Choose others."],
        ] as const) {
          await letters.fill(text);
          await save.click();
          await expect(page.getByRole("alert")).toHaveText(reason);
          await expect(letters).toBeFocused();
        }
        await letters.fill("m");
        await page.getByLabel("Group Name").fill("Monday Group");
        await save.click();
        await expect(
          page.getByRole("heading", { name: "Monday Group" }),
        ).toBeVisible();

        // Every group has a saved sign now, and only hers has other letters.
        await expect
          .poll(async () =>
            (await serverItems(request, tokenOf(sessionToken))).groups.map(
              ({ name, color, letters: own }) => [name, color, own],
            ),
          )
          .toEqual([
            ["Monday Group", 1, "M"],
            ["Teens Club", 2, "TC"],
            ["Conversation", 3, "CO"],
            ["Exam Prep", 4, "EP"],
          ]);
        // Another new name leaves the letters alone.
        await page.getByRole("button", { name: "Edit group details" }).click();
        await page.getByLabel("Group Name").fill("Other Name");
        await save.click();
        await page
          .getByRole("button", { name: "Calendar", exact: true })
          .click();
        await expect(
          calendar
            .lesson("Other Name, 17:00")
            .first()
            .getByText("M", { exact: true }),
        ).toBeVisible();
      },
    );
  },
);

signedIn.describe(
  "10.4 C27 the security policy holds with the library — checklist-based testing",
  () => {
    signedIn(
      "No violation by the calendar in any view, with a panel, with “2 more” and on a phone; a planted one is found",
      async ({ page, request, sessionToken }) => {
        // Before any picture: in WebKit a screenshot itself breaks the policy.
        await page.addInitScript(() => {
          const seen: string[] = [];
          Object.assign(window, { policyBreaks: seen });
          document.addEventListener("securitypolicyviolation", (event) => {
            seen.push(`${event.violatedDirective} ${event.blockedURI}`);
          });
        });
        const breaks = () =>
          page.evaluate(
            () =>
              (window as unknown as { policyBreaks: string[] }).policyBreaks,
          );
        const crowd: SeedGroup[] = Array.from({ length: 5 }, (_, at) => ({
          name: `Group ${String(at + 1)}`,
          lessons: [["2026-06-17", "17:00"]],
        }));
        const calendar = await openWith(crowd, { page, request, sessionToken });
        for (const size of [LAPTOP, PHONE]) {
          await page.setViewportSize(size);
          for (const view of ["Day", "Week", "Month"] as const) {
            await calendar.showView(view);
            await expect(calendar.view(view)).toBeChecked();
          }
        }
        await page.setViewportSize(LAPTOP);
        await calendar.showView("Week");
        await calendar.lessons.first().click();
        await expect(calendar.panel(/Wed 17 Jun$/)).toBeVisible();
        await calendar.grid
          .getByRole("button", { name: /more lessons/ })
          .click();
        await expect(calendar.panel("Wed 17 Jun")).toBeVisible();
        // The one report is older than the calendar: zod, inside the sign-in
        // client, asks once for each load whether `Function("")` is allowed,
        // and goes on without it. The calendar library must add none.
        const KNOWN = ["script-src eval"];
        expect(await breaks()).toEqual(KNOWN);

        await page.evaluate(() => {
          const style = document.createElement("style");
          style.textContent = "body { color: red }";
          document.head.append(style);
        });
        await expect.poll(async () => (await breaks()).length).toBe(2);
      },
    );
  },
);

signedIn.describe(
  "10.4 C29 a screen reader, as far as a tool can tell — checklist-based testing",
  () => {
    for (const [name, size] of SIZES) {
      signedIn(
        `${name}: no finding of axe in any view and any panel, and a new period is announced`,
        async ({ page, request, sessionToken }) => {
          const calendar = await openWith(demoGroups({ participants: null }), {
            page,
            request,
            sessionToken,
            size,
          });
          const findings = async () =>
            (await new AxeBuilder({ page }).analyze()).violations.map(
              ({ id, nodes }) => [id, nodes.map(({ html }) => html)],
            );
          await calendar.nextButton.click();
          await expect(calendar.announcement).toContainText("22–28 Jun 2026");
          await calendar.todayButton.click();
          for (const view of ["Day", "Week", "Month"] as const) {
            await calendar.showView(view);
            await expect(calendar.view(view)).toBeChecked();
            expect(await findings(), view).toEqual([]);
          }
          await calendar.section
            .getByRole("button", { name: "Payment messages" })
            .click();
          // After the fade of the sheet, which makes its text pale.
          await calendar.settled();
          expect(await findings(), "Payment messages").toEqual([]);
          await page.keyboard.press("Escape");
          await calendar.showView("Week");
          await calendar.addLessonButton.click();
          await expect(calendar.panel("Add lesson")).toBeVisible();
          await calendar.settled();
          expect(await findings(), "Add lesson").toEqual([]);
          await page.keyboard.press("Escape");
          await calendar.lesson("Beginners A, 17:00").first().click();
          await expect(calendar.panel("Beginners A, Mon 15 Jun")).toBeVisible();
          await calendar.settled();
          expect(await findings(), "a lesson").toEqual([]);
        },
      );
    }
  },
);

signedIn(
  "10.4 C32 only the view is in this browser — checklist-based testing",
  async ({ page, request, sessionToken }) => {
    const keys = () => page.evaluate(() => Object.keys(window.localStorage));
    const calendar = await openWith(demoGroups(), {
      page,
      request,
      sessionToken,
    });
    expect(await keys()).toEqual([]);
    await calendar.showView("Month");
    await expect(calendar.title).toHaveText("June 2026");
    expect(await keys()).toEqual(["lessonCalendarView"]);
  },
);
