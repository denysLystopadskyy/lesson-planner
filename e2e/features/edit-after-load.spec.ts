import type { Page } from "@playwright/test";
import { configureTest, expect } from "../ui/fixtures/test";
import { plannerState } from "../ui/support/planner-state";
import { openServer, tokenOf } from "../ui/support/server-state";
import { buildGroup } from "../ui/support/test-data";

/**
 * Batch 8.6c, C16 (review, finding 2): can an edit made from the old screen
 * reach the store **after** a load? The reducer alone would take both, and
 * the edit would write the old values on the new versions: another device's
 * save is lost without a question.
 *
 * **Run by hand**, it takes minutes:
 *
 *   EDIT_AFTER_LOAD=80 npx playwright test e2e/features/edit-after-load.spec.ts
 *
 * Each round another device changes the price of group A. This tab saves
 * something else, sees that, and loads. From the moment the answer arrives, a
 * script in the page opens A, and saves its form with a new name, one click
 * for each task or microtask, starting 0 to 39 of them later. The form
 * holds the price that was on screen when it opened. Three ends are possible:
 * the form had the new price; she is asked; or the new price is lost.
 *
 * Two guards stop the third: `App` tells the save loop that an editor is
 * open, so no load is drawn under one (`setEditing`), and `StoreProvider`
 * draws a load in the task that dispatches it (`flushSync`). Without the
 * first the probe loses updates; without the second alone it has lost none,
 * so it is evidence for the first only. The numbers are on the batch page.
 */

const ROUNDS = Number(process.env["EDIT_AFTER_LOAD"] ?? 0);

const signedIn = configureTest({
  serverState: plannerState({
    groups: [
      buildGroup({ name: "A", price: 100, currency: "UAH" }),
      buildGroup({ name: "B", price: 5, currency: "UAH" }),
    ],
    defaultCurrency: "UAH",
  }),
});

/** What the script in the page shares with the test. */
type Probe = {
  /** Renames a group by clicks, starting `wait` steps from now. */
  rename: (card: number, name: string, wait: number) => Promise<void>;
  /** The rename that the next load starts. */
  armed: { name: string; wait: number } | null;
  /** The rename the last load started. */
  running: Promise<void> | null;
};
type ProbedWindow = Window & { probe: Probe };

const installProbe = (page: Page) =>
  page.evaluate(() => {
    /** One step: mostly a microtask, sometimes a task. */
    const step = (): Promise<void> =>
      Math.random() < 0.7
        ? Promise.resolve()
        : new Promise((resolve) => {
            const { port1, port2 } = new MessageChannel();
            port1.onmessage = () => {
              resolve();
            };
            port2.postMessage(0);
          });
    const click = (selector: string, index = 0): boolean => {
      const found = document.querySelectorAll<HTMLElement>(selector)[index];
      found?.click();
      return found !== undefined;
    };
    const probe: Probe = {
      armed: null,
      running: null,
      rename: async (card, name, wait) => {
        for (let i = 0; i < wait; i += 1) await step();
        for (let i = 0; i < 4000; i += 1) {
          await step();
          const input =
            document.querySelector<HTMLInputElement>("#groupNameInput");
          if (input !== null) {
            // The setter of the prototype, so that React sees the change.
            Object.getOwnPropertyDescriptor(
              HTMLInputElement.prototype,
              "value",
            )?.set?.call(input, name);
            input.dispatchEvent(new Event("input", { bubbles: true }));
            await Promise.resolve();
            click("#saveGroupBtn");
            return;
          }
          if (click("#editGroupInfoBtn")) continue;
          if (document.querySelector("dialog[open]") === null) {
            click("[data-testid=group-card-name] button", card);
          }
        }
        throw new Error("the form never opened");
      },
    };
    (window as unknown as ProbedWindow).probe = probe;
    const send = window.fetch.bind(window);
    window.fetch = async (input, init) => {
      const response = await send(input, init);
      const url = input instanceof Request ? input.url : input.toString();
      if (!url.endsWith("/planner/open") || probe.armed === null) {
        return response;
      }
      const { name, wait } = probe.armed;
      probe.armed = null;
      const body = await response.text();
      probe.running = probe.rename(0, name, wait);
      return new Response(body, { status: response.status });
    };
  });

signedIn.describe("C16 an edit around a load — random testing", () => {
  signedIn.skip(ROUNDS === 0, "By hand: set EDIT_AFTER_LOAD to the rounds.");

  signedIn(
    "No edit writes an old value over another device's save",
    async ({ page, request, sessionToken }) => {
      signedIn.setTimeout(60_000 + ROUNDS * 10_000);
      const token = tokenOf(sessionToken);
      const indicator = page.locator("#syncIndicator");
      const conflict = page.locator("#conflictModal");
      /** Closes the group's dialog, so the next click opens another one. */
      const closeGroup = async () => {
        await page.keyboard.press("Escape");
        await expect(page.locator("#groupModal")).toHaveCount(0);
      };
      const groupA = async () => {
        const planner = await openServer(request, token);
        const found = planner.groups.find((group) =>
          group.value.name.startsWith("A"),
        );
        if (found === undefined) throw new Error("group A is gone");
        return { found, replacedRevision: planner.replacedRevision };
      };
      await installProbe(page);
      const ends = { newPrice: 0, asked: 0, lost: 0 };

      for (let round = 1; round <= ROUNDS; round += 1) {
        const name = `A${String(round)}`;
        const priceMinor = 10_000 + round * 100;
        const { found, replacedRevision } = await groupA();
        const other = await request.post("/api/planner/changes", {
          headers: { authorization: `Bearer ${token}` },
          data: {
            changes: [
              {
                kind: "group",
                id: found.value.id,
                base: found.updatedAt,
                value: { ...found.value, priceMinor },
              },
            ],
            replacedRevision,
          },
        });
        expect(other.status()).toBe(200);

        // This tab renames group B; its save shows that another device saved.
        await page.evaluate(
          ([next, wait, own]) => {
            const { probe } = window as unknown as ProbedWindow;
            probe.running = null;
            probe.armed = { name: next, wait };
            return probe.rename(1, own, 0);
          },
          [name, round % 40, `B${String(round)}`] as const,
        );
        await closeGroup();
        await page.waitForFunction(
          () => (window as unknown as ProbedWindow).probe.running !== null,
        );
        await page.evaluate(
          () => (window as unknown as ProbedWindow).probe.running,
        );

        // Her rename is saved, or she is asked.
        await expect
          .poll(
            async () =>
              (await conflict.isVisible()) ||
              (await groupA()).found.value.name === name,
            { timeout: 8000 },
          )
          .toBe(true);
        const asked = await conflict.isVisible();
        if (asked) {
          await page
            .getByRole("button", { name: "Use the saved version" })
            .click();
          await expect(conflict).toHaveCount(0);
        }
        await closeGroup();
        await expect(indicator).toHaveText(/^Saved/);
        const after = (await groupA()).found.value;
        // The probe reached the group it was for.
        expect([after.id, asked || after.name === name]).toEqual([
          found.value.id,
          true,
        ]);
        if (after.priceMinor !== priceMinor) {
          ends.lost += 1;
        } else if (asked) ends.asked += 1;
        else ends.newPrice += 1;
      }

      console.log(`${String(ROUNDS)} rounds: ${JSON.stringify(ends)}`);
      expect(ends.lost).toBe(0);
    },
  );
});
