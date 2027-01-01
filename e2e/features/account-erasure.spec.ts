import type { Page } from "@playwright/test";
import { configureTest, expect } from "../ui/fixtures/test";
import { plannerState } from "../ui/support/planner-state";
import { seedServer, readServer } from "../ui/support/server-state";
import { mintToken } from "../ui/support/session-token";
import { buildGroup } from "../ui/support/test-data";

/**
 * Delete my account and data — plan batch 6.5, test condition C3.
 *
 * **Risk R6 is high:** erasure removes data for good and must never cross
 * accounts. Every spec that deletes ends by reading the **server**, and the
 * isolation spec seeds a second account and reads it after.
 *
 * What a spec here can not prove: that Neon deletes the sign-in user. The
 * auth server is stubbed at the network boundary (`stubSession`), so the specs
 * prove the app calls it **after** the rows are gone and tells her the truth
 * when it refuses. The real user deletion is the owner's, with the Neon MCP
 * (`delete_auth_user`), and is recorded on the batch page.
 *
 * Waits key on signals (a dialog, a request, the server's copy), never on
 * elapsed time (testing.md §2.5).
 */

const planner = () =>
  plannerState({
    groups: [
      buildGroup({
        name: "Monday Beginners",
        price: 300,
        currency: "UAH",
        dates: ["2030-03-04", "2030-03-11"],
      }),
      buildGroup({
        name: "Thursday Advanced",
        price: 400,
        currency: "UAH",
        dates: ["2030-03-07"],
      }),
    ],
    defaultCurrency: "UAH",
    template: "Lessons in {{month}}: {{lessons}}",
  });

const dialog = (page: Page) => page.locator("#eraseAccountModal");
const openEntry = (page: Page) =>
  page.getByRole("button", { name: "Delete my account and data" });

/**
 * Opens the confirmation and waits until it takes an answer: a press in its
 * first half second is ignored (batch 10.2, test condition C22).
 */
const openConfirmation = async (page: Page) => {
  await openEntry(page).click();
  await expect(dialog(page)).toBeVisible();
  await expect(dialog(page)).not.toHaveAttribute("data-too-early");
};

const isDeleteRows = (url: string, method: string) =>
  method === "DELETE" && new URL(url).pathname === "/api/planner";

/** Answers the auth client's `delete-user` call, and records that it came. */
const stubDeleteUser = async (
  page: Page,
  answer: { status: number; body: unknown },
): Promise<string[]> => {
  const log: string[] = [];
  await page.route(/\/delete-user/, async (route) => {
    log.push("delete-user");
    await route.fulfill({
      status: answer.status,
      contentType: "application/json",
      body: JSON.stringify(answer.body),
    });
  });
  return log;
};

const signedIn = configureTest({ serverState: planner() });

const empty = {
  data: null,
  settings: null,
  template: null,
};

signedIn.describe("C3 Delete my account and data — scenario-based", () => {
  signedIn.beforeEach(async ({ page }) => {
    await page.goto("/#/account");
    await expect(openEntry(page)).toBeVisible();
  });

  signedIn(
    "The entry only opens the confirmation: nothing is deleted yet",
    async ({ page, request, sessionToken }) => {
      if (sessionToken === null) throw new Error("signed in without a token");
      const deletes: string[] = [];
      page.on("request", (r) => {
        if (isDeleteRows(r.url(), r.method())) deletes.push(r.url());
      });

      await openConfirmation(page);

      await expect(dialog(page)).toBeVisible();
      expect(deletes).toEqual([]);
      expect((await readServer(request, sessionToken)).data).not.toBeNull();
    },
  );

  signedIn(
    "The confirmation names what goes, and its safe action has the focus",
    async ({ page }) => {
      await openConfirmation(page);

      // What goes: her planner with its counts, every earlier version, and the
      // sign-in record. The wording does not promise more than the app can do.
      await expect(dialog(page)).toContainText(
        "2 groups, 3 lessons, a payment template",
      );
      await expect(dialog(page)).toContainText("every earlier saved version");
      await expect(dialog(page)).toContainText("sign-in record");
      await expect(dialog(page)).toContainText("cannot be undone");
      // What stays (batch 7.5): an old planner an older version of the app
      // kept in this browser. The app no longer keeps copies before a move,
      // so the dialog must not say it does.
      await expect(dialog(page)).toContainText(
        "A planner that an older version of this app kept in this browser stays until you clear it.",
      );
      await expect(dialog(page)).not.toContainText("before a move");
      // The backup is the default action; nothing that deletes has the focus.
      await expect(
        dialog(page).getByRole("button", { name: "Download a backup first" }),
      ).toBeFocused();
      await expect(
        dialog(page).getByRole("button", {
          name: "Yes, delete my account and data",
        }),
      ).not.toBeFocused();
    },
  );

  signedIn(
    "Enter on the open confirmation saves a file and deletes nothing",
    async ({ page, request, sessionToken }) => {
      if (sessionToken === null) throw new Error("signed in without a token");
      await openConfirmation(page);
      await expect(dialog(page)).toBeVisible();

      const download = page.waitForEvent("download");
      await page.keyboard.press("Enter");
      await download;

      expect((await readServer(request, sessionToken)).data).not.toBeNull();
      await expect(dialog(page)).toBeVisible();
    },
  );

  signedIn(
    "Download a backup first saves a file and deletes nothing",
    async ({ page, request, sessionToken }) => {
      if (sessionToken === null) throw new Error("signed in without a token");
      await openConfirmation(page);

      const [download] = await Promise.all([
        page.waitForEvent("download"),
        dialog(page)
          .getByRole("button", { name: "Download a backup first" })
          .click(),
      ]);

      expect(download.suggestedFilename()).toMatch(/\.json$/);
      expect((await readServer(request, sessionToken)).data).not.toBeNull();
    },
  );

  signedIn(
    "Cancel and Escape close the confirmation and delete nothing",
    async ({ page, request, sessionToken }) => {
      if (sessionToken === null) throw new Error("signed in without a token");
      await openConfirmation(page);
      await dialog(page).getByRole("button", { name: "Cancel" }).click();
      await expect(dialog(page)).toHaveCount(0);

      await openConfirmation(page);
      await page.keyboard.press("Escape");
      await expect(dialog(page)).toHaveCount(0);

      expect((await readServer(request, sessionToken)).data).not.toBeNull();
      await expect(page.getByTestId("account-email")).toBeVisible();
    },
  );

  signedIn(
    "Confirming deletes the rows first, then the user, and signs her out",
    async ({ page, request, sessionToken }) => {
      if (sessionToken === null) throw new Error("signed in without a token");
      const order: string[] = [];
      page.on("request", (r) => {
        if (isDeleteRows(r.url(), r.method())) order.push("rows");
        if (/\/delete-user/.test(r.url())) order.push("user");
        if (/\/sign-out/.test(r.url())) order.push("sign-out");
      });
      await stubDeleteUser(page, {
        status: 200,
        body: { success: true, message: "User deleted" },
      });
      await openConfirmation(page);

      await dialog(page)
        .getByRole("button", { name: "Yes, delete my account and data" })
        .click();

      await expect(
        dialog(page).getByRole("heading", {
          name: "Your account and data are deleted",
        }),
      ).toBeVisible();
      await expect(dialog(page)).not.toContainText("sign-in record could not");
      expect(await readServer(request, sessionToken)).toEqual(empty);
      // The request events can arrive a moment after the dialog, so the order
      // is polled; it is never re-sorted, so a wrong order still fails.
      await expect.poll(() => order).toEqual(["rows", "user", "sign-out"]);

      await dialog(page).getByRole("button", { name: "Close" }).click();
      await expect(page.getByTestId("sign-in-screen")).toBeVisible();
    },
  );

  signedIn(
    "When Neon refuses to delete the user, the data is still gone and she is told the truth",
    async ({ page, request, sessionToken }) => {
      if (sessionToken === null) throw new Error("signed in without a token");
      await stubDeleteUser(page, {
        status: 400,
        body: { message: "User deletion is not enabled" },
      });
      await openConfirmation(page);

      await dialog(page)
        .getByRole("button", { name: "Yes, delete my account and data" })
        .click();

      await expect(dialog(page)).toContainText("sign-in record");
      await expect(dialog(page)).toContainText("could not be deleted");
      await expect(dialog(page)).toContainText("owner");
      expect(await readServer(request, sessionToken)).toEqual(empty);
      await dialog(page).getByRole("button", { name: "Close" }).click();
      await expect(page.getByTestId("sign-in-screen")).toBeVisible();
    },
  );

  signedIn(
    "When Neon only sends a verification e-mail, the user is NOT reported as deleted",
    async ({ page, request, sessionToken }) => {
      if (sessionToken === null) throw new Error("signed in without a token");
      await stubDeleteUser(page, {
        status: 200,
        body: { success: true, message: "Verification email sent" },
      });
      await openConfirmation(page);

      await dialog(page)
        .getByRole("button", { name: "Yes, delete my account and data" })
        .click();

      await expect(dialog(page)).toContainText("could not be deleted");
      expect(await readServer(request, sessionToken)).toEqual(empty);
    },
  );

  signedIn(
    "When the server cannot delete, nothing is removed, she stays signed in, and the user is not touched",
    async ({ page, request, sessionToken }) => {
      if (sessionToken === null) throw new Error("signed in without a token");
      const userLog = await stubDeleteUser(page, {
        status: 200,
        body: { success: true, message: "User deleted" },
      });
      const signOutCalls: string[] = [];
      page.on("request", (r) => {
        if (/\/sign-out/.test(r.url())) signOutCalls.push(r.url());
      });
      await page.route("**/api/planner", async (route) => {
        if (route.request().method() === "DELETE") {
          await route.fulfill({
            status: 500,
            contentType: "application/json",
            body: JSON.stringify({ error: "boom" }),
          });
          return;
        }
        await route.continue();
      });
      await openConfirmation(page);

      await dialog(page)
        .getByRole("button", { name: "Yes, delete my account and data" })
        .click();

      await expect(dialog(page).getByRole("alert")).toContainText(
        "Nothing was deleted",
      );
      expect(userLog).toEqual([]);
      // She stays signed in: the sign-out request was never sent.
      expect(signOutCalls).toEqual([]);
      expect((await readServer(request, sessionToken)).data).not.toBeNull();
      // The buttons stay, so she can try again.
      await expect(
        dialog(page).getByRole("button", {
          name: "Yes, delete my account and data",
        }),
      ).toBeEnabled();
    },
  );

  signedIn(
    "The status region is in the page before the erasure starts, and announces deleting while it runs",
    async ({ page }) => {
      // A screen reader announces a change inside a live region only if the
      // region was already in the page. One that appears together with its
      // text is often not announced at all (batch 6.5 review, M4).
      let release!: () => void;
      const gate = new Promise<void>((resolve) => {
        release = resolve;
      });
      await stubDeleteUser(page, {
        status: 200,
        body: { success: true, message: "User deleted" },
      });
      await page.route("**/api/planner", async (route) => {
        if (route.request().method() === "DELETE") await gate;
        await route.continue();
      });
      await openConfirmation(page);

      const status = dialog(page).locator('[role="status"]');
      await expect(status).toBeAttached();
      await expect(status).toHaveText("");

      await dialog(page)
        .getByRole("button", { name: "Yes, delete my account and data" })
        .click();
      await expect(status).toContainText("Deleting");

      release();
      await expect(
        dialog(page).getByRole("heading", {
          name: "Your account and data are deleted",
        }),
      ).toBeVisible();
    },
  );

  signedIn(
    "Another account keeps every document when this one is erased",
    async ({ page, request }) => {
      // Given a second account with its own planner on the same server,
      const otherToken = await mintToken(request);
      await seedServer(request, otherToken, planner());
      await stubDeleteUser(page, {
        status: 200,
        body: { success: true, message: "User deleted" },
      });
      await openConfirmation(page);

      // When the first account is erased,
      await dialog(page)
        .getByRole("button", { name: "Yes, delete my account and data" })
        .click();
      await expect(
        dialog(page).getByRole("heading", {
          name: "Your account and data are deleted",
        }),
      ).toBeVisible();

      // Then the second still holds all three documents.
      const other = await readServer(request, otherToken);
      expect(other.data).not.toBeNull();
      expect(other.settings).not.toBeNull();
      expect(other.template).not.toBeNull();
    },
  );
});
