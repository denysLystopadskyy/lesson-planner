import { useEffect, useState, type ReactNode } from "react";
import { getAccessToken, useSession } from "./auth-client";
import {
  fetchDocuments,
  withToken,
  type ServerDocuments,
} from "./documents-api";
import {
  dataOf,
  decideStart,
  moveLocalData,
  prepareUpload,
  serverData,
  type LocalSnapshot,
  type UploadPlan,
} from "./migration";
import { MoveDataDialog } from "./MoveDataDialog";
import { SignInScreen } from "./SignInScreen";
import { startMode } from "./start-mode";
import { StoreProvider } from "./StoreProvider";
import { clearLocalPlannerData, readLocalSnapshot } from "./storage";

/**
 * Chooses the persistence mode, loads the account before the first paint, and
 * decides what happens to this browser's data — plan batches 6.2 and 6.3
 * (state-management.md, "Decided on 2026-11-15").
 *
 * **Before she is signed in** (`startMode`, a decision table):
 *
 * - **No auth URL** (the GitHub Pages build), or an auth server that cannot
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
  | { kind: "moving"; server: ServerDocuments; local: LocalSnapshot }
  | { kind: "remote"; initial: ServerDocuments };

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
        if (decision === "upload" || decision === "choose") {
          setCommitted({ kind: "moving", server, local });
          return;
        }
        // Equal on both sides: the account already holds it, so the copy here
        // is removed. A refusal is not fatal — the next load sees the same
        // two equal sides and tries again.
        if (decision === "clear-local") clearLocalPlannerData();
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
      );
    case "moving": {
      const { local, server } = committed;
      const plan = prepareUpload(local);
      return (
        <MoveGate
          local={local}
          server={server}
          plan={"error" in plan ? null : plan}
          onDone={(initial) => {
            setCommitted({ kind: "remote", initial });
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
  onDone,
}: {
  local: LocalSnapshot;
  server: ServerDocuments;
  plan: UploadPlan | null;
  onDone: (initial: ServerDocuments) => void;
}) => {
  const account = serverData(server);
  const accountHasData =
    account.groupLessonPlannerData.length > 0 ||
    account.paymentTemplate !== null;
  return (
    <MoveDataDialog
      mode={accountHasData ? "choose" : "upload"}
      local={plan?.data ?? dataOf(local)}
      localBackup={dataOf(local)}
      account={accountHasData ? account : null}
      repairs={plan?.repairs ?? []}
      onMove={async () => {
        // Upload, read back, compare — and only then clear (`moveLocalData`).
        const result = await moveLocalData(
          local,
          getAccessToken,
          server,
          clearLocalPlannerData,
          readLocalSnapshot,
        );
        if (!result.ok) return result;
        onDone(result.documents);
        return { ok: true };
      }}
      onKeepAccount={() => {
        // Her choice, with a backup of this browser's data offered first. The
        // account is what she keeps, so there is nothing to verify; the copy
        // here is removed so the question is not asked again.
        clearLocalPlannerData();
        onDone(server);
      }}
    />
  );
};
