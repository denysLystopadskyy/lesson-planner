import { configureTest, expect } from "../ui/fixtures/test";
import { plannerState } from "../ui/support/planner-state";
import { buildGroup } from "../ui/support/test-data";
import { formatCurrency } from "../ui/support/formatters";
import { BrowseTheWeb } from "../ui/screenplay/abilities/browse-the-web";
import { openGroupCard } from "../ui/screenplay/tasks/group-tasks";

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
        const { monthlyOverrides, reviewModal, groupModal } =
          actor.abilityTo(BrowseTheWeb);
        await actor.attemptsTo(openGroupCard("Copy Group"));
        await monthlyOverrides.copyPaymentMessage(MONTH);
        await expect(reviewModal.modal).toBeVisible();

        await page.mouse.click(4, 4);

        // The review dialog goes and the group dialog behind it stays: closing
        // the top dialog must not close the one that opened it.
        await expect(reviewModal.modal).toBeHidden();
        await expect(groupModal.modal).toBeVisible();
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
        const { monthlyOverrides, reviewModal, groupModal } =
          actor.abilityTo(BrowseTheWeb);
        await actor.attemptsTo(openGroupCard("Copy Group"));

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
        await expect(groupModal.modal).toBeVisible();
        await expect(monthlyOverrides.copyButton(MONTH)).toBeFocused();
      },
    );
  },
);
