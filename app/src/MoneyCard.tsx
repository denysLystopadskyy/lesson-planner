import type { Id } from "../../shared/planner/types";
import { cx } from "./cx";
import { GroupBadge } from "./GroupBadge";
import { ClipboardIcon, TickIcon } from "./icons";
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
 */
type Props = {
  money: MoneyOfPeriod;
  isPhone: boolean;
  /** On a phone: "Show: all" or "Show: 3 of 5", which opens a sheet. */
  show: { text: string; onOpen: () => void };
  onEnterNumbers: (groups: readonly Id[]) => void;
  /** Month view only. */
  onPayments: (() => void) | null;
};

export const MoneyCard = ({
  money: { title, amounts, withoutNumber },
  isPhone,
  show,
  onEnterNumbers,
  onPayments,
}: Props) => (
  <section className={cx(styles.card)} aria-labelledby="money-heading">
    <div className={cx(styles.head)}>
      <h3 id="money-heading">{title}</h3>
      {isPhone && (
        <button
          id="showGroupsBtn"
          type="button"
          className={cx("quiet", styles.showLink)}
          onClick={show.onOpen}
        >
          {show.text}
        </button>
      )}
    </div>
    <div className={cx(styles.figure)}>
      <p className={cx(styles.label)}>If every lesson is given</p>
      <div>
        {amounts.map((amount) => (
          <p
            key={amount}
            className={cx(styles.amount)}
            data-testid="money-amount"
          >
            {amount}
          </p>
        ))}
      </div>
    </div>
    {withoutNumber !== null && (
      <p className={cx(styles.missing)}>
        {withoutNumber.text}
        {/* One line on a phone, as the owner approved it. */}
        {!isPhone && withoutNumber.why}.{" "}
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
    {onPayments !== null && (
      <button
        id="paymentsBtn"
        type="button"
        className={cx(styles.payments)}
        onClick={onPayments}
      >
        <ClipboardIcon /> Payment messages
      </button>
    )}
  </section>
);

/** **Show** on a wide screen: a button for each group, with a tick when it shows. */
export const GroupFilters = ({
  groups,
  onToggle,
}: {
  groups: readonly ShownGroup[];
  onToggle: (id: Id) => void;
}) => (
  <div className={cx(styles.show)} role="group" aria-label="Show groups">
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
        <span className={cx(styles.box)} aria-hidden="true">
          {!isHidden && <TickIcon size="11px" />}
        </span>
        <GroupBadge color={color} letters={letters} />
        <span className={cx(styles.chipName)}>{name}</span>
      </button>
    ))}
  </div>
);
