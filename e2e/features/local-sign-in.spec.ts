import { test, expect } from "../ui/fixtures/test";
import { AccountPage } from "../ui/pages/account-page";
import { E2E_EMAIL } from "../ui/support/sign-in";

/**
 * C8 of batch 7.5: a person signs in on a local server, end to end.
 *
 * `npm run serve` builds the app with its sign-in client pointed at
 * `/__neon-auth` on the same server, and `scripts/local-sign-in.mjs` answers
 * there. This spec uses **no session stub**: it opens its own page from the
 * context, so every sign-in request reaches the local server, as it does for
 * a person on their own machine.
 *
 * The local sign-in has one fixed test user, so its rows are shared. This is
 * the only spec that uses it, and it writes nothing.
 */
test.describe("The local test sign-in — scenario-based testing", () => {
  test("A person signs in with the local test sign-in, and signs out again", async ({
    context,
    resolvedBaseURL,
    basePath,
  }) => {
    const page = await context.newPage();

    // Given a signed-out visitor on a local server
    await page.goto(new URL(basePath, resolvedBaseURL).toString());
    await expect(page.getByTestId("sign-in-screen")).toBeVisible();

    // When she presses Sign in with Google
    await page.getByRole("button", { name: "Sign in with Google" }).click();

    // Then her planner opens, signed in as the test address
    await expect(page.getByTestId("account-link")).toBeVisible();
    await expect(
      page.getByRole("navigation", { name: "Places" }),
    ).toBeVisible();

    // When she signs out, and confirms
    const account = new AccountPage(page);
    await account.open();
    await expect(page.getByTestId("account-email")).toHaveText(E2E_EMAIL);
    await account.signOut();

    // Then the sign-in screen is back, and no planner
    await expect(page.getByTestId("sign-in-screen")).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Places" })).toHaveCount(
      0,
    );
  });
});
