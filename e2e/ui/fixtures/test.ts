import { test as base, expect } from "@playwright/test";
import type { BrowserContext, BrowserContextOptions } from "@playwright/test";
import {
  plannerState as normalizePlannerState,
  type PlannerState,
  type PlannerStateInput,
} from "../support/planner-state";
import { stubSession } from "../support/sign-in";
import { mintToken } from "../support/session-token";
import { openServer, seedServer } from "../support/server-state";
import { buildStorageState } from "../support/storage-state";
import { seedFaker, seedFromTitle } from "../support/test-data";
import { stubClipboard, type ClipboardMode } from "../support/clipboard";
import { FIXED_NOW } from "../support/clock";
import { APP_BASE_PATH, APP_STORAGE_PREFIX } from "../support/environment";
import { Actor } from "../screenplay/actor";
import { BrowseTheWeb } from "../screenplay/abilities/browse-the-web";

/**
 * Where a spec starts, unless it says otherwise (plan batch 7.6): **signed
 * in**, with an **empty account**, in a **clean browser**, at `FIXED_NOW`, in
 * UTC. A spec that needs another start says so through `configureTest`.
 */
export type TestOptions = {
  /**
   * A planner left in `localStorage` by a version of the app that kept it
   * there, or `null` for a clean browser. The app reads none of it, so a spec
   * seeds it only to prove that.
   */
  oldBrowser: PlannerState | null;
  clipboard: ClipboardMode;
  /** The instant the browser runs at. Override per spec to test a boundary. */
  now: Date;
  /**
   * Storage state to use verbatim instead of building it from `oldBrowser`,
   * for shapes `oldBrowser` cannot express: a copy the planner made, or a key
   * holding text that is not JSON.
   */
  storageOverride: BrowserContextOptions["storageState"] | undefined;
  /** Path the app is served under; set by the project. */
  basePath: string;
  /** Prefix on the three storage keys; set by the project. */
  storagePrefix: string;
  /**
   * Start the spec already signed in. **The default is `true`** (plan batch
   * 7.6); a spec of the signed-out screen says `false`.
   *
   * The session is stubbed at the network boundary rather than obtained — see
   * `../support/sign-in.ts` for why there is nothing left to sign in to, and
   * what a stub does and does not prove. Doing it through the UI instead would
   * make every signed-in spec depend on the sign-in button working, which is
   * one spec's job and not all of theirs.
   */
  signedIn: boolean;
  /**
   * What the account holds on the server before the page opens — plan batch
   * 6.2. Used only when `signedIn` is true, and seeded **through the API**
   * with the spec's own token (`../support/server-state.ts`). `null` is an
   * empty account.
   */
  serverState: PlannerState | null;
  /**
   * The account's time zone (plan batch 8.7). Given, the account is opened
   * with it before the page loads, so it can differ from the browser's
   * `timezoneId`. `null` leaves the first `open` to the page, which sends the
   * browser's zone.
   */
  accountTimeZone: string | null;
};

type Fixtures = {
  actor: Actor;
  context: BrowserContext;
  resolvedBaseURL: string;
  /**
   * The signed-in session's JWT, minted by the local server with a unique
   * `sub` per test (testing.md §2.9), or `null` signed out. A spec uses it to
   * read the server, or to save as "another device" would.
   */
  sessionToken: string | null;
};

export const test = base.extend<TestOptions & Fixtures>({
  oldBrowser: [null, { option: true }],
  clipboard: ["off", { option: true }],
  now: [FIXED_NOW, { option: true }],
  storageOverride: [undefined, { option: true }],
  basePath: [APP_BASE_PATH, { option: true }],
  storagePrefix: [APP_STORAGE_PREFIX, { option: true }],
  signedIn: [true, { option: true }],
  serverState: [null, { option: true }],
  accountTimeZone: [null, { option: true }],
  sessionToken: async (
    { signedIn, serverState, accountTimeZone, request },
    use,
  ) => {
    if (!signedIn) {
      await use(null);
      return;
    }
    const token = await mintToken(request);
    if (serverState !== null) await seedServer(request, token, serverState);
    if (accountTimeZone !== null) {
      await openServer(request, token, accountTimeZone);
    }
    await use(token);
  },
  resolvedBaseURL: async ({}, use, testInfo) => {
    const { baseURL = "http://localhost:4173" } = testInfo.project.use;
    await use(baseURL);
  },
  context: async (
    {
      browser,
      oldBrowser,
      resolvedBaseURL,
      clipboard,
      now,
      storageOverride,
      storagePrefix,
      // Playwright's own option. `playwright.config.ts` sets UTC, and a spec
      // chooses another zone with `configureTest({ timezoneId })`.
      timezoneId,
    },
    use,
  ) => {
    const storageState =
      storageOverride ??
      (oldBrowser === null
        ? undefined
        : buildStorageState(resolvedBaseURL, oldBrowser, storagePrefix));
    const context = await browser.newContext({
      ...(storageState === undefined ? {} : { storageState }),
      ...(timezoneId === undefined ? {} : { timezoneId }),
      acceptDownloads: true,
    });

    // Pin the clock on the context, not the page. The clock is context-scoped,
    // so installing it here registers the init script before any page exists —
    // which means it covers the app's load-time `new Date()` calls. Doing it
    // after `page.goto()` would be too late: `App.state.calMonth` and
    // `calYear` are evaluated while the inline script parses.
    //
    // `setFixedTime` rather than `install`: it freezes what `Date.now()` and
    // `new Date()` report while leaving timers running normally. The app has
    // five `setTimeout` calls, two of them focus calls in the template and
    // review modals, and `pauseAt` would strand them.
    await context.clock.setFixedTime(now);

    if (clipboard !== "off") {
      await stubClipboard(context, clipboard);
    }

    await use(context);
    await context.close();
  },
  page: async (
    { context, resolvedBaseURL, basePath, signedIn, sessionToken },
    use,
  ) => {
    const page = await context.newPage();
    // Before the first navigation, so the app's very first request for the
    // current session is already answered. Installing it after `goto` would
    // leave a window where the header renders signed out and then changes,
    // which is the flicker a spec would race.
    //
    // Always, not only when signed in: the client points at a host that does
    // not exist, so an unanswered request would make every spec look like an
    // outage instead of a signed-out planner.
    await stubSession(page, {
      signedIn,
      ...(sessionToken === null ? {} : { token: sessionToken }),
    });
    await page.goto(new URL(basePath, resolvedBaseURL).toString());
    // Wait for the app's own "ready" signal: something rendered, and not the
    // gate's "Loading your planner…" (batch 6.2). Since the gate, the planner
    // appears after the session request is answered, not at the `load` event,
    // and a spec whose first act is a key press would otherwise press it on an
    // empty page. This is a wait for a signal the app emits (testing.md §2.5),
    // not a delay, and a spec about the loading state reloads the page itself.
    await page.waitForFunction(() => {
      const root = document.getElementById("root");
      return (
        root !== null &&
        root.childElementCount > 0 &&
        !root.textContent.includes("Loading your planner…")
      );
    });
    // Then the fonts (batch 10.1). They load after the first layout, and text
    // changes its width when they arrive, so a measured box or a picture taken
    // before that would be of another page.
    await page.evaluate(async () => {
      document.body.getBoundingClientRect();
      await document.fonts.ready;
    });
    await use(page);
  },
  actor: async ({ page }, use) => {
    const actor = Actor.named("Planner").whoCan(BrowseTheWeb.using(page));
    await use(actor);
  },
});

export const configureTest = (
  options: {
    /** What an older version left in this browser. Clean unless given. */
    oldBrowser?: PlannerStateInput;
    clipboard?: ClipboardMode;
    now?: Date;
    /** The browser's time zone, such as "Europe/Warsaw". UTC unless given. */
    timezoneId?: string;
    storageOverride?: BrowserContextOptions["storageState"];
    /** Signed in unless `false`. The session is stubbed. */
    signedIn?: boolean;
    /** The account's planner on the server; needs a signed-in start. */
    serverState?: PlannerStateInput | null;
    /** The account's zone, when it is not the browser's (batch 8.7). */
    accountTimeZone?: string;
  } = {},
): typeof test => {
  return test.extend({
    oldBrowser:
      options.oldBrowser === undefined
        ? null
        : normalizePlannerState(options.oldBrowser),
    clipboard: options.clipboard ?? "off",
    now: options.now ?? FIXED_NOW,
    // Only when given: `undefined` here would replace the project's zone with
    // the machine's.
    ...(options.timezoneId === undefined
      ? {}
      : { timezoneId: options.timezoneId }),
    storageOverride: options.storageOverride,
    signedIn: options.signedIn ?? true,
    serverState:
      options.serverState === undefined || options.serverState === null
        ? null
        : normalizePlannerState(options.serverState),
    accountTimeZone: options.accountTimeZone ?? null,
  });
};

// Seeded from the title alone, deliberately not from the worker index. Adding
// the index made the same test generate different data on different workers,
// so a failure could not be reproduced locally and a retry that landed
// elsewhere was not re-running the same case. Specs are isolated by their own
// storage state, so two workers holding identical data costs nothing.
test.beforeEach(({}, testInfo) => {
  seedFaker(seedFromTitle(testInfo.title));
});

export { expect };
