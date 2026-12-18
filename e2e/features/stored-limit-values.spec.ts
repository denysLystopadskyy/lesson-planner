import type { APIRequestContext, Page } from "@playwright/test";
import { configureTest, expect } from "../ui/fixtures/test";
import { buildGroup, type Group } from "../ui/support/test-data";
import { BrowseTheWeb } from "../ui/screenplay/abilities/browse-the-web";
import { openGroupCard } from "../ui/screenplay/tasks/group-tasks";
import { openScheduleEditor } from "../ui/screenplay/tasks/schedule-tasks";
import {
  seedStored,
  serverGroups,
  serverPriceOf,
  tokenOf,
} from "../ui/support/server-state";

/**
 * A value that is already stored never blocks a save (batch 8.2, risk R15).
 *
 * ISTQB technique: scenario-based testing. Her planner holds a value that
 * breaks a limit, written before the limits existed. She must be able to open
 * it, change another thing and save; the value stays as it is until she edits
 * that field, and then the form refuses it and names the group and the value.
 */

/** Two groups, one of them holding `bad`. Names are made up. */
const stored = (bad: Partial<Group>): Group[] => [
  {
    ...buildGroup({ name: "Kunze", price: 100, currency: "UAH", dates: [] }),
    ...bad,
  },
  buildGroup({ name: "Fine", price: 100, currency: "UAH", dates: [] }),
];

/** Puts `groups` in the account as they are, and loads the page again. */
const openWithStored = async (
  page: Page,
  request: APIRequestContext,
  token: string,
  groups: Group[],
): Promise<void> => {
  await seedStored(request, token, "data", groups);
  await seedStored(request, token, "settings", { defaultCurrency: "UAH" });
  await page.reload();
  await expect(page.getByTestId("group-card-name")).toHaveCount(groups.length);
};

const signedIn = () => configureTest({ signedIn: true });

const negative = signedIn();

negative.describe("A stored price that breaks a limit — scenario-based", () => {
  negative(
    "Another group can be changed and saved; the value stays",
    async ({ actor, page, request, sessionToken }) => {
      const { groupModal } = actor.abilityTo(BrowseTheWeb);
      const token = tokenOf(sessionToken);
      await openWithStored(page, request, token, stored({ price: -5 }));

      await actor.attemptsTo(openGroupCard("Fine"));
      await groupModal.enterEditMode();
      await groupModal.groupPriceInput.fill("120");
      await groupModal.saveButton.click();

      await expect.poll(() => serverPriceOf(request, token, "Fine")).toBe(120);
      expect(await serverPriceOf(request, token, "Kunze")).toBe(-5);
      await expect(page.locator("#syncIndicator")).toContainText("Saved");
    },
  );

  negative(
    "The group itself can be renamed; the value stays",
    async ({ actor, page, request, sessionToken }) => {
      const { groupModal } = actor.abilityTo(BrowseTheWeb);
      const token = tokenOf(sessionToken);
      await openWithStored(page, request, token, stored({ price: -5 }));

      await actor.attemptsTo(openGroupCard("Kunze"));
      await groupModal.enterEditMode();
      await groupModal.groupNameInput.fill("Kunze 2");
      await groupModal.saveButton.click();

      await expect
        .poll(() => serverPriceOf(request, token, "Kunze 2"))
        .toBe(-5);
    },
  );

  negative(
    "Editing the price refuses another bad value and accepts a good one",
    async ({ actor, page, request, sessionToken }) => {
      const { groupModal } = actor.abilityTo(BrowseTheWeb);
      const token = tokenOf(sessionToken);
      await openWithStored(page, request, token, stored({ price: -5 }));

      await actor.attemptsTo(openGroupCard("Kunze"));
      await groupModal.enterEditMode();
      await groupModal.groupPriceInput.fill("-6");
      await groupModal.saveButton.click();

      await expect(groupModal.priceError).toContainText("“Kunze”");
      await expect(groupModal.priceError).toContainText("-6");

      await groupModal.groupPriceInput.fill("10");
      await groupModal.saveButton.click();

      await expect.poll(() => serverPriceOf(request, token, "Kunze")).toBe(10);
    },
  );

  negative(
    "A new month would copy the bad price: Done refuses until she sets one",
    async ({ actor, page, request, sessionToken }) => {
      const { calendarEditor } = actor.abilityTo(BrowseTheWeb);
      const token = tokenOf(sessionToken);
      await openWithStored(page, request, token, stored({ price: -5 }));

      await actor.attemptsTo(openGroupCard("Kunze"), openScheduleEditor());
      await calendarEditor.dayCell(2026, 5, 8).click();
      await calendarEditor.saveButton.click();

      await expect(calendarEditor.refusal).toContainText(
        "“Kunze”, June 2026: the price -5 is not allowed.",
      );

      await calendarEditor.selectedDatesPriceInput.fill("10");
      await calendarEditor.saveButton.click();

      await expect
        .poll(
          async () => (await serverGroups(request, token))[0]?.monthlyOverrides,
        )
        .toEqual({ "2026-06": { price: 10, dates: ["2026-06-08"] } });
    },
  );
});

/** DEF-045: a currency `Intl` cannot format made the page fail to render. */
const badCurrency = signedIn();

badCurrency.describe(
  "A stored currency or date that breaks a limit — scenario-based",
  () => {
    badCurrency(
      "A bad currency still opens, and she can choose another",
      async ({ actor, page, request, sessionToken }) => {
        const { groupModal } = actor.abilityTo(BrowseTheWeb);
        const token = tokenOf(sessionToken);
        await openWithStored(page, request, token, stored({ currency: "zł" }));

        await actor.attemptsTo(openGroupCard("Kunze"));
        await expect(groupModal.priceDisplay).toHaveText("zł 100.00");
        await groupModal.enterEditMode();
        await expect(groupModal.groupCurrencySelect).toHaveValue("zł");
        await groupModal.groupCurrencySelect.selectOption("PLN");
        await groupModal.saveButton.click();

        await expect
          .poll(async () => (await serverGroups(request, token))[0]?.currency)
          .toBe("PLN");
      },
    );

    badCurrency(
      "Copying a message with a bad currency says why, and writes none",
      async ({ actor, page, request, sessionToken }) => {
        const token = tokenOf(sessionToken);
        await openWithStored(
          page,
          request,
          token,
          stored({
            currency: "zł",
            dates: ["2026-06-01"],
            monthlyOverrides: {
              "2026-06": { price: 100, dates: ["2026-06-01"] },
            },
          }),
        );
        const asked: string[] = [];
        page.on("dialog", (dialog) => {
          asked.push(dialog.message());
          void dialog.accept();
        });

        await actor.attemptsTo(openGroupCard("Kunze"));
        await page.getByTestId("copy-payment-message").first().click();

        await expect
          .poll(() => asked[0])
          .toContain('“Kunze”: the currency "zł" is not allowed.');
        await expect(page.locator("#reviewModal")).toBeHidden();
      },
    );

    badCurrency(
      "A date stored twice does not block a change to another group",
      async ({ actor, page, request, sessionToken }) => {
        const { groupModal } = actor.abilityTo(BrowseTheWeb);
        const token = tokenOf(sessionToken);
        await openWithStored(
          page,
          request,
          token,
          stored({ dates: ["2026-06-01", "2026-06-01"] }),
        );

        await actor.attemptsTo(openGroupCard("Fine"));
        await groupModal.enterEditMode();
        await groupModal.groupPriceInput.fill("130");
        await groupModal.saveButton.click();

        await expect
          .poll(() => serverPriceOf(request, token, "Fine"))
          .toBe(130);
        expect((await serverGroups(request, token))[0]?.dates).toEqual([
          "2026-06-01",
          "2026-06-01",
        ]);
      },
    );
  },
);
