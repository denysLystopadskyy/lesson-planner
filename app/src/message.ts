import { monthPriceMinor } from "../../shared/planner/lesson-life.ts";
import type { GroupItem, LessonItem } from "../../shared/planner/types";
import { formatCurrency } from "./format";
import type { MonthKey, MonthOverride } from "./types";

/**
 * The payment message.
 *
 * This is the one thing the app produces that leaves it and reaches another
 * person, so batch 1.11's golden test asserts it byte for byte. Two details
 * carry that:
 *
 * - the month name comes from `new Date(monthKey + "-02")`, exactly as the
 *   legacy app builds it, not from a month-name array — the second of the
 *   month avoids the timezone edge the first would have; and
 * - the total goes through `Intl.NumberFormat`, which puts a **non-breaking
 *   space** (U+00A0) between the currency code and the amount. Formatting by
 *   hand produces a message that looks identical and is not.
 */

/**
 * The default used when nothing is stored.
 *
 * **Deliberately not the legacy default.** That one carries the owner's real
 * IBAN and tax identifier in the shipped source (DEF-015), which
 * .claude/context/security-auth.md forbids copying into new files, and batch
 * 3.5 removes from the legacy page for the same reason. The placeholders below
 * are what 3.5 specifies; the owner fills them in once in the template editor.
 * See the cutover note on plan batch 2a.4.
 */
export const PLACEHOLDERS = ["<recipient>", "<account>"] as const;

export const DEFAULT_TEMPLATE = `Dear Students,

In {{month}}, we will have {{lessons}} lessons, with a total fee of {{total}}.

Payment details:
<recipient>
<account>

Thank you!
`;

/** The template with the month, the number of lessons and the total filled in. */
const filled = (
  template: string,
  monthKey: MonthKey,
  lessons: number,
  price: number,
  currency: string,
): string => {
  const monthName = new Date(`${monthKey}-02`).toLocaleString("en-US", {
    month: "long",
  });
  return template
    .replace(/{{month}}/g, monthName)
    .replace(/{{lessons}}/g, String(lessons))
    .replace(/{{total}}/g, formatCurrency(price * lessons, currency));
};

/**
 * Builds the message for one group-month pair.
 *
 * Returns an empty string for a month with no lessons, as the legacy app does —
 * the copy control is disabled in that state, so nothing normally reaches this.
 */
export const generateMonthlyPaymentMessage = (
  template: string,
  overrides: Record<MonthKey, MonthOverride>,
  monthKey: MonthKey,
  currency: string,
): string => {
  const monthData = overrides[monthKey];
  if (monthData === undefined || monthData.dates.length === 0) return "";

  return filled(
    template,
    monthKey,
    monthData.dates.length,
    monthData.price,
    currency,
  );
};

/**
 * Does this lesson count in the payment message of its charged month? A lesson
 * that was planned for the month does, in every state: calling it off, giving it
 * a day and "no longer owed" change no payment (DM-48). Three do not:
 *
 * - a free lesson, in any state (DM-49);
 * - a moved lesson: its new lesson has the same charged month and counts for it;
 * - "cancelled, not paid", from before batch 8.11. No step makes one any more.
 */
export const isCharged = (
  lesson: Pick<LessonItem, "freeFor" | "status" | "stillPaid">,
): boolean => {
  if (lesson.freeFor !== undefined) return false;
  switch (lesson.status) {
    case "planned":
    case "completed":
    case "postponed":
    case "written_off":
      return true;
    case "cancelled":
      return lesson.stillPaid;
    case "moved":
      return false;
  }
};

/** The lessons of a group that are charged in a month, on any day. */
export const chargedLessons = (
  lessons: readonly LessonItem[],
  groupId: string,
  monthKey: MonthKey,
): LessonItem[] =>
  lessons.filter(
    (lesson) =>
      lesson.groupId === groupId &&
      lesson.chargedMonth === monthKey &&
      isCharged(lesson),
  );

/**
 * The payment message of a group and month from the planner's own lessons
 * (batch 8.8a). Empty when nothing is charged in the month.
 *
 * **Not on a screen yet.** `App.tsx` still calls
 * `generateMonthlyPaymentMessage`, which counts the days of the month and so
 * knows no postponed, moved or late cancelled lesson. Batch 8.8b must call
 * this one before its first button writes such a state. For a planner with
 * only planned lessons both give the same text (`api/planner-message.test.ts`).
 */
export const paymentMessageOf = (
  template: string,
  group: GroupItem,
  lessons: readonly LessonItem[],
  monthKey: MonthKey,
): string => {
  const count = chargedLessons(lessons, group.id, monthKey).length;
  if (count === 0) return "";
  const price = monthPriceMinor(group, monthKey) / 100;
  return filled(template, monthKey, count, price, group.currency);
};

/**
 * Which payment placeholders are still unfilled — plan batch 3.5.
 *
 * `{{month}}`, `{{lessons}}` and `{{total}}` are filled by the app every time a
 * message is generated. `<recipient>` and `<account>` are not: they are the two
 * things only the teacher can supply, and the app ships them empty because the
 * alternative was shipping the owner's own IBAN and tax identifier in public
 * source (DEF-015).
 *
 * Empty is safe and silent, which is the problem. A message still carrying
 * `<account>` looks finished, copies cleanly, and reaches a parent who cannot
 * pay it. So the two places that can see it say so: the template editor, where
 * it is fixed once, and the review dialog, which is the last moment before the
 * text leaves the app.
 */
export const unfilledPlaceholders = (text: string): string[] =>
  PLACEHOLDERS.filter((placeholder) => text.includes(placeholder));
