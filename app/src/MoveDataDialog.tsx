import { useState } from "react";
import {
  countsLine,
  createBackup,
  serializeBackup,
  type BackupData,
} from "./backup";
import { Dialog } from "./Dialog";
import type { DocumentKey } from "./documents-api";
import { backupFilename, downloadFile } from "./download";

/**
 * Moving this browser's planner into her account — plan batch 6.3.
 *
 * Two cases, one dialog:
 *
 * - **upload:** her account is empty and this browser holds a planner. She
 *   sees what would go, and what was mended on the way (the move sends the
 *   data the app loaded, after its repairs — owner decision, 2026-11-16).
 * - **choose:** both hold data and they differ. Nothing is decided for her:
 *   she sees both sides and chooses which to keep. Each side can be saved to a
 *   file **first**, because one of the two is about to go.
 *
 * Escape and the backdrop do nothing: the planner cannot open until she has
 * chosen, and a dialog that closes into nothing would be a dead end.
 *
 * What a failure says is the point of risk R8: the move **stopped, and nothing
 * was removed from this browser**. The buttons stay, so she can try again.
 */

type Props = {
  mode: "upload" | "choose" | "notice";
  /** What would be sent: this browser's data after every repair. */
  local: BackupData;
  /**
   * What this browser holds as the app loaded it, before the move's own
   * repairs. A backup keeps this, so a value the move would leave out is still
   * in the file.
   */
  localBackup: BackupData;
  /** What her account holds. `choose` only. */
  account: BackupData | null;
  /**
   * Whether `account` is what her account holds now. After a Replace that
   * stopped halfway it is read again; until the answer comes there is no count
   * to show, and if it does not come there is none to trust.
   */
  accountStatus: "ready" | "checking" | "unavailable";
  /** Every repair behind `local`, in plain words. */
  repairs: string[];
  /**
   * What this browser holds that could not be read: the stored values
   * (`live`), which are not moved and not cleared, and the copies the app made
   * of them (`copies`), which are removed after the move.
   */
  unreadable: { live: DocumentKey[]; copies: DocumentKey[] };
  /** Moving: send this browser's data (and clear it once it is confirmed). */
  onMove: () => Promise<{ ok: true } | { ok: false; error: string }>;
  /**
   * `choose` only: take the account as it is, and clear this browser. Called
   * only after she has confirmed it in a second step.
   */
  onKeepAccount: () => void;
  /** Open her account as it is, and leave this browser alone. Asked again next time. */
  onNotNow: () => void;
};

const WHAT: Record<DocumentKey, string> = {
  data: "groups",
  settings: "settings",
  template: "template",
};

const names = (keys: DocumentKey[]): string =>
  keys.map((key) => WHAT[key]).join(", ");

const saveBackup = (data: BackupData): void => {
  const now = new Date();
  downloadFile(
    serializeBackup(createBackup(data, now, window.location.origin)),
    backupFilename(now),
    "application/json",
  );
};

export const MoveDataDialog = ({
  mode,
  local,
  localBackup,
  account,
  accountStatus,
  repairs,
  unreadable,
  onMove,
  onKeepAccount,
  onNotNow,
}: Props) => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // The second step of "Keep my account's data", which deletes a copy that may
  // be the only one. A first click only opens it.
  const [confirmingKeep, setConfirmingKeep] = useState(false);

  const move = () => {
    setBusy(true);
    setError(null);
    void onMove().then((result) => {
      // On success the gate replaces this dialog; only a failure stays.
      if (!result.ok) {
        setError(result.error);
        setBusy(false);
      }
    });
  };

  if (confirmingKeep) {
    return (
      <Dialog
        id="moveDataModal"
        label="Delete this browser's copy?"
        describedBy="keepWarning"
        onClose={() => undefined}
      >
        <div className="modal">
          <h3>Delete this browser&apos;s copy?</h3>
          <p id="keepWarning">
            This browser&apos;s copy of your planner will be deleted:{" "}
            {countsLine(local)}. Your account&apos;s planner stays as it is
            {accountStatus === "ready" && account !== null
              ? ` (${countsLine(account)})`
              : ". Your account could not be checked just now, so no count is shown"}
            .
          </p>
          <p>
            If you may want this browser&apos;s copy later, download a backup
            first. A deleted copy cannot be brought back.
          </p>
          <div className="dialog-actions no-rule">
            <button
              type="button"
              className="primary"
              autoFocus
              onClick={() => {
                saveBackup(localBackup);
              }}
            >
              Download a backup first
            </button>
            <button type="button" onClick={onKeepAccount}>
              Delete this browser&apos;s copy and keep my account&apos;s data
            </button>
            <button
              type="button"
              onClick={() => {
                setConfirmingKeep(false);
              }}
            >
              Back
            </button>
          </div>
        </div>
      </Dialog>
    );
  }

  const title =
    mode === "upload"
      ? "Move your planner to your account"
      : mode === "notice"
        ? "Some of the data in this browser could not be read"
        : "This browser and your account hold different planners";

  return (
    <Dialog
      id="moveDataModal"
      label={title}
      describedBy={mode === "notice" ? "unreadableNote" : undefined}
      onClose={() => undefined}
    >
      <div className="modal">
        <h3>{title}</h3>
        {mode === "notice" ? (
          <p>
            There is nothing here that can be moved to your account. Your
            account opens as it is, and this browser is left alone.
          </p>
        ) : mode === "upload" ? (
          <p>
            This browser holds a planner and your account holds none. Moving it
            saves it in your account. Only after it has been read back and
            checked is it removed from this browser. <strong>Not now</strong>{" "}
            removes nothing: you are asked again the next time you sign in.
          </p>
        ) : (
          <p>
            Choose which one to keep. The other is removed from where it is now.
            You can save either to a file first, and <strong>Not now</strong>{" "}
            removes nothing: you are asked again the next time you sign in.
          </p>
        )}
        {mode !== "notice" && (
          <ul>
            <li>This browser: {countsLine(local)}</li>
            {mode === "choose" && account !== null && (
              <li>
                {/* A live region: the change from "checking" to the counts, or
                    to "could not be checked", is announced. */}
                <span role="status">
                  {accountStatus === "ready"
                    ? `Your account: ${countsLine(account)}`
                    : accountStatus === "checking"
                      ? "Your account: checking your account…"
                      : "Your account could not be checked just now."}
                </span>
              </li>
            )}
          </ul>
        )}
        {(unreadable.live.length > 0 || unreadable.copies.length > 0) && (
          <div className="storage-notice" id="unreadableNote">
            <p>
              <strong>
                Data that could not be read:{" "}
                {names(
                  unreadable.live.length > 0
                    ? unreadable.live
                    : unreadable.copies,
                )}
                .
              </strong>
              {unreadable.live.length > 0 && (
                <>
                  {" "}
                  It is not moved. The stored value stays in this browser as it
                  is.
                </>
              )}
              {unreadable.copies.length > 0 && (
                <>
                  {" "}
                  The saved copy the app made of it ({names(unreadable.copies)})
                  is removed with this browser&apos;s copy after the move.
                </>
              )}{" "}
              The backup file does not hold it.
              {mode !== "notice" && unreadable.live.includes("data") && (
                <> Your account&apos;s groups are not changed by the move.</>
              )}
            </p>
          </div>
        )}
        {repairs.length > 0 && (
          <div className="storage-notice">
            <p>
              Some stored values had to be mended before they could be saved in
              your account:
            </p>
            <ul>
              {repairs.map((repair) => (
                <li key={repair}>{repair}</li>
              ))}
            </ul>
          </div>
        )}
        {error !== null && (
          <div role="alert" className="storage-error">
            <p>
              <strong>The move did not finish.</strong> Nothing was removed from
              this browser. ({error})
            </p>
          </div>
        )}
        <div className="dialog-actions no-rule">
          {mode === "notice" ? (
            <button
              type="button"
              className="primary"
              autoFocus
              onClick={onNotNow}
            >
              Continue to my account
            </button>
          ) : mode === "upload" ? (
            <>
              <button
                type="button"
                className="primary"
                autoFocus
                disabled={busy}
                onClick={move}
              >
                Move to my account
              </button>
              <button
                type="button"
                onClick={() => {
                  saveBackup(localBackup);
                }}
              >
                Download a backup first
              </button>
            </>
          ) : (
            <>
              {/* The first button, and the one with the focus, is a backup:
                  nothing here deletes anything, so an Enter pressed the moment
                  the dialog opens is safe (review of batch 6.3, I1). */}
              <button
                type="button"
                className="primary"
                autoFocus
                onClick={() => {
                  saveBackup(localBackup);
                }}
              >
                Download a backup of this browser&apos;s data
              </button>
              {account !== null && accountStatus === "ready" && (
                <button
                  type="button"
                  onClick={() => {
                    saveBackup(account);
                  }}
                >
                  Download a backup of my account&apos;s data
                </button>
              )}
              <button type="button" disabled={busy} onClick={move}>
                Replace with this browser&apos;s data
              </button>
              <button
                type="button"
                disabled={busy || accountStatus === "checking"}
                onClick={() => {
                  setConfirmingKeep(true);
                }}
              >
                Keep my account&apos;s data
              </button>
            </>
          )}
          {/* A way out of either case: her account opens as it is, this
              browser keeps everything, and she is asked again next time (I3). */}
          {mode !== "notice" && (
            <button type="button" disabled={busy} onClick={onNotNow}>
              Not now
            </button>
          )}
        </div>
      </div>
    </Dialog>
  );
};
