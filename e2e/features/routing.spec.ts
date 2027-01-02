import type { APIRequestContext } from "@playwright/test";
import { configureTest, expect } from "../ui/fixtures/test";
import { plannerState } from "../ui/support/planner-state";
import { openServer, tokenOf } from "../ui/support/server-state";
import { buildGroup } from "../ui/support/test-data";
import { BrowseTheWeb } from "../ui/screenplay/abilities/browse-the-web";
import { openGroup } from "../ui/screenplay/tasks/group-tasks";

/**
 * Views have URLs.
 *
 * Before this batch the app was one address: whatever you were looking at, the
 * URL said `/lesson-planner/`. A dialog could not be linked to, the Back button
 * left the app, and a refresh lost your place.
 *
 * ISTQB technique: state transition testing, where the states are routes and
 * the transitions are a click, the Back button, the Forward button and a
 * reload. Since batch 10.3 a group is a page and no dialog; the three places and
 * what each old link opens are in `places.spec.ts`.
 *
 * The routes are in the **hash**: chosen for the GitHub Pages site, which had
 * no server to rewrite paths, and kept after Pages retired (batch 4.4) so her
 * bookmarks keep working.
 *
 * **A group is `#/group/<id>` since batch 8.6b** (the design, "Links"): the
 * id is the group's own, a lower-case UUID made at the move. An old link with
 * a number opens the main page.
 */

/** A lower-case UUID, as a group id is written in the hash. */
const GROUP_HASH =
  /^#\/group\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(\/dates)?$/;

/** The id of a group of the account, by its name (read from the server). */
const groupIdOf = async (
  request: APIRequestContext,
  token: string | null,
  name: string,
): Promise<string> => {
  const planner = await openServer(request, tokenOf(token));
  const group = planner.groups.find((item) => item.value.name === name);
  if (group === undefined) throw new Error(`no group "${name}"`);
  return group.value.id;
};

const twoGroups = () =>
  plannerState({
    groups: [
      buildGroup({ name: "Monday Beginners", price: 250, currency: "UAH" }),
      buildGroup({ name: "Wednesday Advanced", price: 300, currency: "UAH" }),
    ],
  });

const opening = configureTest({ serverState: twoGroups() });

opening.describe("Routes — state transition testing", () => {
  opening(
    "Opening a group puts its id in the URL",
    async ({ actor, page, request, sessionToken }) => {
      const { groupPage } = actor.abilityTo(BrowseTheWeb);
      expect(new URL(page.url()).hash).toBe("");

      await actor.attemptsTo(openGroup("Wednesday Advanced"));

      await expect(groupPage.section).toBeVisible();
      expect(new URL(page.url()).hash).toMatch(GROUP_HASH);
      expect(new URL(page.url()).hash).toBe(
        `#/group/${await groupIdOf(request, sessionToken, "Wednesday Advanced")}`,
      );
    },
  );
});

const deepLink = configureTest({ serverState: twoGroups() });

deepLink.describe("Routes — state transition testing", () => {
  deepLink(
    "A link straight to a group opens it",
    async ({
      page,
      basePath,
      resolvedBaseURL,
      actor,
      request,
      sessionToken,
    }) => {
      const { groupPage } = actor.abilityTo(BrowseTheWeb);
      const id = await groupIdOf(request, sessionToken, "Monday Beginners");

      await page.goto(
        new URL(`${basePath}#/group/${id}`, resolvedBaseURL).toString(),
      );

      await expect(groupPage.section).toBeVisible();
      await expect(groupPage.title).toHaveText("Monday Beginners");
    },
  );

  deepLink(
    "An old link with a number opens the main page",
    async ({ page, basePath, resolvedBaseURL, actor }) => {
      const { calendarPage, groupPage } = actor.abilityTo(BrowseTheWeb);

      await page.goto(
        new URL(`${basePath}#/group/0`, resolvedBaseURL).toString(),
      );

      await expect(calendarPage.section).toBeVisible();
      await expect(groupPage.section).toBeHidden();
    },
  );
});

const deepLinkTemplate = configureTest({
  serverState: twoGroups(),
});

deepLinkTemplate.describe("Routes — state transition testing", () => {
  deepLinkTemplate(
    "An old link to the template editor opens Account at the text",
    async ({ page, basePath, resolvedBaseURL, actor }) => {
      const { accountPage } = actor.abilityTo(BrowseTheWeb);

      await page.goto(
        new URL(`${basePath}#/template`, resolvedBaseURL).toString(),
      );

      await expect(accountPage.section).toBeVisible();
      await expect(accountPage.textInput).toBeFocused();
    },
  );
});

const unknownRoute = configureTest({
  serverState: twoGroups(),
});

unknownRoute.describe("Routes — equivalence partitioning", () => {
  unknownRoute(
    "A route nobody wrote shows the planner",
    async ({ page, basePath, resolvedBaseURL, actor }) => {
      const { calendarPage, groupPage } = actor.abilityTo(BrowseTheWeb);

      // A stale bookmark, a truncated link, a hand-edited URL. Each should show
      // the planner rather than a blank page or an error.
      for (const hash of ["#/nope", "#/group/one", "#/group/-1", "#/group"]) {
        await page.goto(
          new URL(`${basePath}${hash}`, resolvedBaseURL).toString(),
        );
        await expect(calendarPage.section).toBeVisible();
        await expect(groupPage.section).toBeHidden();
      }
    },
  );

  // It opened "Add Group" for an "Untitled Group", and Save made a real one
  // (batch 10.2, C23). The address of a lesson that is gone did this already.
  unknownRoute(
    "The address of a group that is not there shows Groups",
    async ({ page, basePath, resolvedBaseURL, actor }) => {
      const { planner, groupPage } = actor.abilityTo(BrowseTheWeb);
      await page.goto(
        new URL(
          `${basePath}#/group/aaaaaaaa-0000-4000-8000-aaaaaaaaaaa1`,
          resolvedBaseURL,
        ).toString(),
      );
      await expect(planner.groupRow("Monday Beginners")).toBeVisible();
      await expect(groupPage.section).toBeHidden();
    },
  );
});

const backButton = configureTest({ serverState: twoGroups() });

backButton.describe("Routes — state transition testing", () => {
  backButton(
    "Back leaves the page of a group and Forward opens it again",
    async ({ actor, page }) => {
      const { groupPage } = actor.abilityTo(BrowseTheWeb);
      await actor.attemptsTo(openGroup("Monday Beginners"));
      await expect(groupPage.section).toBeVisible();

      await page.goBack();
      await expect(groupPage.section).toBeHidden();
      expect(new URL(page.url()).hash).toBe("#/groups");

      await page.goForward();
      await expect(groupPage.section).toBeVisible();
    },
  );
});

const closeButton = configureTest({ serverState: twoGroups() });

closeButton.describe("Routes — state transition testing", () => {
  closeButton(
    "All groups leaves no entry to go back into",
    async ({ actor, page }) => {
      const { groupPage } = actor.abilityTo(BrowseTheWeb);
      await actor.attemptsTo(openGroup("Monday Beginners"));
      await groupPage.allGroupsButton.click();
      await expect(groupPage.section).toBeHidden();

      // It goes back rather than pushing, so the history is where it was before
      // the page opened. Pushing `#/groups` instead would make Back open the
      // group again.
      await page.goForward();
      await expect(groupPage.section).toBeVisible();
      await page.goBack();
      await expect(groupPage.section).toBeHidden();
    },
  );
});

const deepLinkClose = configureTest({
  serverState: twoGroups(),
});

deepLinkClose.describe("Routes — state transition testing", () => {
  deepLinkClose(
    "All groups on a group that was opened by a link stays in the app",
    async ({
      page,
      basePath,
      resolvedBaseURL,
      actor,
      request,
      sessionToken,
    }) => {
      const { planner, groupPage } = actor.abilityTo(BrowseTheWeb);
      const id = await groupIdOf(request, sessionToken, "Monday Beginners");
      await page.goto(
        new URL(`${basePath}#/group/${id}`, resolvedBaseURL).toString(),
      );
      await expect(groupPage.section).toBeVisible();

      await groupPage.allGroupsButton.click();

      // The page WAS the entry point, so there is nothing of ours behind it.
      // Going back here would send someone who followed a shared link out of the
      // app entirely, so this case replaces the entry instead.
      await expect(groupPage.section).toBeHidden();
      await expect(planner.groupRow("Monday Beginners")).toBeVisible();
      expect(new URL(page.url()).hash).toBe("#/groups");
    },
  );
});

const addFlow = configureTest();

addFlow.describe("Routes — state transition testing", () => {
  addFlow(
    "Saving a new group replaces the add route",
    async ({ actor, page }) => {
      const { planner, groupPage } = actor.abilityTo(BrowseTheWeb);

      await planner.openAddGroup();
      expect(new URL(page.url()).hash).toBe("#/group/new");
      await groupPage.groupNameInput.fill("First Group");
      await groupPage.saveGroup();

      // The dates of the saved group follow, and the add route is gone rather
      // than sitting behind them: Back should return to the list, not to an
      // empty form for a group that now exists.
      await expect(groupPage.title).toHaveText("First Group");
      expect(new URL(page.url()).hash).toMatch(GROUP_HASH);
      await page.goBack();
      await expect(groupPage.section).toBeHidden();
      await expect(planner.groupRow("First Group")).toBeVisible();
    },
  );
});

const reload = configureTest({ serverState: twoGroups() });

reload.describe("Routes — state transition testing", () => {
  reload("A reload keeps you where you were", async ({ actor, page }) => {
    const { groupPage } = actor.abilityTo(BrowseTheWeb);
    await actor.attemptsTo(openGroup("Wednesday Advanced"));

    await page.reload();

    await expect(groupPage.section).toBeVisible();
    await expect(groupPage.title).toHaveText("Wednesday Advanced");
  });
});
