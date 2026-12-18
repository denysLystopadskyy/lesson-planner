import { configureTest, expect } from "../ui/fixtures/test";
import { plannerState } from "../ui/support/planner-state";
import { mintToken } from "../ui/support/session-token";
import { sessionBody } from "../ui/support/sign-in";
import { buildGroup } from "../ui/support/test-data";

/**
 * The sign-in screen — plan batch 6.3, test condition C9, owner decision of
 * 2026-11-15.
 *
 * Signed out, with sign-in available and nothing of the planner in this
 * browser, the visitor sees one screen and one button. State transition
 * testing, all transitions:
 *
 * | From                  | Event                  | To                          |
 * | --------------------- | ---------------------- | --------------------------- |
 * | signed out, empty     | the page opens         | the sign-in screen          |
 * | the sign-in screen    | she signs in           | her planner (remote mode)   |
 * | her planner (remote)  | she signs out          | the sign-in screen          |
 * | signed out, has data  | the page opens         | the local planner, no screen |
 */

const SCREEN = "sign-in-screen";

const emptyBrowser = configureTest();

emptyBrowser.describe("C9 Sign-in screen — state transition testing", () => {
  emptyBrowser(
    "Signed out with nothing stored: the screen, and nothing of the planner",
    async ({ page }) => {
      // Given a signed-out visitor, and a browser with no planner data,
      // When the app opens,
      // Then they see the sign-in screen with its one line and one button,
      const screen = page.getByTestId(SCREEN);
      await expect(screen).toBeVisible();
      await expect(screen).toContainText("Sign in to open your planner");
      await expect(
        screen.getByRole("button", { name: "Sign in with Google" }),
      ).toBeVisible();
      // and none of the planner: no toolbar, no list, no header button.
      await expect(page.locator("#addGroupBtn")).toHaveCount(0);
      await expect(page.getByText("No groups yet")).toHaveCount(0);
      await expect(page.getByTestId("account-link")).toHaveCount(0);
    },
  );

  emptyBrowser(
    "Sign-in starts from the button and from nothing else",
    async ({ page }) => {
      // The rule of security-auth.md: never on load. The page is still on
      // its own origin until the button is pressed.
      expect(new URL(page.url()).host).toBe("localhost:4173");
      const started = page.waitForRequest(/sign-in\/social/);
      await page
        .getByTestId(SCREEN)
        .getByRole("button", { name: "Sign in with Google" })
        .click();
      await started;
    },
  );

  emptyBrowser(
    "Sign in: the screen gives way to her planner in remote mode",
    async ({ page, request }) => {
      // Given the screen is showing,
      await expect(page.getByTestId(SCREEN)).toBeVisible();

      // When she comes back from Google signed in (the session now exists
      // and the page loads again — a real sign-in is a redirect),
      const token = await mintToken(request);
      await page.route(/\/(get-session|session)(\?|$)/, (route) =>
        route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(sessionBody(token)),
        }),
      );
      await page.reload();

      // Then the screen is gone and her planner is there, saved to her
      // account.
      await expect(page.getByTestId(SCREEN)).toHaveCount(0);
      await expect(page.locator("#addGroupBtn")).toBeVisible();
      await expect(page.locator("#syncIndicator")).toHaveText("");
    },
  );
});

const signedInEmpty = configureTest({ signedIn: true });

signedInEmpty.describe(
  "C9 Sign out returns to the screen — state transition testing",
  () => {
    signedInEmpty(
      "Sign out: the sign-in screen, because this browser holds nothing",
      async ({ page }) => {
        // Given she is signed in, with her planner on screen,
        await expect(page.locator("#addGroupBtn")).toBeVisible();
        await expect(page.getByTestId(SCREEN)).toHaveCount(0);

        // When she signs out (and confirms),
        await page.goto("/#/account");
        page.once("dialog", (dialog) => {
          void dialog.accept();
        });
        await page.getByRole("button", { name: "Sign out" }).click();

        // Then the page loads again and shows the sign-in screen.
        await expect(page.getByTestId(SCREEN)).toBeVisible();
        await expect(page.locator("#addGroupBtn")).toHaveCount(0);
      },
    );
  },
);

const withLocalData = configureTest({
  plannerState: plannerState({
    groups: [buildGroup({ name: "Monday Beginners" })],
  }),
});

withLocalData.describe(
  "C9 Signed out with data in this browser — state transition testing",
  () => {
    withLocalData("Local mode, as today, and no screen", async ({ page }) => {
      // Given this browser holds a planner and she is signed out,
      // When the app opens,
      // Then it is the local planner, with the header's sign-in button.
      await expect(page.getByTestId(SCREEN)).toHaveCount(0);
      await expect(page.getByText("Monday Beginners")).toBeVisible();
      await expect(page.getByTestId("sign-in")).toBeVisible();
    });
  },
);

/**
 * The return from Google — plan batch 7.3.
 *
 * After Google, Neon sends the browser back to the page it started from and
 * adds a one-time value to the address, `neon_auth_session_verifier`. The
 * sign-in library sends it with its `get-session` request, and then takes it
 * out of the address. Batch 7.3 replaced the library, and the new one does the
 * second step in other code than the old one. No other spec has the value in
 * the address.
 *
 * This shows the browser's half only. That Neon accepts the value is checked
 * by a person, on production.
 */
const VERIFIER = "neon_auth_session_verifier";

emptyBrowser.describe("The return from Google — scenario-based testing", () => {
  emptyBrowser(
    "The verifier in the address goes to the auth server and then leaves the address",
    async ({ page, request }) => {
      // Given she is signed out and sees the sign-in screen,
      await expect(page.getByTestId(SCREEN)).toBeVisible();

      // When Google sends her back to the page she started from: the session
      // exists now, and the address holds the one-time verifier,
      const token = await mintToken(request);
      const verifiersSent: (string | null)[] = [];
      await page.route(/\/(get-session|session)(\?|$)/, async (route) => {
        verifiersSent.push(
          new URL(route.request().url()).searchParams.get(VERIFIER),
        );
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(sessionBody(token)),
        });
      });
      await page.goto(`/?${VERIFIER}=e2e-verifier#/account`);

      // Then she is signed in, on the page she started from,
      await expect(
        page.getByRole("button", { name: "Sign out" }),
      ).toBeVisible();
      // the auth server was asked with the verifier,
      expect(verifiersSent[0]).toBe("e2e-verifier");
      // and the address keeps its route and no longer holds the verifier.
      await expect
        .poll(() => new URL(page.url()).searchParams.has(VERIFIER))
        .toBe(false);
      expect(new URL(page.url()).hash).toBe("#/account");
    },
  );
});

/**
 * DEF-042 — a sign-in server that cannot answer, in a browser with no planner
 * data. Found in batch 7.3. The fix is planned in batch 7.5, whose rule is:
 * an editable planner never appears without a session.
 *
 * Her planner is in her account, so an empty planner here is not her planner.
 * Today rule R1 of `startMode` opens it, because "the server could not answer"
 * counts like "no auth URL". What she sees instead ("cannot reach sign-in") is
 * built in batch 7.5. So this test does not assert that screen or its words:
 * it asserts only that no planner is offered.
 *
 * The session request fails with a 500, as in `sign-in.spec.ts` ("When sign-in
 * cannot work"). The answer is held until the loading line is on screen, so
 * the checks below cannot pass before the app has decided.
 */
emptyBrowser.describe(
  "DEF-042 A sign-in server that cannot answer, in an empty browser — error guessing",
  () => {
    emptyBrowser(
      "No planner is offered when the session request fails",
      async ({ page }) => {
        emptyBrowser.fixme(
          true,
          "DEF-042: in an empty browser, a session request that fails opens an empty planner she can edit",
        );
        // Given a sign-in server that is slow, and then fails,
        let release: () => void = () => undefined;
        const held = new Promise<void>((resolve) => {
          release = resolve;
        });
        await page.route(/\/(get-session|session)(\?|$)/, async (route) => {
          await held;
          await route.fulfill({ status: 500, body: "Internal Server Error" });
        });

        // When the app opens, and the answer arrives,
        await page.reload();
        await expect(page.getByText("Loading your planner…")).toBeVisible();
        release();
        await expect(page.getByText("Loading your planner…")).toHaveCount(0);

        // Then no planner is offered: no toolbar and no empty list.
        await expect(page.locator("#addGroupBtn")).toHaveCount(0);
        await expect(page.getByText("No groups yet")).toHaveCount(0);
      },
    );
  },
);
