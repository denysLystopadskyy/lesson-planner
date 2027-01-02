import { openCalendar } from "../ui/screenplay/tasks/place-tasks";
import { configureTest, expect } from "../ui/fixtures/test";
import { plannerState } from "../ui/support/planner-state";
import { nextSaveAnswer } from "../ui/support/save-signal";
import { serverGroups, serverItems, tokenOf } from "../ui/support/server-state";
import { buildGroup } from "../ui/support/test-data";
import { BrowseTheWeb } from "../ui/screenplay/abilities/browse-the-web";
import {
  chooseTimeZone,
  openAccount,
  openTimeZoneDialog,
} from "../ui/screenplay/tasks/account-tasks";
import { editGroupInfo, openGroup } from "../ui/screenplay/tasks/group-tasks";
import { openScheduleEditor } from "../ui/screenplay/tasks/schedule-tasks";
import {
  weekLessons,
  weekTitle,
} from "../ui/screenplay/questions/week-questions";

/**
 * "Today" follows the time zone of the account, not of the device — plan batch
 * 8.7, test conditions C15 and C16 (docs/plan/p8-07-lesson-times.md).
 *
 * The account is in Warsaw, and the browser is in Los Angeles: a teacher who
 * travels with her laptop. Warsaw is 9 hours ahead. Every instant is written
 * in UTC and lies where the two dates differ, so a planner that reads the
 * device's zone fails.
 */

const WARSAW = "Europe/Warsaw";
const LOS_ANGELES = "America/Los_Angeles";

/** Mon 22 June 00:30 in Warsaw; Sun 21 June 15:30 in Los Angeles. */
const MONDAY_IN_WARSAW = new Date("2026-06-21T22:30:00.000Z");
/** Wed 1 July 00:30 in Warsaw; Tue 30 June 15:30 in Los Angeles. */
const JULY_IN_WARSAW = new Date("2026-06-30T22:30:00.000Z");

const travelling = (now: Date, accountTimeZone = WARSAW) =>
  configureTest({
    now,
    timezoneId: LOS_ANGELES,
    accountTimeZone,
    serverState: plannerState({
      groups: [
        buildGroup({
          name: "Alpha",
          price: 250,
          currency: "UAH",
          monthlyOverrides: {
            "2026-06": { price: 250, dates: ["2026-06-21", "2026-06-22"] },
            "2026-07": { price: 250, dates: ["2026-07-01"] },
          },
        }),
      ],
    }),
  });

const atMidnight = travelling(MONDAY_IN_WARSAW);

atMidnight.describe(
  "C15 The account and the device are in different zones — decision table testing",
  () => {
    atMidnight(
      "The main page shows the account's week, and its today",
      async ({ actor }) => {
        await expect(await actor.asks(weekTitle())).toHaveText(
          "Week 22–28 Jun 2026",
        );
        await expect(await actor.asks(weekLessons())).toHaveText([
          "Mon 22 Jun no time Alpha today",
        ]);
      },
    );

    atMidnight(
      "Another zone, chosen on the account page, moves today at once",
      async ({ actor }) => {
        // Given it is Monday in the account's zone,
        await expect(await actor.asks(weekTitle())).toHaveText(
          "Week 22–28 Jun 2026",
        );

        // When she changes the account to Los Angeles, where it is Sunday,
        await actor.attemptsTo(
          openAccount(),
          openTimeZoneDialog(),
          chooseTimeZone(LOS_ANGELES),
        );
        await actor.attemptsTo(openCalendar());

        // Then the planner shows the week that ends today.
        await expect(await actor.asks(weekTitle())).toHaveText(
          "Week 15–21 Jun 2026",
        );
        await expect(await actor.asks(weekLessons())).toHaveText([
          "Sun 21 Jun no time Alpha today",
        ]);
      },
    );
  },
);

const atTheTurnOfTheMonth = travelling(JULY_IN_WARSAW);

atTheTurnOfTheMonth.describe(
  "C15 The account and the device are in different zones — decision table testing",
  () => {
    atTheTurnOfTheMonth(
      "The calendar opens on the account's month, marks its today, and Today returns to it",
      async ({ actor, page }) => {
        const { calendarEditor } = actor.abilityTo(BrowseTheWeb);
        await actor.attemptsTo(openGroup("Alpha"), openScheduleEditor());

        const marked = page.locator('#calendar [aria-current="date"]');
        await expect(marked).toHaveAttribute("data-date", "2026-07-01");

        await calendarEditor.prevMonthButton.click();
        await expect(marked).toHaveCount(0);
        await calendarEditor.todayButton.click();
        await expect(marked).toHaveAttribute("data-date", "2026-07-01");
      },
    );

    atTheTurnOfTheMonth(
      "A new default price leaves the month that is over in the account's zone",
      async ({ actor, page, request, sessionToken }) => {
        // When the price goes from 250 to 300 on 1 July in Warsaw,
        const answer = nextSaveAnswer(page);
        await actor.attemptsTo(
          openGroup("Alpha"),
          editGroupInfo({ name: "Alpha", price: 300, currency: "UAH" }),
        );
        expect((await answer).status()).toBe(200);

        // Then June, which is over there, keeps its price. On the device it
        // is still June.
        const [group] = await serverGroups(request, tokenOf(sessionToken));
        expect(group?.monthlyOverrides["2026-06"]?.price).toBe(250);
        expect(group?.monthlyOverrides["2026-07"]?.price).toBe(300);
      },
    );
  },
);

atMidnight.describe(
  "C16 The time zone dialog — equivalence partitioning",
  () => {
    atMidnight(
      "It shows the stored zone, and saves another one with the planned lessons from today on",
      async ({ actor, page, request, sessionToken }) => {
        const { accountPage } = actor.abilityTo(BrowseTheWeb);
        await actor.attemptsTo(openAccount());
        await expect(accountPage.section).toContainText(WARSAW);
        await actor.attemptsTo(openTimeZoneDialog());
        await expect(accountPage.timeZoneSelect).toHaveValue(WARSAW);

        const answer = nextSaveAnswer(page);
        await actor.attemptsTo(chooseTimeZone("Asia/Tokyo"));
        expect((await answer).status()).toBe(200);

        // It is Mon 22 June 07:30 in Tokyo, so 21 June is over there too.
        await expect(accountPage.timeZoneDialog).toBeHidden();
        await expect(accountPage.section).toContainText("Asia/Tokyo");
        const items = await serverItems(request, tokenOf(sessionToken));
        expect(items.timeZone).toBe("Asia/Tokyo");
        expect(
          items.lessons
            .map((lesson) => [lesson.localDate, lesson.timeZone])
            .sort(),
        ).toEqual([
          ["2026-06-21", WARSAW],
          ["2026-06-22", "Asia/Tokyo"],
          ["2026-07-01", "Asia/Tokyo"],
        ]);
      },
    );

    // C20, checklist-based: WCAG 2.5.8, and no sideways scrolling.
    atMidnight(
      "On a phone every control of the dialog is at least 24 pixels high",
      async ({ actor, page }) => {
        const { accountPage } = actor.abilityTo(BrowseTheWeb);
        await page.setViewportSize({ width: 375, height: 812 });
        await actor.attemptsTo(openAccount(), openTimeZoneDialog());
        for (const control of [
          accountPage.timeZoneSelect,
          accountPage.cancelTimeZoneButton,
          accountPage.saveTimeZoneButton,
        ]) {
          const box = await control.boundingBox();
          expect(box?.height).toBeGreaterThanOrEqual(24);
        }
        const overflow = await page.evaluate(
          () =>
            document.documentElement.scrollWidth -
            document.documentElement.clientWidth,
        );
        expect(overflow).toBeLessThanOrEqual(0);
      },
    );

    atMidnight("Cancel and Escape change nothing", async ({ actor, page }) => {
      const { accountPage } = actor.abilityTo(BrowseTheWeb);
      await actor.attemptsTo(openAccount(), openTimeZoneDialog());
      await accountPage.timeZoneSelect.selectOption("Asia/Tokyo");
      await accountPage.cancelTimeZoneButton.click();
      await expect(accountPage.timeZoneDialog).toBeHidden();
      await expect(accountPage.section).toContainText(WARSAW);

      await actor.attemptsTo(openTimeZoneDialog());
      await expect(accountPage.timeZoneSelect).toHaveValue(WARSAW);
      await page.keyboard.press("Escape");
      await expect(accountPage.timeZoneDialog).toBeHidden();
      await expect(accountPage.section).toContainText(WARSAW);
    });
  },
);

/** An older name of `America/New_York` that no browser puts in its list. */
const OLD_NAME = "US/Eastern";
const oldName = travelling(MONDAY_IN_WARSAW, OLD_NAME);

oldName.describe("C16 The time zone dialog — equivalence partitioning", () => {
  oldName(
    "A stored zone that the browser does not list is there and stays chosen",
    async ({ actor, page }) => {
      const { accountPage } = actor.abilityTo(BrowseTheWeb);
      expect(
        await page.evaluate(
          (zone) => Intl.supportedValuesOf("timeZone").includes(zone),
          OLD_NAME,
        ),
      ).toBe(false);

      await actor.attemptsTo(openAccount(), openTimeZoneDialog());
      await expect(accountPage.timeZoneSelect).toHaveValue(OLD_NAME);
    },
  );
});

/**
 * A browser older than the stored name, or one that dropped it. The server
 * took the name, because its own list has it.
 */
const refuseZone = (refused: string) => {
  type Args = [
    locales?: Intl.LocalesArgument,
    options?: Intl.DateTimeFormatOptions,
  ];
  const Original = Intl.DateTimeFormat;
  const check = (options?: Intl.DateTimeFormatOptions) => {
    if (options?.timeZone === refused) {
      throw new RangeError(`Invalid time zone specified: ${refused}`);
    }
  };
  Intl.DateTimeFormat = new Proxy(Original, {
    construct: (target, [locales, options]: Args) => {
      check(options);
      return new target(locales, options);
    },
    apply: (target, _self, [locales, options]: Args) => {
      check(options);
      return target(locales, options);
    },
  });
};

atMidnight.describe(
  "C32 A stored zone that this browser does not know — equivalence partitioning",
  () => {
    atMidnight(
      "The planner opens with the device's today, the account page says so, and another zone can be chosen",
      async ({ actor, page }) => {
        const { accountPage } = actor.abilityTo(BrowseTheWeb);
        // Given a browser that refuses the zone of the account,
        await page.addInitScript(refuseZone, WARSAW);
        await page.reload();

        // Then the week is the one that ends today in Los Angeles,
        await expect(await actor.asks(weekTitle())).toHaveText(
          "Week 15–21 Jun 2026",
        );

        // and the account page names the zone and says what "today" is.
        await actor.attemptsTo(openAccount());
        await expect(accountPage.section).toContainText(WARSAW);
        await expect(accountPage.section).toContainText(
          "This browser does not know this time zone, so “today” is the date on this device.",
        );

        // She can choose another one, and the sentence goes.
        await actor.attemptsTo(openTimeZoneDialog());
        await expect(accountPage.timeZoneSelect).toHaveValue(WARSAW);
        await actor.attemptsTo(chooseTimeZone("Asia/Tokyo"));
        await expect(accountPage.section).toContainText("Asia/Tokyo");
        await expect(accountPage.section).not.toContainText(
          "This browser does not know",
        );
      },
    );

    atMidnight(
      "The group editor, which names the zone beside “from today on”, says so too",
      async ({ actor, page }) => {
        const { groupPage } = actor.abilityTo(BrowseTheWeb);
        await actor.attemptsTo(openGroup("Alpha"));
        await groupPage.enterEditMode();
        await expect(groupPage.section).toContainText(
          `Times are in ${WARSAW}.`,
        );
        await expect(groupPage.section).not.toContainText(
          "This browser does not know",
        );

        await page.addInitScript(refuseZone, WARSAW);
        // The address is the form's own, so the reload opens the form again.
        await page.reload();
        await expect(groupPage.section).toContainText(
          `Times are in ${WARSAW}.`,
        );
        await expect(groupPage.section).toContainText(
          "This browser does not know this time zone, so “today” is the date on this device.",
        );
      },
    );

    atMidnight(
      "With a zone that it knows, the account page says nothing about it",
      async ({ actor }) => {
        const { accountPage } = actor.abilityTo(BrowseTheWeb);
        await actor.attemptsTo(openAccount());
        await expect(accountPage.section).toContainText(WARSAW);
        await expect(accountPage.section).not.toContainText(
          "This browser does not know",
        );
      },
    );
  },
);
