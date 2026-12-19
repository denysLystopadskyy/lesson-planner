import { useEffect, useState, type ReactNode } from "react";
import type { Planner } from "../../shared/planner/types";
import { getAccessToken, useSession } from "./auth-client";
import { createBackup, serializeBackup } from "./backup";
import { ApiError, fetchDocuments, withToken } from "./documents-api";
import { backupFilename, downloadFile } from "./download";
import { browserTimeZone, openPlanner } from "./planner-api";
import { loadedFromServer } from "./remote-sync";
import { CannotReachSignIn, SignInScreen } from "./SignInScreen";
import { startMode } from "./start-mode";
import { DEFAULT_CURRENCY } from "./types";
import { StoreProvider } from "./StoreProvider";

/**
 * Decides what the app shows, and opens her planner before the first paint —
 * plan batches 6.2, 6.3 and 7.5, and since batch 8.6b through
 * `POST /api/planner/open` (state-management.md).
 *
 * **Before her planner opens** (`startMode`, a decision table):
 *
 * - **The session is still being read:** "Loading your planner…".
 * - **Signed in:** her planner, after `open` answers. **The first `open` of an
 *   account moves her old document into the tables** (batch 8.3), in one
 *   transaction, and compares the result before it commits.
 * - **Sign-in cannot be reached:** a message and **Try again** (batch 7.5).
 * - **Signed out:** the sign-in screen, and nothing else.
 *
 * **When `open` fails** (equivalence partitioning of its answer):
 *
 * - `422`, **the move failed**: "Your planner could not be opened in the new
 *   version. Nothing was changed." with **Try again** and **Download a
 *   backup**. A failed move leaves the account as it was, so the backup reads
 *   the old documents (`GET /api/documents`), as the old version would.
 * - `503`, **closed for a few minutes**: the owner is taking the planner back
 *   to the old version (the return runbook sets `locked`). **Try again**.
 * - anything else: "Your planner could not be loaded." and **Try again**.
 *
 * `open` sends the browser's time zone by its canonical name (DEF-048); the
 * server keeps the one of the first `open`.
 *
 * **Once her planner is open, it stays open** for the life of the page: a
 * session that ends somewhere else must not drop the edits on screen (review
 * focus 5 of batch 6.2). Her own **Sign out** reloads the page.
 */

type Committed =
  | { kind: "loading" }
  | { kind: "failed"; status: number; message: string }
  | { kind: "open"; initial: Planner; timeZone: string };

export const RemoteGate = ({ children }: { children: ReactNode }) => {
  const session = useSession();
  // On the way to her planner, or open: the session no longer decides.
  const [committed, setCommitted] = useState<Committed | null>(null);

  const mode = startMode({
    isPending: session.isPending,
    signedIn: session.isSignedIn,
    unavailable: session.isUnavailable,
  });

  useEffect(() => {
    if (committed === null && mode === "planner")
      setCommitted({ kind: "loading" });
  }, [committed, mode]);

  useEffect(() => {
    if (committed?.kind !== "loading") return;
    let current = true;
    const timeZone = browserTimeZone();
    withToken(getAccessToken, (token) => openPlanner(token, timeZone)).then(
      (initial) => {
        if (current) setCommitted({ kind: "open", initial, timeZone });
      },
      (error: unknown) => {
        if (current) {
          setCommitted({
            kind: "failed",
            status: error instanceof ApiError ? error.status : 0,
            message: error instanceof Error ? error.message : String(error),
          });
        }
      },
    );
    return () => {
      current = false;
    };
  }, [committed?.kind]);

  if (committed === null) {
    switch (mode) {
      case "sign-in":
        return <SignInScreen />;
      case "cannot-reach-sign-in":
        return <CannotReachSignIn onTryAgain={session.retry} />;
      case "loading":
      case "planner":
        return <Loading />;
    }
  }

  const tryAgain = () => {
    setCommitted({ kind: "loading" });
  };

  switch (committed.kind) {
    case "open":
      return (
        <StoreProvider
          persistence={{
            getToken: getAccessToken,
            initial: committed.initial,
            timeZone: committed.timeZone,
          }}
        >
          {children}
        </StoreProvider>
      );
    case "failed":
      if (committed.status === 422) {
        return <MoveFailed onTryAgain={tryAgain} />;
      }
      return (
        <main>
          <div role="alert">
            <p>
              {committed.status === 503 ? (
                <>
                  <strong>Your planner is closed for a few minutes.</strong>{" "}
                  It is being looked after. Nothing has been changed.
                </>
              ) : (
                <>
                  <strong>Your planner could not be loaded.</strong> Nothing
                  has been changed. ({committed.message})
                </>
              )}
            </p>
            <button type="button" className="primary" onClick={tryAgain}>
              Try again
            </button>
          </div>
        </main>
      );
    case "loading":
      return <Loading />;
  }
};

/**
 * The move of her old document failed (`open` answered `422`): the design,
 * "Moving her data". The account is as it was, so the backup reads the old
 * documents and is a version 1 file, which this version reads back too.
 */
const MoveFailed = ({ onTryAgain }: { onTryAgain: () => void }) => {
  const [backupProblem, setBackupProblem] = useState<string | null>(null);

  const downloadBackup = () => {
    setBackupProblem(null);
    withToken(getAccessToken, fetchDocuments).then(
      (documents) => {
        const loaded = loadedFromServer(documents);
        const now = new Date();
        const backup = createBackup(
          {
            groupLessonPlannerData: loaded.groups.ok ? loaded.groups.value : [],
            groupLessonPlannerSettings: loaded.settings.ok
              ? loaded.settings.value
              : { defaultCurrency: DEFAULT_CURRENCY },
            paymentTemplate: loaded.template,
          },
          now,
          window.location.origin,
        );
        downloadFile(
          serializeBackup(backup),
          backupFilename(now),
          "application/json",
        );
      },
      (error: unknown) => {
        setBackupProblem(error instanceof Error ? error.message : String(error));
      },
    );
  };

  return (
    <main>
      <div role="alert">
        <p>
          <strong>
            Your planner could not be opened in the new version.
          </strong>{" "}
          Nothing was changed.
        </p>
        <div className="dialog-actions no-rule">
          <button type="button" className="primary" onClick={onTryAgain}>
            Try again
          </button>
          <button type="button" onClick={downloadBackup}>
            Download a backup
          </button>
        </div>
        {backupProblem !== null && (
          <p>The backup could not be made. ({backupProblem})</p>
        )}
      </div>
    </main>
  );
};

const Loading = () => (
  <main>
    <p role="status">Loading your planner…</p>
  </main>
);
