import type { APIRequestContext, Page } from "@playwright/test";
import { PlacesBar } from "../ui/pages/places-bar";
import { configureTest, expect } from "../ui/fixtures/test";
import { AccountPage } from "../ui/pages/account-page";
import {
  allStoredItems,
  plannerKeys,
  profileWith,
} from "../ui/support/planner-keys";
import { nextSaveAnswer } from "../ui/support/save-signal";
import { addGroup } from "../ui/screenplay/tasks/group-tasks";
import { openCalendar } from "../ui/screenplay/tasks/place-tasks";
import { clearAllData } from "../ui/screenplay/tasks/data-reset-tasks";
import { plannerState } from "../ui/support/planner-state";
import { mintToken } from "../ui/support/session-token";
import { sessionBody } from "../ui/support/sign-in";
import { buildGroup } from "../ui/support/test-data";

/**
 * The sign-in screen — plan batch 6.3, test condition C9, owner decision of
 * 2026-11-15; and the three results of batch 7.5 (C2 to C6).
 *
 * Signed out, the visitor sees one screen and one button, whatever this
 * browser holds (batch 7.5: the signed-out planner is gone). State transition
 * testing, all transitions:
 *
 * | From                  | Event                  | To                          |
 * | --------------------- | ---------------------- | --------------------------- |
 * | signed out, empty     | the page opens         | the sign-in screen          |
 * | the sign-in screen    | she signs in           | her planner                 |
 * | her planner           | she signs out          | the sign-in screen          |
 * | signed out, has data  | the page opens         | the sign-in screen          |
 */

const SCREEN = "sign-in-screen";

const emptyBrowser = configureTest({ signedIn: false });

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
      await expect(
        page.getByRole("navigation", { name: "Places" }),
      ).toHaveCount(0);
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
      await expect(
        page.getByRole("navigation", { name: "Places" }),
      ).toBeVisible();
      await expect(page.locator("#syncIndicator")).toHaveText("");
    },
  );
});

const signedInEmpty = configureTest();

signedInEmpty.describe(
  "C9 Sign out returns to the screen — state transition testing",
  () => {
    signedInEmpty(
      "Sign out: the sign-in screen, because this browser holds nothing",
      async ({ page }) => {
        // Given she is signed in, with her planner on screen,
        await expect(
          page.getByRole("navigation", { name: "Places" }),
        ).toBeVisible();
        await expect(page.getByTestId(SCREEN)).toHaveCount(0);

        // When she signs out (and confirms),
        await page.goto("/#/account");
        await new AccountPage(page).signOut();

        // Then the page loads again and shows the sign-in screen.
        await expect(page.getByTestId(SCREEN)).toBeVisible();
        await expect(
          page.getByRole("navigation", { name: "Places" }),
        ).toHaveCount(0);
      },
    );
  },
);

const withLocalData = configureTest({
  signedIn: false,
  oldBrowser: plannerState({
    groups: [buildGroup({ name: "Monday Beginners" })],
  }),
});

withLocalData.describe(
  "C9 Signed out with data in this browser — state transition testing",
  () => {
    withLocalData(
      "The sign-in screen, and nothing of the old copy",
      async ({ page }) => {
        // Given this browser still holds a planner from before her move, and
        // she is signed out,
        // When the app opens,
        // Then it is the sign-in screen, and the old copy is not shown
        // (batch 7.5, C4: no editable planner without a session).
        await expect(page.getByTestId(SCREEN)).toBeVisible();
        await expect(page.getByText("Monday Beginners")).toHaveCount(0);
        await expect(
          page.getByRole("navigation", { name: "Places" }),
        ).toHaveCount(0);
      },
    );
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
 * Rule R1 of `startMode` opened it, because "the server could not answer"
 * counted like "no auth URL". Batch 7.5 removes the `fixme`: this test is the
 * confirmation test of the fix. It asserts only that no planner is offered;
 * the words of "cannot reach sign-in" are C3 below.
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
        await expect(
          page.getByRole("navigation", { name: "Places" }),
        ).toHaveCount(0);
        await expect(page.getByText("No groups yet")).toHaveCount(0);
      },
    );
  },
);

/** The session request, as a spec makes it answer. */
type SessionAnswer =
  | { kind: "session"; token: string }
  | { kind: "nobody" }
  | { kind: "status"; status: number }
  | { kind: "no answer" };

const SESSION_REQUEST = /\/(get-session|session)(\?|$)/;

/**
 * Answers every session request with `answer.current`, and counts them.
 * Registered after the fixture's own stub, so it wins (Playwright runs the
 * last matching route first).
 */
const answerSession = async (
  page: Page,
  answer: { current: SessionAnswer },
): Promise<{ count: () => number }> => {
  let count = 0;
  await page.route(SESSION_REQUEST, async (route) => {
    count += 1;
    const now = answer.current;
    switch (now.kind) {
      case "session":
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(sessionBody(now.token)),
        });
        return;
      case "nobody":
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: "null",
        });
        return;
      case "status":
        await route.fulfill({
          status: now.status,
          contentType: "application/json",
          body: JSON.stringify({ message: `status ${String(now.status)}` }),
        });
        return;
      case "no answer":
        await route.abort("failed");
        return;
    }
  });
  return { count: () => count };
};

const CANNOT_REACH =
  "We can't reach sign-in right now. Your planner is safe in your account.";

/** The "cannot reach sign-in" message, wherever it is. */
const cannotReach = (page: Page) =>
  page.getByRole("alert").filter({ hasText: CANNOT_REACH });

/**
 * C2 of batch 7.5. What the app shows for each answer to the session request.
 * One test per partition; the browser holds nothing.
 */
const partitions: {
  name: string;
  answer: (request: APIRequestContext) => Promise<SessionAnswer>;
  shows: "planner" | "sign-in" | "cannot reach";
}[] = [
  {
    name: "200 with a session",
    answer: async (request) => ({
      kind: "session",
      token: await mintToken(request),
    }),
    shows: "planner",
  },
  {
    name: "200 and null",
    answer: () => Promise.resolve({ kind: "nobody" }),
    shows: "sign-in",
  },
  {
    name: "401",
    answer: () => Promise.resolve({ kind: "status", status: 401 }),
    shows: "sign-in",
  },
  {
    name: "500",
    answer: () => Promise.resolve({ kind: "status", status: 500 }),
    shows: "cannot reach",
  },
  {
    name: "no answer",
    answer: () => Promise.resolve({ kind: "no answer" }),
    shows: "cannot reach",
  },
];

emptyBrowser.describe(
  "C2 The answer to the session request — equivalence partitioning",
  () => {
    for (const partition of partitions) {
      emptyBrowser(
        `${partition.name}: ${partition.shows}`,
        async ({ page, request }) => {
          // Given the sign-in server answers the session request this way,
          await answerSession(page, {
            current: await partition.answer(request),
          });

          // When the app opens,
          await page.reload();

          // Then it shows exactly one of the three results.
          const planner = page.getByRole("navigation", { name: "Places" });
          const screen = page.getByTestId(SCREEN);
          switch (partition.shows) {
            case "planner":
              await expect(planner).toBeVisible();
              await expect(screen).toHaveCount(0);
              await expect(cannotReach(page)).toHaveCount(0);
              return;
            case "sign-in":
              await expect(screen).toBeVisible();
              await expect(planner).toHaveCount(0);
              await expect(cannotReach(page)).toHaveCount(0);
              return;
            case "cannot reach":
              await expect(cannotReach(page)).toBeVisible();
              await expect(planner).toHaveCount(0);
              await expect(screen).toHaveCount(0);
              return;
          }
        },
      );
    }
  },
);

/**
 * C3 of batch 7.5. "Cannot reach sign-in" and Try again, 0-switch: every
 * transition out of the screen.
 */
emptyBrowser.describe(
  "C3 Cannot reach sign-in, and Try again — state transition testing",
  () => {
    emptyBrowser(
      "The screen says why, and that her planner is safe",
      async ({ page }) => {
        // Given a sign-in server that fails,
        await answerSession(page, {
          current: { kind: "status", status: 500 },
        });

        // When the app opens,
        await page.reload();

        // Then she reads why, and sees one way on.
        await expect(cannotReach(page)).toBeVisible();
        await expect(
          cannotReach(page).getByRole("button", { name: "Try again" }),
        ).toBeVisible();
      },
    );

    emptyBrowser(
      "Try again, and the server answers with her session: her planner opens",
      async ({ page, request }) => {
        const answer: { current: SessionAnswer } = {
          current: { kind: "status", status: 500 },
        };
        await answerSession(page, answer);
        await page.reload();
        await expect(cannotReach(page)).toBeVisible();

        // When the server is back and she presses Try again,
        answer.current = { kind: "session", token: await mintToken(request) };
        await page.getByRole("button", { name: "Try again" }).click();

        // Then her planner opens.
        await expect(
          page.getByRole("navigation", { name: "Places" }),
        ).toBeVisible();
        await expect(cannotReach(page)).toHaveCount(0);
      },
    );

    emptyBrowser(
      "Try again, and the server says nobody is signed in: the sign-in screen",
      async ({ page }) => {
        const answer: { current: SessionAnswer } = {
          current: { kind: "no answer" },
        };
        await answerSession(page, answer);
        await page.reload();
        await expect(cannotReach(page)).toBeVisible();

        answer.current = { kind: "nobody" };
        await page.getByRole("button", { name: "Try again" }).click();

        await expect(page.getByTestId(SCREEN)).toBeVisible();
        await expect(cannotReach(page)).toHaveCount(0);
      },
    );

    emptyBrowser(
      "Try again, and the server still fails: the same screen, asked again",
      async ({ page }) => {
        const answer: { current: SessionAnswer } = {
          current: { kind: "status", status: 500 },
        };
        const session = await answerSession(page, answer);
        await page.reload();
        await expect(cannotReach(page)).toBeVisible();
        const before = session.count();

        await page.getByRole("button", { name: "Try again" }).click();

        // The request went out again, and the answer is the same screen.
        await expect.poll(() => session.count()).toBeGreaterThan(before);
        await expect(cannotReach(page)).toBeVisible();
        await expect(
          page.getByRole("navigation", { name: "Places" }),
        ).toHaveCount(0);
      },
    );
  },
);

/**
 * C4 of batch 7.5. A failed session request, in a browser that still holds an
 * old planner: the old copy is not opened.
 */
withLocalData.describe(
  "C4 No planner without a session, with an old copy here — error guessing",
  () => {
    withLocalData(
      "A failed session request: cannot reach sign-in, and not the old copy",
      async ({ page }) => {
        await answerSession(page, {
          current: { kind: "status", status: 500 },
        });

        await page.reload();

        await expect(cannotReach(page)).toBeVisible();
        await expect(page.getByText("Monday Beginners")).toHaveCount(0);
        await expect(
          page.getByRole("navigation", { name: "Places" }),
        ).toHaveCount(0);
      },
    );
  },
);

/**
 * C5 of batch 7.5. An old copy in a browser is **not read and not deleted**
 * (the design, "The signed-out planner goes"). The browser holds what an old
 * browser can hold: the three planner keys, the backup date, a copy made
 * before an import, and a copy of a value that could not be read. She signs
 * in, works, clears her planner and signs out. Every key is still there, byte
 * for byte, and nothing was added.
 */
const OLD_COPY: Record<string, string> = {
  groupLessonPlannerData: JSON.stringify([
    buildGroup({ name: "Old Copy Group" }),
  ]),
  groupLessonPlannerSettings: JSON.stringify({ defaultCurrency: "EUR" }),
  paymentTemplate: "Old template {{month}} {{lessons}} {{total}}",
  groupLessonPlannerLastBackup: "2026-01-02T03:04:05.000Z",
  "groupLessonPlannerData.pre-import.1": "[]",
  "groupLessonPlannerSettings.corrupt.backup": "{not json",
};

const oldBrowserSignedIn = configureTest({
  serverState: { groups: [buildGroup({ name: "Account Group" })] },
  storageOverride: profileWith("http://localhost:4173", OLD_COPY),
});

oldBrowserSignedIn.describe(
  "C5 An old copy is not read and not deleted — error guessing",
  () => {
    oldBrowserSignedIn(
      "Signed in, an edit, Clear All and sign out leave every old key as it was",
      async ({ page, actor }) => {
        // Given an old browser, and her planner in her account, open,
        await new PlacesBar(page).openGroups();
        await expect(page.getByTestId("group-card-name")).toHaveText([
          "Account Group",
        ]);
        await expect(page.getByText("Old Copy Group")).toHaveCount(0);

        // When she adds a group and it is saved,
        let saved = nextSaveAnswer(page);
        await actor.attemptsTo(
          addGroup({ name: "New Group", price: 10, currency: "PLN" }),
        );
        expect((await saved).status()).toBe(200);
        await actor.attemptsTo(openCalendar());

        // clears all data, and it is saved,
        saved = nextSaveAnswer(page);
        await actor.attemptsTo(clearAllData());
        expect((await saved).status()).toBe(200);

        // and signs out,
        await page.goto("/#/account");
        await new AccountPage(page).signOut();
        await expect(page.getByTestId(SCREEN)).toBeVisible();

        // Then the browser holds exactly the old planner keys, no more and no
        // fewer, each unchanged byte for byte. (The sign-in library keeps a
        // key of its own here, which is not the planner's.)
        expect(await plannerKeys(page)).toEqual(Object.keys(OLD_COPY).sort());
        const stored = await allStoredItems(page);
        for (const [key, value] of Object.entries(OLD_COPY)) {
          expect({ key, value: stored[key] }).toEqual({ key, value });
        }
      },
    );
  },
);

/**
 * C6 of batch 7.5. Once her planner is open, a later session check does not
 * take it away (the latch of batch 6.2). The library checks the session again
 * when the page becomes visible. Here that check answers "nobody is signed
 * in", the answer a browser gets that has lost its session cookie (issue
 * #147). Without the latch the page would turn into the sign-in screen and
 * drop what is on it. (A `500` would not test the latch: the library keeps the
 * session on a failed check, so the decision would stay "planner" anyway.)
 */
signedInEmpty.describe(
  "C6 An open planner stays open when a later session check ends the session — state transition testing",
  () => {
    signedInEmpty(
      "A later check says nobody is signed in: the planner stays",
      async ({ page }) => {
        // Given her planner is open,
        await expect(
          page.getByRole("navigation", { name: "Places" }),
        ).toBeVisible();

        // When the session is checked again, and the answer is "nobody",
        await answerSession(page, { current: { kind: "nobody" } });
        // The library asks again on `visibilitychange`, but not within 5
        // seconds of its last request, and Neon's client answers from its
        // cache until the token is about to expire. The browser's clock is
        // pinned, and the minted token expires 15 minutes after it was made,
        // in real time. So the clock moves past that first.
        await page.clock.setFixedTime(new Date(Date.now() + 60 * 60 * 1000));
        const answered = page.waitForResponse(SESSION_REQUEST);
        await page.evaluate(() => {
          document.dispatchEvent(new Event("visibilitychange"));
        });
        await answered;
        // Then her planner is still there, and no other screen replaced it.
        // (Until batch 10.2 the account button went with the session. It stays
        // now, because the backup is behind it: `account-page.spec.ts`.)
        await expect(page.getByTestId("account-link")).toBeVisible();
        await expect(
          page.getByRole("navigation", { name: "Places" }),
        ).toBeVisible();
        await expect(page.getByTestId(SCREEN)).toHaveCount(0);
        await expect(cannotReach(page)).toHaveCount(0);

        // And the session has really ended: her next edit cannot be saved, and
        // the planner says what to do. All of the above was so before it, too.
        await page.goto("/#/account");
        const account = new AccountPage(page);
        await account.textInput.fill("Typed after the end");
        await account.saveTextButton.click();
        await expect(page.getByText("Sign in to save.")).toBeVisible();
        await expect(page.getByTestId(SCREEN)).toHaveCount(0);
      },
    );
  },
);
