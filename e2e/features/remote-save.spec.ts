import type { Dialog, Page, Request } from "@playwright/test";
import { CLOSED } from "../../shared/planner/messages.ts";
import { PlacesBar } from "../ui/pages/places-bar";
import { configureTest, expect } from "../ui/fixtures/test";
import { BrowseTheWeb } from "../ui/screenplay/abilities/browse-the-web";
import { plannerState } from "../ui/support/planner-state";
import {
  openServer,
  putServerDocument,
  readServer,
} from "../ui/support/server-state";
import { nextSaveAnswer } from "../ui/support/save-signal";
import { buildGroup } from "../ui/support/test-data";
import {
  addGroup,
  deleteGroup,
  editGroupInfo,
  openGroup,
} from "../ui/screenplay/tasks/group-tasks";
import { openCalendar } from "../ui/screenplay/tasks/place-tasks";
import {
  backToPlanner,
  openAccount,
  saveMessageText,
} from "../ui/screenplay/tasks/account-tasks";
import { clearAllData } from "../ui/screenplay/tasks/data-reset-tasks";

/**
 * Remote mode saves to her account — plan batch 6.2, test conditions C5, C6
 * and C7, and review focus items 1, 2, 3 and 5.
 *
 * Risk R4 is high: "a refused or broken write is not reported, so an edit is
 * lost". Every spec here ends by reading the **server**, through the API, so a
 * "Saved" on screen that the server does not back fails the spec.
 *
 * Waits key on signals (testing.md §2.5): the indicator's text, a request the
 * page sends, or the server's copy — never on elapsed time.
 */

const PLANNER_KEYS = [
  "groupLessonPlannerData",
  "groupLessonPlannerSettings",
  "paymentTemplate",
  "groupLessonPlannerLastBackup",
];

/** Every key in this origin's `localStorage` that belongs to the planner. */
const plannerKeys = (page: Page, prefix: string): Promise<string[]> =>
  page.evaluate(
    ({ names, prefix }) =>
      Object.keys(window.localStorage).filter((key) =>
        names.some((name) => key.startsWith(`${prefix}${name}`)),
      ),
    { names: PLANNER_KEYS, prefix },
  );

/**
 * A save of the planner since batch 8.6b: the changed items
 * (`POST /api/planner/changes`) or a replacement (`PUT /api/planner`).
 */
const isPlannerSave = (request: Request) => {
  const { pathname } = new URL(request.url());
  return (
    (request.method() === "POST" && pathname === "/api/planner/changes") ||
    (request.method() === "PUT" && pathname === "/api/planner")
  );
};

/** The routes of a save, for `page.route` (not `open`, not the delete). */
const SAVE_ROUTES = (url: URL) =>
  url.pathname === "/api/planner/changes" || url.pathname === "/api/planner";

const indicator = (page: Page) => page.locator("#syncIndicator");

const SAVED = /^Saved \d\d:\d\d$/;
const RETRYING = "Not saved — retrying";

type RenderedState = { shown: boolean; indicator: string };

/**
 * Records every state the page renders from now on: whether the new
 * group is on screen, and what the indicator says. A `MutationObserver` runs after each
 * change of the page, so a state that lasts for one render is recorded too. A
 * check from the spec would see only the states its own timing happens to hit.
 */
const recordRenderedStates = (page: Page, group: string): Promise<void> =>
  page.evaluate((name) => {
    const states: RenderedState[] = [];
    (window as unknown as { renderedStates: RenderedState[] }).renderedStates =
      states;
    const record = () => {
      states.push({
        // On its own page or in the list. The form holds it as a value, which
        // is not text, so what she only types does not count.
        shown: document.body.textContent.includes(name),
        indicator: document.getElementById("syncIndicator")?.textContent ?? "",
      });
    };
    new MutationObserver(record).observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
    });
    record();
  }, group);

const renderedStates = (page: Page): Promise<RenderedState[]> =>
  page.evaluate(
    () =>
      (window as unknown as { renderedStates: RenderedState[] }).renderedStates,
  );

const oneGroupOnServer = () =>
  plannerState({
    groups: [
      buildGroup({ name: "Monday Beginners", price: 300, currency: "UAH" }),
    ],
    defaultCurrency: "UAH",
  });

const signedIn = configureTest({
  serverState: oneGroupOnServer(),
});

signedIn.describe(
  "C5 Remote mode never writes localStorage — checklist",
  () => {
    signedIn(
      "An add, an edit, a template save and Clear All leave no planner key",
      async ({ actor, page, request, sessionToken, storagePrefix }) => {
        if (sessionToken === null) throw new Error("signed in without a token");
        const server = () => readServer(request, sessionToken);
        await expect(indicator(page)).toHaveText(SAVED);

        // Checklist item 1 — when she adds a group,
        await actor.attemptsTo(
          addGroup({ name: "Friday Juniors", price: 250, currency: "UAH" }),
          openCalendar(),
        );
        // then the server holds it, and this browser holds no planner key.
        await expect
          .poll(async () =>
            ((await server()).data?.body as { name: string }[]).map(
              (group) => group.name,
            ),
          )
          .toEqual(["Monday Beginners", "Friday Juniors"]);
        await expect(indicator(page)).toHaveText(SAVED);
        expect(await plannerKeys(page, storagePrefix)).toEqual([]);

        // Checklist item 2 — when she edits a price,
        await actor.attemptsTo(
          openGroup("Monday Beginners"),
          editGroupInfo({
            name: "Monday Beginners",
            price: 320,
            currency: "UAH",
          }),
          openCalendar(),
        );
        await expect
          .poll(
            async () =>
              ((await server()).data?.body as { price: number }[])[0]?.price,
          )
          .toBe(320);
        expect(await plannerKeys(page, storagePrefix)).toEqual([]);

        // Checklist item 3 — when she saves the template,
        await actor.attemptsTo(
          openAccount(),
          saveMessageText("Lessons in {{month}}: {{count}}"),
        );
        await expect
          .poll(async () => (await server()).template?.body)
          .toBe("Lessons in {{month}}: {{count}}");
        expect(await plannerKeys(page, storagePrefix)).toEqual([]);

        // Checklist item 4 — when she clears all data,
        await actor.attemptsTo(backToPlanner(), clearAllData());
        await expect
          .poll(async () => (await server()).data?.body ?? [])
          .toEqual([]);
        await expect
          .poll(async () => (await server()).template?.body)
          .toBeNull();
        await expect(indicator(page)).toHaveText(SAVED);

        // then, after all four, still no planner key.
        expect(await plannerKeys(page, storagePrefix)).toEqual([]);
      },
    );

    signedIn(
      "Saving… shows while the server has not answered, and Saved only after",
      async ({ actor, page }) => {
        // Given the server holds its answer to the next save,
        let release: () => void = () => undefined;
        const held = new Promise<void>((resolve) => {
          release = resolve;
        });
        let arrived: () => void = () => undefined;
        const requestOut = new Promise<void>((resolve) => {
          arrived = resolve;
        });
        await page.route(SAVE_ROUTES, async (route) => {
          arrived();
          await held;
          await route.continue();
        });

        // When she adds a group,
        await actor.attemptsTo(
          addGroup({ name: "Friday Juniors", price: 250, currency: "UAH" }),
          openCalendar(),
        );

        // Then the indicator says it is saving, not saved — during the
        // debounce, and still once the request has left and is unanswered.
        await expect(indicator(page)).toHaveText("Saving…");
        await requestOut;
        await expect(indicator(page)).toHaveText("Saving…");

        // and says Saved only once the server has answered.
        release();
        await expect(indicator(page)).toHaveText(SAVED);
      },
    );

    signedIn(
      "From the moment her edit is on screen, the indicator does not say Saved",
      async ({ actor, page }) => {
        // DEF-043, confirmation testing (batch 8.6b): this test was a
        // `fixme` until the store worked out "unsaved" during the render.
        await expect(indicator(page)).toHaveText(SAVED);
        // Given the next save never gets an answer, so "Saved" cannot be true
        // once her edit is on screen,
        await page.route(SAVE_ROUTES, () => undefined);
        // and every state the page renders from now on is recorded,
        await recordRenderedStates(page, "Friday Juniors");

        // When she adds a group,
        await actor.attemptsTo(
          addGroup({ name: "Friday Juniors", price: 250, currency: "UAH" }),
          openCalendar(),
        );
        await expect(indicator(page)).toHaveText("Saving…");

        // Then no state of the page showed the new group beside "Saved".
        const states = await renderedStates(page);
        expect(states.some((state) => state.shown)).toBe(true);
        expect(
          states.filter((state) => state.shown && SAVED.test(state.indicator)),
        ).toEqual([]);
      },
    );
  },
);

signedIn.describe(
  "C6 Offline keeps the edit (RP-09 AC 19) — state transition",
  () => {
    signedIn(
      "Offline: Not saved — retrying, no advance; back online: Saved",
      async ({ actor, context, page, request, sessionToken }) => {
        if (sessionToken === null) throw new Error("signed in without a token");
        await expect(indicator(page)).toHaveText(SAVED);

        // Given she goes offline,
        await context.setOffline(true);
        let failedPuts = 0;
        page.on("requestfailed", (failed) => {
          if (isPlannerSave(failed)) failedPuts += 1;
        });

        // When she adds a group,
        await actor.attemptsTo(
          addGroup({ name: "Friday Juniors", price: 250, currency: "UAH" }),
          openCalendar(),
        );

        // Then the indicator says the change is not saved,
        await expect(indicator(page)).toHaveText(RETRYING);
        // and after a retry has failed too, it still has not advanced,
        await expect.poll(() => failedPuts).toBeGreaterThanOrEqual(2);
        await expect(indicator(page)).toHaveText(RETRYING);
        // and the edit is still on screen.
        await new PlacesBar(page).openGroups();
        await expect(page.getByTestId("group-card-name")).toHaveText([
          "Friday Juniors",
          "Monday Beginners",
        ]);

        // When the network returns, Then the save goes through,
        await context.setOffline(false);
        await expect(indicator(page)).toHaveText(SAVED);
        // and the server holds it.
        const documents = await readServer(request, sessionToken);
        expect(
          (documents.data?.body as { name: string }[]).map(
            (group) => group.name,
          ),
        ).toEqual(["Monday Beginners", "Friday Juniors"]);
      },
    );
  },
);

signedIn.describe(
  "C7 Review focus 1 — the token expires — error guessing",
  () => {
    signedIn(
      "A 401 gets one fresh token and one retry, and the save goes through",
      async ({ actor, page, request, sessionToken }) => {
        if (sessionToken === null) throw new Error("signed in without a token");
        await expect(indicator(page)).toHaveText(SAVED);

        // Given the server refuses the next save's token once, as it does when
        // a 15-minute token has expired,
        let refusals = 1;
        // What the page asks for, in order: a document save, or a session read.
        const sent: string[] = [];
        await page.route(SAVE_ROUTES, async (route) => {
          if (refusals > 0) {
            refusals -= 1;
            await route.fulfill({
              status: 401,
              contentType: "application/json",
              body: JSON.stringify({ error: "invalid token" }),
            });
            return;
          }
          await route.continue();
        });
        page.on("request", (request) => {
          if (isPlannerSave(request)) sent.push("PUT");
          if (/\/get-session$/.test(new URL(request.url()).pathname)) {
            sent.push("get-session");
          }
        });

        // When she adds a group,
        await actor.attemptsTo(
          addGroup({ name: "Friday Juniors", price: 250, currency: "UAH" }),
          openCalendar(),
        );

        // Then the app asks the auth server for a fresh token, retries once,
        // and the save goes through without asking her anything.
        //
        // The retry itself is the wait. The indicator alone is not (DEF-040):
        // it read "Saved" before the edit, and it still does for one render
        // after it.
        await expect.poll(() => sent).toEqual(["PUT", "get-session", "PUT"]);
        await expect(indicator(page)).toHaveText(SAVED);
        expect(sent).toEqual(["PUT", "get-session", "PUT"]);
        await expect(page.getByText("Sign in to save")).toHaveCount(0);
        const documents = await readServer(request, sessionToken);
        expect(documents.data?.body as unknown[]).toHaveLength(2);
      },
    );

    signedIn(
      "Review focus 5: refused again → Sign in to save, the edit stays, and it saves once the session is back",
      async ({ actor, page, request, sessionToken }) => {
        if (sessionToken === null) throw new Error("signed in without a token");
        await expect(indicator(page)).toHaveText(SAVED);

        // Given the session has ended elsewhere, so every token is refused,
        let refusing = true;
        let refusedPuts = 0;
        await page.route(SAVE_ROUTES, async (route) => {
          if (!refusing) {
            await route.continue();
            return;
          }
          refusedPuts += 1;
          await route.fulfill({
            status: 401,
            contentType: "application/json",
            body: JSON.stringify({ error: "invalid token" }),
          });
        });

        // When she adds a group,
        await actor.attemptsTo(
          addGroup({ name: "Friday Juniors", price: 250, currency: "UAH" }),
          openCalendar(),
        );

        // Then she is asked to sign in, the change is marked not saved, and the
        // edit stays on screen. One fresh token and one retry, not a loop: the
        // prompt can only appear once the second refusal has ended the attempt.
        await expect(page.getByText("Sign in to save")).toBeVisible();
        await expect(indicator(page)).toHaveText(RETRYING);
        expect(refusedPuts).toBeGreaterThanOrEqual(2);
        await new PlacesBar(page).openGroups();
        await expect(page.getByTestId("group-card-name")).toHaveText([
          "Friday Juniors",
          "Monday Beginners",
        ]);

        // When the session is good again (she signed in in another tab),
        refusing = false;

        // Then the next retry saves, and the prompt goes away.
        await expect(indicator(page)).toHaveText(SAVED);
        await expect(page.getByText("Sign in to save")).toHaveCount(0);
        const documents = await readServer(request, sessionToken);
        expect(documents.data?.body as unknown[]).toHaveLength(2);
      },
    );
  },
);

signedIn.describe("C7 Review focus 2 — two devices — error guessing", () => {
  /**
   * Another device saves the account's groups, changed by `change`. Since
   * batch 8.6b a save sends the changed items, each on its own version, so
   * two devices that change different items do not conflict; the same item
   * does.
   */
  const otherDeviceSaves = async (
    request: Parameters<typeof readServer>[0],
    token: string,
    change: (groups: ReturnType<typeof buildGroup>[]) => unknown[],
  ) => {
    const before = await readServer(request, token);
    if (before.data === null) throw new Error("the account has no groups");
    await putServerDocument(
      request,
      token,
      "data",
      change(before.data.body as ReturnType<typeof buildGroup>[]),
    );
  };

  signedIn(
    "Another device added a group: both are kept, and this screen loads it",
    async ({ actor, page, request, sessionToken }) => {
      if (sessionToken === null) throw new Error("signed in without a token");
      await expect(indicator(page)).toHaveText(SAVED);

      // Given another device added a group after this one loaded,
      await otherDeviceSaves(request, sessionToken, (groups) => [
        ...groups,
        buildGroup({ name: "Added Elsewhere", dates: [] }),
      ]);

      // When she adds a group here,
      await actor.attemptsTo(
        addGroup({ name: "Friday Juniors", price: 250, currency: "UAH" }),
        openCalendar(),
      );

      // Then both are saved, no dialog asks her anything, and the screen
      // loads the planner again (the revision rose by more than her save).
      await new PlacesBar(page).openGroups();
      await expect(page.getByTestId("group-card-name")).toHaveText([
        "Added Elsewhere",
        "Friday Juniors",
        "Monday Beginners",
      ]);
      await expect(indicator(page)).toHaveText(SAVED);
      await expect(
        page.getByRole("dialog", { name: "Changed on another device" }),
      ).toHaveCount(0);
      const after = await readServer(request, sessionToken);
      // Her group stays first. The two new ones both took the next place,
      // each on its own device, so their order is the order of their ids.
      const names = (after.data?.body as { name: string }[]).map(
        (group) => group.name,
      );
      expect(names[0]).toBe("Monday Beginners");
      expect([...names].sort()).toEqual([
        "Added Elsewhere",
        "Friday Juniors",
        "Monday Beginners",
      ]);
    },
  );

  signedIn(
    "Both devices changed the same group: a dialog names it; Keep this screen saves hers",
    async ({ actor, page, request, sessionToken }) => {
      if (sessionToken === null) throw new Error("signed in without a token");
      await expect(indicator(page)).toHaveText(SAVED);

      // Given another device changed the price of her group,
      await otherDeviceSaves(request, sessionToken, (groups) =>
        groups.map((group) => ({ ...group, price: 410 })),
      );

      // When she changes the same group here,
      await actor.attemptsTo(
        openGroup("Monday Beginners"),
        editGroupInfo({
          name: "Monday Beginners",
          price: 320,
          currency: "UAH",
        }),
        openCalendar(),
      );

      // Then a dialog names the group, and nothing is overwritten yet.
      const dialog = page.getByRole("dialog", {
        name: "Changed on another device",
      });
      await expect(dialog).toBeVisible();
      await expect(indicator(page)).toHaveText("Changed on another device");
      await expect(dialog).toContainText(
        "The group “Monday Beginners” was changed on another device.",
      );
      const during = await readServer(request, sessionToken);
      expect((during.data?.body as { price: number }[])[0]?.price).toBe(410);

      // When she keeps this screen,
      await dialog.getByRole("button", { name: "Keep this screen" }).click();

      // Then her version is saved over the other one, knowingly.
      await expect(indicator(page)).toHaveText(SAVED);
      await expect
        .poll(
          async () =>
            (
              (await readServer(request, sessionToken)).data?.body as {
                price: number;
              }[]
            )[0]?.price,
        )
        .toBe(320);
    },
  );

  // Final review of 8.6b, finding 1. The group dialog keeps the picture it
  // was opened with. A load while it is open would show the other device's
  // price, and her Save would then write the old price over it on the new
  // version, with no question. The load comes from the tab being shown again
  // after more than 60 s, hidden and shown here by hand, with the page's clock
  // moved on.
  signedIn(
    "A form opened before another device's save asks before its Save writes over it",
    async ({ actor, page, request, sessionToken }) => {
      if (sessionToken === null) throw new Error("signed in without a token");
      await expect(indicator(page)).toHaveText(SAVED);

      // Given she opened the form of her group and left the tab, (The page of
      // the group holds no copy: a load is drawn there, `places.spec.ts` C12.)
      const { groupPage } = actor.abilityTo(BrowseTheWeb);
      await actor.attemptsTo(openGroup("Monday Beginners"));
      await groupPage.enterEditMode();
      await page.evaluate(() => {
        const state = window as unknown as { shownState: string };
        state.shownState = "hidden";
        Object.defineProperty(document, "visibilityState", {
          configurable: true,
          get: () => state.shownState,
        });
        document.dispatchEvent(new Event("visibilitychange"));
      });
      // and another device changed the price of the group,
      await otherDeviceSaves(request, sessionToken, (groups) =>
        groups.map((group) => ({ ...group, price: 410 })),
      );
      // when she comes back after more than a minute
      await page.evaluate(() => {
        const now = Date.now.bind(Date);
        Date.now = () => now() + 61_000;
        (window as unknown as { shownState: string }).shownState = "visible";
        document.dispatchEvent(new Event("visibilitychange"));
      });
      // and renames the group in the same form,
      await groupPage.groupNameInput.fill("Renamed Here");
      await groupPage.saveGroup();

      // then a dialog asks her, and the other device's price is still saved.
      await expect(
        page.getByRole("dialog", { name: "Changed on another device" }),
      ).toBeVisible();
      const during = await readServer(request, sessionToken);
      expect((during.data?.body as { price: number }[])[0]?.price).toBe(410);
    },
  );

  signedIn(
    "Use the saved version shows the other device's value and saves nothing over it",
    async ({ actor, page, request, sessionToken }) => {
      if (sessionToken === null) throw new Error("signed in without a token");
      await expect(indicator(page)).toHaveText(SAVED);
      await otherDeviceSaves(request, sessionToken, (groups) =>
        groups.map((group) => ({ ...group, name: "Renamed Elsewhere" })),
      );

      await actor.attemptsTo(
        openGroup("Monday Beginners"),
        editGroupInfo({ name: "Renamed Here", price: 300, currency: "UAH" }),
        openCalendar(),
      );
      const dialog = page.getByRole("dialog", {
        name: "Changed on another device",
      });

      // When she uses the saved version,
      await dialog
        .getByRole("button", { name: "Use the saved version" })
        .click();

      // Then the screen shows the account's group,
      await new PlacesBar(page).openGroups();
      await expect(page.getByTestId("group-card-name")).toHaveText([
        "Renamed Elsewhere",
      ]);
      await expect(indicator(page)).toHaveText(SAVED);
      // and the server still holds the other device's version.
      const after = await readServer(request, sessionToken);
      expect(
        (after.data?.body as { name: string }[]).map((group) => group.name),
      ).toEqual(["Renamed Elsewhere"]);
    },
  );

  signedIn(
    "She deletes a group whose lessons another device changed: the fifth conflict, and Use the saved version keeps it",
    async ({ actor, page, request, sessionToken }) => {
      if (sessionToken === null) throw new Error("signed in without a token");
      await expect(indicator(page)).toHaveText(SAVED);

      // Given another device added a lesson to her group (the owner's
      // decision of 2026-12-19: a delete over it is a conflict),
      await otherDeviceSaves(request, sessionToken, (groups) =>
        groups.map((group) => ({
          ...group,
          dates: [...group.dates, "2026-06-30"],
          monthlyOverrides: {
            ...group.monthlyOverrides,
            "2026-06": {
              price: group.price,
              dates: [
                ...(group.monthlyOverrides["2026-06"]?.dates ?? []),
                "2026-06-30",
              ],
            },
          },
        })),
      );

      // When she deletes the group here,
      page.once("dialog", (confirm) => {
        void confirm.accept();
      });
      await actor.attemptsTo(openGroup("Monday Beginners"), deleteGroup());

      // Then the dialog says that its lessons changed elsewhere,
      const dialog = page.getByRole("dialog", {
        name: "Changed on another device",
      });
      await expect(dialog).toContainText(
        "You deleted the group “Monday Beginners”, but another device added or changed its lessons.",
      );

      // and Use the saved version brings the group back, with its lessons.
      await dialog
        .getByRole("button", { name: "Use the saved version" })
        .click();
      await new PlacesBar(page).openGroups();
      await expect(page.getByTestId("group-card-name")).toHaveText([
        "Monday Beginners",
      ]);
      await expect(indicator(page)).toHaveText(SAVED);
      const after = await readServer(request, sessionToken);
      expect((after.data?.body as { dates: string[] }[])[0]?.dates).toContain(
        "2026-06-30",
      );
    },
  );
});

signedIn.describe(
  "C7 Review focus 3 — the tab closes before a save — error guessing",
  () => {
    /** Closes the page the way a person closes the tab, and reports any dialog. */
    const closeTab = async (page: Page): Promise<Dialog | null> => {
      let seen: Dialog | null = null;
      page.on("dialog", (dialog) => {
        seen = dialog;
        void dialog.accept();
      });
      const closed = page.waitForEvent("close");
      await page.close({ runBeforeUnload: true });
      await closed;
      return seen;
    };

    signedIn(
      "While a save is unanswered, closing the tab warns",
      async ({ actor, page }) => {
        await expect(indicator(page)).toHaveText(SAVED);
        // Given the next save never gets an answer,
        await page.route(SAVE_ROUTES, () => undefined);

        // When she adds a group and closes the tab,
        await actor.attemptsTo(
          addGroup({ name: "Friday Juniors", price: 250, currency: "UAH" }),
          openCalendar(),
        );
        const dialog = await closeTab(page);

        // Then the browser warns her.
        expect(dialog?.type()).toBe("beforeunload");
      },
    );

    signedIn(
      "While retrying, closing the tab warns",
      async ({ actor, page }) => {
        await expect(indicator(page)).toHaveText(SAVED);
        await page.route(SAVE_ROUTES, (route) => route.abort());

        await actor.attemptsTo(
          addGroup({ name: "Friday Juniors", price: 250, currency: "UAH" }),
          openCalendar(),
        );
        await expect(indicator(page)).toHaveText(RETRYING);
        const dialog = await closeTab(page);

        expect(dialog?.type()).toBe("beforeunload");
      },
    );

    signedIn(
      "Once everything is saved, closing the tab does not warn",
      async ({ actor, page }) => {
        // The answer to this save, asked for before the edit: the indicator
        // read "Saved" before the edit too, so its text alone is not a wait
        // (DEF-040).
        const answer = nextSaveAnswer(page);
        await actor.attemptsTo(
          addGroup({ name: "Friday Juniors", price: 250, currency: "UAH" }),
          openCalendar(),
        );
        expect((await answer).status()).toBe(200);
        await expect(indicator(page)).toHaveText(SAVED);
        // The click above gave the page a user activation, so a warning would
        // be shown if the guard were on.
        const dialog = await closeTab(page);

        expect(dialog).toBeNull();
      },
    );
  },
);

const datedGroupOnServer = configureTest({
  serverState: plannerState({
    groups: [
      buildGroup({
        name: "Monday Beginners",
        price: 300,
        currency: "UAH",
        dates: ["2026-06-01", "2026-06-08", "2026-06-15"],
      }),
    ],
    defaultCurrency: "UAH",
  }),
});

datedGroupOnServer.describe(
  "C19 What an edit leaves alone, on the server — checklist",
  () => {
    // Final review of 8.6b, finding 11: `readServer` shows the server through
    // the screen adapter, so it cannot see a lesson that lost its id. This
    // reads the raw items.
    datedGroupOnServer(
      "A price edit keeps the id of every lesson",
      async ({ actor, page, request, sessionToken }) => {
        if (sessionToken === null) throw new Error("signed in without a token");
        await expect(indicator(page)).toHaveText(SAVED);
        const lessonIds = async () =>
          (await openServer(request, sessionToken)).lessons
            .map((lesson) => lesson.value.id)
            .sort();
        const before = await lessonIds();
        expect(before).toHaveLength(3);

        await actor.attemptsTo(
          openGroup("Monday Beginners"),
          editGroupInfo({
            name: "Monday Beginners",
            price: 320,
            currency: "UAH",
          }),
          openCalendar(),
        );
        await expect
          .poll(
            async () =>
              (await openServer(request, sessionToken)).groups[0]?.value
                .priceMinor,
          )
          .toBe(32000);

        expect(await lessonIds()).toEqual(before);
      },
    );
  },
);

signedIn.describe(
  "C23 A closed planner while she edits — equivalence partitioning",
  () => {
    // Final review of 8.6b, finding 8: the way back locks the planner, and
    // every save answers `503` until it is open again.
    signedIn(
      "A save that meets a closed planner says so, and asks her to stop editing",
      async ({ actor, page, sessionToken }) => {
        if (sessionToken === null) throw new Error("signed in without a token");
        await expect(indicator(page)).toHaveText(SAVED);
        await page.route("**/api/planner/changes", (route) =>
          route.fulfill({
            status: 503,
            contentType: "application/json",
            body: JSON.stringify({ error: CLOSED }),
          }),
        );

        await actor.attemptsTo(
          addGroup({ name: "Friday Juniors", price: 250, currency: "UAH" }),
          openCalendar(),
        );

        const alert = page.getByRole("alert");
        await expect(alert).toContainText(
          "Your planner is closed for a few minutes",
        );
        await expect(alert).toContainText("Do not make more changes");
        await expect(indicator(page)).toHaveText(RETRYING);
      },
    );
  },
);
