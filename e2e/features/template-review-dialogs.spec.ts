import type { Page } from "@playwright/test";
import { configureTest, expect } from "../ui/fixtures/test";
import { ReviewModal } from "../ui/pages/review-modal";
import { plannerState } from "../ui/support/planner-state";
import { buildGroup } from "../ui/support/test-data";
import { FIXED_NOW } from "../ui/support/clock";
import { formatCurrency } from "../ui/support/formatters";
import { BrowseTheWeb } from "../ui/screenplay/abilities/browse-the-web";
import type { Actor } from "../ui/screenplay/actor";
import { answerQuestion } from "../ui/screenplay/tasks/account-tasks";
import { openGroup } from "../ui/screenplay/tasks/group-tasks";

/**
 * The review dialog, on the same footing as the group dialog. (Until batch
 * 10.2 this file also held the dialog of the template. Its text is on the page
 * Account now: `account-page.spec.ts`.)
 *
 * Batch 2b.3 moved all three onto the native `<dialog>` at once, because
 * DEF-023 was one defect and fixing a third of it would have left a pin nobody
 * could remove. What was left for this batch is the part that was never
 * asserted: that the behaviour really is the same in all three, and that the
 * copy flow — the app's whole purpose, the thing that reaches a parent — can be
 * driven without a mouse.
 *
 * ISTQB technique: equivalence partitioning on the way a dialog is dismissed.
 * A dialog closes by its own control, by Escape, or by a click on the backdrop,
 * and before 2b.3 only the group dialog honoured the third.
 */

const MONTH = "2026-06";
const PRICE = 250;
const DATES = ["2026-06-01", "2026-06-08"];
const TEMPLATE = "Lessons for {{month}}: {{lessons}} at {{total}}.";

const withLessons = () =>
  plannerState({
    groups: [
      buildGroup({
        name: "Copy Group",
        price: PRICE,
        currency: "UAH",
        monthlyOverrides: { [MONTH]: { price: PRICE, dates: DATES } },
      }),
    ],
    template: TEMPLATE,
  });

/* ---------- Dismissing by the backdrop ---------- */

const reviewBackdrop = configureTest({
  serverState: withLessons(),
});

reviewBackdrop.describe(
  "Dismissing a dialog — equivalence partitioning",
  () => {
    reviewBackdrop(
      "A click on the backdrop closes the review dialog",
      async ({ actor, page }) => {
        const { monthlyOverrides, reviewModal, groupPage } =
          actor.abilityTo(BrowseTheWeb);
        await actor.attemptsTo(openGroup("Copy Group"));
        await monthlyOverrides.copyPaymentMessage(MONTH);
        await expect(reviewModal.modal).toBeVisible();

        await page.mouse.click(4, 4);

        // The review dialog goes and the group dialog behind it stays: closing
        // the top dialog must not close the one that opened it.
        await expect(reviewModal.modal).toBeHidden();
        await expect(groupPage.section).toBeVisible();
      },
    );
  },
);

/* ---------- Leaving a message that she changed (batch 10.3, B2) ---------- */

const leaving = configureTest({
  serverState: withLessons(),
  clipboard: "working",
});

/** Three ways out that lose what she typed. Copy & Close is the fourth. */
const WAYS_OUT: Record<string, (page: Page) => Promise<void>> = {
  Cancel: (page) => new ReviewModal(page).cancel(),
  Escape: (page) => page.keyboard.press("Escape"),
  "A tap beside the dialog": (page) => page.mouse.click(4, 4),
};

const openMessage = async (actor: Actor) => {
  const { monthlyOverrides, reviewModal } = actor.abilityTo(BrowseTheWeb);
  await actor.attemptsTo(openGroup("Copy Group"));
  await monthlyOverrides.copyPaymentMessage(MONTH);
  await expect(reviewModal.textarea).toBeFocused();
};

leaving.describe(
  "10.3 C17 leaving a payment message — decision table testing",
  () => {
    for (const [way, leave] of Object.entries(WAYS_OUT)) {
      leaving(
        `${way}, the text changed: it asks, and only “Discard it” closes the message`,
        async ({ actor, page }) => {
          const { accountPage, monthlyOverrides, reviewModal } =
            actor.abilityTo(BrowseTheWeb);
          await openMessage(actor);
          await reviewModal.textarea.fill("For one parent only");

          await leave(page);
          await expect(accountPage.question).toHaveAccessibleName(
            "Discard what you typed?",
          );
          await expect(
            accountPage.question.getByRole("button", { name: "Keep editing" }),
          ).toBeFocused();
          await actor.attemptsTo(answerQuestion("Keep editing"));
          await expect(accountPage.question).toHaveCount(0);
          await expect(reviewModal.textarea).toHaveValue("For one parent only");

          await leave(page);
          await actor.attemptsTo(answerQuestion("Discard it"));
          await expect(reviewModal.modal).toHaveCount(0);
          await expect(monthlyOverrides.copyButton(MONTH)).toBeFocused();
          // The next message is the app's own text again.
          await monthlyOverrides.copyPaymentMessage(MONTH);
          await expect(reviewModal.textarea).toHaveValue(/^Lessons for June/);
        },
      );

      leaving(
        `${way}, the text not changed: the message closes at once`,
        async ({ actor, page }) => {
          const { accountPage, reviewModal } = actor.abilityTo(BrowseTheWeb);
          await openMessage(actor);
          // Typed and taken back is not a change.
          const own = await reviewModal.messageValue();
          await reviewModal.textarea.fill("Something else");
          await reviewModal.textarea.fill(own);

          await leave(page);
          await expect(reviewModal.modal).toHaveCount(0);
          await expect(accountPage.question).toHaveCount(0);
        },
      );
    }

    leaving(
      "A double tap beside the dialog does not answer the question",
      async ({ actor, page }) => {
        const { accountPage, reviewModal } = actor.abilityTo(BrowseTheWeb);
        await openMessage(actor);
        await reviewModal.textarea.fill("For one parent only");
        await page.mouse.dblclick(4, 4);
        await expect(accountPage.question).toBeVisible();
        await expect(reviewModal.textarea).toHaveValue("For one parent only");
      },
    );

    leaving(
      "Copy & Close never asks, and a way out after it does not ask either",
      async ({ actor, page }) => {
        const { accountPage, reviewModal } = actor.abilityTo(BrowseTheWeb);
        await openMessage(actor);
        await reviewModal.textarea.fill("For one parent only");
        // The message closes by itself a second after the copy, and would take
        // a wrong question with it. So time stands still.
        await page.clock.pauseAt(new Date(FIXED_NOW.getTime() + 60_000));
        await reviewModal.copyAndClose();
        await expect(reviewModal.copyButton).toHaveText("Copied!");
        await page.keyboard.press("Escape");
        await expect(accountPage.question).toHaveCount(0);
        await expect(reviewModal.modal).toHaveCount(0);
        expect(await page.evaluate(() => window.__copiedText)).toBe(
          "For one parent only",
        );
      },
    );
  },
);

/* ---------- Escape many times (batch 10.3, fix round 2) ---------- */

/** The browser makes the page behind inert only for a dialog in this state. */
const modal = (page: Page, id: string) => page.locator(`#${id}:modal`);

/**
 * Chromium lets a page refuse Escape only for a while without a click or a
 * typed key. Then it closes the dialog itself. Which press that is depends on
 * the presses before, so these are many more than the five that it took.
 */
const MANY = 13;

leaving.describe(
  "10.3 C18 Escape many times in a row — state transition testing",
  () => {
    const BEFORE: Record<string, (page: Page) => Promise<void>> = {
      "the focus in the text": () => Promise.resolve(),
      "the focus on nothing": (page) =>
        page.getByRole("heading", { name: "Review Payment Message" }).click(),
    };
    for (const [where, prepare] of Object.entries(BEFORE)) {
      leaving(
        `Pressed ${String(MANY)} times, ${where}: the message stays modal and keeps the text`,
        async ({ actor, page }) => {
          const { accountPage, reviewModal } = actor.abilityTo(BrowseTheWeb);
          await openMessage(actor);
          await reviewModal.textarea.fill("For one parent only");
          await prepare(page);

          for (let press = 1; press <= MANY; press += 1) {
            await page.keyboard.press("Escape");
            // The question comes with one press and goes with the next.
            await expect(
              modal(page, "discardQuestion"),
              `press ${String(press)}`,
            ).toHaveCount(press % 2);
            await expect(
              modal(page, "reviewModal"),
              `press ${String(press)}`,
            ).toHaveCount(1);
          }

          // The question is over the message: a click reaches its button.
          await actor.attemptsTo(answerQuestion("Keep editing"));
          await expect(accountPage.question).toHaveCount(0);
          await expect(reviewModal.textarea).toHaveValue("For one parent only");
          await expect(modal(page, "reviewModal")).toHaveCount(1);
        },
      );
    }

    // In the cases above the question takes the presses that Chromium does not
    // let a page refuse. Here it is the message, with its question to open.
    leaving(
      "The press that cannot be refused is the one that asks: the question is over the message",
      async ({ actor, page }) => {
        const { accountPage, reviewModal } = actor.abilityTo(BrowseTheWeb);
        await openMessage(actor);
        await reviewModal.textarea.fill("For one parent only");
        await reviewModal.cancelButton.focus();
        // The page refuses every press that it can, and the app sees none of
        // them: only the one that cannot be refused.
        await reviewModal.modal.evaluate((dialog) => {
          dialog.addEventListener(
            "cancel",
            (event) => {
              if (!event.cancelable) return;
              event.preventDefault();
              event.stopImmediatePropagation();
            },
            { capture: true },
          );
        });
        await expect(async () => {
          await page.keyboard.press("Escape");
          await expect(accountPage.question).toHaveCount(1, { timeout: 200 });
        }).toPass();

        await expect(modal(page, "reviewModal")).toHaveCount(1);
        await actor.attemptsTo(answerQuestion("Keep editing"));
        await expect(reviewModal.textarea).toHaveValue("For one parent only");
        await expect(reviewModal.cancelButton).toBeFocused();
      },
    );

    leaving(
      "Held down: the message stays modal and keeps the text",
      async ({ actor, page }) => {
        const { reviewModal } = actor.abilityTo(BrowseTheWeb);
        await openMessage(actor);
        await reviewModal.textarea.fill("For one parent only");

        // Each further `down` is a repeat of the key.
        for (let repeat = 0; repeat < 25; repeat += 1) {
          await page.keyboard.down("Escape");
        }
        await page.keyboard.up("Escape");

        await expect(modal(page, "discardQuestion")).toHaveCount(1);
        await actor.attemptsTo(answerQuestion("Keep editing"));
        await expect(modal(page, "reviewModal")).toHaveCount(1);
        await expect(reviewModal.textarea).toBeFocused();
        await expect(reviewModal.textarea).toHaveValue("For one parent only");
      },
    );
  },
);

/* ---------- The copy flow, without a mouse ---------- */

const keyboardCopy = configureTest({
  serverState: withLessons(),
  clipboard: "working",
});

keyboardCopy.describe(
  "Copying a payment message with the keyboard alone — state transition testing",
  () => {
    keyboardCopy(
      "Open the message, read it, copy it and land back on the row",
      async ({ actor, page }) => {
        const { monthlyOverrides, reviewModal, groupPage } =
          actor.abilityTo(BrowseTheWeb);
        await actor.attemptsTo(openGroup("Copy Group"));

        // The month row's copy control is a real button, so Tab reaches it and
        // Enter opens the review dialog.
        await monthlyOverrides.copyButton(MONTH).focus();
        await page.keyboard.press("Enter");
        await expect(reviewModal.modal).toBeVisible();

        // The message is in the textarea, which has focus, so it can be read and
        // edited before it is sent to a parent.
        await expect(reviewModal.textarea).toBeFocused();
        await expect(reviewModal.textarea).toHaveValue(
          `Lessons for June: ${String(DATES.length)} at ${formatCurrency(PRICE * DATES.length, "UAH")}.`,
        );

        // Tab past Edit the text (batch 10.2) and Cancel to Copy & Close, and
        // press it.
        await page.keyboard.press("Tab");
        await expect(reviewModal.editTextButton).toBeFocused();
        await page.keyboard.press("Tab");
        await page.keyboard.press("Tab");
        await expect(reviewModal.copyButton).toBeFocused();
        await page.keyboard.press("Enter");

        await expect
          .poll(async () => page.evaluate(() => window.__copiedText))
          .toBe(
            `Lessons for June: ${String(DATES.length)} at ${formatCurrency(PRICE * DATES.length, "UAH")}.`,
          );
        await expect(reviewModal.modal).toBeHidden();

        // And focus is back on the control that opened it, inside the group
        // dialog, so the next month's message is one Tab away rather than a
        // journey from the top.
        await expect(groupPage.section).toBeVisible();
        await expect(monthlyOverrides.copyButton(MONTH)).toBeFocused();
      },
    );
  },
);
