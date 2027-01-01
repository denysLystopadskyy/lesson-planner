import { useEffect, useRef, type ReactNode } from "react";
import { cx } from "./cx";
import { Dialog } from "./Dialog";
import styles from "./QuestionDialog.module.css";

/**
 * A question of the app, in the place of the browser's OK and Cancel (plan
 * batch 10.2). Its buttons say what they do, and the safe one has the focus:
 * an Enter pressed at once loses nothing. Escape and a click beside it are the
 * safe answer too. A press in its first half second is no answer: it was meant
 * for the page (`use-early-press-guard.ts`).
 *
 * **It does not stop the page,** as the browser's question did. So `App`
 * counts an open question as an editor, and no load replaces the planner that
 * the question is about.
 */

type Answer = {
  label: string;
  onClick: () => void;
  look: "primary" | "quiet" | "plain" | "danger-solid";
  /** The one with the focus. */
  safe?: boolean;
};

type Props = {
  id: string;
  title: string;
  /** In the order of a laptop: from the left. */
  answers: Answer[];
  /**
   * Which one is on top on a phone, where each has a line of its own: the main
   * answer, which is the last one of a laptop unless this says "first".
   */
  onTop?: "first" | "last";
  /** Escape, or a click beside it. */
  onClose: () => void;
  children: ReactNode;
};

export const QuestionDialog = ({
  id,
  title,
  answers,
  onTop = "last",
  onClose,
  children,
}: Props) => {
  const safe = useRef<HTMLButtonElement>(null);
  // `showModal()` gives the focus to the first button. This runs after it.
  useEffect(() => {
    safe.current?.focus();
  }, []);
  return (
    <Dialog
      id={id}
      role="alertdialog"
      label={title}
      describedBy={`${id}Text`}
      ignoresEarlyPress
      onClose={onClose}
    >
      <div className="modal">
        <h3>{title}</h3>
        <div id={`${id}Text`} className={cx(styles.text)}>
          {children}
        </div>
        <div
          className={cx(
            "dialog-actions no-rule",
            styles.answers,
            onTop === "last" && styles.lastOnTop,
          )}
        >
          {answers.map((answer) => (
            <button
              key={answer.label}
              ref={answer.safe === true ? safe : undefined}
              type="button"
              className={answer.look === "plain" ? undefined : answer.look}
              onClick={answer.onClick}
            >
              {answer.label}
            </button>
          ))}
        </div>
      </div>
    </Dialog>
  );
};
