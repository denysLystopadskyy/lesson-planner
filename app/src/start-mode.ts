/**
 * The start decision, before anything renders — plan batch 6.3.
 *
 * (Red-commit stub: the body arrives in the Green commit.)
 */

export type StartMode = "local" | "sign-in" | "loading" | "remote";

export type StartInput = {
  /** A sign-in server is configured and answered. False on GitHub Pages. */
  authAvailable: boolean;
  signedIn: boolean;
  /** The session request is still on its way. */
  isPending: boolean;
  /** This browser holds no planner data: no groups and no template. */
  localIsEmpty: boolean;
};

// eslint-disable-next-line @typescript-eslint/no-unused-vars -- Red-commit stub.
export const startMode = (_input: StartInput): StartMode => {
  throw new Error("not implemented");
};
