import { isTimeZone } from "../../shared/planner/changes.ts";
import { cx } from "./cx";
import styles from "./AccountView.module.css";

/**
 * Which account is signed in, and the way out.
 *
 * A route (`#/account`) rather than a dialog. The dialogs in this app interrupt
 * a task — editing a group, writing the template — and this interrupts nothing:
 * she is not halfway through anything when she checks who she is signed in as.
 * Being a route also means the Back button closes it and a link to it works,
 * which is why 2b.9 made the dialogs routes in the first place.
 *
 * Signed out, the app never renders this. The planner is exactly what it was
 * before sign-in existed.
 */
type Props = {
  email: string;
  /** The zone that "today" and new lessons follow (batch 8.7). */
  timeZone: string;
  onChangeTimeZone: () => void;
  onSignOut: () => void;
  /** Opens the confirmation. Deleting happens only after it (batch 6.5). */
  onDeleteAccount: () => void;
  onClose: () => void;
};

export const AccountView = ({
  email,
  timeZone,
  onChangeTimeZone,
  onSignOut,
  onDeleteAccount,
  onClose,
}: Props) => (
  <section className={cx(styles.account)} aria-labelledby="account-heading">
    <h2 id="account-heading">Account</h2>

    <p>
      <span className={cx(styles.label)}>Signed in as</span>
      <span className={cx(styles.email)} data-testid="account-email">
        {email}
      </span>
    </p>

    {/* Shown here and changed in a dialog of its own, so that the change is an
        editor like the others: no load replaces the planner under it
        (docs/plan/p8-07-lesson-times.md, decision 6). */}
    <p>
      <span className={cx(styles.label)}>Time zone</span>
      <span className={cx(styles.email)}>{timeZone}</span>{" "}
      <button type="button" onClick={onChangeTimeZone}>
        Change time zone
      </button>
    </p>
    {!isTimeZone(timeZone) && (
      <p>
        This browser does not know this time zone, so “today” is the date on
        this device.
      </p>
    )}

    {/* Signed in is remote mode since batch 6.2: the planner lives in her
        account, and this browser keeps no copy of it. */}
    <p>
      Your planner is saved in your account. Signing out does not delete it.
    </p>

    <div className={cx(styles.actions)}>
      <button type="button" onClick={onClose}>
        Back to the planner
      </button>
      {/* Sign-out asks first. RP-07 §4: an explicit sign-out needs a
          confirmation, because on a shared or borrowed machine the cost of the
          accidental version is being locked out of her own planner until she
          can reach her Google account again. The confirm lives in `App`, with
          the other confirms, so every destructive answer in this app is worded
          in one place. */}
      <button type="button" onClick={onSignOut}>
        Sign out
      </button>
    </div>

    {/* Erasure (batch 6.5). This only opens the confirmation, which names
        what goes; nothing is deleted from here. */}
    <h3 className={cx(styles.dangerHeading)}>Delete your data</h3>
    <p>
      Deleting your account removes your planner, every earlier saved version of
      it and your sign-in record. It cannot be undone.
    </p>
    <button type="button" className="danger" onClick={onDeleteAccount}>
      Delete my account and data
    </button>
  </section>
);
