import { useEffect, useState, type ReactNode } from "react";
import { getAccessToken, useSession } from "./auth-client";
import {
  fetchDocuments,
  withToken,
  type ServerDocuments,
} from "./documents-api";
import {
  clearIfUnchanged,
  dataOf,
  decideStart,
  moveLocalData,
  prepareUpload,
  serverData,
  unreadableKeys,
  type LocalSnapshot,
  type UploadPlan,
} from "./migration";
import { MoveDataDialog } from "./MoveDataDialog";
import { SignInScreen } from "./SignInScreen";
import { startMode } from "./start-mode";
import { StoreProvider } from "./StoreProvider";
import {
  clearLocalPlannerData,
  listCorruptCopies,
  readLocalSnapshot,
} from "./storage";

/**
 * Chooses the persistence mode, loads the account before the first paint, and
 * decides what happens to this browser's data — plan batches 6.2 and 6.3
 * (state-management.md, "Decided on 2026-11-15").
 *
 * **Before she is signed in** (`startMode`, a decision table):
 *
 * - **No auth URL** (a local development build), or an auth server that cannot
 *   answer: local mode at once, exactly as before.
 * - **The session is still being read:** "Loading your planner…". Painting
 *   the local planner first would show a signed-in teacher a planner that is
 *   not hers, and let her edit it.
 * - **Signed out, and this browser holds planner data:** local mode, as today.
 * - **Signed out, and this browser holds none:** the sign-in screen, and
 *   nothing else (owner, 2026-11-15).
 *
 * **Signed in:** "Loading your planner…" until `GET /api/documents` answers.
 * Then `decideStart` looks at both sides:
 *
 * - this browser holds nothing → her account, as it is;
 * - her account holds nothing → the move dialog (**upload**);
 * - both hold the same → this browser's copy is removed and her account opens;
 * - both hold different data → the move dialog (**choose**), and she decides.
 *
 * **Once remote, it stays remote** for the life of the page. If the session
 * ends somewhere else, the edits on screen must not be dropped with it (review
 * focus 5): the next save is refused, she is asked to sign in, and the edit
 * stays. Her own **Sign out** reloads the page (`App.tsx`), which is the one
 * way back — and with nothing left in this browser, back to the sign-in screen.
 */

type Committed =
  | { kind: "loading" }
  | { kind: "failed"; message: string }
  /**
   * She chose Not now, or Keep: her account is read **again** before it opens.
   * The snapshot from the start is stale when a move stopped halfway, because
   * the `PUT`s that went through left rows behind.
   */
  | { kind: "opening"; notice?: string }
  | {
      kind: "moving";
      server: ServerDocuments;
      local: LocalSnapshot;
      /** Nothing readable to move: only the line about unreadable data. */
      noticeOnly: boolean;
    }
  | {
      kind: "remote";
      initial: ServerDocuments;
      /** Why this browser still holds a copy, when the clean-up did not run. */
      notice?: string;
    };

export const RemoteGate = ({ children }: { children: ReactNode }) => {
  const session = useSession();
  // Read once, on the first render. It decides between the sign-in screen and
  // the local planner, and a planner that is open must not turn into a screen
  // because she deleted her last group.
  const [localIsEmpty] = useState(() => readLocalSnapshot().isEmpty);
  // Remote, or on the way there: the session no longer decides.
  const [committed, setCommitted] = useState<Committed | null>(null);

  const mode = startMode({
    authAvailable: !session.isUnavailable,
    signedIn: session.isSignedIn,
    isPending: session.isPending,
    localIsEmpty,
  });

  useEffect(() => {
    if (committed === null && mode === "remote")
      setCommitted({ kind: "loading" });
  }, [committed, mode]);

  useEffect(() => {
    if (committed?.kind !== "loading") return;
    let current = true;
    withToken(getAccessToken, fetchDocuments).then(
      (server) => {
        if (!current) return;
        // Read now and not at start: this is the moment the decision is made.
        const local = readLocalSnapshot();
        const decision = decideStart(local, server);
        if (
          decision === "upload" ||
          decision === "choose" ||
          decision === "notify"
        ) {
          setCommitted({
            kind: "moving",
            server,
            local,
            noticeOnly: decision === "notify",
          });
          return;
        }
        // Equal on both sides: the account already holds it, so the copy here
        // is removed. A refusal is not fatal — the next load sees the same
        // two equal sides and tries again.
        if (decision === "clear-local") {
          const cleared = clearIfUnchanged(
            local,
            readLocalSnapshot,
            clearLocalPlannerData,
          );
          setCommitted({
            kind: "remote",
            initial: server,
            ...(cleared.cleared ? {} : { notice: cleared.reason }),
          });
          return;
        }
        setCommitted({ kind: "remote", initial: server });
      },
      (error: unknown) => {
        if (current) {
          setCommitted({
            kind: "failed",
            message: error instanceof Error ? error.message : String(error),
          });
        }
      },
    );
    return () => {
      current = false;
    };
  }, [committed?.kind]);

  useEffect(() => {
    if (committed?.kind !== "opening") return;
    const { notice } = committed;
    let current = true;
    withToken(getAccessToken, fetchDocuments).then(
      (initial) => {
        if (current) {
          setCommitted({
            kind: "remote",
            initial,
            ...(notice === undefined ? {} : { notice }),
          });
        }
      },
      (error: unknown) => {
        if (current) {
          setCommitted({
            kind: "failed",
            message: error instanceof Error ? error.message : String(error),
          });
        }
      },
    );
    return () => {
      current = false;
    };
  }, [committed]);

  if (committed === null) {
    switch (mode) {
      case "local":
        return (
          <StoreProvider key="local" persistence={{ kind: "local" }}>
            {children}
          </StoreProvider>
        );
      case "sign-in":
        return <SignInScreen />;
      case "loading":
      case "remote":
        return <Loading />;
    }
  }

  switch (committed.kind) {
    case "remote":
      return (
        <>
          {committed.notice !== undefined && (
            <div role="status" className="storage-notice">
              <p>Your planner is in your account. {committed.notice}</p>
            </div>
          )}
          <StoreProvider
            key="remote"
            persistence={{
              kind: "remote",
              getToken: getAccessToken,
              initial: committed.initial,
            }}
          >
            {children}
          </StoreProvider>
        </>
      );
    case "moving": {
      const { local, server, noticeOnly } = committed;
      return (
        <MoveGate
          local={local}
          server={server}
          plan={prepareUpload(local)}
          noticeOnly={noticeOnly}
          onDone={(initial, notice) => {
            setCommitted({
              kind: "remote",
              initial,
              ...(notice === undefined ? {} : { notice }),
            });
          }}
          onOpen={(notice) => {
            setCommitted({
              kind: "opening",
              ...(notice === undefined ? {} : { notice }),
            });
          }}
        />
      );
    }
    case "failed":
      return (
        <main>
          <div role="alert">
            <p>
              <strong>Your planner could not be loaded.</strong> Nothing has
              been changed. ({committed.message})
            </p>
            <button
              type="button"
              className="primary"
              onClick={() => {
                setCommitted({ kind: "loading" });
              }}
            >
              Try again
            </button>
          </div>
        </main>
      );
    case "loading":
    case "opening":
      return <Loading />;
  }
};

const Loading = () => (
  <main>
    <p role="status">Loading your planner…</p>
  </main>
);

/** The move dialog, with the two things it can do wired to the real world. */
const MoveGate = ({
  local,
  server,
  plan,
  noticeOnly,
  onDone,
  onOpen,
}: {
  local: LocalSnapshot;
  server: ServerDocuments;
  plan: UploadPlan;
  /** Only the line about unreadable data, and a way on. */
  noticeOnly: boolean;
  /** The move went through: open the documents it read back. */
  onDone: (initial: ServerDocuments, notice?: string) => void;
  /** Open her account as it is now: read it again first. */
  onOpen: (notice?: string) => void;
}) => {
  // What her account holds, as the dialog shows it. A move that stops halfway
  // has already written rows to it, so it is read again after a failure; the
  // mode, which is decided once, is not (round 3, review minor 1).
  const [shown, setShown] = useState(server);
  const [status, setStatus] = useState<"ready" | "checking" | "unavailable">(
    "ready",
  );
  const account = serverData(shown);
  const accountHasData =
    serverData(server).groupLessonPlannerData.length > 0 ||
    serverData(server).paymentTemplate !== null;
  return (
    <MoveDataDialog
      mode={noticeOnly ? "notice" : accountHasData ? "choose" : "upload"}
      local={plan.data}
      localBackup={dataOf(local)}
      account={accountHasData ? account : null}
      accountStatus={status}
      repairs={plan.repairs}
      unreadable={{
        live: unreadableKeys(local),
        // Nothing is removed when there is nothing to move.
        copies: noticeOnly ? [] : listCorruptCopies(),
      }}
      onMove={async () => {
        // Upload, read back, compare — and only then clear (`moveLocalData`).
        const result = await moveLocalData(
          local,
          getAccessToken,
          server,
          clearLocalPlannerData,
          readLocalSnapshot,
        );
        if (!result.ok) {
          // Show what her account holds now, not what it held when the dialog
          // opened. A failed read changes nothing on screen.
          setStatus("checking");
          withToken(getAccessToken, fetchDocuments).then(
            (fresh) => {
              setShown(fresh);
              setStatus("ready");
            },
            () => {
              setStatus("unavailable");
            },
          );
          return result;
        }
        // A move that went through but could not clean up is still a move:
        // her account holds her planner. She is told why a copy is still here.
        onDone(result.documents, result.clearError);
        return { ok: true };
      }}
      onKeepAccount={() => {
        // Her choice, made in a second step that offered a backup first. The
        // account is what she keeps, so there is nothing to verify. Removed
        // only if this browser still holds what the dialog showed.
        const cleared = clearIfUnchanged(
          local,
          readLocalSnapshot,
          clearLocalPlannerData,
        );
        onOpen(cleared.cleared ? undefined : cleared.reason);
      }}
      onNotNow={() => {
        // Nothing is removed. The next sign-in asks again. Her account is read
        // again, because a move that stopped halfway has written rows to it.
        onOpen();
      }}
    />
  );
};
