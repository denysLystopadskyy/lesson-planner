/**
 * Erasing the account — plan batch 6.5, in three steps and in this order.
 *
 * 1. **The rows.** `DELETE /api/planner` since batch 8.6b (every row of the
 *    account: the planner, its history and the old documents; before, it was
 *    `DELETE /api/documents`). If this fails, nothing else runs:
 *    she is still signed in with her planner whole, and the dialog says
 *    nothing was deleted.
 * 2. **The Neon Auth user**, through the auth client. It can fail for reasons
 *    the app cannot see (the sign-in service may not allow a user to delete
 *    itself), and by then her data is already gone, so a failure here is a
 *    result, not an error: the dialog tells her the sign-in record stays and
 *    the owner removes it.
 * 3. **Sign out**, whatever happened to the user, so a token for an erased
 *    account is not left in this browser.
 *
 * The steps are passed in, so the order is tested without a network.
 */
export type EraseResult =
  | { ok: false; error: string }
  | { ok: true; authUserDeleted: boolean; signedOut: boolean };

export type EraseSteps = {
  deleteRows: () => Promise<unknown>;
  deleteAuthUser: () => Promise<{ ok: boolean; error?: string }>;
  signOut: () => Promise<void>;
};

const reason = (error: unknown): string =>
  error instanceof Error ? error.message : "the request did not complete";

export const eraseAccount = async (steps: EraseSteps): Promise<EraseResult> => {
  try {
    await steps.deleteRows();
  } catch (error) {
    return { ok: false, error: reason(error) };
  }

  let authUserDeleted = false;
  try {
    authUserDeleted = (await steps.deleteAuthUser()).ok;
  } catch {
    // Not deleted. The rows are gone either way.
  }

  let signedOut = true;
  try {
    await steps.signOut();
  } catch {
    signedOut = false;
  }
  return { ok: true, authUserDeleted, signedOut };
};
