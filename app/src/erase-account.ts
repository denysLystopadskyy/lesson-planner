/**
 * Erasing the account — plan batch 6.5. Not written yet (Red).
 */
export type EraseResult =
  | { ok: false; error: string }
  | { ok: true; authUserDeleted: boolean; signedOut: boolean };

export type EraseSteps = {
  deleteRows: () => Promise<unknown>;
  deleteAuthUser: () => Promise<{ ok: boolean; error?: string }>;
  signOut: () => Promise<void>;
};

export const eraseAccount = (steps: EraseSteps): Promise<EraseResult> =>
  Promise.reject(new Error(`not implemented (${typeof steps})`));
