/**
 * The start decision, before anything renders — plan batch 6.3, rewritten in
 * batch 7.5.
 *
 * Pure, so the rules are a decision table in `start-mode.test.ts` and not a
 * browser test. `RemoteGate` asks it on every render until it commits to her
 * planner (state-management.md).
 *
 * | Rule | Pending | Signed in | Unavailable | Mode                   |
 * | ---- | ------- | --------- | ----------- | ---------------------- |
 * | A1   | yes     | –         | –           | `loading`              |
 * | A2   | no      | yes       | –           | `planner`              |
 * | A3   | no      | no        | yes         | `cannot-reach-sign-in` |
 * | A4   | no      | no        | no          | `sign-in`              |
 *
 * **An editable planner never appears without a session** (batch 7.5, issue
 * #104, option B). Until then two rules opened the planner kept in this
 * browser: "sign-in cannot be reached" (DEF-042) and "signed out, with data
 * here". Both are gone, and so is the browser's own data as an input.
 *
 * `planner` is not the end of the decision: the gate then reads her account.
 */

export type StartMode =
  "loading" | "planner" | "sign-in" | "cannot-reach-sign-in";

export type StartInput = {
  /** The session request is still on its way. */
  isPending: boolean;
  /** A session is held. */
  signedIn: boolean;
  /**
   * Sign-in cannot be reached: the build has no sign-in URL, or the session
   * request failed with anything but a 401 (`useSession` in `auth-client.ts`).
   */
  unavailable: boolean;
};

export const startMode = ({
  isPending,
  signedIn,
  unavailable,
}: StartInput): StartMode => {
  // A1. Showing anything else first would flash the sign-in screen at a
  // teacher who is about to be recognised.
  if (isPending) return "loading";
  // A2. A held session wins over a later check that failed (batch 7.5,
  // ruling 3): the gate reads her account, and says so if it cannot.
  if (signedIn) return "planner";
  // A3 and A4.
  return unavailable ? "cannot-reach-sign-in" : "sign-in";
};
