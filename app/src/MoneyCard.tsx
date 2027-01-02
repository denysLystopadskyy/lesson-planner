import type { Id } from "../../shared/planner/types";
import { cx } from "./cx";
import { GroupBadge } from "./GroupBadge";
import styles from "./MoneyCard.module.css";
import type { MoneyOfPeriod } from "./money-of-period";

/** A group as **Show** lists it. */
export type ShownGroup = {
  id: Id;
  name: string;
  color: number;
  letters: string;
  isHidden: boolean;
};

/**
 * The money of the period (batch 10.4). Until batch 8.8b there is one figure.
 * It has no double line: that means a final total, and this one can change.
 *
 * Beside it stands **Show**: a button for each group on a wide screen, and one
 * button that opens a sheet on a phone.
 */
type Props = {
  money: MoneyOfPeriod;
  groups: readonly ShownGroup[];
  isPhone: boolean;
  onToggle: (id: Id) => void;
  onOpenShow: () => void;
  onEnterNumbers: (groups: readonly Id[]) => void;
  /** Month view only. On a phone it stands under the card. */
  onPayments: (() => void) | null;
};

export const PaymentsButton = ({ onClick }: { onClick: () => void }) => (
  <button id="paymentsBtn" type="button" onClick={onClick}>
    Payment messages
  </button>
);

export const MoneyCard = ({
  money: { title, amounts, withoutNumber },
  groups,
  isPhone,
  onToggle,
  onOpenShow,
  onEnterNumbers,
  onPayments,
}: Props) => {
  const visible = groups.filter(({ isHidden }) => !isHidden).length;
  return (
    <section className={cx(styles.card)} aria-labelledby="money-heading">
      <div className={cx(styles.figure)}>
        <h3 id="money-heading">{title}</h3>
        <p className={cx(styles.label)}>If every lesson is given</p>
        {amounts.map((amount) => (
          <p
            key={amount}
            className={cx(styles.amount)}
            data-testid="money-amount"
          >
            {amount}
          </p>
        ))}
        {withoutNumber !== null && (
          <p className={cx(styles.missing)}>
            {withoutNumber.text}{" "}
            <button
              type="button"
              className="link"
              onClick={() => {
                onEnterNumbers(withoutNumber.groups);
              }}
            >
              Enter it
            </button>
          </p>
        )}
      </div>
      <div className={cx(styles.side)}>
        {isPhone ? (
          <button id="showGroupsBtn" type="button" onClick={onOpenShow}>
            {visible === groups.length
              ? "Show"
              : `Show: ${String(visible)} of ${String(groups.length)}`}
          </button>
        ) : (
          <div
            className={cx(styles.show)}
            role="group"
            aria-label="Show groups"
          >
            <span aria-hidden="true">Show</span>
            {groups.map(({ id, name, color, letters, isHidden }) => (
              <button
                key={id}
                type="button"
                className={cx(styles.chip)}
                aria-pressed={!isHidden}
                title={name}
                onClick={() => {
                  onToggle(id);
                }}
              >
                <GroupBadge color={color} letters={letters} />
                <span>{name}</span>
              </button>
            ))}
          </div>
        )}
        {!isPhone && onPayments !== null && (
          <PaymentsButton onClick={onPayments} />
        )}
      </div>
    </section>
  );
};
