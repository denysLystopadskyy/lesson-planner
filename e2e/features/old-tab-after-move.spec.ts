import type { Request } from "@playwright/test";
import { configureTest, expect } from "../ui/fixtures/test";
import { plannerState } from "../ui/support/planner-state";
import { markMoved, tokenOf } from "../ui/support/server-state";
import { buildGroup } from "../ui/support/test-data";
import {
  editGroupInfo,
  openGroupCard,
} from "../ui/screenplay/tasks/group-tasks";

/**
 * Batch 8.6b, test condition C18: **an old tab on release day.**
 *
 * On the day of the switch, a tab that was opened before the deployment
 * still runs the app of `main` before 8.6b: it saves through
 * `PUT /api/documents/:key`. Once her planner has moved, that route answers
 * `410` with "Reload the page" (batch 8.6a). This spec runs **that** app (it
 * was written and run at the base of the batch, before the app changed) and
 * records how it answers: the refusal is shown, the edit stays on screen, and
 * no timer repeats the request.
 *
 * The account is marked as moved by a test route (`/__test/moved`), because
 * the deployed entry mounts no planner route before the switch.
 *
 * State transition testing: not moved → moved (the account), then an edit in
 * the old tab: saving → refused.
 */

const isDocumentPut = (request: Request) =>
  request.method() === "PUT" &&
  new URL(request.url()).pathname.startsWith("/api/documents/");

const signedIn = configureTest({
  serverState: plannerState({
    groups: [
      buildGroup({ name: "Monday Beginners", price: 300, currency: "UAH" }),
    ],
    defaultCurrency: "UAH",
  }),
});

signedIn.describe(
  "C18 an old tab after the move — state transition testing",
  () => {
    signedIn(
      "shows the refusal, keeps the edit and does not repeat the save",
      async ({ page, actor, request, sessionToken }) => {
        const puts: number[] = [];
        page.on("response", (response) => {
          if (isDocumentPut(response.request())) puts.push(response.status());
        });

        await markMoved(request, tokenOf(sessionToken));

        await actor.attemptsTo(
          openGroupCard("Monday Beginners"),
          editGroupInfo({
            name: "Monday Advanced",
            price: 300,
            currency: "UAH",
          }),
        );

        await expect(page.locator("#syncIndicator")).toHaveText("Not saved");
        await expect(page.getByRole("alert")).toContainText("Reload the page");
        await expect(page.getByRole("dialog")).toContainText("Monday Advanced");
        expect(puts).toEqual([410]);

        // An absence cannot be waited for by a signal: the first two retries
        // of a failed save come after 1 s and 2 s (`retryDelayMs`). After
        // 4 s, a timer would have sent the save again at least twice.
        await page.waitForTimeout(4000);
        expect(puts).toEqual([410]);
      },
    );
  },
);
