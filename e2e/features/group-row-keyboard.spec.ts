import type { Page } from "@playwright/test";
import { configureTest, expect } from "../ui/fixtures/test";
import { plannerState } from "../ui/support/planner-state";
import { buildGroup } from "../ui/support/test-data";
import { BrowseTheWeb } from "../ui/screenplay/abilities/browse-the-web";
import { openGroups } from "../ui/screenplay/tasks/place-tasks";
import { expectAriaSnapshot } from "../ui/support/aria-snapshot";
import { serverGroupNames, tokenOf } from "../ui/support/server-state";

/**
 * Reaching a group without a mouse.
 *
 * The name in a row is a real button inside a heading, so the platform supplies
 * Tab, Enter and Space, and a screen reader finds each group by its heading.
 * Until batch 10.3 a group was a card and the whole card was the button. A row
 * has buttons of its own, so only the name opens the group (RP-17).
 *
 * ISTQB technique: state transition testing over focus. The states are nothing
 * focused, a place focused, a row focused, and the page of a group; the
 * transitions are Tab, Enter, Space and a click.
 *
 * One rule for anyone editing this file: focus must arrive by **Tab**, never by
 * `locator.focus()`. Chromium does not match `:focus-visible` on programmatic
 * focus, so the ring assertions would fail against a correct implementation.
 */

const twoGroups = () =>
  plannerState({
    groups: [
      buildGroup({ name: "Monday Beginners", price: 250, currency: "UAH" }),
      buildGroup({ name: "Wednesday Advanced", price: 300, currency: "UAH" }),
    ],
  });

/** Groups by its address, so that the first Tab starts at the top of the page. */
const startOnGroups = async (page: Page) => {
  await page.goto("/#/groups");
  await page.reload();
  await expect(page.locator("#groupsPage")).toBeVisible();
};

const tabOrder = configureTest({ serverState: twoGroups() });

tabOrder.describe("Rows with the keyboard — state transition testing", () => {
  tabOrder(
    "Tab goes through the places, the head of the page and each row, in the order they are shown",
    async ({ actor, page }) => {
      const { planner } = actor.abilityTo(BrowseTheWeb);
      await startOnGroups(page);

      // The list is exhaustive on purpose: a control that is added fails here
      // with a readable diff rather than an off-by-one.
      expect(await planner.tabOrderNames(20)).toEqual([
        "Calendar",
        "Groups",
        "Account",
        "", // Previous month
        "", // Next month
        "+ Add Group",
        "Start",
        "Monday Beginners",
        "Enter details",
        "Edit Schedule",
        "Wednesday Advanced",
        "Enter details",
        "Edit Schedule",
      ]);
    },
  );
});

const focusRing = configureTest({ serverState: twoGroups() });

focusRing.describe("Rows with the keyboard — state transition testing", () => {
  focusRing(
    "The focused name shows a ring, and its neighbour does not",
    async ({ actor, page }) => {
      const { planner } = actor.abilityTo(BrowseTheWeb);
      await startOnGroups(page);
      await planner.tabToGroup("Monday Beginners");

      // WCAG 2.2 AA 2.4.7. The negative half is what makes this a real check —
      // a rule that put a ring on every name would pass the first assertion.
      const ring = (name: string) =>
        planner.groupNameButton(name).evaluate((element) => {
          const { outlineStyle, outlineWidth } = getComputedStyle(element);
          return `${outlineStyle} ${outlineWidth}`;
        });
      expect(await ring("Monday Beginners")).toBe("solid 2px");
      expect(await ring("Wednesday Advanced")).toMatch(/^none/);
    },
  );
});

const focusOnly = configureTest({ serverState: twoGroups() });

focusOnly.describe("Rows with the keyboard — state transition testing", () => {
  focusOnly("Focus alone does not open the group", async ({ actor, page }) => {
    const { planner, groupPage } = actor.abilityTo(BrowseTheWeb);
    await startOnGroups(page);

    await planner.tabToGroup("Monday Beginners");

    await expect(groupPage.section).toBeHidden();
  });
});

for (const key of ["Enter", "Space"]) {
  const activate = configureTest({ serverState: twoGroups() });

  activate.describe("Rows with the keyboard — state transition testing", () => {
    activate(
      `${key} on a focused name opens that group`,
      async ({ actor, page }) => {
        const { planner, groupPage } = actor.abilityTo(BrowseTheWeb);
        await startOnGroups(page);
        await planner.tabToGroup("Wednesday Advanced");

        await page.keyboard.press(key);

        await expect(groupPage.section).toBeVisible();
        await expect(groupPage.title).toHaveText("Wednesday Advanced");
        // Space on a button must not scroll the page. It is the reason a button
        // is used here rather than a div with a keydown handler, which has to
        // call preventDefault by hand and usually forgets.
        expect(await page.evaluate(() => window.scrollY)).toBe(0);
      },
    );
  });
}

const listStructure = configureTest({
  serverState: twoGroups(),
});

listStructure.describe("The structure of Groups", () => {
  listStructure("It is a list of headed rows", async ({ actor }) => {
    const { page } = actor.abilityTo(BrowseTheWeb);
    await actor.attemptsTo(openGroups());

    // Each row keeps its own heading, and the button inside it is what opens the
    // group. The buttons of a row name their group, because a screen reader can
    // list them without the rows.
    await expectAriaSnapshot(
      page.locator("#groupList"),
      `
- list:
  - listitem:
    - heading "Monday Beginners" [level=3]:
      - button "Monday Beginners"
    - 'button "Enter details: Monday Beginners"'
    - paragraph: /No number of people, no usual time/
    - paragraph:
      - strong: No lessons yet
      - text: in June
    - 'button "Edit Schedule: Monday Beginners"'
  - listitem:
    - heading "Wednesday Advanced" [level=3]:
      - button "Wednesday Advanced"
    - 'button "Enter details: Wednesday Advanced"'
    - paragraph: /No number of people, no usual time/
    - paragraph:
      - strong: No lessons yet
      - text: in June
    - 'button "Edit Schedule: Wednesday Advanced"'
`,
    );
  });
});

const focusOnPage = configureTest({ serverState: twoGroups() });

focusOnPage.describe(
  "Rows with the keyboard — state transition testing",
  () => {
    focusOnPage(
      "The page of a group takes the focus to its title, and Tab goes on from there",
      async ({ actor, page }) => {
        const { planner, groupPage } = actor.abilityTo(BrowseTheWeb);
        await startOnGroups(page);
        await planner.tabToGroup("Monday Beginners");
        await page.keyboard.press("Enter");

        await expect(groupPage.title).toBeFocused();
        await page.keyboard.press("Tab");
        await expect(groupPage.editInfoButton).toBeFocused();
      },
    );
  },
);

/**
 * The whole job, without a mouse.
 *
 * Batch 2b.3's acceptance criterion: open a group, rename it, save, leave. Every
 * step is a key, and the assertions are about the saved data rather than the
 * screen, because what the teacher cares about is that the rename stuck.
 *
 * ISTQB technique: state transition testing — the list, the group, its form, the
 * group again, the list again.
 */
const keyboardJourney = configureTest({
  serverState: twoGroups(),
});

keyboardJourney.describe(
  "Renaming a group with the keyboard alone — state transition testing",
  () => {
    keyboardJourney(
      "Open, rename, save and go back, without a mouse",
      async ({ actor, page, request, sessionToken }) => {
        const { planner, groupPage } = actor.abilityTo(BrowseTheWeb);

        // Given the planner, and a keyboard
        await startOnGroups(page);
        await planner.tabToGroup("Monday Beginners");
        await page.keyboard.press("Enter");
        await expect(groupPage.title).toBeFocused();

        // The page opens with focus on its title, and Edit is the next stop.
        await page.keyboard.press("Tab");
        await expect(groupPage.editInfoButton).toBeFocused();
        await page.keyboard.press("Enter");

        // The name field takes focus when the form appears — the port does that
        // synchronously, which is what made the legacy app's 100 ms timeout a
        // suite-wide flake in batch 1.10.
        await expect(groupPage.groupNameInput).toBeFocused();
        await page.keyboard.press("ControlOrMeta+a");
        await page.keyboard.type("Monday Improvers");

        // Tab to Save. The order through the form is name, letters, price, currency,
        // people and times (batch 8.7), Cancel, Save — asserted as a list rather than counted, so a field
        // added between them fails with a readable diff instead of landing the
        // Enter on Cancel and discarding the edit. Which is the failure this
        // test exists to catch: my first draft counted three tabs and pressed
        // Enter on the currency select.
        // This group has no dates, so no day is shown. A field with several
        // stops of its own counts once.
        const stops: string[] = [];
        for (let step = 0; step < 60; step += 1) {
          await page.keyboard.press("Tab");
          const id = await page.evaluate(
            () => document.activeElement?.id ?? "",
          );
          if (stops.at(-1) !== id) stops.push(id);
          if (id === "saveGroupBtn") break;
        }
        expect(stops).toEqual([
          "groupLettersInput",
          "groupPriceInput",
          "groupCurrencyInput",
          "group-times-participants",
          "groupLengthChangeBtn",
          "groupAddDayBtn",
          "cancelGroupBtn",
          "saveGroupBtn",
        ]);

        await page.keyboard.press("Enter");

        // Then the rename is saved to her account (the spec waits for the
        // server, not for a clock), and All groups leads back.
        await expect(groupPage.title).toHaveText("Monday Improvers");
        await expect
          .poll(() => serverGroupNames(request, tokenOf(sessionToken)))
          .toEqual(["Monday Improvers", "Wednesday Advanced"]);

        await page.keyboard.press("Shift+Tab");
        await expect(groupPage.allGroupsButton).toBeFocused();
        await page.keyboard.press("Enter");
        await expect(groupPage.section).toBeHidden();

        // And focus is back on the row that opened it, renamed with it, so the
        // next Tab continues from where the user was rather than at the top of
        // the page.
        await expect(planner.groupNameButton("Monday Improvers")).toBeFocused();
      },
    );
  },
);
