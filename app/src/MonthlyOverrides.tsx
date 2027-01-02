import { cx } from "./cx";
import { showCurrency } from "./format";
import rows from "./GroupRows.module.css";
import { ClipboardIcon } from "./icons";
import { monthLabel, monthsToRender, priceForMonth } from "./schedule";
import { counted } from "./times-draft";
import type { MonthKey, MonthOverride } from "./types";

/**
 * The months of a group, the newest first (batch 10.3): what each person pays,
 * and the payment message. The name of a month opens its lesson dates.
 *
 * The current month has a row also when it is empty, and then it has no
 * message to copy.
 */
type Props = {
  overrides: Record<MonthKey, MonthOverride>;
  /** How many lessons the payment message of a month counts (batch 10.4). */
  chargedIn: (month: MonthKey) => number;
  currentMonthKey: MonthKey;
  groupPrice: number;
  currency: string;
  onOpenMonth: (monthKey: MonthKey) => void;
  onCopyMessage: (monthKey: MonthKey) => void;
};

export const MonthlyOverrides = ({
  overrides,
  chargedIn,
  currentMonthKey,
  groupPrice,
  currency,
  onOpenMonth,
  onCopyMessage,
}: Props) => (
  <div className={cx(rows.rows, rows.months)}>
    <ul id="monthlyOverrides">
      {monthsToRender(overrides, currentMonthKey)
        .reverse()
        .map((monthKey) => {
          const lessons = chargedIn(monthKey);
          const price = priceForMonth(overrides, monthKey, groupPrice);
          const label = monthLabel(monthKey);
          return (
            <li
              key={monthKey}
              className={cx(rows.row)}
              data-month-key={monthKey}
            >
              <h4 className={cx(rows.name)} data-testid="month-name">
                <button
                  type="button"
                  onClick={() => {
                    onOpenMonth(monthKey);
                  }}
                >
                  {label}
                </button>
              </h4>
              <p className={cx(rows.usual)} data-testid="price-per-lesson">
                Per lesson: {showCurrency(price, currency)}
              </p>
              <p className={cx(rows.sum)}>
                <strong data-testid="month-total">
                  {showCurrency(lessons * price, currency)}
                </strong>{" "}
                <span data-testid="month-lesson-count">
                  each person, {counted(lessons, "lesson", "lessons")}
                </span>
              </p>
              {lessons > 0 && (
                <button
                  type="button"
                  className={cx(rows.action)}
                  data-testid="copy-payment-message"
                  aria-label={`Copy message: ${label}`}
                  onClick={() => {
                    onCopyMessage(monthKey);
                  }}
                >
                  <ClipboardIcon /> Copy message
                </button>
              )}
            </li>
          );
        })}
    </ul>
  </div>
);
