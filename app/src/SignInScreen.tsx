import { signInWithGoogle } from "./auth-client";
import { CalendarIcon } from "./icons";
import styles from "./SignInScreen.module.css";

/**
 * The only thing a signed-out visitor sees — plan batch 6.3, owner decision of
 * 2026-11-15. Since batch 7.5 it is shown whatever this browser holds: there
 * is no planner without a session.
 *
 * The app's name, one line, one button. Sign-in starts **from the click** and
 * from nothing else (security-auth.md). `data-testid="sign-in-screen"` is in
 * the testid contract.
 */
export const SignInScreen = () => (
  <main className={styles["screen"]} data-testid="sign-in-screen">
    <Title />
    <p className={styles["line"]}>Sign in to open your planner</p>
    <button
      type="button"
      className="primary"
      onClick={() => {
        void signInWithGoogle();
      }}
    >
      Sign in with Google
    </button>
  </main>
);

/**
 * What she sees when sign-in cannot be reached — plan batch 7.5, the words of
 * the design ("The signed-out planner goes"). DEF-042: this used to be an
 * empty planner she could edit.
 *
 * It says what is wrong, that nothing of hers is at risk, and gives one way on.
 * An alert, because it is the answer to opening the app: there is nothing else
 * on the page to read first.
 */
export const CannotReachSignIn = ({
  onTryAgain,
}: {
  onTryAgain: () => void;
}) => (
  <main className={styles["screen"]}>
    <Title />
    <div role="alert" className={styles["alert"]}>
      <p className={styles["line"]}>
        We can&apos;t reach sign-in right now. Your planner is safe in your
        account.
      </p>
      <button type="button" className="primary" onClick={onTryAgain}>
        Try again
      </button>
    </div>
  </main>
);

const Title = () => (
  <h1 className={styles["title"]}>
    <CalendarIcon size="1.1em" />
    <span>Group Lesson Planner</span>
  </h1>
);
