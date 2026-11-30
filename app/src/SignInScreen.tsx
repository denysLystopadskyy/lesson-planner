import { signInWithGoogle } from "./auth-client";
import { CalendarIcon } from "./icons";
import styles from "./SignInScreen.module.css";

/**
 * The only thing a signed-out visitor sees when this browser holds no planner
 * data and sign-in is available — plan batch 6.3, owner decision of
 * 2026-11-15.
 *
 * An empty planner for someone who cannot save anything anywhere would be a
 * page that invites work it cannot keep, so there is no planner: the app's
 * name, one line, one button. Sign-in starts **from the click** and from
 * nothing else (security-auth.md). `data-testid="sign-in-screen"` is a new
 * testid, added to the contract in the same commit.
 */
export const SignInScreen = () => (
  <main className={styles["screen"]} data-testid="sign-in-screen">
    <h1 className={styles["title"]}>
      <CalendarIcon size="1.1em" />
      <span>Group Lesson Planner</span>
    </h1>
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
