import { promises as fs } from "fs";
import type { Page } from "@playwright/test";
import { configureTest, expect } from "../ui/fixtures/test";
import { plannerState } from "../ui/support/planner-state";
import {
  allStoredItems,
  plannerKeys,
  profileWith,
} from "../ui/support/planner-keys";
import {
  putServerDocument,
  readServer,
  tokenOf,
} from "../ui/support/server-state";
import { buildGroup } from "../ui/support/test-data";
import { nextSaveAnswer } from "../ui/support/save-signal";
import {
  addGroup,
  closeModalWithEscape,
} from "../ui/screenplay/tasks/group-tasks";

/**
 * Moving this browser's planner into the account — plan batch 6.3, test
 * conditions C3, C4 and C5, and the repaired upload.
 *
 * **Risk R8 is high:** the move must never lose her data, double it, or delete
 * the local copy before the server copy is confirmed. Every spec that fails a
 * step ends by reading the browser's own keys and checking they are
 * **untouched**, byte for byte, and every spec that succeeds ends by reading
 * the **server**.
 *
 * Waits key on signals (testing.md §2.5): a dialog, a request, the server's
 * copy. Never elapsed time.
 */

const TEMPLATE = "Lessons in {{month}}: {{lessons}}";

const localPlanner = () =>
  plannerState({
    groups: [
      buildGroup({
        name: "Monday Beginners",
        price: 300,
        currency: "UAH",
        dates: ["2030-03-04", "2030-03-11"],
        monthlyOverrides: {
          "2030-03": { price: 300, dates: ["2030-03-04", "2030-03-11"] },
        },
      }),
      buildGroup({
        name: "Thursday Advanced",
        price: 400,
        currency: "UAH",
        dates: ["2030-03-07"],
      }),
    ],
    defaultCurrency: "UAH",
    template: TEMPLATE,
  });

const accountPlanner = () =>
  plannerState({
    groups: [
      buildGroup({
        name: "Only In The Account",
        price: 150,
        currency: "UAH",
        dates: ["2030-04-01"],
      }),
    ],
    defaultCurrency: "UAH",
    template: "From the account",
  });

const dialog = (page: Page) => page.locator("#moveDataModal");
const cards = (page: Page) => page.getByTestId("group-card-name");

const isPut = (url: string, method: string) =>
  method === "PUT" && new URL(url).pathname.startsWith("/api/documents/");

/** The group names the server holds, in stored order. */
const serverNames = async (
  read: () => ReturnType<typeof readServer>,
): Promise<string[]> =>
  ((await read()).data?.body as { name: string }[] | undefined)?.map(
    (group) => group.name,
  ) ?? [];

/* ---------------------------------------------------------------------------
 * C3 — the happy path
 * ------------------------------------------------------------------------- */

const upload = configureTest({
  signedIn: true,
  plannerState: localPlanner(),
  serverState: null,
});

upload.describe("C3 Upload happy path — scenario-based", () => {
  upload(
    "Move to my account: the server holds her data, this browser holds no planner key",
    async ({ page, request, sessionToken, storagePrefix }) => {
      if (sessionToken === null) throw new Error("signed in without a token");

      // Given this browser holds a planner and her account holds nothing,
      // When she opens the app signed in,
      // Then she is offered the move, with the counts of what would go,
      await expect(dialog(page)).toBeVisible();
      await expect(dialog(page)).toContainText(
        "2 groups, 3 lessons, a payment template",
      );
      // Nothing was unreadable, so the dialog says nothing about it.
      await expect(dialog(page)).not.toContainText("could not be read");
      // and nothing of the planner is behind it to edit.
      await expect(page.locator("#addGroupBtn")).toHaveCount(0);

      // When she chooses to move,
      await dialog(page)
        .getByRole("button", { name: "Move to my account" })
        .click();

      // Then her planner appears,
      await expect(cards(page)).toHaveText([
        "Monday Beginners",
        "Thursday Advanced",
      ]);
      await expect(dialog(page)).toHaveCount(0);

      // the server holds all three documents,
      const server = await readServer(request, sessionToken);
      expect(
        await serverNames(() => readServer(request, sessionToken)),
      ).toEqual(["Monday Beginners", "Thursday Advanced"]);
      expect(server.template?.body).toBe(TEMPLATE);
      expect(server.settings?.body).toEqual({ defaultCurrency: "UAH" });

      // and this browser holds no planner key.
      expect(await plannerKeys(page, storagePrefix)).toEqual([]);
    },
  );

  upload(
    "Download a backup first: a file with her data, and nothing else changes",
    async ({ page, storagePrefix }, testInfo) => {
      await expect(dialog(page)).toBeVisible();
      const before = await allStoredItems(page);

      const [download] = await Promise.all([
        page.waitForEvent("download"),
        dialog(page)
          .getByRole("button", { name: "Download a backup first" })
          .click(),
      ]);
      const file = testInfo.outputPath("before-the-move.json");
      await download.saveAs(file);
      const backup = JSON.parse(await fs.readFile(file, "utf-8")) as {
        data: { groupLessonPlannerData: { name: string }[] };
      };
      expect(backup.data.groupLessonPlannerData.map((g) => g.name)).toEqual([
        "Monday Beginners",
        "Thursday Advanced",
      ]);

      // The dialog is still open and this browser is untouched.
      await expect(dialog(page)).toBeVisible();
      expect(await allStoredItems(page)).toEqual(before);
      expect(await plannerKeys(page, storagePrefix)).toHaveLength(3);
    },
  );
});

upload.describe("C3 A way out of the move — scenario-based", () => {
  upload(
    "Not now: her account opens empty, and this browser keeps everything",
    async ({ page, request, sessionToken, storagePrefix }) => {
      await expect(dialog(page)).toBeVisible();
      const before = await allStoredItems(page);

      await dialog(page).getByRole("button", { name: "Not now" }).click();

      await expect(page.getByText("No groups yet")).toBeVisible();
      await expect(dialog(page)).toHaveCount(0);
      expect(await allStoredItems(page)).toEqual(before);
      expect(await plannerKeys(page, storagePrefix)).toHaveLength(3);
      expect(
        await serverNames(() => readServer(request, tokenOf(sessionToken))),
      ).toEqual([]);
    },
  );

  upload(
    "Not now, then she signs in again: she is asked again, with this browser untouched",
    async ({ page, storagePrefix }) => {
      await expect(dialog(page)).toBeVisible();
      const before = await allStoredItems(page);
      await dialog(page).getByRole("button", { name: "Not now" }).click();
      await expect(page.getByText("No groups yet")).toBeVisible();

      // When she signs in again (the page loads again, still signed in),
      await page.reload();

      // Then the same question is asked, and nothing was removed meanwhile.
      await expect(dialog(page)).toBeVisible();
      await expect(dialog(page)).toContainText("Move your planner");
      expect(await allStoredItems(page)).toEqual(before);
      expect(await plannerKeys(page, storagePrefix)).toHaveLength(3);
    },
  );

  upload(
    "Not now, an edit in her account, then she signs in again: she is asked again, now with both sides",
    async ({ actor, page, storagePrefix }) => {
      await expect(dialog(page)).toBeVisible();
      const before = await allStoredItems(page);
      await dialog(page).getByRole("button", { name: "Not now" }).click();
      await actor.attemptsTo(
        addGroup({ name: "Friday Juniors", price: 250, currency: "UAH" }),
        closeModalWithEscape(),
      );
      await expect(page.locator("#syncIndicator")).toHaveText(
        /^Saved \d\d:\d\d$/,
      );

      // When she signs in again,
      await page.reload();

      // Then both sides hold data, so she is asked which to keep, and she
      // sees the group she added in her account.
      await expect(dialog(page)).toBeVisible();
      await expect(dialog(page)).toContainText("Your account: 1 group");
      expect(await allStoredItems(page)).toEqual(before);
      expect(await plannerKeys(page, storagePrefix)).toHaveLength(3);
    },
  );

  upload(
    "A second tab changed this browser's planner: the move is verified, nothing is cleared, and she is told",
    async ({ page, storagePrefix }) => {
      await expect(dialog(page)).toBeVisible();
      // Given another tab adds a group after the dialog was shown,
      await page.evaluate(
        ({ key }) => {
          const groups = JSON.parse(
            localStorage.getItem(key) ?? "[]",
          ) as object[];
          groups.push({
            name: "Added In Tab Two",
            price: 10,
            currency: "UAH",
            dates: [],
            monthlyOverrides: {},
          });
          localStorage.setItem(key, JSON.stringify(groups));
        },
        { key: `${storagePrefix}groupLessonPlannerData` },
      );

      // When she moves,
      await dialog(page)
        .getByRole("button", { name: "Move to my account" })
        .click();

      // Then her account opens, and she is told why this browser was not
      // cleaned: what it holds is newer than what was moved.
      await expect(cards(page)).toHaveCount(2);
      await expect(page.getByRole("status")).toContainText("changed");
      expect(
        await page.evaluate(
          (key) => localStorage.getItem(key),
          `${storagePrefix}groupLessonPlannerData`,
        ),
      ).toContain("Added In Tab Two");
    },
  );

  upload(
    "A clean-up the browser refuses is reported, with its words, and the move still counts",
    async ({ page, request, sessionToken, storagePrefix }) => {
      // Given the browser refuses to remove planner keys,
      await page.addInitScript(() => {
        const original = Storage.prototype.removeItem.bind(localStorage);
        Storage.prototype.removeItem = (key: string) => {
          if (
            key.startsWith("groupLessonPlanner") ||
            key === "paymentTemplate"
          ) {
            throw new Error("storage is locked");
          }
          original(key);
        };
      });
      await page.reload();
      await expect(dialog(page)).toBeVisible();

      // When she moves,
      await dialog(page)
        .getByRole("button", { name: "Move to my account" })
        .click();

      // Then her account holds her planner, and the page says why this
      // browser still holds a copy.
      await expect(cards(page)).toHaveCount(2);
      await expect(page.getByRole("status")).toContainText("storage is locked");
      expect(
        await serverNames(() => readServer(request, tokenOf(sessionToken))),
      ).toEqual(["Monday Beginners", "Thursday Advanced"]);
      expect(await plannerKeys(page, storagePrefix)).toHaveLength(3);
    },
  );
});

/* ---------------------------------------------------------------------------
 * C3 — clean-up scope: only planner keys go
 * ------------------------------------------------------------------------- */

const withCopies = configureTest({
  signedIn: true,
  serverState: null,
  storageOverride: profileWith("http://localhost:4173", {
    groupLessonPlannerData: JSON.stringify(localPlanner().groups),
    groupLessonPlannerSettings: JSON.stringify({ defaultCurrency: "UAH" }),
    paymentTemplate: TEMPLATE,
    groupLessonPlannerLastBackup: "2026-11-01T10:00:00.000Z",
    "groupLessonPlannerData.pre-import.1731000": "[]",
    "paymentTemplate.pre-import.1731000": "old",
    "groupLessonPlannerData.pre-v1.1731000": "[]",
    "groupLessonPlannerSettings.corrupt.backup": "{not json",
    "neon-auth.test-key": "keep me",
  }),
});

withCopies.describe(
  "C3 The clean-up removes planner keys only — equivalence partitioning on the key",
  () => {
    withCopies(
      "Every planner key and copy goes, a .corrupt.backup copy too; a foreign key stays (DEF-030 confirmation)",
      async ({ page, storagePrefix }) => {
        await dialog(page)
          .getByRole("button", { name: "Move to my account" })
          .click();
        await expect(cards(page)).toHaveCount(2);

        // Every key and copy the planner made is gone, a `.corrupt.backup` copy
        // too (owner, 2026-11-30); only the foreign key stays.
        expect(await plannerKeys(page, storagePrefix)).toEqual([]);
        expect(await allStoredItems(page)).toEqual({
          "neon-auth.test-key": "keep me",
        });
      },
    );
  },
);

/* ---------------------------------------------------------------------------
 * The repaired upload
 * ------------------------------------------------------------------------- */

const needsRepair = configureTest({
  signedIn: true,
  serverState: null,
  storageOverride: profileWith("http://localhost:4173", {
    groupLessonPlannerData: JSON.stringify([
      {
        name: "Monday Beginners",
        price: 300,
        currency: "UAH",
        // A date the server refuses, kept by the app (DEF-021's family).
        dates: ["2030-03-04", "next Tuesday"],
        // A month with no `dates` list: the shape behind DEF-021.
        monthlyOverrides: { "2030-03": { price: 300 } },
      },
    ]),
    groupLessonPlannerSettings: JSON.stringify({ defaultCurrency: "UAH" }),
  }),
});

needsRepair.describe(
  "C3 A stored value that needs a repair is uploaded repaired — equivalence partitioning",
  () => {
    needsRepair(
      "The dialog names the repairs, and the server holds the repaired data",
      async ({ page, request, sessionToken, storagePrefix }) => {
        if (sessionToken === null) throw new Error("signed in without a token");

        // Given stored data the server would refuse as it is,
        // When the move is offered,
        // Then the dialog names both repairs,
        await expect(dialog(page)).toBeVisible();
        await expect(dialog(page)).toContainText("next Tuesday");
        await expect(dialog(page)).toContainText("no list of dates");

        // When she moves,
        await dialog(page)
          .getByRole("button", { name: "Move to my account" })
          .click();
        await expect(cards(page)).toHaveText(["Monday Beginners"]);

        // Then the server accepted it, repaired: one date, an empty month.
        const body = (await readServer(request, sessionToken)).data?.body as {
          dates: string[];
          monthlyOverrides: Record<string, { dates: string[] }>;
        }[];
        expect(body[0]?.dates).toEqual(["2030-03-04"]);
        expect(body[0]?.monthlyOverrides["2030-03"]?.dates).toEqual([]);
        expect(await plannerKeys(page, storagePrefix)).toEqual([]);
      },
    );
  },
);

/* ---------------------------------------------------------------------------
 * C4 — nothing is cleared until the server copy is confirmed (R8)
 * ------------------------------------------------------------------------- */

const failing = configureTest({
  signedIn: true,
  plannerState: localPlanner(),
  serverState: null,
});

failing.describe(
  "C4 Clear only after verify — error guessing and fault seeding",
  () => {
    const expectUntouched = async (
      page: Page,
      before: Record<string, string>,
    ) => {
      expect(await allStoredItems(page)).toEqual(before);
      await expect(page.getByRole("alert")).toContainText(
        "Nothing was removed from this browser",
      );
      await expect(dialog(page)).toBeVisible();
    };

    failing(
      "The template PUT fails after the data PUT: local untouched, message shown, a retry works",
      async ({ page, storagePrefix }) => {
        await expect(dialog(page)).toBeVisible();
        const before = await allStoredItems(page);

        // Given the server refuses the template, after taking the data,
        let failTemplate = true;
        await page.route("**/api/documents/template", async (route) => {
          if (failTemplate && route.request().method() === "PUT") {
            await route.fulfill({
              status: 500,
              contentType: "application/json",
              body: JSON.stringify({ error: "database down" }),
            });
            return;
          }
          await route.continue();
        });

        // When she moves,
        await dialog(page)
          .getByRole("button", { name: "Move to my account" })
          .click();

        // Then she is told, and this browser still holds everything.
        await expectUntouched(page, before);

        // When the server is back and she tries again,
        failTemplate = false;
        await dialog(page)
          .getByRole("button", { name: "Move to my account" })
          .click();

        // Then the move completes and the clean-up runs.
        await expect(cards(page)).toHaveCount(2);
        expect(await plannerKeys(page, storagePrefix)).toEqual([]);
      },
    );

    failing(
      "Her account changed after the dialog opened: the move stops and nothing is overwritten",
      async ({ page, request, sessionToken }) => {
        // Given the dialog is open on an empty account,
        await expect(dialog(page)).toBeVisible();
        const before = await allStoredItems(page);

        // and another device saves to her account before she clicks,
        await putServerDocument(
          request,
          tokenOf(sessionToken),
          "data",
          [
            {
              name: "Saved Elsewhere",
              price: 100,
              currency: "UAH",
              dates: [],
              monthlyOverrides: {},
            },
          ],
          null,
        );

        // When she moves,
        await dialog(page)
          .getByRole("button", { name: "Move to my account" })
          .click();

        // Then the move stops, this browser is untouched, and what the other
        // device saved is still in her account.
        await expectUntouched(page, before);
        expect(
          await serverNames(() => readServer(request, tokenOf(sessionToken))),
        ).toEqual(["Saved Elsewhere"]);
      },
    );

    failing(
      "After a failed move there is a way out: Not now opens her account and keeps this browser's copy",
      async ({ page, storagePrefix }) => {
        await expect(dialog(page)).toBeVisible();
        const before = await allStoredItems(page);
        await page.route("**/api/documents/data", async (route) => {
          if (route.request().method() === "PUT") {
            await route.fulfill({
              status: 413,
              contentType: "application/json",
              body: JSON.stringify({ error: "the body is too large" }),
            });
            return;
          }
          await route.continue();
        });
        await dialog(page)
          .getByRole("button", { name: "Move to my account" })
          .click();
        // The reason is on screen, and so is the way out.
        await expect(page.getByRole("alert")).toContainText(
          "the body is too large",
        );

        await dialog(page).getByRole("button", { name: "Not now" }).click();

        await expect(page.getByText("No groups yet")).toBeVisible();
        expect(await allStoredItems(page)).toEqual(before);
        expect(await plannerKeys(page, storagePrefix)).toHaveLength(3);
      },
    );

    failing(
      "Not now after a half-finished move opens her account as it really is",
      async ({ actor, page, request, sessionToken, storagePrefix }) => {
        await expect(dialog(page)).toBeVisible();

        // Given the data and the settings reached her account, and the
        // template did not (a character `jsonb` refuses would do this),
        await page.route("**/api/documents/template", async (route) => {
          if (route.request().method() === "PUT") {
            await route.fulfill({
              status: 500,
              contentType: "application/json",
              body: JSON.stringify({ error: "database down" }),
            });
            return;
          }
          await route.continue();
        });
        await dialog(page)
          .getByRole("button", { name: "Move to my account" })
          .click();
        await expect(page.getByRole("alert")).toContainText("database down");
        expect(
          await serverNames(() => readServer(request, tokenOf(sessionToken))),
        ).toEqual(["Monday Beginners", "Thursday Advanced"]);

        // When she chooses Not now,
        await dialog(page).getByRole("button", { name: "Not now" }).click();

        // Then the screen shows what her account holds now, and not the empty
        // account it held when the dialog opened,
        await expect(cards(page)).toHaveText([
          "Monday Beginners",
          "Thursday Advanced",
        ]);
        // her next edit saves without a conflict,
        //
        // The wait is the answer to this save, asked for before the edit.
        // The indicator alone is not a wait here (DEF-040): it already reads
        // "Saved" from the move, and the app turns it to "Saving…" one render
        // after the edit is on screen, so a check of the text could pass on
        // the old "Saved" a second before the save leaves.
        const answer = nextSaveAnswer(page);
        await actor.attemptsTo(
          addGroup({ name: "Friday Juniors", price: 250, currency: "UAH" }),
          closeModalWithEscape(),
        );
        expect((await answer).status()).toBe(200);
        await expect(page.locator("#syncIndicator")).toHaveText(
          /^Saved \d\d:\d\d$/,
        );
        await expect(page.locator("#conflictModal")).toHaveCount(0);
        expect(
          await serverNames(() => readServer(request, tokenOf(sessionToken))),
        ).toContain("Friday Juniors");
        // and this browser still holds everything.
        expect(await plannerKeys(page, storagePrefix)).toHaveLength(3);
      },
    );

    failing("The first PUT fails: local untouched", async ({ page }) => {
      await expect(dialog(page)).toBeVisible();
      const before = await allStoredItems(page);
      await page.route("**/api/documents/data", async (route) => {
        if (route.request().method() === "PUT") {
          await route.abort("failed");
          return;
        }
        await route.continue();
      });

      await dialog(page)
        .getByRole("button", { name: "Move to my account" })
        .click();

      await expectUntouched(page, before);
    });

    failing(
      "The read-back differs in a single date: local untouched",
      async ({ page }) => {
        // Given the answer to every read after the first PUT has one date
        // fewer than was sent. The count of groups is right; only a
        // comparison of the content can see it.
        await expect(dialog(page)).toBeVisible();
        const before = await allStoredItems(page);
        let sent = false;
        page.on("request", (request) => {
          if (isPut(request.url(), request.method())) sent = true;
        });
        await page.route("**/api/documents", async (route) => {
          const response = await route.fetch();
          if (!sent) {
            await route.fulfill({ response });
            return;
          }
          const payload = (await response.json()) as {
            documents: {
              data: { body: { dates: string[] }[] } | null;
            };
          };
          const data = payload.documents.data;
          if (data !== null) {
            data.body = data.body.map((group, index) =>
              index === 0 ? { ...group, dates: group.dates.slice(1) } : group,
            );
          }
          await route.fulfill({ response, json: payload });
        });

        await dialog(page)
          .getByRole("button", { name: "Move to my account" })
          .click();

        await expectUntouched(page, before);
      },
    );

    failing(
      "The read-back differs only in the template: local untouched",
      async ({ page }) => {
        await expect(dialog(page)).toBeVisible();
        const before = await allStoredItems(page);
        let sent = false;
        page.on("request", (request) => {
          if (isPut(request.url(), request.method())) sent = true;
        });
        await page.route("**/api/documents", async (route) => {
          const response = await route.fetch();
          if (!sent) {
            await route.fulfill({ response });
            return;
          }
          const payload = (await response.json()) as {
            documents: { template: { body: string | null } | null };
          };
          if (payload.documents.template !== null) {
            payload.documents.template.body = null;
          }
          await route.fulfill({ response, json: payload });
        });

        await dialog(page)
          .getByRole("button", { name: "Move to my account" })
          .click();

        await expectUntouched(page, before);
      },
    );
  },
);

/* ---------------------------------------------------------------------------
 * C5 — both sides hold data
 * ------------------------------------------------------------------------- */

const both = configureTest({
  signedIn: true,
  plannerState: localPlanner(),
  serverState: accountPlanner(),
});

both.describe("C5 Both sides have data — scenario-based", () => {
  both(
    "She is shown both sides, and nothing is decided for her",
    async ({ page, storagePrefix }) => {
      await expect(dialog(page)).toBeVisible();
      await expect(dialog(page)).toContainText(
        "2 groups, 3 lessons, a payment template",
      );
      await expect(dialog(page)).toContainText(
        "1 group, 1 lesson, a payment template",
      );
      // Neither side was touched by opening the app.
      expect(await plannerKeys(page, storagePrefix)).toHaveLength(3);
      await expect(page.locator("#addGroupBtn")).toHaveCount(0);
    },
  );

  both(
    "A backup of this browser's data is offered first, and changes nothing",
    async ({ page }, testInfo) => {
      await expect(dialog(page)).toBeVisible();
      const before = await allStoredItems(page);
      const [download] = await Promise.all([
        page.waitForEvent("download"),
        dialog(page)
          .getByRole("button", { name: /Download a backup of this browser/ })
          .click(),
      ]);
      const file = testInfo.outputPath("browser-copy.json");
      await download.saveAs(file);
      expect(await fs.readFile(file, "utf-8")).toContain("Monday Beginners");
      expect(await allStoredItems(page)).toEqual(before);
      await expect(dialog(page)).toBeVisible();
    },
  );

  both(
    "A backup of the account's data is offered first too",
    async ({ page }, testInfo) => {
      const [download] = await Promise.all([
        page.waitForEvent("download"),
        dialog(page)
          .getByRole("button", { name: /Download a backup of my account/ })
          .click(),
      ]);
      const file = testInfo.outputPath("account-copy.json");
      await download.saveAs(file);
      expect(await fs.readFile(file, "utf-8")).toContain("Only In The Account");
    },
  );

  both(
    "Enter on the open dialog deletes nothing: the first button is a backup",
    async ({ page, storagePrefix }) => {
      // Given the dialog has just opened, and she presses Enter at once,
      await expect(dialog(page)).toBeVisible();
      // Then what runs is a backup download, and not a deletion of her copy.
      await Promise.all([
        page.waitForEvent("download"),
        page.keyboard.press("Enter"),
      ]);
      await expect(dialog(page)).toBeVisible();
      expect(await plannerKeys(page, storagePrefix)).toHaveLength(3);
    },
  );

  both(
    "Keep my account's data asks first, and Back changes nothing",
    async ({ page, storagePrefix }) => {
      const before = await allStoredItems(page);

      // When she chooses to keep her account's data,
      await dialog(page)
        .getByRole("button", { name: "Keep my account's data" })
        .click();

      // Then she is told in plain words what will be deleted, a backup is the
      // button she is on, and nothing has been deleted yet.
      await expect(dialog(page)).toContainText(
        "This browser's copy of your planner will be deleted",
      );
      // A screen reader hears the warning with the dialog's name.
      await expect(dialog(page)).toHaveAccessibleDescription(/will be deleted/);
      await expect(
        dialog(page).getByRole("button", { name: "Download a backup first" }),
      ).toBeFocused();
      expect(await allStoredItems(page)).toEqual(before);

      // When she goes back, Then the choice is as it was.
      await dialog(page)
        .getByRole("button", { name: "Back", exact: true })
        .click();
      await expect(
        dialog(page).getByRole("button", { name: "Keep my account's data" }),
      ).toBeVisible();
      expect(await plannerKeys(page, storagePrefix)).toHaveLength(3);
    },
  );

  both(
    "The backup offered in the confirmation holds this browser's data",
    async ({ page }, testInfo) => {
      await dialog(page)
        .getByRole("button", { name: "Keep my account's data" })
        .click();
      const [download] = await Promise.all([
        page.waitForEvent("download"),
        dialog(page)
          .getByRole("button", { name: "Download a backup first" })
          .click(),
      ]);
      const file = testInfo.outputPath("before-deleting.json");
      await download.saveAs(file);
      expect(await fs.readFile(file, "utf-8")).toContain("Monday Beginners");
      await expect(dialog(page)).toBeVisible();
    },
  );

  both(
    "Keep my account's data, confirmed: the account is shown and untouched, this browser's copy goes",
    async ({ page, request, sessionToken, storagePrefix }) => {
      const before = await readServer(request, tokenOf(sessionToken));

      await dialog(page)
        .getByRole("button", { name: "Keep my account's data" })
        .click();
      await dialog(page)
        .getByRole("button", {
          name: "Delete this browser's copy and keep my account's data",
        })
        .click();

      await expect(cards(page)).toHaveText(["Only In The Account"]);
      expect(await readServer(request, tokenOf(sessionToken))).toEqual(before);
      expect(await plannerKeys(page, storagePrefix)).toEqual([]);
    },
  );

  both(
    "Not now: her account opens, and this browser's copy stays for the next sign-in",
    async ({ page, storagePrefix }) => {
      const before = await allStoredItems(page);
      await dialog(page).getByRole("button", { name: "Not now" }).click();

      await expect(cards(page)).toHaveText(["Only In The Account"]);
      expect(await allStoredItems(page)).toEqual(before);
      expect(await plannerKeys(page, storagePrefix)).toHaveLength(3);
    },
  );

  both(
    "Replace with this browser's data: the server holds it, this browser's copy goes",
    async ({ page, request, sessionToken, storagePrefix }) => {
      if (sessionToken === null) throw new Error("signed in without a token");

      await dialog(page)
        .getByRole("button", { name: "Replace with this browser's data" })
        .click();

      await expect(cards(page)).toHaveText([
        "Monday Beginners",
        "Thursday Advanced",
      ]);
      expect(
        await serverNames(() => readServer(request, sessionToken)),
      ).toEqual(["Monday Beginners", "Thursday Advanced"]);
      expect((await readServer(request, sessionToken)).template?.body).toBe(
        TEMPLATE,
      );
      expect(await plannerKeys(page, storagePrefix)).toEqual([]);
    },
  );
});

const bothHalf = configureTest({
  signedIn: true,
  plannerState: localPlanner(),
  serverState: accountPlanner(),
});

bothHalf.describe(
  "C5 Replace that stops halfway, then Keep — state transition testing",
  () => {
    bothHalf(
      "The account's counts are read again, so Keep never shows a stale line",
      async ({ page }) => {
        // Given Replace puts the data and the settings into her account and
        // the template fails,
        await page.route("**/api/documents/template", async (route) => {
          if (route.request().method() === "PUT") {
            await route.fulfill({
              status: 500,
              contentType: "application/json",
              body: JSON.stringify({ error: "database down" }),
            });
            return;
          }
          await route.continue();
        });
        await expect(dialog(page)).toContainText(
          "Your account: 1 group, 1 lesson, a payment template",
        );
        await dialog(page)
          .getByRole("button", { name: "Replace with this browser's data" })
          .click();
        await expect(page.getByRole("alert")).toContainText("database down");

        // Then the dialog shows what her account holds now,
        await expect(dialog(page)).toContainText(
          "Your account: 2 groups, 3 lessons, a payment template",
        );

        // and so does the confirmation of Keep, with nothing left over from the
        // account as it was when the dialog opened.
        await dialog(page)
          .getByRole("button", { name: "Keep my account's data" })
          .click();
        await expect(dialog(page)).toContainText(
          "2 groups, 3 lessons, a payment template",
        );
        await expect(dialog(page)).not.toContainText("1 group, 1 lesson");

        // When she confirms, Then her account opens as it is now.
        await dialog(page)
          .getByRole("button", {
            name: "Delete this browser's copy and keep my account's data",
          })
          .click();
        await expect(cards(page)).toHaveText([
          "Monday Beginners",
          "Thursday Advanced",
        ]);
      },
    );
  },
);

const sameBothSides = configureTest({
  signedIn: true,
  plannerState: localPlanner(),
  serverState: localPlanner(),
});

sameBothSides.describe(
  "C5 Both sides hold the same data — decision table testing",
  () => {
    sameBothSides(
      "No question is asked: the planner opens and this browser's copy goes",
      async ({ page, storagePrefix }) => {
        await expect(cards(page)).toHaveText([
          "Monday Beginners",
          "Thursday Advanced",
        ]);
        await expect(dialog(page)).toHaveCount(0);
        expect(await plannerKeys(page, storagePrefix)).toEqual([]);
      },
    );
  },
);

const emptyBrowser = configureTest({
  signedIn: true,
  serverState: accountPlanner(),
});

emptyBrowser.describe(
  "C5 This browser holds nothing — decision table testing",
  () => {
    emptyBrowser("The account's planner opens at once", async ({ page }) => {
      await expect(cards(page)).toHaveText(["Only In The Account"]);
      await expect(dialog(page)).toHaveCount(0);
    });
  },
);

/* ---------------------------------------------------------------------------
 * Unreadable values are never uploaded as defaults and never cleared
 * ------------------------------------------------------------------------- */

const badSettings = configureTest({
  signedIn: true,
  serverState: null,
  storageOverride: profileWith("http://localhost:4173", {
    groupLessonPlannerData: JSON.stringify(localPlanner().groups),
    groupLessonPlannerSettings: "{not json",
    paymentTemplate: TEMPLATE,
  }),
});

badSettings.describe(
  "C3 Settings that cannot be read stay where they are — equivalence partitioning on the stored value",
  () => {
    badSettings(
      "The dialog names them; the move leaves that key, its copy and the account's settings alone",
      async ({ page, request, sessionToken }) => {
        await expect(dialog(page)).toBeVisible();
        // The dialog says plainly what could not be read, what happens to it,
        // and that the backup file does not hold it.
        await expect(dialog(page)).toContainText(
          "Data that could not be read: settings",
        );
        await expect(dialog(page)).toContainText("It is not moved");
        await expect(dialog(page)).toContainText(
          "stays in this browser as it is",
        );
        await expect(dialog(page)).toContainText(
          "removed with this browser's copy after the move",
        );
        await expect(dialog(page)).toContainText(
          "The backup file does not hold it",
        );

        await dialog(page)
          .getByRole("button", { name: "Move to my account" })
          .click();
        await expect(cards(page)).toHaveCount(2);

        // The groups and the template moved and went; the settings did not.
        expect(
          (await readServer(request, tokenOf(sessionToken))).settings,
        ).toBeNull();
        // The stored value stays as it is; the app's copy of it is removed.
        const left = await allStoredItems(page);
        expect(Object.keys(left)).toEqual(["groupLessonPlannerSettings"]);
        expect(left["groupLessonPlannerSettings"]).toBe("{not json");
      },
    );
  },
);

badSettings.describe(
  "C3 The backup says what it holds — equivalence partitioning on the stored value",
  () => {
    badSettings(
      "The backup file does not hold the unreadable value, as the dialog says",
      async ({ page }, testInfo) => {
        await expect(dialog(page)).toBeVisible();
        const [download] = await Promise.all([
          page.waitForEvent("download"),
          dialog(page)
            .getByRole("button", { name: "Download a backup first" })
            .click(),
        ]);
        const file = testInfo.outputPath("with-unreadable-settings.json");
        await download.saveAs(file);
        const text = await fs.readFile(file, "utf-8");
        // The groups and the template are in it; the unreadable text is not.
        expect(text).toContain("Monday Beginners");
        expect(text).not.toContain("not json");
      },
    );
  },
);

const badData = configureTest({
  signedIn: true,
  serverState: accountPlanner(),
  storageOverride: profileWith("http://localhost:4173", {
    groupLessonPlannerData: "{not json",
    groupLessonPlannerSettings: JSON.stringify({ defaultCurrency: "UAH" }),
  }),
});

badData.describe(
  "C3 Groups that cannot be read are never cleared, and she is told — equivalence partitioning on the stored value",
  () => {
    badData(
      "Nothing else is readable: a notice says so, and Continue opens her account with this browser untouched",
      async ({ page }) => {
        // Given the groups key holds text that cannot be read, and nothing
        // else here is planner data,
        // Then she sees a line about it before she goes on,
        await expect(dialog(page)).toBeVisible();
        // and the dialog is named for what it says, and described by the line.
        await expect(dialog(page)).toHaveAccessibleName(
          "Some of the data in this browser could not be read",
        );
        await expect(dialog(page)).toHaveAccessibleDescription(
          /Data that could not be read: groups/,
        );
        await expect(dialog(page)).toContainText(
          "Data that could not be read: groups",
        );
        await expect(dialog(page)).toContainText("It is not moved");
        await expect(dialog(page)).toContainText(
          "stays in this browser as it is",
        );
        await expect(dialog(page)).toContainText(
          "The backup file does not hold it",
        );
        // and nothing of the planner is behind it.
        await expect(page.locator("#addGroupBtn")).toHaveCount(0);

        // When she continues, Then her account opens, and this browser keeps
        // the unreadable value and its copy.
        await dialog(page)
          .getByRole("button", { name: "Continue to my account" })
          .click();
        await expect(cards(page)).toHaveText(["Only In The Account"]);
        const left = await allStoredItems(page);
        expect(left["groupLessonPlannerData"]).toBe("{not json");
        expect(left["groupLessonPlannerData.corrupt.backup"]).toBe("{not json");
      },
    );
  },
);

const badDataWithTemplate = configureTest({
  signedIn: true,
  serverState: null,
  storageOverride: profileWith("http://localhost:4173", {
    groupLessonPlannerData: "{not json",
    groupLessonPlannerSettings: JSON.stringify({ defaultCurrency: "UAH" }),
    paymentTemplate: TEMPLATE,
  }),
});

badDataWithTemplate.describe(
  "C3 Groups that cannot be read, a template that can — equivalence partitioning on the stored value",
  () => {
    badDataWithTemplate(
      "The template is offered, the line is shown, and the move leaves the groups where they are",
      async ({ page, request, sessionToken }) => {
        await expect(dialog(page)).toBeVisible();
        await expect(dialog(page)).toContainText(
          "Data that could not be read: groups",
        );
        await expect(dialog(page)).toContainText(
          "0 groups, 0 lessons, a payment template",
        );
        await expect(dialog(page)).toContainText(
          "removed with this browser's copy after the move",
        );

        await dialog(page)
          .getByRole("button", { name: "Move to my account" })
          .click();
        await expect(page.getByText("No groups yet")).toBeVisible();

        // The template reached her account; the groups key was not sent.
        const server = await readServer(request, tokenOf(sessionToken));
        expect(server.template?.body).toBe(TEMPLATE);
        expect(server.data).toBeNull();

        // This browser keeps the unreadable groups as they were, and nothing
        // else of the planner (the saved copy and the template go).
        const left = await allStoredItems(page);
        expect(Object.keys(left)).toEqual(["groupLessonPlannerData"]);
        expect(left["groupLessonPlannerData"]).toBe("{not json");
      },
    );
  },
);

const badDataWithAccount = configureTest({
  signedIn: true,
  serverState: accountPlanner(),
  storageOverride: profileWith("http://localhost:4173", {
    groupLessonPlannerData: "{not json",
    paymentTemplate: TEMPLATE,
  }),
});

badDataWithAccount.describe(
  "C5 Groups that cannot be read, her account holds data — equivalence partitioning on the stored value",
  () => {
    badDataWithAccount(
      "The choice is offered for the readable template, with the line, and nothing is decided for her",
      async ({ page, storagePrefix }) => {
        await expect(dialog(page)).toBeVisible();
        await expect(dialog(page)).toContainText(
          "Data that could not be read: groups",
        );
        await expect(dialog(page)).toContainText("Your account: 1 group");
        await expect(
          dialog(page).getByRole("button", { name: "Keep my account's data" }),
        ).toBeVisible();
        // The unreadable value, its saved copy, and the template: all still here.
        expect(await plannerKeys(page, storagePrefix)).toHaveLength(3);
      },
    );
  },
);

const badSettingsOnly = configureTest({
  signedIn: true,
  serverState: accountPlanner(),
  storageOverride: profileWith("http://localhost:4173", {
    groupLessonPlannerData: "[]",
    groupLessonPlannerSettings: "{not json",
  }),
});

badSettingsOnly.describe(
  "C3 Settings that cannot be read, nothing else stored — equivalence partitioning on the stored value",
  () => {
    badSettingsOnly(
      "A notice says so before her account opens",
      async ({ page }) => {
        await expect(dialog(page)).toContainText(
          "Data that could not be read: settings",
        );
        await dialog(page)
          .getByRole("button", { name: "Continue to my account" })
          .click();
        await expect(cards(page)).toHaveText(["Only In The Account"]);
        const left = await allStoredItems(page);
        expect(left["groupLessonPlannerSettings"]).toBe("{not json");
      },
    );
  },
);

/* ---------------------------------------------------------------------------
 * The account is read again after a failed Replace, and Keep waits for it
 * ------------------------------------------------------------------------- */

const bothChecking = configureTest({
  signedIn: true,
  plannerState: localPlanner(),
  serverState: accountPlanner(),
});

bothChecking.describe(
  "C5 Keep waits for the re-read of her account — state transition testing",
  () => {
    const failTemplatePut = async (page: Page) => {
      await page.route("**/api/documents/template", async (route) => {
        if (route.request().method() === "PUT") {
          await route.fulfill({
            status: 500,
            contentType: "application/json",
            body: JSON.stringify({ error: "database down" }),
          });
          return;
        }
        await route.continue();
      });
    };

    bothChecking(
      "While the account is being read again, Keep is off and the line says so",
      async ({ page }) => {
        await failTemplatePut(page);
        let release: () => void = () => undefined;
        const held = new Promise<void>((resolve) => {
          release = resolve;
        });
        await page.route("**/api/documents", async (route) => {
          await held;
          await route.continue();
        });

        await dialog(page)
          .getByRole("button", { name: "Replace with this browser's data" })
          .click();
        await expect(page.getByRole("alert")).toContainText("database down");

        // Then no count from the old snapshot is on screen, and Keep cannot be
        // pressed on a number that may be wrong.
        await expect(dialog(page)).toContainText(
          "Your account: checking your account",
        );
        // The line is a live region, so the change below is announced.
        const accountLine = dialog(page)
          .getByRole("status")
          .filter({ hasText: "Your account:" });
        await expect(accountLine).toHaveText(
          "Your account: checking your account…",
        );
        await expect(dialog(page)).not.toContainText("1 group, 1 lesson");
        await expect(
          dialog(page).getByRole("button", { name: "Keep my account's data" }),
        ).toBeDisabled();

        // When the answer comes, Then the counts are the new ones and Keep works.
        release();
        await expect(dialog(page)).toContainText(
          "Your account: 2 groups, 3 lessons, a payment template",
        );
        await expect(accountLine).toHaveText(
          "Your account: 2 groups, 3 lessons, a payment template",
        );
        await expect(
          dialog(page).getByRole("button", { name: "Keep my account's data" }),
        ).toBeEnabled();
      },
    );

    bothChecking(
      "If her account cannot be read again, no count is shown and the line says so",
      async ({ page }) => {
        await failTemplatePut(page);
        await page.route("**/api/documents", async (route) => {
          await route.fulfill({
            status: 503,
            contentType: "application/json",
            body: JSON.stringify({ error: "unavailable" }),
          });
        });

        await dialog(page)
          .getByRole("button", { name: "Replace with this browser's data" })
          .click();
        await expect(page.getByRole("alert")).toContainText("database down");

        await expect(dialog(page)).toContainText(
          "Your account could not be checked",
        );
        await expect(
          dialog(page)
            .getByRole("status")
            .filter({ hasText: "Your account could not be checked" }),
        ).toBeVisible();
        await expect(dialog(page)).not.toContainText("1 group, 1 lesson");

        // The confirmation of Keep shows no count either.
        await dialog(page)
          .getByRole("button", { name: "Keep my account's data" })
          .click();
        await expect(dialog(page)).toContainText(
          "Your account could not be checked",
        );
        await expect(dialog(page)).not.toContainText("1 group, 1 lesson");
        // The only counts are this browser's own; none is given for the account.
        await expect(dialog(page)).not.toContainText("stays as it is (");
      },
    );
  },
);
