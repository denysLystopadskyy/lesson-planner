import { promises as fs } from "fs";
import type { Locator, Page } from "@playwright/test";
import { configureTest, expect } from "../ui/fixtures/test";
import { AccountPage } from "../ui/pages/account-page";
import { PlacesBar } from "../ui/pages/places-bar";
import { BrowseTheWeb } from "../ui/screenplay/abilities/browse-the-web";
import {
  answerQuestion,
  openAccount,
  openTimeZoneDialog,
} from "../ui/screenplay/tasks/account-tasks";
import { chooseBackup, importBackup } from "../ui/screenplay/tasks/csv-tasks";
import { openGroup } from "../ui/screenplay/tasks/group-tasks";
import { plannerState } from "../ui/support/planner-state";
import { putServerDocument, tokenOf } from "../ui/support/server-state";
import { buildGroup } from "../ui/support/test-data";

/**
 * The defects that the audit of 2027-01-02 found
 * ([RP-21](../../docs/research/rp21-ui-rules-audit/rp21-ui-rules-audit.md)).
 *
 * Each test describes the **desired** behaviour and carries `test.fixme` with
 * its DEF number (testing.md §2.8). The batch that fixes a defect removes the
 * flag, and may move the test to the spec of its screen.
 */

const PHONE = { width: 375, height: 667 };

const teacher = configureTest({
  serverState: plannerState({
    groups: [
      buildGroup({
        name: "Monday Beginners",
        price: 300,
        currency: "UAH",
        dates: ["2026-06-01", "2026-06-08"],
      }),
    ],
    defaultCurrency: "UAH",
    template: "Lessons in {{month}}: {{lessons}}",
  }),
});

const deletion = (page: Page) => page.locator("#eraseAccountModal");
const deletionEntry = (page: Page) =>
  page.getByRole("button", { name: "Delete my account and data" });

/** A press in the first half second is ignored (batch 10.2, condition C22). */
const openDeletion = async (page: Page) => {
  await deletionEntry(page).click();
  await expect(deletion(page)).toBeVisible();
  await expect(deletion(page)).not.toHaveAttribute("data-too-early");
};

const boxOf = async (locator: Locator) => {
  const box = await locator.boundingBox();
  if (box === null) throw new Error("the control has no box");
  return box;
};

const writeBackup = async (path: string): Promise<void> => {
  await fs.writeFile(
    path,
    JSON.stringify({
      format: "group-lesson-planner-backup",
      schemaVersion: 1,
      exportedAt: "2026-06-01T10:00:00.000Z",
      source: { origin: "https://example.test" },
      data: {
        groupLessonPlannerData: [
          {
            name: "Alpha",
            price: 250,
            currency: "UAH",
            dates: [],
            monthlyOverrides: {},
          },
        ],
        groupLessonPlannerSettings: { defaultCurrency: "UAH" },
        paymentTemplate: "From the file",
      },
    }),
  );
};

teacher.describe("Ways out of the deletion — state transition testing", () => {
  teacher(
    "Back closes the question about the deletion",
    async ({ actor, page }) => {
      teacher.fixme(
        true,
        "DEF-110: the question is not closed when she leaves Account",
      );
      await actor.attemptsTo(openAccount());
      await openDeletion(page);

      await page.goBack();

      await expect(deletion(page)).toBeHidden();
    },
  );

  teacher(
    "Cancel in the deletion gives the focus back to the button that opened it",
    async ({ actor, page }) => {
      teacher.fixme(
        true,
        "DEF-111: its own button takes the focus before the opener is remembered",
      );
      await actor.attemptsTo(openAccount());
      await openDeletion(page);

      await deletion(page).getByRole("button", { name: "Cancel" }).click();

      await expect(deletion(page)).toBeHidden();
      await expect(deletionEntry(page)).toBeFocused();
    },
  );

  teacher(
    "The keyboard stays in the deletion while it runs",
    async ({ actor, page }) => {
      teacher.fixme(
        true,
        "DEF-111: every button is disabled while it runs, so nothing holds the focus",
      );
      await page.route("**/api/planner", async (route) => {
        // No answer, so the deletion stays busy.
        if (route.request().method() !== "DELETE") await route.continue();
      });
      await actor.attemptsTo(openAccount());
      await openDeletion(page);

      await deletion(page)
        .getByRole("button", { name: "Yes, delete my account and data" })
        .click();

      await expect(deletion(page).getByRole("status")).toHaveText(
        "Deleting your account and data…",
      );
      // A press of Tab, because the browser takes the focus from a disabled
      // button only a moment later.
      await page.keyboard.press("Tab");
      await expect(deletion(page).locator(":focus")).toHaveCount(1);
    },
  );
});

teacher.describe("Dialogs on a phone — checklist-based testing", () => {
  teacher.beforeEach(async ({ page }) => {
    await page.setViewportSize(PHONE);
  });

  teacher(
    "The buttons of the time zone and of the deletion have the full width",
    async ({ actor, page }) => {
      teacher.fixme(
        true,
        "DEF-112: these dialogs do not use the buttons of a question",
      );
      const account = new AccountPage(page);
      await actor.attemptsTo(openAccount(), openTimeZoneDialog());
      const field = await boxOf(account.timeZoneSelect);
      const save = await boxOf(account.saveTimeZoneButton);
      await account.cancelTimeZoneButton.click();
      await openDeletion(page);
      const text = await boxOf(page.locator("#eraseWarning"));
      const backup = await boxOf(
        deletion(page).getByRole("button", { name: "Download a backup first" }),
      );

      expect
        .soft(Math.round(save.width), "Save of the time zone")
        .toBe(Math.round(field.width));
      expect(Math.round(backup.width), "the first answer of the deletion").toBe(
        Math.round(text.width),
      );
    },
  );

  teacher(
    "Undo the import is as high as a button",
    async ({ actor, page }, testInfo) => {
      teacher.fixme(true, "DEF-113: the button has the size of its text");
      const file = testInfo.outputPath("backup.json");
      await writeBackup(file);

      await actor.attemptsTo(importBackup(file));

      const undo = page.getByRole("button", { name: "Undo the import" });
      await expect(undo).toBeVisible();
      expect((await boxOf(undo)).height).toBeGreaterThanOrEqual(44);
    },
  );
});

teacher.describe("The focus after a dialog — error guessing", () => {
  teacher(
    "In a browser that gives a pressed button no focus, as Safari does, the focus still goes back to it",
    async ({ actor, page }) => {
      teacher.fixme(
        true,
        "DEF-114: the dialog gives the focus back only to what had it",
      );
      const account = new AccountPage(page);
      await actor.attemptsTo(openAccount());
      // Safari on a Mac and on an iPhone does not focus a button on a press.
      // This makes Chromium do the same; WebKit itself is not in this suite.
      await page.evaluate(() => {
        document.addEventListener("mousedown", (event) => {
          event.preventDefault();
        });
      });

      await account.changeTimeZoneButton.click();
      await expect(account.timeZoneDialog).toBeVisible();
      await page.keyboard.press("Escape");

      await expect(account.timeZoneDialog).toBeHidden();
      await expect(account.changeTimeZoneButton).toBeFocused();
    },
  );
});

teacher.describe("Refused values — equivalence partitioning", () => {
  teacher(
    "A refused price of a group takes the focus",
    async ({ actor, page }) => {
      teacher.fixme(true, "DEF-115: the focus stays on Save");
      const { groupPage } = actor.abilityTo(BrowseTheWeb);
      await new PlacesBar(page).openGroups();
      await actor.attemptsTo(openGroup("Monday Beginners"));
      await groupPage.enterEditMode();

      await groupPage.groupPriceInput.fill("-5");
      await groupPage.saveButton.click();

      await expect(groupPage.priceError).toBeVisible();
      await expect(groupPage.groupPriceInput).toBeFocused();
    },
  );

  teacher(
    "A refused price in the lesson dates is marked at its field",
    async ({ actor, page }) => {
      teacher.fixme(true, "DEF-116: the reason is not tied to the field");
      const { groupPage, calendarEditor } = actor.abilityTo(BrowseTheWeb);
      await new PlacesBar(page).openGroups();
      await actor.attemptsTo(openGroup("Monday Beginners"));
      await groupPage.openScheduleEditor();

      await calendarEditor.setBulkPrice(-5);
      await calendarEditor.saveChanges();

      await expect(calendarEditor.refusal).toBeVisible();
      await expect(calendarEditor.selectedDatesPriceInput).toHaveAttribute(
        "aria-invalid",
        "true",
      );
      await expect(
        calendarEditor.selectedDatesPriceInput,
      ).toHaveAccessibleDescription(/the price -5 is not allowed/);
    },
  );
});

teacher.describe("The keyboard of a phone — checklist-based testing", () => {
  teacher(
    "A price asks for the decimal keyboard, and a whole number for the numeric one",
    async ({ actor, page }) => {
      teacher.fixme(
        true,
        "DEF-117: these fields are of the type number, with no inputmode",
      );
      const { groupPage, calendarEditor } = actor.abilityTo(BrowseTheWeb);
      await new PlacesBar(page).openGroups();
      await actor.attemptsTo(openGroup("Monday Beginners"));
      await groupPage.enterEditMode();
      const keyboard = (field: Locator) => field.getAttribute("inputmode");
      const found: Record<string, string | null> = {
        "price of the group": await keyboard(groupPage.groupPriceInput),
        people: await keyboard(groupPage.participantsInput),
      };
      await groupPage.changeLengthButton.click();
      found["usual length"] = await keyboard(groupPage.lengthInput);
      await groupPage.cancelGroupEdit();
      await groupPage.openScheduleEditor();
      found["price of the month"] = await keyboard(
        calendarEditor.selectedDatesPriceInput,
      );
      found.year = await keyboard(calendarEditor.yearInput);

      expect(found).toEqual({
        "price of the group": "decimal",
        people: "numeric",
        "usual length": "numeric",
        "price of the month": "decimal",
        year: "numeric",
      });
    },
  );
});

teacher.describe("An import that did not reach the account — scenario", () => {
  teacher(
    "The page does not say that the backup was loaded while the dialog says that nothing was replaced",
    async ({ actor, page, request, sessionToken }, testInfo) => {
      teacher.fixme(
        true,
        "DEF-118: the offer to undo is drawn before the account has answered",
      );
      const file = testInfo.outputPath("backup.json");
      await writeBackup(file);
      await expect(page.locator("#syncIndicator")).toHaveText(
        /^Saved \d\d:\d\d$/,
      );
      // Given another device saves first,
      await putServerDocument(request, tokenOf(sessionToken), "data", [
        {
          name: "From Another Device",
          price: 100,
          currency: "UAH",
          dates: [],
          monthlyOverrides: {},
        },
      ]);

      // when she loads a backup,
      await actor.attemptsTo(
        chooseBackup(file),
        answerQuestion("Replace my planner"),
      );
      await expect(page.locator("#conflictModal")).toContainText(
        "nothing was replaced",
      );

      // then no other line says the opposite.
      await expect(page.getByText("everything here was replaced")).toBeHidden();
    },
  );
});
