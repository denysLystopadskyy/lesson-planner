import type { Page, Response } from "@playwright/test";

/**
 * The server's answer to the next save the page makes — DEF-040.
 *
 * **Call it before the edit, and await it after:**
 *
 * ```ts
 * const answer = nextSaveAnswer(page);
 * await actor.attemptsTo(addGroup(…));
 * expect((await answer).status()).toBe(200);
 * await expect(indicator).toHaveText(SAVED);
 * ```
 *
 * **Why the indicator alone is not a wait.** An account that already holds
 * data opens with "Saved hh:mm" on screen, and the text of the next save is the
 * same when it falls in the same minute. So `toHaveText(/^Saved/)` right after
 * an edit can pass on the old text: the app turns the indicator to "Saving…"
 * one render after the edit is on screen (DEF-043), and the check can land in
 * between. Then the spec reads the server one second before the save leaves.
 * Measured in the DEF-040 batch: the check passed with no save sent in 2 of 30
 * runs.
 *
 * The answer to the save is a signal of **this** save (testing.md §2.5). The
 * wait starts before the edit, so the answer cannot arrive unseen. That is the
 * order Playwright documents for `waitForResponse`.
 *
 * **No earlier edit may be on its way.** The app sends a save one second after
 * the last edit. With an earlier edit unsent, or its answer out, the next answer
 * is the one to that edit, and the spec reads the server too early (DEF-088,
 * proven on 2027-01-01). After two edits in a row ask the server with
 * `expect.poll` until it has the value.
 *
 * A spec that only needs the server's copy can use `expect.poll` on the
 * server instead, as `remote-save.spec.ts` and `remote-import.spec.ts` do.
 */
export const nextSaveAnswer = (page: Page): Promise<Response> =>
  page.waitForResponse((response) => {
    const { pathname } = new URL(response.url());
    const method = response.request().method();
    // Since batch 8.6b a save is a `changes` request, or a replacement.
    return (
      (method === "POST" && pathname === "/api/planner/changes") ||
      (method === "PUT" && pathname === "/api/planner")
    );
  });
