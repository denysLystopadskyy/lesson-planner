/**
 * The start decision, before anything renders — plan batch 6.3.
 *
 * Pure, so the five rules are a decision table in `start-mode.test.ts` and not
 * a browser test. `RemoteGate` asks it on every render until it commits to a
 * mode (state-management.md, "Decided on 2026-11-15").
 *
 * | Rule | Auth available | Pending | Signed in | Local empty | Mode    |
 * | ---- | -------------- | ------- | --------- | ----------- | ------- |
 * | R1   | no             | any     | any       | any         | local   |
 * | R2   | yes            | yes     | any       | any         | loading |
 * | R3   | yes            | no      | yes       | any         | remote  |
 * | R4   | yes            | no      | no        | no          | local   |
 * | R5   | yes            | no      | no        | yes         | sign-in |
 *
 * `remote` is not the end of the decision: the gate then loads her account and
 * `decideStart` (`migration.ts`) says what to do with this browser's data.
 */

export type StartMode = "local" | "sign-in" | "loading" | "remote";

export type StartInput = {
  /** A sign-in server is configured and answered. False with no auth URL. */
  authAvailable: boolean;
  signedIn: boolean;
  /** The session request is still on its way. */
  isPending: boolean;
  /** This browser holds no planner data: no groups and no template. */
  localIsEmpty: boolean;
};

export const startMode = ({
  authAvailable,
  signedIn,
  isPending,
  localIsEmpty,
}: StartInput): StartMode => {
  // R1. Nowhere to sign in to: the planner as it always was.
  if (!authAvailable) return "local";
  // R2. Painting the local planner first would show a signed-in teacher a
  // planner that is not hers (batch 6.2), or a sign-in screen to someone who
  // is about to be recognised.
  if (isPending) return "loading";
  // R3.
  if (signedIn) return "remote";
  // R4 and R5 (owner decisions, 2026-11-15).
  return localIsEmpty ? "sign-in" : "local";
};
