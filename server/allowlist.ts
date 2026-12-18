/**
 * Who may sign in.
 *
 * `ALLOWED_EMAILS` is a comma-separated list, and exactly two people are on it.
 * Parsing and matching are separate exported functions because they are the
 * whole security boundary and deserve tests of their own — building a Better
 * Auth instance to check that a comma is handled would test the wrong thing.
 *
 * Addresses are compared trimmed and lower-cased on **both** sides. Google
 * returns the address it holds, and the person who types the allowlist is not
 * the person who typed the Google account.
 */
export const parseAllowlist = (raw: string | undefined): string[] =>
  (raw ?? "")
    .split(",")
    .map((entry) => entry.trim().toLowerCase())
    .filter((entry) => entry !== "");

/**
 * Is this address on the list?
 *
 * **An empty list allows nobody.** That is the deliberate direction to fail: a
 * missing or mistyped `ALLOWED_EMAILS` locks the owner out, which she will
 * report in a minute, rather than opening the app to anyone with a Google
 * account, which nobody would notice. The library's own gate fails closed for
 * the same reason, so this agrees with it.
 */
export const isAllowed = (
  email: string | null | undefined,
  allowlist: string[],
): boolean => {
  if (!email) return false;
  return allowlist.includes(email.trim().toLowerCase());
};
