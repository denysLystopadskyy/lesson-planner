import { configureTest, expect, test } from "../ui/fixtures/test";
import { plannerKeys } from "../ui/support/planner-keys";
import { readServer, tokenOf } from "../ui/support/server-state";
import { E2E_EMAIL } from "../ui/support/sign-in";

/**
 * Where a spec starts — plan batch 7.6, test conditions C1 and C2.
 *
 * A guard spec for the fixtures. Every other spec leans on the default start,
 * and a wrong default can leave a spec passing from a start it did not expect.
 */

const browserTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

test.describe("C1 A spec that says nothing — checklist-based testing", () => {
  test("starts signed in, with an empty account and a clean browser", async ({
    page,
    request,
    sessionToken,
  }) => {
    // Given a spec that sets no option, When its page opens,
    // Then she is signed in as the test address,
    await expect(page.getByTestId("account-link")).toHaveText(E2E_EMAIL);
    await expect(page.getByText("No groups yet")).toBeVisible();
    // her account holds nothing,
    expect(await readServer(request, tokenOf(sessionToken))).toEqual({
      data: null,
      settings: null,
      template: null,
    });
    // and this browser holds no planner key of an older version.
    expect(await plannerKeys(page)).toEqual([]);
  });

  test("runs in UTC", async ({ page }) => {
    expect(await page.evaluate(browserTimeZone)).toBe("UTC");
  });
});

const inWarsaw = configureTest({ timezoneId: "Europe/Warsaw" });

inWarsaw.describe(
  "C2 A spec chooses its time zone — equivalence partitioning",
  () => {
    inWarsaw("runs in that time zone", async ({ page }) => {
      expect(await page.evaluate(browserTimeZone)).toBe("Europe/Warsaw");
    });
  },
);
