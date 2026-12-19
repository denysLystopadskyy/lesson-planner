import type { BrowserContext, Page } from "@playwright/test";
import { configureTest, expect } from "../ui/fixtures/test";
import { plannerState } from "../ui/support/planner-state";
import { readServer, tokenOf } from "../ui/support/server-state";
import { stubSession } from "../ui/support/sign-in";
import { buildGroup } from "../ui/support/test-data";
import { Actor } from "../ui/screenplay/actor";
import { BrowseTheWeb } from "../ui/screenplay/abilities/browse-the-web";
import {
  addGroup,
  closeModalWithEscape,
  editGroupInfo,
  openGroupCard,
} from "../ui/screenplay/tasks/group-tasks";

/**
 * Batch 8.6b, test condition C25: **two tabs** of the switched-on app on one
 * account (the plan, 8.6 "Test focus"; the design, "Two devices").
 *
 * Each tab saves the items it changed, on their versions, and follows the
 * planner's revision (batch 8.5's rule): a tab whose save answer shows that
 * another tab saved too loads the planner again, so it does not stay old.
 * Two tabs that change the same item meet a conflict, and the second one to
 * save chooses.
 *
 * Both tabs are real pages in one browser context, with the same session and
 * the same local server. State transition testing: the second tab goes from
 * current to behind (the other tab saved) and back to current (it loaded).
 */

const SAVED = /^Saved \d\d:\d\d$/;

const signedIn = configureTest({
  serverState: plannerState({
    groups: [
      buildGroup({ name: "Monday Beginners", price: 300, currency: "UAH" }),
    ],
    defaultCurrency: "UAH",
  }),
});

/** A second tab of the same account, open on the planner. */
const secondTab = async (
  context: BrowserContext,
  url: string,
  token: string,
): Promise<{ page: Page; actor: Actor }> => {
  const page = await context.newPage();
  await stubSession(page, { signedIn: true, token });
  await page.goto(url);
  await expect(page.getByTestId("group-card-name")).toHaveText([
    "Monday Beginners",
  ]);
  return {
    page,
    actor: Actor.named("Second tab").whoCan(BrowseTheWeb.using(page)),
  };
};

signedIn.describe(
  "C25 two tabs of one planner — state transition testing",
  () => {
    signedIn(
      "A group added in one tab appears in the other once that one saves",
      async ({ actor, page, context, request, sessionToken }) => {
        const token = tokenOf(sessionToken);
        const other = await secondTab(context, page.url(), token);

        // Given the first tab adds a group and saves it,
        await actor.attemptsTo(
          addGroup({ name: "Friday Juniors", price: 250, currency: "UAH" }),
          closeModalWithEscape(),
        );
        await expect(page.locator("#syncIndicator")).toHaveText(SAVED);
        await expect
          .poll(async () =>
            (
              (await readServer(request, token)).data?.body as {
                name: string;
              }[]
            )
              .map((group) => group.name)
              .sort(),
          )
          .toEqual(["Friday Juniors", "Monday Beginners"]);

        // When the second tab, still on the old planner, changes its group,
        await other.actor.attemptsTo(
          openGroupCard("Monday Beginners"),
          editGroupInfo({
            name: "Monday Beginners",
            price: 320,
            currency: "UAH",
          }),
          closeModalWithEscape(),
        );

        // Then its save goes through, it sees that the planner moved on, and
        // it loads it: the first tab's group appears there too.
        await expect(other.page.getByTestId("group-card-name")).toHaveText([
          "Friday Juniors",
          "Monday Beginners",
        ]);
        await expect(other.page.locator("#syncIndicator")).toHaveText(SAVED);
        const groups = (await readServer(request, token)).data?.body as {
          name: string;
          price: number;
        }[];
        expect(
          groups.find((group) => group.name === "Monday Beginners")?.price,
        ).toBe(320);
        expect(groups.map((group) => group.name).sort()).toEqual([
          "Friday Juniors",
          "Monday Beginners",
        ]);
      },
    );

    signedIn(
      "Both tabs change the same group: the second to save is asked, and keeps its version",
      async ({ actor, page, context, request, sessionToken }) => {
        const token = tokenOf(sessionToken);
        const other = await secondTab(context, page.url(), token);

        // Given the first tab renames the group and saves it,
        await actor.attemptsTo(
          openGroupCard("Monday Beginners"),
          editGroupInfo({
            name: "From The First Tab",
            price: 300,
            currency: "UAH",
          }),
          closeModalWithEscape(),
        );
        await expect(page.getByTestId("group-card-name")).toHaveText([
          "From The First Tab",
        ]);
        await expect(page.locator("#syncIndicator")).toHaveText(SAVED);

        // When the second tab renames the same group,
        await other.actor.attemptsTo(
          openGroupCard("Monday Beginners"),
          editGroupInfo({
            name: "From The Second Tab",
            price: 300,
            currency: "UAH",
          }),
          closeModalWithEscape(),
        );

        // Then it is asked, and nothing is overwritten yet,
        const dialog = other.page.getByRole("dialog", {
          name: "Changed on another device",
        });
        await expect(dialog).toContainText(
          "The group “From The Second Tab” was changed on another device.",
        );
        expect(
          (
            (await readServer(request, token)).data?.body as { name: string }[]
          )[0]?.name,
        ).toBe("From The First Tab");

        // and when it keeps its screen, its version is saved.
        await dialog.getByRole("button", { name: "Keep this screen" }).click();
        await expect(other.page.locator("#syncIndicator")).toHaveText(SAVED);
        await expect
          .poll(
            async () =>
              (
                (await readServer(request, token)).data?.body as {
                  name: string;
                }[]
              )[0]?.name,
          )
          .toBe("From The Second Tab");
      },
    );
  },
);
