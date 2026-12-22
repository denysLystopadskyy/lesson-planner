import type { APIRequestContext, Page } from "@playwright/test";
import { configureTest, expect } from "../ui/fixtures/test";
import { plannerState } from "../ui/support/planner-state";
import { openServer, tokenOf } from "../ui/support/server-state";
import { buildGroup } from "../ui/support/test-data";
import { BrowseTheWeb } from "../ui/screenplay/abilities/browse-the-web";
import { openGroupCard } from "../ui/screenplay/tasks/group-tasks";
import {
  quietFor,
  slowHistoryBack,
  withoutNavigationApi,
} from "../ui/support/history-back";

/**
 * Views have URLs.
 *
 * Before this batch the app was one address: whatever you were looking at, the
 * URL said `/lesson-planner/`. A dialog could not be linked to, the Back button
 * left the app, and a refresh lost your place.
 *
 * ISTQB technique: state transition testing, where the states are routes and
 * the transitions are a click, the Back button, the Forward button and a
 * reload.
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
  /^#\/group\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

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
      const { groupModal } = actor.abilityTo(BrowseTheWeb);
      expect(new URL(page.url()).hash).toBe("");

      await actor.attemptsTo(openGroupCard("Wednesday Advanced"));

      await expect(groupModal.modal).toBeVisible();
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
      const { groupModal } = actor.abilityTo(BrowseTheWeb);
      const id = await groupIdOf(request, sessionToken, "Monday Beginners");

      await page.goto(
        new URL(`${basePath}#/group/${id}`, resolvedBaseURL).toString(),
      );

      await expect(groupModal.modal).toBeVisible();
      await expect(groupModal.nameDisplay).toHaveText("Monday Beginners");
    },
  );

  deepLink(
    "An old link with a number opens the main page",
    async ({ page, basePath, resolvedBaseURL, actor }) => {
      const { planner, groupModal } = actor.abilityTo(BrowseTheWeb);

      await page.goto(
        new URL(`${basePath}#/group/0`, resolvedBaseURL).toString(),
      );

      await expect(planner.groupCard("Monday Beginners")).toBeVisible();
      await expect(groupModal.modal).toBeHidden();
    },
  );
});

const deepLinkTemplate = configureTest({
  serverState: twoGroups(),
});

deepLinkTemplate.describe("Routes — state transition testing", () => {
  deepLinkTemplate(
    "A link to the template editor opens it",
    async ({ page, basePath, resolvedBaseURL, actor }) => {
      const { templateModal } = actor.abilityTo(BrowseTheWeb);

      await page.goto(
        new URL(`${basePath}#/template`, resolvedBaseURL).toString(),
      );

      await expect(templateModal.modal).toBeVisible();
      await expect(templateModal.textarea).toBeFocused();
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
      const { planner, groupModal } = actor.abilityTo(BrowseTheWeb);

      // A stale bookmark, a truncated link, a hand-edited URL. Each should show
      // the planner rather than a blank page or an error.
      for (const hash of ["#/nope", "#/group/one", "#/group/-1", "#/group"]) {
        await page.goto(
          new URL(`${basePath}${hash}`, resolvedBaseURL).toString(),
        );
        await expect(planner.groupCard("Monday Beginners")).toBeVisible();
        await expect(groupModal.modal).toBeHidden();
      }
    },
  );
});

const backButton = configureTest({ serverState: twoGroups() });

backButton.describe("Routes — state transition testing", () => {
  backButton(
    "Back closes the dialog and Forward reopens it",
    async ({ actor, page }) => {
      const { groupModal } = actor.abilityTo(BrowseTheWeb);
      await actor.attemptsTo(openGroupCard("Monday Beginners"));
      await expect(groupModal.modal).toBeVisible();

      await page.goBack();
      await expect(groupModal.modal).toBeHidden();
      expect(new URL(page.url()).hash).toBe("");

      await page.goForward();
      await expect(groupModal.modal).toBeVisible();
    },
  );
});

const closeButton = configureTest({ serverState: twoGroups() });

closeButton.describe("Routes — state transition testing", () => {
  closeButton(
    "Escape leaves no entry to go back into",
    async ({ actor, page }) => {
      const { groupModal } = actor.abilityTo(BrowseTheWeb);
      await actor.attemptsTo(openGroupCard("Monday Beginners"));
      await page.keyboard.press("Escape");
      await expect(groupModal.modal).toBeHidden();

      // Closing goes back rather than pushing, so the history is where it was
      // before the dialog opened. Pushing `#/` instead would make Back reopen
      // the dialog, which is the behaviour that makes a routed modal annoying.
      await page.goForward();
      await expect(groupModal.modal).toBeVisible();
      await page.goBack();
      await expect(groupModal.modal).toBeHidden();
    },
  );
});

const deepLinkClose = configureTest({
  serverState: twoGroups(),
});

deepLinkClose.describe("Routes — state transition testing", () => {
  deepLinkClose(
    "Closing a deep-linked dialog stays in the app",
    async ({
      page,
      basePath,
      resolvedBaseURL,
      actor,
      request,
      sessionToken,
    }) => {
      const { planner, groupModal } = actor.abilityTo(BrowseTheWeb);
      const id = await groupIdOf(request, sessionToken, "Monday Beginners");
      await page.goto(
        new URL(`${basePath}#/group/${id}`, resolvedBaseURL).toString(),
      );
      await expect(groupModal.modal).toBeVisible();

      await page.keyboard.press("Escape");

      // The dialog WAS the entry point, so there is nothing of ours behind it.
      // Going back here would send someone who followed a shared link out of the
      // app entirely, so this case replaces the entry instead.
      await expect(groupModal.modal).toBeHidden();
      await expect(planner.groupCard("Monday Beginners")).toBeVisible();
      expect(new URL(page.url()).hash).toBe("#/");
    },
  );
});

const addFlow = configureTest();

addFlow.describe("Routes — state transition testing", () => {
  addFlow(
    "Saving a new group replaces the add route",
    async ({ actor, page }) => {
      const { planner, groupModal } = actor.abilityTo(BrowseTheWeb);

      await planner.openAddGroupModal();
      expect(new URL(page.url()).hash).toBe("#/group/new");
      await groupModal.groupNameInput.fill("First Group");
      await groupModal.saveGroup();

      // The dialog stays open on the saved group, and the add route is gone
      // rather than sitting behind it: Back should return to the list, not to an
      // empty form for a group that now exists.
      expect(new URL(page.url()).hash).toMatch(GROUP_HASH);
      await page.goBack();
      await expect(groupModal.modal).toBeHidden();
      await expect(planner.groupCard("First Group")).toBeVisible();
    },
  );
});

const reload = configureTest({ serverState: twoGroups() });

reload.describe("Routes — state transition testing", () => {
  reload("A reload keeps you where you were", async ({ actor, page }) => {
    const { groupModal } = actor.abilityTo(BrowseTheWeb);
    await actor.attemptsTo(openGroupCard("Wednesday Advanced"));

    await page.reload();

    await expect(groupModal.modal).toBeVisible();
    await expect(groupModal.nameDisplay).toHaveText("Wednesday Advanced");
  });
});

/* ---------------------------------------------------------------------------
 * C30 — a close while a Back that close() started is on its way (DEF-068)
 *
 * `close()` goes back when the app pushed the entry, and the browser's Back
 * is done in a later task. Two rules: a close made before that Back has
 * landed starts no second Back, and no close is swallowed when no Back is
 * out. "Landed" is when the route of the entry it arrived on is drawn.
 * ------------------------------------------------------------------------- */

const closing = configureTest({ serverState: twoGroups() });

const editTemplate = (page: Page) =>
  page.getByRole("button", { name: "Edit Template" });

/** She is on the app's first entry: one step back from one dialog. */
const onFirstEntry = async (page: Page, origin: string) => {
  expect(new URL(page.url()).origin).toBe(origin);
  expect(new URL(page.url()).hash).toBe("");
  expect(await page.evaluate(() => window.history.state as unknown)).toBe(null);
};

/** A Back that does nothing once, as a Back that never moves the browser. */
const backDoesNothingOnce = async (page: Page) => {
  await page.evaluate(() => {
    const back = window.history.back.bind(window.history);
    window.history.back = () => {
      window.history.back = back;
    };
  });
};

const backToPlannerOf = (page: Page) =>
  page.getByRole("button", { name: "Back to the planner" });

// Every case runs twice: with the Navigation API (Chromium, WebKit 26.0) and
// without it (Firefox 146, seen in a probe; here it is deleted).
for (const api of ["with", "without"] as const) {
  closing.describe(
    `C30 a close while a Back of close() is out, ${api} the Navigation API — state transition testing`,
    () => {
      closing.beforeEach(async ({ page }) => {
        if (api === "without") await withoutNavigationApi(page);
      });

      closing(
        "Two Cancels while the Back of the first is on its way take one step back",
        async ({ page, resolvedBaseURL }) => {
          const editor = page.locator("#templateModal");
          await editTemplate(page).click();
          await expect(editor).toBeVisible();
          await slowHistoryBack(page);

          await page.locator("#cancelTemplateBtn").click();
          await page.locator("#cancelTemplateBtn").click();

          await expect(editor).toBeHidden();
          await quietFor(page, 1000);
          await onFirstEntry(page, new URL(resolvedBaseURL).origin);
        },
      );

      closing(
        "Two Escapes while the Back of the first is on its way take one step back",
        async ({ actor, page, resolvedBaseURL }) => {
          const { groupModal } = actor.abilityTo(BrowseTheWeb);
          await actor.attemptsTo(openGroupCard("Monday Beginners"));
          await expect(groupModal.modal).toBeVisible();
          await slowHistoryBack(page);

          await page.keyboard.press("Escape");
          await page.keyboard.press("Escape");

          await expect(groupModal.modal).toBeHidden();
          await quietFor(page, 1000);
          await onFirstEntry(page, new URL(resolvedBaseURL).origin);
        },
      );

      // A close in the gap between `popstate` and `hashchange`: the browser is
      // on the week already, and the route is still the editor's. The test
      // clicks Cancel inside `popstate`, which is in that gap.
      closing(
        "A Cancel between the landing and its hashchange does not go back from the week",
        async ({ page }) => {
          await page.getByRole("button", { name: "Next week" }).click();
          await expect(page).toHaveURL(/#\/week\//);
          const weekUrl = page.url();
          await editTemplate(page).click();
          await page.evaluate(() => {
            window.addEventListener(
              "popstate",
              () => {
                document
                  .querySelector<HTMLElement>("#cancelTemplateBtn")
                  ?.click();
              },
              { once: true },
            );
          });

          await page.locator("#cancelTemplateBtn").click();

          await expect(page.locator("#templateModal")).toBeHidden();
          await quietFor(page, 500);
          expect(page.url()).toBe(weekUrl);
        },
      );

      // At the `hashchange` of a landing the route is set, and React draws it
      // in the microtask after the hook's listener (an update in `hashchange`
      // has the discrete priority). So a listener that runs later in that
      // task finds no editor, and no Cancel can be clicked there. The guard
      // does not rely on this: it compares the address with the route drawn.
      closing(
        "At the hashchange of a landing the editor is already gone",
        async ({ page }) => {
          await page.getByRole("button", { name: "Next week" }).click();
          await expect(page).toHaveURL(/#\/week\//);
          const weekUrl = page.url();
          await editTemplate(page).click();
          await page.evaluate(() => {
            window.addEventListener(
              "hashchange",
              () => {
                (window as Window & { editorThere?: boolean }).editorThere =
                  document.querySelector("#templateModal") !== null;
              },
              { once: true },
            );
          });

          await page.locator("#cancelTemplateBtn").click();

          await expect(page.locator("#templateModal")).toBeHidden();
          expect(
            await page.evaluate(
              () => (window as Window & { editorThere?: boolean }).editorThere,
            ),
          ).toBe(false);
          expect(page.url()).toBe(weekUrl);
        },
      );

      // Rule 1 for a slow Back: one that takes 0.7 s still holds a close made
      // after 0.4 s (the bound is 1 s).
      closing(
        "A Cancel 0.4 s into a Back that takes 0.7 s starts no second Back",
        async ({ page, resolvedBaseURL }) => {
          const editor = page.locator("#templateModal");
          await editTemplate(page).click();
          await expect(editor).toBeVisible();
          await slowHistoryBack(page, 700);

          await page.locator("#cancelTemplateBtn").click();
          await quietFor(page, 400);
          await page.locator("#cancelTemplateBtn").click();

          await expect(editor).toBeHidden();
          await quietFor(page, 1000);
          await onFirstEntry(page, new URL(resolvedBaseURL).origin);
        },
      );

      // Rule 2 at once after a landing: Forward goes back to the stamped
      // entry within the bound, and its Cancel works.
      closing(
        "Back to the stamped entry with Forward, and its Cancel works at once",
        async ({ page, resolvedBaseURL }) => {
          const editor = page.locator("#templateModal");
          await editTemplate(page).click();
          await page.locator("#cancelTemplateBtn").click();
          await expect(editor).toBeHidden();

          await page.goForward();
          await expect(editor).toBeVisible();
          await page.locator("#cancelTemplateBtn").click();

          await expect(editor).toBeHidden();
          await onFirstEntry(page, new URL(resolvedBaseURL).origin);
        },
      );

      // The same at one address: the landing gives no `hashchange`, so only
      // `popstate` shows that the stamped entry was left.
      closing(
        "Forward to a stamped entry at the same address, and its close works at once",
        async ({ page }) => {
          const account = page.getByTestId("account-link");
          await account.click();
          await account.click();
          await backToPlannerOf(page).click();
          await expect(page).toHaveURL(/#\/account$/);

          await page.goForward();
          await backToPlannerOf(page).click();
          await expect(page).toHaveURL(/#\/account$/);
          await backToPlannerOf(page).click();

          await expect(backToPlannerOf(page)).toBeHidden();
        },
      );

      // Rule 2 on the replace path: a dialog that was the entry point closes
      // by replacing the entry, which starts no Back; the next dialog's
      // Cancel works at once.
      closing(
        "After a dialog that was the entry point is closed, the next Cancel works at once",
        async ({ page, request, sessionToken, basePath, resolvedBaseURL }) => {
          const editor = page.locator("#templateModal");
          const id = await groupIdOf(request, sessionToken, "Monday Beginners");
          await page.goto(
            new URL(`${basePath}#/group/${id}`, resolvedBaseURL).toString(),
          );
          await expect(page.locator("#groupModal")).toBeVisible();
          await page.keyboard.press("Escape");
          await expect(page.locator("#groupModal")).toBeHidden();

          await editTemplate(page).click();
          await page.locator("#cancelTemplateBtn").click();

          await expect(editor).toBeHidden();
          expect(new URL(page.url()).hash).toBe("#/");
        },
      );

      // Rule 2: the guard is released, so the next close is not swallowed.
      for (const slowed of [true, false]) {
        closing(
          `A close after the Back of an earlier close has landed takes its own step${slowed ? ", with the Back slowed" : ""}`,
          async ({ actor, page, resolvedBaseURL }) => {
            const { groupModal } = actor.abilityTo(BrowseTheWeb);
            const editor = page.locator("#templateModal");
            if (slowed) await slowHistoryBack(page);
            await editTemplate(page).click();
            await page.locator("#cancelTemplateBtn").click();
            await expect(editor).toBeHidden();

            await actor.attemptsTo(openGroupCard("Monday Beginners"));
            await expect(groupModal.modal).toBeVisible();
            await page.keyboard.press("Escape");

            await expect(groupModal.modal).toBeHidden();
            await quietFor(page, 1000);
            await onFirstEntry(page, new URL(resolvedBaseURL).origin);
          },
        );
      }

      // Two entries in a row with the same address: the account button stays
      // in the header of the account view, and each click pushes `#/account`.
      // The Back between them gives `popstate` and no `hashchange`.
      closing(
        "A close that lands on an entry with the same address leaves the next close working",
        async ({ page, resolvedBaseURL }) => {
          const account = page.getByTestId("account-link");
          const backToPlanner = page.getByRole("button", {
            name: "Back to the planner",
          });
          await account.click();
          await account.click();
          await expect(page).toHaveURL(/#\/account$/);

          await backToPlanner.click();
          await quietFor(page, 500);
          await expect(page).toHaveURL(/#\/account$/);
          await expect(backToPlanner).toBeVisible();

          await backToPlanner.click();
          await expect(backToPlanner).toBeHidden();
          await onFirstEntry(page, new URL(resolvedBaseURL).origin);
        },
      );

      // Her own Back while the Back of a close is out. The slowed Back starts
      // 300 ms late, so hers lands first here (see `slowHistoryBack`): the test
      // asserts only that the next close works.
      closing(
        "Her own Back while the Back of a close is out leaves the next close working",
        async ({ page, resolvedBaseURL }) => {
          const editor = page.locator("#templateModal");
          await page.getByRole("button", { name: "Next week" }).click();
          await expect(page).toHaveURL(/#\/week\//);
          await editTemplate(page).click();
          await expect(editor).toBeVisible();
          await slowHistoryBack(page);

          await page.locator("#cancelTemplateBtn").click();
          await page.goBack();
          await expect(editor).toBeHidden();
          await quietFor(page, 1000);

          await editTemplate(page).click();
          await expect(editor).toBeVisible();
          await page.locator("#cancelTemplateBtn").click();
          await expect(editor).toBeHidden();
          expect(new URL(page.url()).origin).toBe(
            new URL(resolvedBaseURL).origin,
          );
        },
      );

      // R2-A (the fresh reader of 0056846). The oldest kept entry is a marked
      // `#/account`, with nothing before it. Without the API, "Back to the
      // planner" does nothing there, as before the fix; the next dialog's
      // Cancel must still work.
      closing(
        "On the oldest kept entry, a close that cannot go back leaves the next dialog's Cancel working",
        async ({ page }) => {
          const editor = page.locator("#templateModal");
          await page.evaluate(() => {
            for (let i = 0; i < 60; i += 1) {
              window.history.pushState(
                { pushedByApp: true },
                "",
                i % 2 === 0 ? "#/account" : "#/",
              );
            }
            window.history.go(-(window.history.length - 1));
          });
          await expect(backToPlannerOf(page)).toBeVisible();
          await backToPlannerOf(page).click();

          await editTemplate(page).click();
          await expect(editor).toBeVisible();
          await page.locator("#cancelTemplateBtn").click();

          await expect(editor).toBeHidden();
        },
      );

      // R2-D (the fresh reader). In one task: Cancel, whose Back is out, and
      // the account button, which pushes `#/account`. In Chromium the Back
      // lands on the first `#/account` with `popstate` only.
      closing(
        "A push in the task of a Cancel leaves the next close working",
        async ({ page }) => {
          const account = page.getByTestId("account-link");
          await account.click();
          await expect(page).toHaveURL(/#\/account$/);
          await editTemplate(page).click();
          await expect(page.locator("#templateModal")).toBeVisible();

          await page.evaluate(() => {
            document.querySelector<HTMLElement>("#cancelTemplateBtn")?.click();
            document
              .querySelector<HTMLElement>("[data-testid=account-link]")
              ?.click();
          });
          await expect(page.locator("#templateModal")).toBeHidden();
          await expect(backToPlannerOf(page)).toBeVisible();
          await backToPlannerOf(page).click();

          await expect(backToPlannerOf(page)).toBeHidden();
        },
      );

      // R2-D on a week: the Back lands on the week while the route is still
      // the account view the push drew. A close at that landing (clicked inside
      // `popstate`) must not go back from the week.
      closing(
        "After a push in the task of a Cancel, a close at the landing does not go back from the week",
        async ({ page }) => {
          await page.getByRole("button", { name: "Next week" }).click();
          await expect(page).toHaveURL(/#\/week\//);
          const weekUrl = page.url();
          await editTemplate(page).click();
          await expect(page.locator("#templateModal")).toBeVisible();

          await page.evaluate(() => {
            window.addEventListener(
              "popstate",
              () => {
                const back = [...document.querySelectorAll("button")].find(
                  (button) => button.textContent === "Back to the planner",
                );
                (window as Window & { clicked?: boolean }).clicked =
                  back !== undefined;
                back?.click();
              },
              { once: true },
            );
            document.querySelector<HTMLElement>("#cancelTemplateBtn")?.click();
            document
              .querySelector<HTMLElement>("[data-testid=account-link]")
              ?.click();
          });

          await quietFor(page, 1000);
          expect(
            await page.evaluate(
              () => (window as Window & { clicked?: boolean }).clicked,
            ),
          ).toBe(true);
          expect(page.url()).toBe(weekUrl);
        },
      );

      // A `go` while the Back of a close is out (slowed): the dialog it opens
      // is another entry, and its close is a close of its own. Both Backs
      // land in turn, and nothing stays open.
      closing(
        "A go while the Back of a close is out leaves that dialog's close working, and nothing stays open",
        async ({ page, resolvedBaseURL }) => {
          const editor = page.locator("#templateModal");
          await editTemplate(page).click();
          await expect(editor).toBeVisible();
          await slowHistoryBack(page);

          await page.locator("#cancelTemplateBtn").click();
          await page.evaluate(() => {
            document
              .querySelector<HTMLElement>("[data-testid=account-link]")
              ?.click();
          });
          await expect(backToPlannerOf(page)).toBeVisible();
          await backToPlannerOf(page).click();

          await quietFor(page, 1500);
          await expect(editor).toBeHidden();
          await expect(backToPlannerOf(page)).toBeHidden();
          await onFirstEntry(page, new URL(resolvedBaseURL).origin);
        },
      );

      // Firefox 146 cancels a Back when the page pushes in the same task, and
      // no event comes (probe). Modelled: a Back that does nothing, then `go`.
      closing(
        "After a Back that did nothing and a push (as Firefox cancels one), the next close works",
        async ({ page }) => {
          await editTemplate(page).click();
          await backDoesNothingOnce(page);
          await page.locator("#cancelTemplateBtn").click();
          await page.evaluate(() => {
            document
              .querySelector<HTMLElement>("[data-testid=account-link]")
              ?.click();
          });
          await expect(backToPlannerOf(page)).toBeVisible();

          await backToPlannerOf(page).click();

          await expect(backToPlannerOf(page)).toBeHidden();
        },
      );

      // A Back that never moves the browser (a Back to another document that
      // she cancels, or one with no entry to go to): the guard opens after at
      // most a second, whatever event comes or does not come.
      closing(
        "A Back that never moves the browser holds the next close for at most a second",
        async ({ page }) => {
          const editor = page.locator("#templateModal");
          await editTemplate(page).click();
          await expect(editor).toBeVisible();
          await backDoesNothingOnce(page);
          await page.locator("#cancelTemplateBtn").click();
          await expect(editor).toBeVisible();

          await quietFor(page, 1200);
          await page.locator("#cancelTemplateBtn").click();

          await expect(editor).toBeHidden();
        },
      );

      // Rule 1 past the bound: a Back slower than the bound is still out when
      // the second Cancel comes, and a second Back would take her out of the
      // app. The browser has not moved off the entry, so the close replaces
      // it instead of going back again.
      closing(
        "A Cancel after the bound, while a slow Back is still out, keeps her in the app",
        async ({ page, resolvedBaseURL }) => {
          const editor = page.locator("#templateModal");
          await editTemplate(page).click();
          await expect(editor).toBeVisible();
          await slowHistoryBack(page, 1500);

          await page.locator("#cancelTemplateBtn").click();
          await quietFor(page, 1200);
          await page.locator("#cancelTemplateBtn").click();

          await expect(editor).toBeHidden();
          await quietFor(page, 1500);
          await onFirstEntry(page, new URL(resolvedBaseURL).origin);
        },
      );

      // A marked entry keeps its mark through a reload, and the entry before
      // it too. In Chromium the Back from it stays in the document.
      closing(
        "After a reload, two Cancels while the Back is on its way take one step back",
        async ({ page, resolvedBaseURL }) => {
          const editor = page.locator("#templateModal");
          await editTemplate(page).click();
          await expect(editor).toBeVisible();
          await page.reload();
          await expect(editor).toBeVisible();
          await slowHistoryBack(page);

          await page.locator("#cancelTemplateBtn").click();
          await page.locator("#cancelTemplateBtn").click();

          await expect(editor).toBeHidden();
          await quietFor(page, 1000);
          await onFirstEntry(page, new URL(resolvedBaseURL).origin);
        },
      );

      // The browser keeps 50 entries (Chromium) and drops the oldest. After
      // many pushes, the oldest kept entry can be one the app pushed, with no
      // entry before it: `history.back()` does nothing there, and no Back
      // starts. The pushes are made as the app makes them.
      closing(
        "Cancel on a pushed entry with nothing before it closes the editor",
        async ({ page }) => {
          closing.skip(
            api === "without",
            "without the API, history.back() does nothing there, as before the fix; R2-A covers this branch",
          );
          const editor = page.locator("#templateModal");
          await page.evaluate(() => {
            for (let i = 0; i < 60; i += 1) {
              window.history.pushState(
                { pushedByApp: true },
                "",
                i % 2 === 0 ? "#/template" : "#/",
              );
            }
            window.history.go(-(window.history.length - 1));
          });
          await expect(editor).toBeVisible();
          expect(await page.evaluate(() => window.navigation.canGoBack)).toBe(
            false,
          );

          await page.locator("#cancelTemplateBtn").click();

          await expect(editor).toBeHidden();
          expect(new URL(page.url()).hash).toBe("#/");
        },
      );
    },
  );
}
