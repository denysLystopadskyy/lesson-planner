import styles from "./SetupCard.module.css";

/**
 * The one start for participants and usual times (batch 8.7): a card on
 * Groups, while a group needs details. **Start** opens the form for one
 * group after another.
 */
type Props = {
  /** How many groups need details; the card shows only for one or more. */
  toGo: number;
  onStart: () => void;
};

export const SetupCard = ({ toGo, onStart }: Props) => (
  <section className={styles.card} aria-labelledby="setup-heading">
    <h2 id="setup-heading">Set up your groups</h2>
    <p>{toGo} to go</p>
    <button type="button" className="primary" onClick={onStart}>
      Start
    </button>
  </section>
);
