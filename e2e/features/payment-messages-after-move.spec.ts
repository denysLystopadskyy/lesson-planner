import { generateMonthlyPaymentMessage } from "../../app/src/message";
import { configureTest, expect } from "../ui/fixtures/test";
import { plannerState } from "../ui/support/planner-state";
import { readStorageFixture } from "../ui/support/storage-fixtures";
import type { Group } from "../ui/support/test-data";
import { BrowseTheWeb } from "../ui/screenplay/abilities/browse-the-web";
import { openGroup } from "../ui/screenplay/tasks/group-tasks";
import { openCalendar } from "../ui/screenplay/tasks/place-tasks";
import { openPaymentMessageForMonth } from "../ui/screenplay/tasks/payment-tasks";
import { reviewMessageText } from "../ui/screenplay/questions/review-questions";

/**
 * Batch 8.6b, test condition C24: **every payment message is the same after
 * the move, byte for byte** (the plan, 8.6 "Test focus"; the design, "The
 * payment message").
 *
 * The account is seeded with old documents, as hers was before the switch;
 * the page's first `open` moves them into the tables. The "before" messages
 * are made from the seeded document by the app's own `message.ts`, exactly
 * as the old version made them (the test oracle; nothing of the new code
 * runs). The "after" messages are read from the review dialog of the
 * switched-on app, for every group and every month that has lessons (the
 * months the dialog offers). `api/move-messages.test.ts` (8.6a, C4) covers
 * every month and random planners at component level; this is the whole
 * path, through the move, the store and the screen.
 *
 * The stored fixture `realistic.json` (made-up names) and a group with no
 * currency of its own, which takes the default at the move (DEF-003, the
 * owner's "Accepted" of 2026-12-19). Its template is seeded, so the app's
 * default template is never rendered (security-auth.md).
 *
 * ISTQB technique: metamorphic testing (the relation: moving a planner
 * changes no message), with the old code as the oracle.
 */

const fixture = readStorageFixture("realistic");
const TEMPLATE = "Lessons for {{month}}: {{lessons}} at {{total}}.";
const DEFAULT_CURRENCY = "PLN";
const groups: Group[] = [
  ...(fixture.groupLessonPlannerData as Group[]),
  {
    name: "No Currency Group",
    price: 120,
    dates: ["2026-07-08", "2026-07-15"],
    monthlyOverrides: {
      "2026-07": { price: 130, dates: ["2026-07-08", "2026-07-15"] },
    },
  } as unknown as Group,
];

/** Every month the dialog offers a message for: a month row with lessons. */
const monthsOf = (group: Group): string[] =>
  Object.entries(group.monthlyOverrides)
    .filter(([, row]) => row.dates.length > 0)
    .map(([month]) => month)
    .sort();

/** The messages of the old version, made from the seeded document. */
const before = groups.flatMap((group) =>
  monthsOf(group).map((month) => ({
    group: group.name,
    month,
    message: generateMonthlyPaymentMessage(
      TEMPLATE,
      group.monthlyOverrides,
      month,
      (group as { currency?: string }).currency ?? DEFAULT_CURRENCY,
    ),
  })),
);

const moved = configureTest({
  serverState: plannerState({
    groups,
    defaultCurrency: DEFAULT_CURRENCY,
    template: TEMPLATE,
  }),
});

moved.describe(
  "C24 every payment message is the same after the move — metamorphic testing",
  () => {
    moved(
      "each group and month gives the message the old version gave, byte for byte",
      async ({ actor }) => {
        const { reviewModal } = actor.abilityTo(BrowseTheWeb);
        expect(before.length).toBeGreaterThanOrEqual(4);

        const after: typeof before = [];
        for (const group of groups) {
          const months = monthsOf(group);
          if (months.length === 0) continue;
          await actor.attemptsTo(openGroup(group.name));
          for (const month of months) {
            await actor.attemptsTo(openPaymentMessageForMonth(month));
            const text = await (
              await actor.asks(reviewMessageText())
            ).inputValue();
            after.push({ group: group.name, month, message: text });
            await reviewModal.page.keyboard.press("Escape");
            await expect(reviewModal.textarea).toBeHidden();
          }
          await actor.attemptsTo(openCalendar());
        }

        expect(after).toEqual(before);
      },
    );
  },
);
