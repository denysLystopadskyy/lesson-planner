import { promises as fs } from "fs";
import type { Page } from "@playwright/test";
import { PlacesBar } from "../ui/pages/places-bar";
import { configureTest, expect } from "../ui/fixtures/test";
import { plannerState } from "../ui/support/planner-state";
import { comeBackAfterAMinute } from "../ui/support/come-back";
import {
  editServer,
  openServer,
  readServer,
  serverGroupNames,
  tokenOf,
} from "../ui/support/server-state";
import { buildGroup } from "../ui/support/test-data";
import { nextSaveAnswer } from "../ui/support/save-signal";
import type { Actor } from "../ui/screenplay/actor";
import { BrowseTheWeb } from "../ui/screenplay/abilities/browse-the-web";
import {
  answerQuestion,
  backToPlanner,
  chooseTimeZone,
  openAccount,
  openTimeZoneDialog,
  saveDefaults,
  saveMessageText,
  typeDefaults,
  typeMessageText,
} from "../ui/screenplay/tasks/account-tasks";
import {
  chooseBackup,
  importBackup,
  importCsv,
  undoImport,
} from "../ui/screenplay/tasks/csv-tasks";
import { askToClearAllData } from "../ui/screenplay/tasks/data-reset-tasks";
import { openGroup } from "../ui/screenplay/tasks/group-tasks";
import { openPaymentMessageForMonth } from "../ui/screenplay/tasks/payment-tasks";
import { openGroups } from "../ui/screenplay/tasks/place-tasks";

/**
 * The page Account — plan batch 10.2, part B, test conditions C15 to C20
 * (docs/plan/p10-02-account.md). The owner approved the demo on 2027-01-01.
 *
 * The rules themselves are unit tests: `defaults.test.ts`,
 * `account-state.test.ts` and `account-questions.test.ts`. Here is what only
 * the whole app can show: that the screen uses them, what reaches her account,
 * and where she is after each step. Every value is invented.
 */

const MONTH = "2026-06";
const TEXT = "For {{month}}: {{lessons}} lessons, {{total}}.";

const planner = () =>
  plannerState({
    groups: [
      buildGroup({
        name: "Monday Beginners",
        price: 250,
        currency: "UAH",
        monthlyOverrides: {
          [MONTH]: { price: 250, dates: ["2026-06-08", "2026-06-15"] },
        },
      }),
      buildGroup({
        name: "Wednesday Advanced",
        price: 300,
        currency: "UAH",
        dates: [],
      }),
    ],
    defaultCurrency: "UAH",
    template: TEXT,
  });

const teacher = configureTest({
  serverState: planner(),
  clipboard: "working",
});

const SAVED = /^Saved \d\d:\d\d$/;
const indicator = (page: Page) => page.locator("#syncIndicator");

const settingsOf = async (
  request: Parameters<typeof readServer>[0],
  token: string,
) => (await readServer(request, token)).settings?.body;

/* ---------------------------------------------------------------------------
 * C15 — the two forms
 * ------------------------------------------------------------------------- */

teacher.describe(
  "10.2 C15 the defaults — boundary value analysis and equivalence partitioning",
  () => {
    teacher(
      "An account that never saved them shows 0, its currency and 90, and the help lines",
      async ({ actor }) => {
        const { accountPage } = actor.abilityTo(BrowseTheWeb);
        await actor.attemptsTo(openAccount());

        await expect(accountPage.priceInput).toHaveValue("0");
        await expect(accountPage.currencySelect).toHaveValue("UAH");
        await expect(accountPage.minutesInput).toHaveValue("90");
        await expect(accountPage.defaults).toContainText(
          "A change here is for groups that you add later. Your groups keep their values.",
        );
        await expect(accountPage.priceInput).toHaveAccessibleDescription(
          "Empty means 0.",
        );
        await expect(accountPage.minutesInput).toHaveAccessibleDescription(
          "From 5 to 1440.",
        );
      },
    );

    teacher(
      "Saved defaults reach her account, and the page says so only after the answer",
      async ({ actor, page, request, sessionToken }) => {
        const { accountPage } = actor.abilityTo(BrowseTheWeb);
        // Given the server holds its answer to the save,
        let release = (): void => undefined;
        const held = new Promise<void>((resolve) => {
          release = resolve;
        });
        await page.route("**/api/planner/changes", async (route) => {
          await held;
          await route.continue();
        });
        const sent = page.waitForRequest("**/api/planner/changes");

        // when she saves three defaults,
        await actor.attemptsTo(
          openAccount(),
          typeDefaults({ price: "450.5", currency: "PLN", minutes: "120" }),
          saveDefaults(),
        );
        await sent;

        // then nothing claims a save yet,
        await expect(accountPage.defaults).not.toContainText("Defaults saved");
        await expect(accountPage.defaults.getByRole("status")).toHaveText(
          "Saving…",
        );

        // and after the answer the page and her account agree.
        release();
        await expect(accountPage.defaults.getByRole("status")).toHaveText(
          "Defaults saved. Your 2 groups keep their values.",
        );
        expect(await settingsOf(request, tokenOf(sessionToken))).toEqual({
          defaultCurrency: "PLN",
          defaultPriceMinor: 45050,
          defaultMinutes: 120,
        });
      },
    );

    teacher(
      "Saved defaults leave the stored text alone, and the text that she typed stays typed",
      async ({ actor, page, request, sessionToken }) => {
        const { accountPage } = actor.abilityTo(BrowseTheWeb);
        const answer = nextSaveAnswer(page);
        await actor.attemptsTo(
          openAccount(),
          typeMessageText("Typed by her"),
          typeDefaults({ price: "450" }),
          saveDefaults(),
        );
        expect((await answer).status()).toBe(200);

        const server = await readServer(request, tokenOf(sessionToken));
        expect(server.settings?.body).toMatchObject({
          defaultPriceMinor: 45000,
        });
        expect(server.template?.body).toBe(TEXT);
        await expect(accountPage.textInput).toHaveValue("Typed by her");
      },
    );

    for (const minutes of ["5", "1440"]) {
      teacher(
        `A length of ${minutes} is saved`,
        async ({ actor, request, sessionToken }) => {
          await actor.attemptsTo(
            openAccount(),
            typeDefaults({ minutes }),
            saveDefaults(),
          );
          await expect
            .poll(() => settingsOf(request, tokenOf(sessionToken)))
            .toMatchObject({ defaultMinutes: Number(minutes) });
        },
      );
    }

    for (const minutes of ["4", "1441"]) {
      teacher(
        `A length of ${minutes} is refused at its field, and nothing is saved`,
        async ({ actor, page, request, sessionToken }) => {
          const { accountPage } = actor.abilityTo(BrowseTheWeb);
          await expect(indicator(page)).toHaveText(SAVED);

          // When she saves it with another price,
          await actor.attemptsTo(
            openAccount(),
            typeDefaults({ price: "700", minutes }),
            saveDefaults(),
          );

          // then the reason stands in the place of the help line, the field is
          // marked and has the focus,
          await expect(accountPage.minutesInput).toHaveAccessibleDescription(
            `${minutes} is not allowed. Type a whole number from 5 to 1440.`,
          );
          await expect(accountPage.minutesInput).toHaveAttribute(
            "aria-invalid",
            "true",
          );
          await expect(accountPage.minutesInput).toBeFocused();
          await expect(accountPage.defaults).not.toContainText(
            "From 5 to 1440.",
          );

          // and nothing goes out: the line in the header never leaves "Saved",
          // and her account has the old document.
          await expect(indicator(page)).toHaveText(SAVED);
          expect(await settingsOf(request, tokenOf(sessionToken))).toEqual({
            defaultCurrency: "UAH",
          });
        },
      );
    }

    teacher(
      "Two wrong fields show two reasons, and a typed value takes its reason away",
      async ({ actor }) => {
        const { accountPage } = actor.abilityTo(BrowseTheWeb);
        await actor.attemptsTo(
          openAccount(),
          typeDefaults({ price: "250,50", minutes: "" }),
          saveDefaults(),
        );

        await expect(accountPage.priceInput).toHaveAccessibleDescription(
          "Use a dot for decimals, for example 250.50.",
        );
        await expect(accountPage.minutesInput).toHaveAccessibleDescription(
          "The length is missing. Type a whole number from 5 to 1440.",
        );
        await expect(accountPage.priceInput).toBeFocused();

        await actor.attemptsTo(typeDefaults({ price: "250.50" }));
        await expect(accountPage.priceInput).toHaveAccessibleDescription(
          "Empty means 0.",
        );
        await expect(accountPage.minutesInput).toHaveAttribute(
          "aria-invalid",
          "true",
        );
      },
    );

    teacher(
      "An empty price is saved and shown as 0",
      async ({ actor, request, sessionToken }) => {
        const { accountPage } = actor.abilityTo(BrowseTheWeb);
        await actor.attemptsTo(
          openAccount(),
          typeDefaults({ price: "", minutes: "60" }),
          saveDefaults(),
        );

        await expect(accountPage.priceInput).toHaveValue("0");
        await expect
          .poll(() => settingsOf(request, tokenOf(sessionToken)))
          .toMatchObject({ defaultPriceMinor: 0, defaultMinutes: 60 });
      },
    );
  },
);

const oddCurrency = configureTest({
  serverState: plannerState({ defaultCurrency: "EUR" }),
});

oddCurrency.describe("10.2 C15 the currency — equivalence partitioning", () => {
  oddCurrency(
    "A stored currency that is not one of the two stays in the list",
    async ({ actor }) => {
      const { accountPage } = actor.abilityTo(BrowseTheWeb);
      await actor.attemptsTo(openAccount());

      await expect(accountPage.currencySelect).toHaveValue("EUR");
      await expect(accountPage.currencySelect.getByRole("option")).toHaveText([
        "EUR",
        "UAH",
        "PLN",
      ]);
    },
  );
});

teacher.describe(
  "10.2 C15 the text of the message — equivalence partitioning",
  () => {
    teacher(
      "Saved text reaches her account, and the defaults that she typed stay typed",
      async ({ actor, page, request, sessionToken }) => {
        const { accountPage } = actor.abilityTo(BrowseTheWeb);
        await actor.attemptsTo(
          openAccount(),
          typeDefaults({ price: "123" }),
          saveMessageText("New text, {{total}}"),
        );

        // The card has two live regions: the hint above, and the saved line.
        await expect(accountPage.message.getByRole("status").last()).toHaveText(
          "Text saved",
        );
        await expect(indicator(page)).toHaveText(SAVED);
        const server = await readServer(request, tokenOf(sessionToken));
        expect(server.template?.body).toBe("New text, {{total}}");
        expect(server.settings?.body).toEqual({ defaultCurrency: "UAH" });
        await expect(accountPage.priceInput).toHaveValue("123");
      },
    );

    teacher(
      "The text is saved without a mouse",
      async ({ actor, page, request, sessionToken }) => {
        const { accountPage } = actor.abilityTo(BrowseTheWeb);
        await actor.attemptsTo(openAccount());
        await accountPage.textInput.focus();
        await page.keyboard.press("ControlOrMeta+a");
        await page.keyboard.type("Due for {{month}}: {{total}}");
        await page.keyboard.press("Tab");
        await expect(accountPage.saveTextButton).toBeFocused();
        await page.keyboard.press("Enter");

        await expect
          .poll(
            async () =>
              (await readServer(request, tokenOf(sessionToken))).template?.body,
          )
          .toBe("Due for {{month}}: {{total}}");
      },
    );
  },
);

teacher.describe("10.2 C15 the files — checklist-based testing", () => {
  teacher(
    "Tab reaches the four file buttons in their order, and Enter works on each kind",
    async ({ actor, page }) => {
      const { accountPage } = actor.abilityTo(BrowseTheWeb);
      await actor.attemptsTo(openAccount());
      await accountPage.changeTimeZoneButton.focus();

      for (const button of [
        accountPage.saveBackupButton,
        accountPage.loadBackupButton,
        accountPage.saveCsvButton,
        accountPage.loadCsvButton,
      ]) {
        await page.keyboard.press("Tab");
        await expect(button).toBeFocused();
      }

      // The input of the file is hidden, so its button must open the chooser.
      const chooser = page.waitForEvent("filechooser");
      await page.keyboard.press("Enter");
      await chooser;
      await page.keyboard.press("Shift+Tab");
      const download = page.waitForEvent("download");
      await page.keyboard.press("Enter");
      expect((await download).suggestedFilename()).toMatch(/\.csv$/);
    },
  );
});

/* ---------------------------------------------------------------------------
 * C16 — a new group
 * ------------------------------------------------------------------------- */

teacher.describe(
  "10.2 C16 a new group starts with the defaults — scenario-based testing",
  () => {
    teacher(
      "Price, currency and length are hers, and the groups that she has keep their values",
      async ({ actor, page, request, sessionToken }) => {
        const token = tokenOf(sessionToken);
        const {
          planner: screen,
          groupPage,
          calendarEditor,
          accountPage,
        } = actor.abilityTo(BrowseTheWeb);
        const before = (await openServer(request, token)).groups;

        // Given defaults of 450, PLN and 120 minutes,
        await actor.attemptsTo(
          openAccount(),
          typeDefaults({ price: "450", currency: "PLN", minutes: "120" }),
          saveDefaults(),
        );
        await expect(accountPage.defaults.getByRole("status")).toContainText(
          "Defaults saved",
        );

        // when she adds a group from there,
        await screen.openAddGroup();

        // then the form has the price and the currency,
        await expect(groupPage.groupPriceInput).toHaveValue("450");
        await expect(groupPage.groupCurrencySelect).toHaveValue("PLN");
        await groupPage.groupNameInput.fill("Friday Juniors");
        await groupPage.saveGroup();
        // and after the lesson dates the last step has the length.
        await calendarEditor.saveButton.click();
        await expect(groupPage.lengthLine).toContainText("120 minutes");
        await groupPage.saveGroup();
        await expect(indicator(page)).toHaveText(SAVED);

        const after = (await openServer(request, token)).groups.map(
          ({ value }) => value,
        );
        // The first edit gives them their colour and letters too (batch 10.4).
        expect(after.slice(0, 2)).toEqual(
          before.map(({ value }, at) => ({
            ...value,
            color: at + 1,
            letters: ["MB", "WA"][at],
          })),
        );
        expect(after[2]).toMatchObject({
          name: "Friday Juniors",
          priceMinor: 45000,
          currency: "PLN",
          usualMinutes: 120,
        });
      },
    );

    teacher(
      "Cancel of a new group that she started from Account shows the planner",
      async ({ actor }) => {
        const {
          planner: screen,
          groupPage,
          accountPage,
        } = actor.abilityTo(BrowseTheWeb);
        await actor.attemptsTo(openAccount());
        await screen.openAddGroup();
        await groupPage.cancelButton.click();

        await expect(groupPage.section).toBeHidden();
        await expect(accountPage.section).toBeHidden();
        await actor.abilityTo(BrowseTheWeb).places.openGroups();
        await expect(screen.groupRow("Monday Beginners")).toBeVisible();
      },
    );
  },
);

/* ---------------------------------------------------------------------------
 * C17 — the questions
 * ------------------------------------------------------------------------- */

const groups = (names: string[]) =>
  names.map((name) => ({
    name,
    price: 250,
    currency: "UAH",
    dates: ["2030-05-06"],
    monthlyOverrides: { "2030-05": { price: 250, dates: ["2030-05-06"] } },
  }));

/** A backup file from before the defaults (version 1). */
const writeOldBackup = async (path: string) => {
  await fs.writeFile(
    path,
    JSON.stringify({
      format: "group-lesson-planner-backup",
      schemaVersion: 1,
      data: {
        groupLessonPlannerData: groups(["Alpha"]),
        groupLessonPlannerSettings: { defaultCurrency: "PLN" },
        paymentTemplate: "From the file",
      },
    }),
  );
};

const OLDER = "The backup is from an older version.";

teacher.describe("10.2 C17 Clear All Data — state transition testing", () => {
  teacher(
    "The question says what goes, and a backup is the button with the focus",
    async ({ actor, page }) => {
      const { accountPage } = actor.abilityTo(BrowseTheWeb);
      await actor.attemptsTo(askToClearAllData());

      await expect(accountPage.question).toHaveAccessibleName(
        "Clear all data?",
      );
      await expect(accountPage.question).toContainText(
        "This deletes 2 groups, 2 lessons and your payment message text. Your defaults go back to 0, UAH and 90 minutes. You cannot undo this.",
      );
      await expect(accountPage.question).toContainText(
        "Your account and your time zone stay.",
      );
      await expect(
        accountPage.question.getByRole("button", {
          name: "Save a backup first",
        }),
      ).toBeFocused();

      // Enter saves a file, deletes nothing, and the question stays.
      await accountPage.questionTakesAnswers();
      const download = page.waitForEvent("download");
      await page.keyboard.press("Enter");
      expect((await download).suggestedFilename()).toMatch(/\.json$/);
      await expect(accountPage.question.getByRole("status")).toHaveText(
        "Backup saved in your downloads",
      );
    },
  );

  for (const [way, leave] of [
    ["Keep my data", answerQuestion("Keep my data")],
    [
      "Escape",
      async (actor: Actor) => {
        await actor.abilityTo(BrowseTheWeb).page.keyboard.press("Escape");
      },
    ],
    [
      "A click beside the question",
      async (actor: Actor) => {
        const { accountPage, page } = actor.abilityTo(BrowseTheWeb);
        await accountPage.questionTakesAnswers();
        await page.mouse.click(5, 5);
      },
    ],
  ] as const) {
    teacher(
      `${way} changes nothing`,
      async ({ actor, page, request, sessionToken }) => {
        const { accountPage } = actor.abilityTo(BrowseTheWeb);
        await actor.attemptsTo(askToClearAllData(), leave);

        await expect(accountPage.question).toHaveCount(0);
        await expect(accountPage.clearDataButton).toBeFocused();
        await expect(accountPage.textInput).toHaveValue(TEXT);
        await expect(indicator(page)).toHaveText(SAVED);
        expect(await serverGroupNames(request, tokenOf(sessionToken))).toEqual([
          "Monday Beginners",
          "Wednesday Advanced",
        ]);
      },
    );
  }

  teacher(
    "Yes empties the planner, puts the defaults back, and keeps her on the page",
    async ({ actor, page, request, sessionToken }) => {
      const token = tokenOf(sessionToken);
      const { accountPage } = actor.abilityTo(BrowseTheWeb);
      // Given defaults of her own, and something typed that is not saved,
      await editServer(request, token, (items) => ({
        ...items,
        settings: {
          defaultCurrency: "PLN",
          defaultPriceMinor: 45000,
          defaultMinutes: 120,
        },
      }));
      await page.reload();
      const zone = (await openServer(request, token)).timeZone.value;
      await actor.attemptsTo(openAccount(), typeMessageText("Typed"));

      // when she clears everything,
      await accountPage.clearDataButton.click();
      await actor.attemptsTo(answerQuestion("Yes, clear all data"));

      // then the page says so at its top,
      const done = accountPage.section.getByText(
        "All groups and lessons are deleted.",
      );
      await expect(done).toBeInViewport();
      await expect(accountPage.priceInput).toHaveValue("0");
      await expect(accountPage.currencySelect).toHaveValue("UAH");
      await expect(accountPage.minutesInput).toHaveValue("90");
      await expect(accountPage.textInput).not.toHaveValue("Typed");

      // and her account is empty, with its time zone.
      await expect.poll(() => serverGroupNames(request, token)).toEqual([]);
      const after = await openServer(request, token);
      expect(after.lessons).toEqual([]);
      expect(after.template?.value ?? null).toBeNull();
      expect(after.settings?.value).toEqual({
        defaultCurrency: "UAH",
        defaultPriceMinor: 0,
        defaultMinutes: 90,
      });
      expect(after.timeZone.value).toBe(zone);

      await actor.attemptsTo(backToPlanner());
      await expect(page.getByText("No groups yet")).toBeVisible();
    },
  );

  // "You cannot undo this" would be untrue beside an offer to undo.
  teacher(
    "Yes also ends the offer to undo an earlier import",
    async ({ actor }, testInfo) => {
      const { planner: screen } = actor.abilityTo(BrowseTheWeb);
      const file = testInfo.outputPath("old.json");
      await writeOldBackup(file);
      await actor.attemptsTo(importBackup(file));
      await expect(screen.undoImportButton).toBeVisible();

      await actor.attemptsTo(
        askToClearAllData(),
        answerQuestion("Yes, clear all data"),
      );

      await expect(screen.undoImportButton).toHaveCount(0);
    },
  );
});

teacher.describe("10.2 C17 loading a file — state transition testing", () => {
  teacher(
    "An older backup: the question says so, the page says so after it, and Undo takes it back",
    async ({ actor, page, request, sessionToken }, testInfo) => {
      const token = tokenOf(sessionToken);
      const { accountPage } = actor.abilityTo(BrowseTheWeb);
      const mine = {
        defaultCurrency: "UAH",
        defaultPriceMinor: 30000,
        defaultMinutes: 60,
      };
      await editServer(request, token, (items) => ({
        ...items,
        settings: mine,
      }));
      await page.reload();
      const file = testInfo.outputPath("old.json");
      await writeOldBackup(file);

      await actor.attemptsTo(chooseBackup(file));
      await expect(accountPage.question).toHaveAccessibleName(
        "Replace your planner with this backup?",
      );
      await expect(accountPage.question).toContainText("2 groups, 2 lessons");
      await expect(accountPage.question).toContainText(
        "1 group, 1 lesson, a message text",
      );
      await expect(accountPage.question).toContainText(
        "It is from an older version and has no default price and no default length. They become 0 and 90 minutes.",
      );
      await expect(accountPage.question).toContainText(
        "You can undo it straight afterwards, until you close this page.",
      );
      await expect(
        accountPage.question.getByRole("button", { name: "Keep my planner" }),
      ).toBeFocused();

      // When she says yes, she stays on Account and sees what changed.
      await actor.attemptsTo(answerQuestion("Replace my planner"));
      await expect(accountPage.defaults).toContainText(
        `${OLDER} It had no price and no lesson length, so they are 0 and 90 minutes now.`,
      );
      await expect(accountPage.priceInput).toHaveValue("0");
      await expect(accountPage.currencySelect).toHaveValue("PLN");
      await expect(accountPage.minutesInput).toHaveValue("90");
      await expect(accountPage.textInput).toHaveValue("From the file");
      await expect(
        page.getByText(
          "The backup was loaded and everything here was replaced.",
        ),
      ).toBeInViewport();

      // When she undoes it, all of it is back, and the message is gone.
      await actor.attemptsTo(undoImport());
      await expect(accountPage.priceInput).toHaveValue("300");
      await expect(accountPage.textInput).toHaveValue(TEXT);
      await expect(accountPage.defaults).not.toContainText(OLDER);
      await expect.poll(() => settingsOf(request, token)).toEqual(mine);
    },
  );

  teacher(
    "A backup of this version brings its defaults, and nothing calls it old",
    async ({ actor, page }, testInfo) => {
      const { accountPage } = actor.abilityTo(BrowseTheWeb);
      // Given a backup with defaults of 450, PLN and 120, and other ones now,
      await actor.attemptsTo(
        openAccount(),
        typeDefaults({ price: "450", currency: "PLN", minutes: "120" }),
        saveDefaults(),
      );
      const file = testInfo.outputPath("new.json");
      const [download] = await Promise.all([
        page.waitForEvent("download"),
        accountPage.saveBackupButton.click(),
      ]);
      await download.saveAs(file);
      await actor.attemptsTo(typeDefaults({ price: "1" }), saveDefaults());

      await accountPage.chooseBackup(file);
      await expect(accountPage.question).not.toContainText("older version");
      await actor.attemptsTo(answerQuestion("Replace my planner"));

      await expect(accountPage.priceInput).toHaveValue("450");
      await expect(accountPage.minutesInput).toHaveValue("120");
      await expect(accountPage.defaults).not.toContainText(OLDER);
    },
  );

  teacher(
    "A CSV file keeps her defaults and her text, also what she typed, and the line says so",
    async ({ actor, page, request, sessionToken }, testInfo) => {
      const { accountPage } = actor.abilityTo(BrowseTheWeb);
      const file = testInfo.outputPath("groups.csv");
      await fs.writeFile(
        file,
        [
          "Name,Default Price,Currency,Month,Month Price,Dates",
          '"From Csv","275","PLN","2030-06","275","2030-06-03 2030-06-10"',
        ].join("\r\n"),
      );
      await actor.attemptsTo(openAccount(), typeMessageText("Typed by her"));
      await accountPage.chooseCsv(file);

      await expect(accountPage.question).toHaveAccessibleName(
        "Replace your planner with this CSV file?",
      );
      await expect(accountPage.question).toContainText("1 group, 2 lessons");
      await expect(accountPage.question).toContainText(
        "Your defaults, your message text and your time zone stay.",
      );
      await actor.attemptsTo(answerQuestion("Replace my planner"));

      await expect(
        page.getByText(
          "The CSV file was loaded. Your defaults and your message text are the same.",
        ),
      ).toBeVisible();
      await expect(accountPage.textInput).toHaveValue("Typed by her");
      await expect
        .poll(() => serverGroupNames(request, tokenOf(sessionToken)))
        .toEqual(["From Csv"]);
    },
  );
});

/** The ways off the page that the app itself offers, and where each leads. */
const WAYS = [
  [
    "Calendar",
    (actor: Actor) =>
      actor.abilityTo(BrowseTheWeb).places.calendarButton.click(),
    (page: Page) => page.locator("#calendarPage"),
  ],
  [
    "Groups",
    (actor: Actor) => actor.abilityTo(BrowseTheWeb).places.groupsButton.click(),
    (page: Page) => page.locator("#groupsPage"),
  ],
  [
    "the browser's Back",
    (actor: Actor) => actor.abilityTo(BrowseTheWeb).page.goBack(),
    (page: Page) => page.locator("#calendarPage"),
  ],
  [
    "a yes to Sign out",
    (actor: Actor) => actor.abilityTo(BrowseTheWeb).accountPage.signOut(),
    (page: Page) => page.getByTestId("sign-in-screen"),
  ],
] as const;

teacher.describe(
  "10.2 C17 leaving with something typed — decision table testing",
  () => {
    for (const [way, leave, arrival] of WAYS) {
      teacher(
        `${way}: Keep editing keeps it, Discard it goes on`,
        async ({ actor, page, request, sessionToken }) => {
          const { accountPage } = actor.abilityTo(BrowseTheWeb);
          await actor.attemptsTo(
            openAccount(),
            typeDefaults({ price: "999" }),
            typeMessageText("Typed by her"),
          );

          // When she leaves, the app asks, with the focus on the safe button,
          await leave(actor);
          await expect(accountPage.question).toHaveAccessibleName(
            "Discard what you typed?",
          );
          await expect(
            accountPage.question.getByRole("button", { name: "Keep editing" }),
          ).toBeFocused();

          // and Keep editing gives both values back.
          await actor.attemptsTo(answerQuestion("Keep editing"));
          await expect(accountPage.question).toHaveCount(0);
          await expect(accountPage.textInput).toHaveValue("Typed by her");
          await expect(accountPage.priceInput).toHaveValue("999");

          // When she leaves again and discards, she is where she was going,
          await leave(actor);
          await actor.attemptsTo(answerQuestion("Discard it"));
          await expect(arrival(page)).toBeVisible();

          // and nothing that she typed was saved.
          const server = await readServer(request, tokenOf(sessionToken));
          expect(server.template?.body).toBe(TEXT);
          expect(server.settings?.body).toEqual({ defaultCurrency: "UAH" });
        },
      );
    }

    teacher(
      "Sign out, then Stay signed in: what she typed is still there",
      async ({ actor }) => {
        const { accountPage } = actor.abilityTo(BrowseTheWeb);
        await actor.attemptsTo(openAccount(), typeMessageText("Typed by her"));
        await accountPage.signOutButton.click();
        await expect(accountPage.question).toHaveAccessibleName(
          "Sign out of this planner?",
        );
        await actor.attemptsTo(answerQuestion("Stay signed in"));
        await expect(accountPage.question).toHaveCount(0);
        await expect(accountPage.textInput).toHaveValue("Typed by her");
      },
    );

    teacher(
      "Nothing typed, or typed and put back: no question",
      async ({ actor }) => {
        const { accountPage } = actor.abilityTo(BrowseTheWeb);
        await actor.attemptsTo(openAccount(), backToPlanner());
        await actor.attemptsTo(
          openAccount(),
          typeMessageText("Typed by her"),
          typeMessageText(TEXT),
          backToPlanner(),
        );
        await expect(accountPage.question).toHaveCount(0);
      },
    );

    teacher(
      "What she discarded is not there when she comes back",
      async ({ actor }) => {
        const { accountPage } = actor.abilityTo(BrowseTheWeb);
        await actor.attemptsTo(openAccount(), typeMessageText("Typed by her"));
        await actor.abilityTo(BrowseTheWeb).places.calendarButton.click();
        await actor.attemptsTo(answerQuestion("Discard it"), openAccount());
        await expect(accountPage.textInput).toHaveValue(TEXT);
      },
    );

    teacher(
      "The time zone dialog is a part of the page: it asks nothing and keeps what she typed",
      async ({ actor }) => {
        const { accountPage } = actor.abilityTo(BrowseTheWeb);
        await actor.attemptsTo(
          openAccount(),
          typeMessageText("Typed by her"),
          openTimeZoneDialog(),
        );
        await accountPage.cancelTimeZoneButton.click();
        await expect(accountPage.question).toHaveCount(0);
        await expect(accountPage.textInput).toHaveValue("Typed by her");
      },
    );
  },
);

/* ---------------------------------------------------------------------------
 * C18 — from the message to the text and back
 * ------------------------------------------------------------------------- */

const openMessage = [
  openGroup("Monday Beginners"),
  openPaymentMessageForMonth(MONTH),
];
const firstLine = /^For June: 2 lessons/;

teacher.describe(
  "10.2 C18 Edit the text and Back to the message — state transition testing",
  () => {
    teacher(
      "She is at the text, and one button brings back the same message with the new text",
      async ({ actor, page }) => {
        const { reviewModal, accountPage, groupPage } =
          actor.abilityTo(BrowseTheWeb);
        await actor.attemptsTo(...openMessage);
        await expect(reviewModal.textarea).toHaveValue(firstLine);
        await expect(reviewModal.panel).toContainText(
          "A change here is for this message only. For all groups:",
        );

        // When she goes to the text, it has the focus and is on the screen,
        await reviewModal.editTextButton.click();
        await expect(accountPage.textInput).toBeFocused();
        await expect(accountPage.textInput).toBeInViewport();
        await expect(reviewModal.modal).toHaveCount(0);

        // and after a save one button opens the message of the same month.
        await actor.attemptsTo(saveMessageText("June is {{month}}."));
        await accountPage.backToMessageButton.click();
        await expect(reviewModal.textarea).toHaveValue("June is June.");

        // Cancel leads to the page of the group, and the bar to all groups.
        await reviewModal.cancel();
        await expect(groupPage.section).toBeVisible();
        await new PlacesBar(page).openGroups();
        await expect(page.getByTestId("group-card-name")).toHaveCount(2);
      },
    );

    teacher(
      "The browser's Back leads to the message too",
      async ({ actor, page }) => {
        const { reviewModal } = actor.abilityTo(BrowseTheWeb);
        await actor.attemptsTo(...openMessage);
        await reviewModal.editTextButton.click();
        await page.goBack();
        await expect(reviewModal.textarea).toHaveValue(firstLine);
      },
    );

    teacher(
      "Text that is not saved: Back to the message asks first, and the message has the saved text",
      async ({ actor }) => {
        const { reviewModal, accountPage } = actor.abilityTo(BrowseTheWeb);
        await actor.attemptsTo(...openMessage);
        await reviewModal.editTextButton.click();
        await actor.attemptsTo(typeMessageText("Typed and not saved"));

        await accountPage.backToMessageButton.click();
        await actor.attemptsTo(answerQuestion("Keep editing"));
        await expect(accountPage.textInput).toHaveValue("Typed and not saved");

        await accountPage.backToMessageButton.click();
        await actor.attemptsTo(answerQuestion("Discard it"));
        await expect(reviewModal.textarea).toHaveValue(firstLine);
      },
    );

    teacher(
      "A message that she changed: Edit the text asks first",
      async ({ actor }) => {
        const { reviewModal, accountPage } = actor.abilityTo(BrowseTheWeb);
        await actor.attemptsTo(...openMessage);
        await reviewModal.textarea.fill("For one parent only");

        await reviewModal.editTextButton.click();
        await expect(accountPage.question).toHaveAccessibleName(
          "Discard what you typed?",
        );
        await actor.attemptsTo(answerQuestion("Keep editing"));
        await expect(reviewModal.textarea).toHaveValue("For one parent only");

        await reviewModal.editTextButton.click();
        await actor.attemptsTo(answerQuestion("Discard it"));
        // The change was for that message, so the text for all is the old one.
        await expect(accountPage.textInput).toHaveValue(TEXT);
      },
    );

    teacher(
      "Back to the planner forgets the message, and Account from the header has no way to it",
      async ({ actor }) => {
        const { reviewModal, accountPage, groupPage } =
          actor.abilityTo(BrowseTheWeb);
        await actor.attemptsTo(...openMessage);
        await reviewModal.editTextButton.click();
        await actor.attemptsTo(backToPlanner());
        await expect(groupPage.section).toHaveCount(0);

        await actor.attemptsTo(openAccount());
        await expect(accountPage.backToMessageButton).toHaveCount(0);

        await actor.attemptsTo(backToPlanner(), openGroup("Monday Beginners"));
        await expect(groupPage.section).toBeVisible();
        await expect(reviewModal.modal).toHaveCount(0);
      },
    );
  },
);

/* ---------------------------------------------------------------------------
 * C19 — three taps
 * ------------------------------------------------------------------------- */

teacher.describe(
  "10.2 C19 three taps to the first message — scenario-based testing",
  () => {
    teacher(
      "On a phone: Groups, Copy message, Copy — and no scroll",
      async ({ actor, page }) => {
        const { places, groupsPage, reviewModal } =
          actor.abilityTo(BrowseTheWeb);
        await page.setViewportSize({ width: 375, height: 667 });
        await page.evaluate(() => {
          const counted = window as unknown as { taps: number };
          counted.taps = 0;
          document.addEventListener(
            "click",
            () => {
              counted.taps += 1;
            },
            true,
          );
        });

        // Each control is on the screen before she taps it. (A click of
        // Playwright would scroll to it without a word.)
        for (const control of [
          places.groupsButton,
          groupsPage.copyButton("Monday Beginners"),
          reviewModal.copyButton,
        ]) {
          await expect(control).toBeInViewport({ ratio: 1 });
          await control.click();
        }

        await expect
          .poll(() => page.evaluate(() => window.__copiedText))
          .toMatch(/^For June: 2 lessons, UAH\u00a0500\.00\.$/);
        expect(
          await page.evaluate(
            () => (window as unknown as { taps: number }).taps,
          ),
        ).toBe(3);
      },
    );
  },
);

/* ---------------------------------------------------------------------------
 * C20 — a load from another device
 * ------------------------------------------------------------------------- */

const SETTINGS_ELSEWHERE = {
  defaultCurrency: "PLN",
  defaultPriceMinor: 11100,
  defaultMinutes: 45,
};

teacher.describe(
  "10.2 C20 another device saves while she is on Account — state transition testing",
  () => {
    teacher(
      "Nothing typed: the forms show what was loaded",
      async ({ actor, page, request, sessionToken }) => {
        const { accountPage } = actor.abilityTo(BrowseTheWeb);
        await actor.attemptsTo(openAccount());

        await comeBackAfterAMinute(page, () =>
          editServer(request, tokenOf(sessionToken), (items) => ({
            ...items,
            settings: SETTINGS_ELSEWHERE,
            template: "From elsewhere",
          })),
        );

        await expect(accountPage.textInput).toHaveValue("From elsewhere");
        await expect(accountPage.priceInput).toHaveValue("111");
        await expect(accountPage.currencySelect).toHaveValue("PLN");
        await expect(accountPage.minutesInput).toHaveValue("45");
      },
    );

    teacher(
      "Something typed: no load comes in until it is gone, and then it does",
      async ({ actor, page, request, sessionToken }) => {
        const { accountPage, planner: screen } = actor.abilityTo(BrowseTheWeb);
        await actor.attemptsTo(openAccount(), typeDefaults({ price: "999" }));

        await comeBackAfterAMinute(page, () =>
          editServer(request, tokenOf(sessionToken), (items) => ({
            ...items,
            settings: SETTINGS_ELSEWHERE,
            groups: items.groups.map((group) => ({
              ...group,
              name: `${group.name} elsewhere`,
            })),
          })),
        );
        await expect(accountPage.priceInput).toHaveValue("999");
        await expect(accountPage.minutesInput).toHaveValue("90");

        await actor.abilityTo(BrowseTheWeb).places.calendarButton.click();
        await actor.attemptsTo(answerQuestion("Discard it"));
        await new PlacesBar(page).openGroups();
        await expect(
          screen.groupRow("Monday Beginners elsewhere"),
        ).toBeVisible();
      },
    );

    teacher(
      "Typed over another device's change: her save asks, it does not write over it",
      async ({ actor, page, request, sessionToken }) => {
        const token = tokenOf(sessionToken);
        await actor.attemptsTo(openAccount(), typeMessageText("Typed by her"));
        await comeBackAfterAMinute(page, () =>
          editServer(request, token, (items) => ({
            ...items,
            template: "From elsewhere",
          })),
        );

        await actor.abilityTo(BrowseTheWeb).accountPage.saveTextButton.click();

        await expect(
          page.getByRole("dialog", { name: "Changed on another device" }),
        ).toBeVisible();
        expect((await readServer(request, token)).template?.body).toBe(
          "From elsewhere",
        );
      },
    );

    // A dialog without a way out but its buttons. Chromium lets a page refuse
    // Escape only for a while, and then closes the dialog itself (10.3, C18).
    teacher(
      "Escape many times: the conflict dialog stays modal",
      async ({ actor, page, request, sessionToken }) => {
        const token = tokenOf(sessionToken);
        await actor.attemptsTo(openAccount(), typeMessageText("Typed by her"));
        await comeBackAfterAMinute(page, () =>
          editServer(request, token, (items) => ({
            ...items,
            template: "From elsewhere",
          })),
        );
        await actor.abilityTo(BrowseTheWeb).accountPage.saveTextButton.click();
        const conflict = page.locator("#conflictModal:modal");
        await expect(conflict).toHaveCount(1);

        for (let press = 1; press <= 8; press += 1) {
          await page.keyboard.press("Escape");
          // The page behind it stays out of reach for the whole time.
          await expect(conflict, `press ${String(press)}`).toHaveCount(1);
        }
      },
    );

    // The browser's own question stopped the whole page, so no load could be
    // drawn under it. A question of the app does not.
    teacher(
      "An open question: no load comes in under it, and her yes meets a conflict",
      async ({ actor, page, request, sessionToken }) => {
        const token = tokenOf(sessionToken);
        const { accountPage } = actor.abilityTo(BrowseTheWeb);
        await actor.attemptsTo(askToClearAllData());

        await comeBackAfterAMinute(page, () =>
          editServer(request, token, (items) => ({
            ...items,
            groups: [
              ...items.groups,
              ...items.groups.slice(0, 1).map((group) => ({
                ...group,
                id: crypto.randomUUID(),
                name: "From Another Device",
              })),
            ],
          })),
        );
        await expect(accountPage.question).toContainText("2 groups, 2 lessons");

        await actor.attemptsTo(answerQuestion("Yes, clear all data"));
        await expect(page.locator("#conflictModal")).toContainText(
          "nothing was replaced",
        );
        expect(await serverGroupNames(request, token)).toContain(
          "From Another Device",
        );
      },
    );
  },
);

/* ---------------------------------------------------------------------------
 * C23 — the planner was replaced, and something old is still there
 * ------------------------------------------------------------------------- */

const writeCsv = async (path: string) => {
  await fs.writeFile(
    path,
    [
      "Name,Default Price,Currency,Month,Month Price,Dates",
      '"From Csv","275","PLN","2030-06","275","2030-06-03 2030-06-10"',
    ].join("\r\n"),
  );
};

teacher.describe(
  "10.2 C23 after the planner was replaced — state transition testing",
  () => {
    teacher(
      "Undo the import of a CSV file keeps the defaults and the text that she saved since",
      async ({ actor, page, request, sessionToken }, testInfo) => {
        const token = tokenOf(sessionToken);
        const { accountPage } = actor.abilityTo(BrowseTheWeb);
        const file = testInfo.outputPath("groups.csv");
        await writeCsv(file);
        await actor.attemptsTo(openAccount());
        await accountPage.chooseCsv(file);
        await actor.attemptsTo(
          answerQuestion("Replace my planner"),
          typeDefaults({ price: "450", minutes: "120" }),
          saveDefaults(),
          saveMessageText("Saved after the import"),
        );
        await expect(indicator(page)).toHaveText(SAVED);

        await actor.attemptsTo(undoImport());

        await expect
          .poll(() => serverGroupNames(request, token))
          .toEqual(["Monday Beginners", "Wednesday Advanced"]);
        await expect(accountPage.textInput).toHaveValue(
          "Saved after the import",
        );
        await expect(accountPage.priceInput).toHaveValue("450");
        const server = await readServer(request, token);
        expect(server.template?.body).toBe("Saved after the import");
        expect(server.settings?.body).toMatchObject({
          defaultPriceMinor: 45000,
          defaultMinutes: 120,
        });
      },
    );

    for (const [what, replace] of [
      [
        "Clear All Data",
        async (actor: Actor) => {
          await actor
            .abilityTo(BrowseTheWeb)
            .accountPage.clearDataButton.click();
          await actor.attemptsTo(answerQuestion("Yes, clear all data"));
        },
      ],
      [
        "Load CSV",
        async (actor: Actor, file: string) => {
          await writeCsv(file);
          await actor.abilityTo(BrowseTheWeb).accountPage.chooseCsv(file);
          await actor.attemptsTo(answerQuestion("Replace my planner"));
        },
      ],
    ] as const) {
      teacher(
        `${what} from Edit the text: the message is over, and no way leads to its group`,
        async ({ actor, page }, testInfo) => {
          const { reviewModal, accountPage, groupPage } =
            actor.abilityTo(BrowseTheWeb);
          await actor.attemptsTo(...openMessage);
          await reviewModal.editTextButton.click();
          await expect(accountPage.backToMessageButton).toBeVisible();

          await replace(actor, testInfo.outputPath("groups.csv"));
          await expect(accountPage.question).toHaveCount(0);
          await expect(accountPage.backToMessageButton).toHaveCount(0);

          // The browser's Back goes to the address of the old group. It shows
          // Groups, not an empty form that would save "Untitled Group".
          await page.goBack();
          await expect(accountPage.section).toBeHidden();
          await expect(page.locator("#groupsPage")).toBeVisible();
          await expect(groupPage.section).toHaveCount(0);
        },
      );
    }

    teacher(
      "Undo the import from Edit the text: the message of an imported group is over",
      async ({ actor }, testInfo) => {
        const { reviewModal, accountPage } = actor.abilityTo(BrowseTheWeb);
        const file = testInfo.outputPath("groups.csv");
        await writeCsv(file);
        await actor.attemptsTo(
          importCsv(file),
          openGroup("From Csv"),
          openPaymentMessageForMonth("2030-06"),
        );
        await reviewModal.editTextButton.click();
        await expect(accountPage.backToMessageButton).toBeVisible();

        await actor.attemptsTo(undoImport());

        await expect(accountPage.section).toBeVisible();
        await expect(accountPage.backToMessageButton).toHaveCount(0);
      },
    );

    // The same with a file that holds the same group: she asked for the
    // planner, and the group's dialog is the entry before this one.
    teacher(
      "Load Backup from Edit the text, then Back to the planner: the planner, no dialog",
      async ({ actor, page }, testInfo) => {
        const { reviewModal, accountPage, groupPage } =
          actor.abilityTo(BrowseTheWeb);
        const file = testInfo.outputPath("mine.json");
        await actor.attemptsTo(openAccount());
        const [download] = await Promise.all([
          page.waitForEvent("download"),
          accountPage.saveBackupButton.click(),
        ]);
        await download.saveAs(file);
        await actor.attemptsTo(backToPlanner(), ...openMessage);
        await reviewModal.editTextButton.click();
        await accountPage.chooseBackup(file);
        await actor.attemptsTo(
          answerQuestion("Replace my planner"),
          backToPlanner(),
        );
        await new PlacesBar(page).openGroups();
        await expect(page.getByTestId("group-card-name")).toHaveCount(2);
        await expect(groupPage.section).toHaveCount(0);
      },
    );

    teacher("A refusal goes with the refused values", async ({ actor }) => {
      const { accountPage } = actor.abilityTo(BrowseTheWeb);
      await actor.attemptsTo(
        openAccount(),
        typeDefaults({ price: "1,5", minutes: "4" }),
        saveDefaults(),
      );
      await expect(accountPage.defaults.getByRole("alert")).toHaveCount(2);

      await accountPage.clearDataButton.click();
      await actor.attemptsTo(answerQuestion("Yes, clear all data"));

      await expect(accountPage.priceInput).toHaveValue("0");
      await expect(accountPage.minutesInput).toHaveValue("90");
      await expect(accountPage.defaults.getByRole("alert")).toHaveCount(0);
      for (const field of [accountPage.priceInput, accountPage.minutesInput]) {
        await expect(field).toHaveAttribute("aria-invalid", "false");
      }
    });

    teacher(
      "Clear All Data offline says that nothing is deleted yet, and says it is done after the answer",
      async ({ actor, page, request, sessionToken }) => {
        const token = tokenOf(sessionToken);
        const { accountPage } = actor.abilityTo(BrowseTheWeb);
        const done = accountPage.section.getByText(
          "All groups and lessons are deleted.",
        );
        await page.route("**/api/planner", (route) =>
          route.abort("internetdisconnected"),
        );
        await actor.attemptsTo(
          askToClearAllData(),
          answerQuestion("Yes, clear all data"),
        );

        // While nothing has answered, it does not say "deleted".
        await expect(
          accountPage.section.getByText("Deleting all groups and lessons…"),
        ).toBeInViewport();
        await expect(done).toHaveCount(0);
        await expect(
          accountPage.section.getByText("Not deleted yet."),
        ).toBeInViewport();
        await expect(done).toHaveCount(0);
        expect(await serverGroupNames(request, token)).toHaveLength(2);

        await page.unroute("**/api/planner");
        await expect(done).toBeVisible({ timeout: 15_000 });
        expect(await serverGroupNames(request, token)).toEqual([]);

        // And it stays said while she makes another change.
        await page.route("**/api/planner/changes", (route) =>
          route.abort("internetdisconnected"),
        );
        await actor.attemptsTo(
          openTimeZoneDialog(),
          chooseTimeZone("Asia/Tokyo"),
        );
        await expect(indicator(page)).toHaveText("Not saved — retrying");
        await expect(done).toBeVisible();
      },
    );
  },
);

/* ---------------------------------------------------------------------------
 * The session ends somewhere else
 * ------------------------------------------------------------------------- */

teacher.describe(
  "10.2 C17 the session ends on another device — state transition testing",
  () => {
    // Save Backup was in the header, which stayed. On Account it must not go
    // with the session: it is the way to keep what cannot be saved any more.
    teacher(
      "Account still opens, and Save Backup still gives a file",
      async ({ actor, page }) => {
        const { accountPage } = actor.abilityTo(BrowseTheWeb);
        await expect(accountPage.link).toBeVisible();

        const session = /\/(get-session|session)(\?|$)/;
        await page.route(session, (route) =>
          route.fulfill({
            status: 200,
            contentType: "application/json",
            body: "null",
          }),
        );
        await page.clock.setFixedTime(new Date(Date.now() + 60 * 60 * 1000));
        const answered = page.waitForResponse(session);
        await page.evaluate(() => {
          document.dispatchEvent(new Event("visibilitychange"));
        });
        await answered;

        await actor.attemptsTo(openAccount());
        const download = page.waitForEvent("download");
        await accountPage.saveBackupButton.click();
        expect((await download).suggestedFilename()).toMatch(/\.json$/);

        // The session has really ended: her next save is told to sign in.
        await actor.attemptsTo(saveMessageText("Typed after the end"));
        await expect(page.getByText("Sign in to save.")).toBeVisible();
        await expect(accountPage.textInput).toHaveValue("Typed after the end");
      },
    );
  },
);

/* ---------------------------------------------------------------------------
 * The regression of the addresses
 * ------------------------------------------------------------------------- */

teacher.describe(
  "10.2 C18 the address of the text — equivalence partitioning",
  () => {
    for (const hash of ["#/account/text", "#/template"]) {
      teacher(`${hash} opens Account at the text`, async ({ actor, page }) => {
        const { accountPage } = actor.abilityTo(BrowseTheWeb);
        await page.goto(`/${hash}`);
        await expect(accountPage.textInput).toBeFocused();
        await expect(accountPage.backToMessageButton).toHaveCount(0);
      });
    }
  },
);

/** The sign before the words of a saved line: the tick, or none. */
const signOf = (page: Page, form: string) =>
  page
    .getByRole("region", { name: form })
    .locator(".saved-line")
    .evaluate((line) => getComputedStyle(line, "::before").content);

teacher.describe("10.2 C15 a save and its answer — error guessing", () => {
  teacher(
    "A save that fails has no tick, and says that it is not saved",
    async ({ actor, page }) => {
      const { accountPage } = actor.abilityTo(BrowseTheWeb);
      const line = accountPage.message.getByRole("status").last();
      await page.route("**/api/planner/changes", (route) =>
        route.abort("internetdisconnected"),
      );
      await actor.attemptsTo(openAccount(), saveMessageText("New text"));

      await expect(line).toHaveText("Saving…");
      expect(await signOf(page, "Payment message")).toBe("none");
      await expect(line).toHaveText("Not saved — retrying");
      expect(await signOf(page, "Payment message")).toBe("none");

      // When the connection is back, the tick comes with the words.
      await page.unroute("**/api/planner/changes");
      await expect(line).toHaveText("Text saved", { timeout: 15_000 });
      expect(await signOf(page, "Payment message")).not.toBe("none");
    },
  );

  teacher(
    "Save defaults with nothing changed says that they are saved",
    async ({ actor, page }) => {
      const { accountPage } = actor.abilityTo(BrowseTheWeb);
      await actor.attemptsTo(openAccount());
      const first = nextSaveAnswer(page);
      await actor.attemptsTo(saveDefaults());
      expect((await first).status()).toBe(200);
      await actor.attemptsTo(saveDefaults());
      await expect(accountPage.defaults.getByRole("status")).toContainText(
        "Defaults saved",
      );
    },
  );
});

/* ---------------------------------------------------------------------------
 * Escape many times (batch 10.3): what the check of fix round 2 found
 * ------------------------------------------------------------------------- */

teacher.describe("10.3 C18 Escape many times in a row — error guessing", () => {
  teacher(
    "The background stays dark when a press of Escape cannot be refused",
    async ({ actor, page, request, sessionToken }) => {
      teacher.fixme(true, "DEF-095: the dark background fades in again");
      const token = tokenOf(sessionToken);
      await actor.attemptsTo(openAccount(), typeMessageText("Typed by her"));
      await comeBackAfterAMinute(page, () =>
        editServer(request, token, (items) => ({
          ...items,
          template: "From elsewhere",
        })),
      );
      await actor.abilityTo(BrowseTheWeb).accountPage.saveTextButton.click();
      await expect(page.locator("#conflictModal:modal")).toHaveCount(1);
      const conflict = page.locator("#conflictModal");
      // The fade of the opening has ended.
      await conflict.evaluate((dialog) =>
        Promise.all(
          dialog
            .getAnimations({ subtree: true })
            .map((animation) => animation.finished),
        ),
      );
      const seen = await conflict.evaluateHandle((dialog: HTMLElement) => {
        const counts = { refused: 0, fades: 0 };
        dialog.addEventListener("cancel", (event) => {
          if (!event.cancelable) counts.refused += 1;
        });
        dialog.addEventListener("transitionrun", (event) => {
          if (event.pseudoElement === "::backdrop") counts.fades += 1;
        });
        return counts;
      });

      for (let press = 1; press <= 5; press += 1) {
        await page.keyboard.press("Escape");
      }
      // The events of a transition come with a frame.
      await page.evaluate(
        () =>
          new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(resolve)),
          ),
      );

      const { refused, fades } = await seen.jsonValue();
      // Without such a press the case would prove nothing.
      expect(refused).toBeGreaterThan(0);
      expect(fades).toBe(0);
    },
  );

  teacher(
    "Two presses with no pause on the time zone dialog keep her on Account",
    async ({ actor, page }) => {
      teacher.fixme(true, "DEF-098: the second press goes back a page too far");
      // Groups first, so that there is a page behind Account to fall back to.
      await actor.attemptsTo(openGroups(), openAccount(), openTimeZoneDialog());
      await expect(page.locator("#timeZoneModal:modal")).toHaveCount(1);

      await Promise.all([
        page.keyboard.press("Escape"),
        page.keyboard.press("Escape"),
      ]);

      await expect(page.locator("#timeZoneModal")).toHaveCount(0);
      // A second step back lands a moment after the first.
      await page.evaluate(
        () => new Promise((resolve) => setTimeout(resolve, 300)),
      );
      await expect(page).toHaveURL(/#\/account$/);
    },
  );
});
