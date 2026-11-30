import { configureTest } from "../ui/fixtures/test";
import { expect } from "@playwright/test";
import { expectAriaSnapshot } from "../ui/support/aria-snapshot";
import { E2E_EMAIL } from "../ui/support/sign-in";
import { plannerState } from "../ui/support/planner-state";
import { buildGroup } from "../ui/support/test-data";

/**
 * Signing in, the account view, and signing out.
 *
 * **No spec here performs a real Google sign-in.** Google allows no wildcard
 * redirect URIs, so its flow works on production and on `localhost` only and a
 * changing preview URL can never be registered. A person checks it on
 * production and records the date on the batch page; the rule is in
 * `.claude/context/testing.md`. What these specs cover is everything the app
 * does either side of that redirect.
 *
 * The session arrives as a cookie put on the browser context before the first
 * paint, not by driving the button — otherwise every signed-in spec would
 * depend on the sign-in button working, which is one spec's job rather than all
 * of theirs.
 */

const oneGroup = () =>
  plannerState({ groups: [buildGroup({ name: "Monday Beginners" })] });

const signedOut = configureTest({ plannerState: oneGroup() });

signedOut.describe("Signed out — the planner is what it always was", () => {
  signedOut(
    "The header offers Google, and does not start sign-in by itself",
    async ({ page }) => {
      // Given a signed-out visitor, When the planner loads,
      // Then the button is there and nothing has navigated anywhere.
      await expect(page.getByTestId("sign-in")).toBeVisible();
      await expect(page.getByTestId("account-link")).toHaveCount(0);

      // The rule this pins: a visible button starts sign-in, and nothing starts
      // it on load. If the app ever redirected to Google by itself, the page
      // would not still be on the planner's own origin.
      expect(new URL(page.url()).host).toBe("localhost:4173");
      await expect(
        page.getByRole("heading", { name: "Group Lesson Planner" }),
      ).toBeVisible();
    },
  );

  signedOut(
    "The account view is not reachable signed out",
    async ({ page }) => {
      // Given a signed-out visitor, When they follow a link to #/account,
      // Then the planner is shown instead of an account view.
      await page.goto("/#/account");

      await expect(page.getByTestId("account-email")).toHaveCount(0);
      await expect(page.getByText("Monday Beginners")).toBeVisible();
    },
  );
});

/**
 * The state a deployment is in when the auth service cannot answer: the app is
 * served, the planner works, and every request for the current session fails.
 *
 * This is not hypothetical. It is what production did after batch 5.3a — which
 * offered a "Sign in with Google" button on top of it, a control that could
 * only fail, and failed into the console where nobody would look. The cause
 * then was a database with no auth tables; since batch 5.5 it would be Neon
 * being unreachable. The app's answer is the same either way, which is the
 * point of asserting it here rather than asserting a cause.
 */
const authBroken = configureTest({ plannerState: oneGroup() });

authBroken.describe(
  "When sign-in cannot work — the app does not offer it",
  () => {
    authBroken(
      "No sign-in button, and the planner is untouched",
      async ({ page }) => {
        // Given an auth service that is failing. Registered after the
        // fixture's own stub, and Playwright tries the most recent route
        // first, so this one wins.
        //
        // Matched on the session path rather than on a host, for the same
        // reason the stub is: auth moved from our origin to Neon's in batch
        // 5.5, and a spec naming a host has to be edited every time that
        // happens.
        await page.route(/\/(get-session|session)(\?|$)/, (route) =>
          route.fulfill({ status: 500, body: "Internal Server Error" }),
        );
        // When the planner loads,
        await page.reload();

        // Then nothing invites a click that cannot succeed...
        await expect(page.getByTestId("sign-in")).toHaveCount(0);
        await expect(page.getByTestId("account-link")).toHaveCount(0);

        // ...and the planner is exactly the planner. Signed out *is* the app.
        await expect(page.getByText("Monday Beginners")).toBeVisible();
        await expect(
          page.getByRole("button", { name: "+ Add Group" }),
        ).toBeVisible();
      },
    );
  },
);

/**
 * Signed in is remote mode since batch 6.2: the planner comes from her
 * account, seeded through the API (`serverState`). Since batch 6.3 the browser
 * holds nothing: a planner here would be offered for a move
 * (`move-local-data.spec.ts`), which is not what these specs are about. After
 * sign-out the page has nothing to show but the sign-in screen.
 */
const signedIn = configureTest({
  serverState: oneGroup(),
  signedIn: true,
});

signedIn.describe("Signed in — state transition testing", () => {
  signedIn(
    "The header shows the account instead of the button",
    async ({ page }) => {
      // Given a signed-in teacher, When the planner loads,
      // Then the banner names the account she is signed in as.
      await expect(page.getByTestId("account-link")).toHaveText(E2E_EMAIL);
      await expect(page.getByTestId("sign-in")).toHaveCount(0);
    },
  );

  signedIn("The account button opens the account view", async ({ page }) => {
    // Given a signed-in teacher, When she uses the account button,
    // Then she reaches the account view and the URL says where she is.
    await page.getByTestId("account-link").click();

    await expect(page.getByTestId("account-email")).toHaveText(E2E_EMAIL);
    expect(new URL(page.url()).hash).toBe("#/account");
  });

  signedIn("#/account works as a deep link", async ({ page }) => {
    // Given a signed-in teacher, When she opens the account URL directly,
    // Then the account view is what she gets.
    await page.goto("/#/account");

    await expect(page.getByTestId("account-email")).toHaveText(E2E_EMAIL);
  });

  signedIn(
    "The account view reads as a section with a heading",
    async ({ page }) => {
      await page.goto("/#/account");

      await expectAriaSnapshot(
        page.getByRole("region", { name: "Account" }),
        `
- region "Account":
  - heading "Account" [level=2]
  - paragraph: Signed in as ${E2E_EMAIL}
  - paragraph: Your planner is saved in your account. Signing out does not delete it.
  - button "Back to the planner"
  - button "Sign out"
  - heading "Delete your data" [level=3]
  - paragraph: Deleting your account removes your planner, every earlier saved version of it and your sign-in record. It cannot be undone.
  - button "Delete my account and data"
`,
      );
    },
  );

  /**
   * RP-07 §4: an explicit sign-out needs a confirmation. The cost of the
   * accidental version is being locked out of her own planner on a borrowed
   * machine until she can reach her Google account again.
   */
  signedIn(
    "Sign out asks first, and a refusal changes nothing",
    async ({ page }) => {
      await page.goto("/#/account");
      page.once("dialog", (dialog) => {
        void dialog.dismiss();
      });

      await page.getByRole("button", { name: "Sign out" }).click();

      // Still signed in, still on the account view.
      await expect(page.getByTestId("account-email")).toHaveText(E2E_EMAIL);
    },
  );

  signedIn(
    "Sign out, once confirmed, returns the signed-out header",
    async ({ page }) => {
      await page.goto("/#/account");
      page.once("dialog", (dialog) => {
        void dialog.accept();
      });

      await page.getByRole("button", { name: "Sign out" }).click();

      // Batch 6.3: this browser holds no planner, so signing out lands on the
      // sign-in screen, not on a signed-out planner with a header button.
      await expect(page.getByTestId("sign-in-screen")).toBeVisible();
      await expect(page.getByTestId("account-link")).toHaveCount(0);
      await expect(page.locator("#addGroupBtn")).toHaveCount(0);
    },
  );

  /**
   * Batch 6.2 changed this test. Before it, signing in changed nothing about
   * her groups; now the groups shown are her account's.
   */
  signedIn("Her groups come from her account", async ({ page }) => {
    // Given her account holds one group, When she opens the planner signed in,
    // Then that group is shown, and the toolbar says it is saved.
    await expect(page.getByText("Monday Beginners")).toBeVisible();
    await expect(page.locator("#syncIndicator")).toHaveText(
      /^Saved \d\d:\d\d$/,
    );
  });
});

/**
 * The remote empty state (batch 6.2): signed in with an account that holds
 * nothing yet, and a browser that holds nothing either. Nothing is claimed as
 * saved. (A browser that holds a planner is offered the move instead, in
 * `move-local-data.spec.ts`.)
 */
const emptyAccount = configureTest({
  signedIn: true,
});

emptyAccount.describe(
  "Signed in with an empty account — state transition testing",
  () => {
    emptyAccount(
      "The planner opens empty, and says nothing is saved yet",
      async ({ page }) => {
        // Given an account with no planner, and a browser that holds none,
        // When she opens the planner signed in,
        // Then the account's empty planner is shown,
        await expect(page.getByText("No groups yet")).toBeVisible();
        // and the indicator is there, claiming no save, in place of the backup
        // reminder.
        await expect(page.locator("#syncIndicator")).toHaveText("");
        await expect(page.locator("#backupIndicator")).toHaveCount(0);
      },
    );
  },
);
