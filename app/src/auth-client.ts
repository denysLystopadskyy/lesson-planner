import { createAuthClient } from "@neon/auth";
import { BetterAuthReactAdapter } from "@neon/auth/react/adapters";

/**
 * The browser's half of sign-in.
 *
 * Neon runs the auth server (batch 5.5), so this points at Neon rather than at
 * our own origin. `VITE_NEON_AUTH_URL` is public by nature — the browser has to
 * send the user there — which is why a `VITE_` name is right here and would be
 * wrong for anything else in this project.
 *
 * **The package is `@neon/auth`**, the new name of `@neondatabase/auth`
 * (batch 7.3). The adapter comes from `@neon/auth/react/adapters`, which
 * carries the React hooks and no user interface: this app has its own header
 * button and account view.
 *
 * Nothing secret is here and nothing can be. The client sends the browser to
 * Neon and reads what comes back; the allowlist is enforced server-side by the
 * webhook in `server/webhook.ts`, which is the only place it could be enforced
 * safely.
 */

const baseUrl = import.meta.env.VITE_NEON_AUTH_URL?.trim();

/**
 * Null when there is nowhere to sign in to.
 *
 * Unset in development and in the suite, and on any deployment that has not
 * been given the URL. The app then renders no account control at all rather
 * than a button that cannot work — the rule batch 5.3b added after shipping
 * exactly that button.
 */
const client = baseUrl
  ? createAuthClient(baseUrl, { adapter: BetterAuthReactAdapter() })
  : null;

/**
 * Start Google sign-in.
 *
 * Only ever from a click. Starting sign-in on load would send a signed-out
 * visitor to Google before she had asked for anything; the rule is in
 * `.claude/context/security-auth.md`.
 *
 * `callbackURL` is the page she is standing on, so she comes back where she
 * started rather than at the top of the app.
 */
export const signInWithGoogle = async (): Promise<void> => {
  await client?.signIn.social({
    provider: "google",
    callbackURL: window.location.href,
  });
};

/**
 * The JWT the documents API checks, or `null` when nobody is signed in.
 *
 * **Read from `getSession()` → `data.session.token`.** Neon sends the JWT in
 * the `set-auth-jwt` header of that answer, and the library copies it into
 * `session.token`. The library's own `getJWTToken` reads the same field
 * (batch 6.2). The library also has `token()` (Better Auth's JWT plugin,
 * `GET /token`). It is not used: one request already gives the session and
 * the token. Before `@neon/auth` 0.9.0, `token()` could also be answered
 * from the cached session; 0.9.0 gives `/token` its own handler (read in
 * batch 7.3). `auth-client.http.test.ts` checks this behaviour with the real
 * library.
 *
 * The client caches the session until shortly before the JWT expires. A token
 * can still be refused earlier — sign-out elsewhere, a clock out of step — so
 * `fresh` skips the cache with the header the library's own adapters use for
 * that (`X-Force-Fetch`). `withToken` in `documents-api.ts` asks for a fresh
 * token once, after a 401.
 *
 * It throws when the auth server could not answer, and returns `null` only
 * when it answered that nobody is signed in.
 */
export const getAccessToken = async (
  options: { fresh?: boolean } = {},
): Promise<string | null> => {
  if (client === null) return null;
  const result = await client.getSession(
    options.fresh === true
      ? { fetchOptions: { headers: { "X-Force-Fetch": "true" } } }
      : undefined,
  );
  // "Nobody is signed in" is a successful answer of no session. An auth
  // server that could not answer is not that: throwing keeps a network
  // problem from being reported as "sign in again".
  if (result.error !== null && result.error.status !== 401) {
    throw new Error(
      result.error.message ??
        `the auth server answered ${String(result.error.status)}`,
    );
  }
  return result.data?.session.token ?? null;
};

/**
 * End the session. Neon ends it, but a JWT already issued is not revoked: it
 * keeps working until it expires, up to 15 minutes (batch 6.2's finding).
 *
 * A refused sign-out must reject, so a caller that says "You are signed out."
 * only says it when the session really ended (batch 6.5 review, M1). The
 * library throws when the auth server answers anything but 2xx (measured in
 * batch 7.3, with `@neondatabase/auth` 0.5.0-beta and `@neon/auth` 0.9.0), and
 * that rejection passes through here. The check for a **returned**
 * `{ error }` below is a guard for a client that reports the refusal as a
 * value instead; `auth-client.test.ts` tests it with a mocked client.
 */
export const signOut = async (): Promise<void> => {
  const result = await client?.signOut();
  if (result?.error) {
    throw new Error(
      result.error.message ??
        `the auth server answered ${String(result.error.status)}`,
    );
  }
};

/**
 * Ask Neon to delete the signed-in user (batch 6.5).
 *
 * The library has the call (`deleteUser`, Better Auth's
 * `POST /delete-user`). Whether Neon's **managed** server accepts it is not
 * something this repository can see: Better Auth refuses it unless the server
 * enables user deletion, and a session that is not fresh may need a password,
 * which a Google-only user does not have. So the answer is a value, never an
 * exception: the caller has already deleted her data and tells her honestly
 * when the user stays. The owner's fallback is the Neon MCP `delete_auth_user`.
 */
export const deleteAuthUser = async (): Promise<{
  ok: boolean;
  error?: string;
}> => {
  if (client === null) return { ok: false, error: "sign-in is not available" };
  try {
    const result = await client.deleteUser({});
    if (result.error !== null) {
      return {
        ok: false,
        error:
          result.error.message ??
          `the auth server answered ${String(result.error.status)}`,
      };
    }
    // Better Auth answers success with one of two messages. "User deleted"
    // means it is gone. "Verification email sent" means the server asked for
    // an e-mail confirmation first and **deleted nothing**; reading that as a
    // deletion would tell her a record is gone when it is not.
    const message = (result.data as { message?: unknown } | null)?.message;
    return message === "User deleted"
      ? { ok: true }
      : {
          ok: false,
          error: "the sign-in service did not delete the user",
        };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "the request failed",
    };
  }
};

/**
 * The current session, as a hook.
 *
 * Wrapped rather than re-exported so the rest of the app depends on this
 * module's shape and not on the library's — which matters more now than it did,
 * because the library underneath changed once already.
 *
 * Three states, not two, and the third is the one that cost a live mistake.
 * "Nobody is signed in" is a **successful** answer of `null`; "the server could
 * not answer" is an error. Collapsing them shipped a working-looking sign-in
 * button on a deployment where every auth request failed (batch 5.3b).
 *
 * **A `401` is "nobody is signed in", not "unavailable"** (batch 7.5, ruling
 * 1). The server answered, and the sign-in button can work; the library
 * itself drops the session on a `401`. Since batch 7.5 "unavailable" decides
 * between the sign-in screen and "cannot reach sign-in", so this matters.
 * Production answers `200` and `null` for "nobody" (DEF-041).
 *
 * `retry` asks the server again, for **Try again** on "cannot reach sign-in"
 * (batch 7.5): the library's own `refetch`. With no sign-in URL there is
 * nothing to ask, so it loads the page again.
 */
export const useSession = (): {
  email: string | null;
  isPending: boolean;
  isSignedIn: boolean;
  isUnavailable: boolean;
  retry: () => void;
} => {
  // Hooks cannot be called conditionally, so the no-client case is handled by
  // the constant below rather than by skipping the call. `client` is fixed at
  // module load, so this branch never changes across renders.
  const session = client?.useSession();

  if (!session) {
    return {
      email: null,
      isPending: false,
      isSignedIn: false,
      isUnavailable: true,
      retry: () => {
        window.location.reload();
      },
    };
  }

  const email = session.data?.user.email ?? null;

  return {
    email,
    isPending: session.isPending,
    isSignedIn: email !== null,
    isUnavailable: session.error !== null && session.error.status !== 401,
    retry: () => {
      void session.refetch();
    },
  };
};
