import { useEffect, useRef, type ReactNode } from "react";
import type { NoticeWords } from "./account-questions";
import styles from "./AccountView.module.css";
import { cx } from "./cx";
import { unknownZoneNote } from "./lesson-times";

/**
 * The page Account (plan batch 10.2, the approved demo): the defaults for new
 * groups, the text of the payment message, the time zone, the files, who is
 * signed in, and the two ways to delete.
 *
 * A route (`#/account`) and not a dialog, so the browser's Back leaves it and
 * a link to it works. `App` has the state and the questions; this file has the
 * order and the words.
 *
 * The ids of the file buttons and of **Clear All Data** are those of the old
 * toolbar, and so are their words: the teacher's written steps quote them.
 */

type Props = {
  email: string;
  timeZone: string;
  /** `DefaultsForm` and `MessageTextForm`, with the state of `App`. */
  defaultsForm: ReactNode;
  messageTextForm: ReactNode;
  /** How Clear All Data stands, after she said yes to it. */
  clear: NoticeWords | null;
  /** The backup that was loaded had no default price and no length. */
  olderBackup: boolean;
  /**
   * Rises when the whole planner was replaced from here. What she must see is
   * at the top of the page then, and the button she pressed is far below it.
   */
  replacements: number;
  onBackToPlanner: () => void;
  onChangeTimeZone: () => void;
  onSaveBackup: () => void;
  onLoadBackup: (file: File) => void;
  onSaveCsv: () => void;
  onLoadCsv: (file: File) => void;
  onSignOut: () => void;
  onClearAll: () => void;
  /** Opens the confirmation. Deleting happens only after it (batch 6.5). */
  onDeleteAccount: () => void;
};

export const AccountView = ({
  email,
  timeZone,
  defaultsForm,
  messageTextForm,
  clear,
  olderBackup,
  replacements,
  onBackToPlanner,
  onChangeTimeZone,
  onSaveBackup,
  onLoadBackup,
  onSaveCsv,
  onLoadCsv,
  onSignOut,
  onClearAll,
  onDeleteAccount,
}: Props) => {
  const heading = useRef<HTMLHeadingElement>(null);
  const seen = useRef(replacements);
  // After the question has closed and has given the focus back.
  useEffect(() => {
    if (seen.current === replacements) return;
    seen.current = replacements;
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, [replacements]);

  const zoneNote = unknownZoneNote(timeZone);
  return (
    <section className={cx(styles.account)} aria-labelledby="account-heading">
      <div className={cx(styles.head)}>
        <h2 id="account-heading" ref={heading} tabIndex={-1}>
          Account
        </h2>
        <button type="button" className="quiet" onClick={onBackToPlanner}>
          Back to the planner
        </button>
      </div>

      {clear !== null && (
        <p role="status" className="info-notice">
          <strong>{clear.strong}</strong> {clear.rest}
        </p>
      )}

      <Card
        id="account-defaults"
        title="Defaults for new groups"
        lead="A change here is for groups that you add later. Your groups keep their values."
      >
        {olderBackup && (
          <p role="status" className="info-notice">
            <strong>The backup is from an older version.</strong> It had no
            price and no lesson length, so they are 0 and 90 minutes now.
          </p>
        )}
        {defaultsForm}
      </Card>

      <Card
        id="account-message"
        title="Payment message"
        lead="One text for all groups. A change reaches every message that you copy from now on."
      >
        {messageTextForm}
      </Card>

      {/* Changed in a dialog of its own, so that the change is an editor like
          the others (docs/plan/p8-07-lesson-times.md, decision 6). */}
      <Card id="account-time-zone" title="Time zone">
        <Row
          name={timeZone}
          about="“Today” and new lessons follow this zone."
          note={zoneNote}
        >
          <button type="button" onClick={onChangeTimeZone}>
            Change time zone
          </button>
        </Row>
      </Card>

      <Card id="account-files" title="Backup and files">
        <Row
          name="Backup"
          about="Everything in your planner, with the defaults and the message text."
        >
          <button id="saveBackupBtn" type="button" onClick={onSaveBackup}>
            Save Backup
          </button>
          <FileButton
            id="loadBackupBtn"
            inputId="backupInput"
            accept="application/json,.json"
            onFile={onLoadBackup}
          >
            Load Backup
          </FileButton>
        </Row>
        <Row
          name="CSV, for a spreadsheet"
          about="Groups, dates and prices only. Loading one keeps your defaults and your text."
        >
          <button id="saveCsvBtn" type="button" onClick={onSaveCsv}>
            Save CSV
          </button>
          <FileButton
            id="loadCsvBtn"
            inputId="csvInput"
            accept=".csv"
            onFile={onLoadCsv}
          >
            Load CSV
          </FileButton>
        </Row>
      </Card>

      <Card id="account-signed-in" title="Signed in">
        <Row
          name={<span data-testid="account-email">{email}</span>}
          about="Your planner is saved in your account. Signing out does not delete it."
        >
          <button type="button" onClick={onSignOut}>
            Sign out
          </button>
        </Row>
      </Card>

      <Card id="account-delete" title="Delete your data">
        <Row
          name="Start again with an empty planner"
          about="Deletes all groups and lessons, your message text and your defaults. Your account stays."
        >
          <button
            id="clearDataBtn"
            type="button"
            className="danger"
            onClick={onClearAll}
          >
            Clear All Data
          </button>
        </Row>
        <Row
          name="Leave the app"
          about="Removes your planner, every earlier version of it and your sign-in record."
        >
          <button type="button" className="danger" onClick={onDeleteAccount}>
            Delete my account and data
          </button>
        </Row>
      </Card>
    </section>
  );
};

const Card = ({
  id,
  title,
  lead,
  children,
}: {
  id: string;
  title: string;
  lead?: string;
  children: ReactNode;
}) => (
  <section className={cx(styles.card)} aria-labelledby={id}>
    <div>
      <h3 id={id}>{title}</h3>
      {lead !== undefined && <p className={cx(styles.lead)}>{lead}</p>}
    </div>
    {children}
  </section>
);

/** What it is, one line about it, and its buttons. */
const Row = ({
  name,
  about,
  note = null,
  children,
}: {
  name: ReactNode;
  about: string;
  note?: string | null;
  children: ReactNode;
}) => (
  <div className={cx(styles.row)}>
    <div className={cx(styles.what)}>
      <p className={cx(styles.name)}>{name}</p>
      <p className={cx(styles.about)}>{about}</p>
      {note !== null && <p>{note}</p>}
    </div>
    <div className={cx(styles.buttons)}>{children}</div>
  </div>
);

/**
 * A button that opens the file chooser. The input is `display: none`, which
 * also keeps it out of the tab order: the button is the control.
 */
const FileButton = ({
  id,
  inputId,
  accept,
  onFile,
  children,
}: {
  id: string;
  inputId: string;
  accept: string;
  onFile: (file: File) => void;
  children: string;
}) => {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <button
        id={id}
        type="button"
        onClick={() => {
          input.current?.click();
        }}
      >
        {children}
      </button>
      <input
        id={inputId}
        ref={input}
        type="file"
        accept={accept}
        className="file-input"
        onChange={(event) => {
          const file = event.target.files?.[0];
          // Reset, so that the same file chosen again is a change again. The
          // file itself stays readable.
          event.target.value = "";
          if (file !== undefined) onFile(file);
        }}
      />
    </>
  );
};
