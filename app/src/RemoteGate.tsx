import { useEffect, useState, type ReactNode } from "react";
import { getAccessToken, useSession } from "./auth-client";
import {
  fetchDocuments,
  withToken,
  type ServerDocuments,
} from "./documents-api";
import { CannotReachSignIn, SignInScreen } from "./SignInScreen";
import { startMode } from "./start-mode";
import { StoreProvider } from "./StoreProvider";

/**
 * Decides what the app shows, and loads her account before the first paint —
 * plan batches 6.2 and 6.3, rewritten in batch 7.5 (state-management.md).
 *
 * **Before her planner opens** (`startMode`, a decision table):
 *
 * - **The session is still being read:** "Loading your planner…".
 * - **Signed in:** her planner, after `GET /api/documents` answers.
 * - **Sign-in cannot be reached:** a message, that her planner is safe, and
 *   **Try again** (batch 7.5; DEF-042).
 * - **Signed out:** the sign-in screen, and nothing else.
 *
 * **There is no planner without a session** (batch 7.5, issue #104, option B).
 * This browser's `localStorage` is not read: a planner kept there before her
 * move stays there, untouched (the design: "not read and not deleted").
 *
 * **Once her planner is open, it stays open** for the life of the page. If the
 * session ends somewhere else, or a later session check fails, the edits on
 * screen must not be dropped with it (review focus 5 of batch 6.2): the next
 * save is refused, she is asked to sign in, and the edit stays. Her own
 * **Sign out** reloads the page (`App.tsx`), which is the one way back to the
 * sign-in screen.
 */

type Committed =
  | { kind: "loading" }
  | { kind: "failed"; message: string }
  | { kind: "open"; initial: ServerDocuments };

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
    withToken(getAccessToken, fetchDocuments).then(
      (initial) => {
        if (current) setCommitted({ kind: "open", initial });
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
      case "sign-in":
        return <SignInScreen />;
      case "cannot-reach-sign-in":
        return <CannotReachSignIn onTryAgain={session.retry} />;
      case "loading":
      case "planner":
        return <Loading />;
    }
  }

  switch (committed.kind) {
    case "open":
      return (
        <StoreProvider
          persistence={{
            getToken: getAccessToken,
            initial: committed.initial,
          }}
        >
          {children}
        </StoreProvider>
      );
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
