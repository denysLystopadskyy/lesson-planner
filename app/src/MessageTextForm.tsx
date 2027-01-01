import { useEffect, useRef } from "react";
import styles from "./AccountView.module.css";
import { cx } from "./cx";
import { unfilledPlaceholders } from "./message";
import { SavedLine, type SaveWords } from "./SavedLine";

/**
 * The text of the payment message, for all groups (plan batch 10.2; a dialog
 * of its own until then).
 */
type Props = {
  text: string;
  saved: SaveWords | null;
  /** She came for the text: it has the focus, at the top of the screen. */
  startHere: boolean;
  onChange: (next: string) => void;
  onSave: () => void;
  /** She came from a payment message. Null when there is none to go back to. */
  onBackToMessage: (() => void) | null;
};

export const MessageTextForm = ({
  text,
  saved,
  startHere,
  onChange,
  onSave,
  onBackToMessage,
}: Props) => {
  const textarea = useRef<HTMLTextAreaElement>(null);
  // It follows the text and not the save, so the hint goes the moment it is
  // answered (batch 3.5).
  const unfilled = unfilledPlaceholders(text);

  // Once, when the page opens: later the focus is hers.
  const starts = useRef(startHere);
  useEffect(() => {
    if (!starts.current) return;
    textarea.current?.closest("section")?.scrollIntoView({ block: "start" });
    textarea.current?.focus({ preventScroll: true });
  }, []);

  return (
    <>
      <div role="status" className={cx(styles.hint)}>
        {unfilled.length > 0 && (
          <p id="templatePlaceholderHelp" className="template-help">
            <strong>
              Replace {unfilled.join(" and ")} with your payment details.
            </strong>{" "}
            You only need to do this once.
          </p>
        )}
      </div>
      <form
        className={cx(styles.form)}
        onSubmit={(event) => {
          event.preventDefault();
          onSave();
        }}
      >
        <div className={cx("field", styles.field)}>
          <label htmlFor="messageText">Text</label>
          <textarea
            id="messageText"
            ref={textarea}
            value={text}
            aria-describedby="messageTextHelp"
            onChange={(event) => {
              onChange(event.target.value);
            }}
          />
          <p id="messageTextHelp" className="field-help">
            The app fills in {"{{month}}"}, {"{{lessons}}"} and {"{{total}}"}.
          </p>
        </div>
        <div className={cx(styles.actions)}>
          <button type="submit" className="primary">
            Save text
          </button>
          {onBackToMessage !== null && (
            <button type="button" onClick={onBackToMessage}>
              Back to the message
            </button>
          )}
          <SavedLine saved={saved?.done ?? false}>{saved?.words}</SavedLine>
        </div>
      </form>
    </>
  );
};
