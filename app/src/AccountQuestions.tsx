import type { LoadQuestion } from "./account-questions";
import { cx } from "./cx";
import { QuestionDialog } from "./QuestionDialog";
import { SavedLine } from "./SavedLine";
import styles from "./QuestionDialog.module.css";

/**
 * The four questions of the page Account (plan batch 10.2), with the words and
 * the order of the approved demo. What they say about a file is made in
 * `account-questions.ts`.
 */

export const ClearDataQuestion = ({
  counts,
  backupSaved,
  onBackup,
  onClear,
  onClose,
}: {
  /** "3 groups, 26 lessons" */
  counts: string;
  /** She saved a file from this question. */
  backupSaved: boolean;
  onBackup: () => void;
  onClear: () => void;
  onClose: () => void;
}) => (
  <QuestionDialog
    id="clearDataQuestion"
    title="Clear all data?"
    onTop="first"
    answers={[
      {
        label: "Save a backup first",
        look: "primary",
        safe: true,
        onClick: onBackup,
      },
      { label: "Yes, clear all data", look: "danger-solid", onClick: onClear },
      { label: "Keep my data", look: "quiet", onClick: onClose },
    ]}
    onClose={onClose}
  >
    <p>
      This deletes <strong>{counts}</strong> and your payment message text. Your
      defaults go back to 0, UAH and 90 minutes. You cannot undo this.
    </p>
    <p>Your account and your time zone stay.</p>
    <SavedLine>{backupSaved && "Backup saved in your downloads"}</SavedLine>
  </QuestionDialog>
);

export const LoadFileQuestion = ({
  question,
  onReplace,
  onClose,
}: {
  question: LoadQuestion;
  onReplace: () => void;
  onClose: () => void;
}) => (
  <QuestionDialog
    id="loadFileQuestion"
    title={question.title}
    answers={[
      {
        label: "Keep my planner",
        look: "quiet",
        safe: true,
        onClick: onClose,
      },
      { label: "Replace my planner", look: "primary", onClick: onReplace },
    ]}
    onClose={onClose}
  >
    <dl className={cx(styles.compare)}>
      <dt>Now</dt>
      <dd>{question.now}</dd>
      <dt>File</dt>
      <dd>{question.file}</dd>
    </dl>
    {question.lines.map((line) => (
      <p key={line}>{line}</p>
    ))}
    <p>You can undo it straight afterwards, until you close this page.</p>
  </QuestionDialog>
);

export const SignOutQuestion = ({
  onSignOut,
  onClose,
}: {
  onSignOut: () => void;
  onClose: () => void;
}) => (
  <QuestionDialog
    id="signOutQuestion"
    title="Sign out of this planner?"
    answers={[
      { label: "Stay signed in", look: "quiet", safe: true, onClick: onClose },
      { label: "Sign out", look: "primary", onClick: onSignOut },
    ]}
    onClose={onClose}
  >
    <p>Your planner stays saved in your account.</p>
  </QuestionDialog>
);

/**
 * Asked before something typed is lost: on Account, in the review step, and on
 * each page that changes a group (batch 10.3).
 */
export const DiscardQuestion = ({
  about = "text",
  onDiscard,
  onKeep,
}: {
  /** What would be lost: the words say "dates" for the lesson dates. */
  about?: "text" | "dates";
  onDiscard: () => void;
  onKeep: () => void;
}) => (
  <QuestionDialog
    id="discardQuestion"
    title={
      about === "dates"
        ? "Discard the dates you have picked?"
        : "Discard what you typed?"
    }
    answers={[
      {
        label: about === "dates" ? "Discard them" : "Discard it",
        look: "quiet",
        onClick: onDiscard,
      },
      { label: "Keep editing", look: "primary", safe: true, onClick: onKeep },
    ]}
    onClose={onKeep}
  >
    <p>
      {about === "dates"
        ? "They have not been saved yet."
        : "It has not been saved yet."}
    </p>
  </QuestionDialog>
);
