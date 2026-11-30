import { useState } from "react";
import { Dialog } from "./Dialog";
import type { EraseResult } from "./erase-account";

/**
 * "Delete my account and data" — the confirmation, plan batch 6.5.
 *
 * The same pattern as the Keep confirmation of batch 6.3
 * (`MoveDataDialog`): **the button that deletes does not have the focus**.
 * "Download a backup first" is the first button and has it, so an Enter
 * pressed the moment the dialog opens saves a file and removes nothing.
 *
 * It names what goes: her planner with its counts, every earlier saved
 * version, and her sign-in record. It does not promise more than the app can
 * do. The sign-in record is deleted by asking Neon, which may refuse; when it
 * does, the result says so and says who removes it.
 *
 * Three states. **Confirm** (Escape and Cancel close it). **Busy** (nothing
 * closes it; a half-finished erasure is not a place to leave from). **Done**,
 * or **failed**: a failure means the rows were not deleted, nothing else ran,
 * and the buttons stay so she can try again.
 */

type Props = {
  /** What would go, as the counts line of a backup. */
  summary: string;
  onBackup: () => void;
  onErase: () => Promise<EraseResult>;
  onCancel: () => void;
  /** After a finished erasure: the page loads again, as it does after sign-out. */
  onFinished: () => void;
};

type Phase =
  | { kind: "confirm"; error: string | null }
  | { kind: "busy" }
  | { kind: "done"; authUserDeleted: boolean; signedOut: boolean };

export const EraseAccountDialog = ({
  summary,
  onBackup,
  onErase,
  onCancel,
  onFinished,
}: Props) => {
  const [phase, setPhase] = useState<Phase>({ kind: "confirm", error: null });

  const erase = () => {
    setPhase({ kind: "busy" });
    void onErase().then((result) => {
      setPhase(
        result.ok
          ? {
              kind: "done",
              authUserDeleted: result.authUserDeleted,
              signedOut: result.signedOut,
            }
          : { kind: "confirm", error: result.error },
      );
    });
  };

  if (phase.kind === "done") {
    return (
      <Dialog
        id="eraseAccountModal"
        label="Your account and data are deleted"
        onClose={() => undefined}
      >
        <div className="modal">
          <h3>Your account and data are deleted</h3>
          <p>
            Your planner and every earlier saved version of it are deleted from
            your account.
            {phase.signedOut
              ? " You are signed out."
              : " You could not be signed out from here: use Sign out."}
          </p>
          {!phase.authUserDeleted && (
            <p role="status">
              <strong>
                Your sign-in record could not be deleted from here.
              </strong>{" "}
              It holds only the name and e-mail address your Google account
              gave. Ask the owner of this app to delete it.
            </p>
          )}
          <div className="dialog-actions no-rule">
            <button
              type="button"
              className="primary"
              autoFocus
              onClick={onFinished}
            >
              Close
            </button>
          </div>
        </div>
      </Dialog>
    );
  }

  const busy = phase.kind === "busy";
  return (
    <Dialog
      id="eraseAccountModal"
      label="Delete your account and data?"
      describedBy="eraseWarning"
      onClose={busy ? () => undefined : onCancel}
    >
      <div className="modal">
        <h3>Delete your account and data?</h3>
        <p id="eraseWarning">
          This deletes, for good: your planner in your account ({summary}),
          every earlier saved version of it, and your sign-in record. It cannot
          be undone, and this app cannot bring any of it back.
        </p>
        <p>
          The sign-in record is deleted by asking the sign-in service. If it
          refuses, you are told, and the owner of this app deletes it for you.
          If you may want your planner later, download a backup first.
        </p>
        {phase.kind === "confirm" && phase.error !== null && (
          <div role="alert" className="storage-error">
            <p>
              <strong>Nothing was deleted.</strong> Your account is as it was. (
              {phase.error})
            </p>
          </div>
        )}
        <div className="dialog-actions no-rule">
          <button
            type="button"
            className="primary"
            autoFocus
            disabled={busy}
            onClick={onBackup}
          >
            Download a backup first
          </button>
          <button
            type="button"
            className="danger"
            disabled={busy}
            onClick={erase}
          >
            Yes, delete my account and data
          </button>
          <button type="button" disabled={busy} onClick={onCancel}>
            Cancel
          </button>
        </div>
      </div>
    </Dialog>
  );
};
