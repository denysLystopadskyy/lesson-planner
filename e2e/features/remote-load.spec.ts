import { PlacesBar } from "../ui/pages/places-bar";
import { configureTest, expect } from "../ui/fixtures/test";
import { plannerState } from "../ui/support/planner-state";
import { openServer, replaceServer, tokenOf } from "../ui/support/server-state";
import { buildGroup } from "../ui/support/test-data";

/**
 * Remote mode loads before the first paint — plan batch 6.2, test condition C4
 * (RP-09 acceptance criterion 18). Since batch 8.6b the planner is opened
 * with `POST /api/planner/open`, which moves the seeded old documents at the
 * first start; batch 8.6b's C23 adds the two other answers of `open`: the
 * move failed (`422`) and the planner closed for a few minutes (`503`).
 *
 * Signed in, the planner comes from her account, not from this browser. The
 * session is stubbed with a token the local server minted, and the account is
 * seeded through the API (testing.md §2.9), so the app talks to the real API
 * code on PGlite.
 */

const serverPlanner = () =>
  plannerState({
    groups: [
      buildGroup({ name: "Monday Beginners" }),
      buildGroup({ name: "Thursday Advanced" }),
    ],
  });

const wipedProfile = configureTest({
  serverState: serverPlanner(),
});

wipedProfile.describe(
  "C4 A wiped profile restores by signing in — scenario-based",
  () => {
    wipedProfile("Her groups come from her account", async ({ page }) => {
      // Given her planner is saved in her account, and this browser holds
      // nothing. When she opens the app signed in,
      // Then her groups appear,
      await new PlacesBar(page).openGroups();
      await expect(page.getByTestId("group-card-name")).toHaveText([
        "Monday Beginners",
        "Thursday Advanced",
      ]);
      // and the toolbar says they are saved, in place of the backup reminder,
      // which is about this browser's copy and has no meaning here.
      await expect(page.locator("#syncIndicator")).toHaveText(
        /^Saved \d\d:\d\d$/,
      );
      await expect(page.locator("#backupIndicator")).toHaveCount(0);
    });
  },
);

const slowServer = configureTest({
  serverState: serverPlanner(),
});

slowServer.describe(
  "Before the server answers — state transition testing",
  () => {
    slowServer(
      "Nothing of the planner is shown until the planner arrives",
      async ({ page }) => {
        // Given the server is slow to answer,
        let release: () => void = () => undefined;
        const held = new Promise<void>((resolve) => {
          release = resolve;
        });
        await page.route("**/api/planner/open", async (route) => {
          await held;
          await route.continue();
        });

        // When she opens the app,
        await page.reload();

        // Then she sees that it is loading, and no planner to edit yet:
        await expect(page.getByText("Loading your planner…")).toBeVisible();
        await expect(
          page.getByRole("navigation", { name: "Places" }),
        ).toHaveCount(0);

        // When the server answers, Then the planner appears with her groups.
        release();
        await new PlacesBar(page).openGroups();
        await expect(page.getByTestId("group-card-name")).toHaveText([
          "Monday Beginners",
          "Thursday Advanced",
        ]);
        await expect(page.getByText("Loading your planner…")).toHaveCount(0);
      },
    );

    slowServer(
      "A failed load says so, and Try again loads the planner",
      async ({ page }) => {
        // Given the first request for her planner fails,
        let failures = 1;
        await page.route("**/api/planner/open", async (route) => {
          if (failures > 0) {
            failures -= 1;
            await route.fulfill({ status: 500, body: "Internal Server Error" });
            return;
          }
          await route.continue();
        });

        // When she opens the app,
        await page.reload();

        // Then she is told, and is not shown an empty planner she could
        // mistake for her own:
        await expect(page.getByRole("alert")).toContainText(
          "Your planner could not be loaded",
        );
        await expect(
          page.getByRole("navigation", { name: "Places" }),
        ).toHaveCount(0);

        // When she tries again, Then her groups appear.
        await page.getByRole("button", { name: "Try again" }).click();
        await new PlacesBar(page).openGroups();
        await expect(page.getByTestId("group-card-name")).toHaveText([
          "Monday Beginners",
          "Thursday Advanced",
        ]);
      },
    );
  },
);

const bothSides = configureTest({
  serverState: plannerState({
    groups: [buildGroup({ name: "From The Account" })],
  }),
  oldBrowser: plannerState({
    groups: [buildGroup({ name: "Only In This Browser" })],
  }),
});

bothSides.describe(
  "Signed in with a different planner in this browser — scenario-based",
  () => {
    bothSides(
      "The account's planner opens, and this browser's copy is not read (batch 7.5)",
      async ({ page }) => {
        // Given her account and this browser hold different planners,
        // When she opens the app signed in,
        // Then her account's planner opens at once, and nothing of the copy
        // in this browser is shown or offered. Batch 6.3 asked her to choose
        // here (the move dialog); batch 7.5 removed the move.
        await new PlacesBar(page).openGroups();
        await expect(page.getByTestId("group-card-name")).toHaveText([
          "From The Account",
        ]);
        await expect(page.getByText("Only In This Browser")).toHaveCount(0);
        await expect(page.locator("#moveDataModal")).toHaveCount(0);
      },
    );
  },
);

const failedOpen = configureTest({
  serverState: serverPlanner(),
});

failedOpen.describe(
  "C23 When open does not give her planner — equivalence partitioning",
  () => {
    failedOpen(
      "The move failed (422): nothing was changed, Try again, and a backup of her planner",
      async ({ page, request, sessionToken }) => {
        // Given an account that has not moved (the fixture's first page load
        // moved it, so it is set back to old documents),
        await replaceServer(request, tokenOf(sessionToken), serverPlanner());
        // and the move of her old document fails once,
        let failures = 1;
        await page.route("**/api/planner/open", async (route) => {
          if (failures > 0) {
            failures -= 1;
            await route.fulfill({
              status: 422,
              contentType: "application/json",
              body: JSON.stringify({
                error: "The planner cannot be moved.",
              }),
            });
            return;
          }
          await route.continue();
        });

        // When she opens the app,
        await page.reload();

        // Then she is told that nothing was changed, with no planner to edit,
        await expect(page.getByRole("alert")).toContainText(
          "Your planner could not be opened in the new version. Nothing was changed.",
        );
        await expect(
          page.getByRole("navigation", { name: "Places" }),
        ).toHaveCount(0);

        // and Download a backup saves her old planner, which she can load,
        const download = page.waitForEvent("download");
        await page.getByRole("button", { name: "Download a backup" }).click();
        const file = await download;
        const stream = await file.createReadStream();
        const chunks: Buffer[] = [];
        for await (const chunk of stream) chunks.push(chunk as Buffer);
        const backup = JSON.parse(Buffer.concat(chunks).toString("utf8")) as {
          schemaVersion: number;
          data: { groupLessonPlannerData: { name: string }[] };
        };
        expect(backup.schemaVersion).toBe(1);
        expect(
          backup.data.groupLessonPlannerData.map((group) => group.name),
        ).toEqual(["Monday Beginners", "Thursday Advanced"]);

        // and Try again opens it once the move succeeds.
        await page.getByRole("button", { name: "Try again" }).click();
        await new PlacesBar(page).openGroups();
        await expect(page.getByTestId("group-card-name")).toHaveText([
          "Monday Beginners",
          "Thursday Advanced",
        ]);
      },
    );

    failedOpen(
      "Closed for a few minutes (503): she is told, and Try again opens it",
      async ({ page }) => {
        let failures = 1;
        await page.route("**/api/planner/open", async (route) => {
          if (failures > 0) {
            failures -= 1;
            await route.fulfill({
              status: 503,
              contentType: "application/json",
              body: JSON.stringify({ error: "The planner is closed." }),
            });
            return;
          }
          await route.continue();
        });

        await page.reload();

        await expect(page.getByRole("alert")).toContainText(
          "Your planner is closed for a few minutes.",
        );
        await expect(
          page.getByRole("navigation", { name: "Places" }),
        ).toHaveCount(0);
        await page.getByRole("button", { name: "Try again" }).click();
        await new PlacesBar(page).openGroups();
        await expect(page.getByTestId("group-card-name")).toHaveText([
          "Monday Beginners",
          "Thursday Advanced",
        ]);
      },
    );
  },
);

const warsaw = configureTest({
  serverState: serverPlanner(),
  timezoneId: "Europe/Warsaw",
});

warsaw.describe(
  "C23 open sends the browser's time zone (DEF-048) — equivalence partitioning",
  () => {
    warsaw(
      "The first open sends Europe/Warsaw, and the account keeps it",
      async ({ page, request, sessionToken }) => {
        // Given an account that has not moved (the fixture's page load moved
        // it, so it is set back to old documents),
        await replaceServer(request, tokenOf(sessionToken), serverPlanner());
        const sent = page.waitForRequest(
          (request) =>
            new URL(request.url()).pathname === "/api/planner/open" &&
            request.method() === "POST",
        );

        // When she opens the app in a browser set to Warsaw,
        await page.reload();

        // Then open sends the canonical name, and the account keeps it.
        expect((await sent).postDataJSON()).toEqual({
          timeZone: "Europe/Warsaw",
        });
        await new PlacesBar(page).openGroups();
        await expect(page.getByTestId("group-card-name")).toHaveCount(2);
        const planner = await openServer(request, tokenOf(sessionToken));
        expect(planner.timeZone.value).toBe("Europe/Warsaw");
      },
    );
  },
);
