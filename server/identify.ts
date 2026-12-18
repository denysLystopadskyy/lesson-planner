import { jwtVerify } from "jose";

import { isAllowed, parseAllowlist } from "./allowlist.ts";
import { userJwksFor } from "./neon-keys.ts";

/**
 * Who sent this token, or `null` if it proves nothing.
 *
 * The rules are Neon's, from its JWT guide: EdDSA only, and `iss` and `aud`
 * both equal to the origin of the auth URL. `exp` and `sub` are **required**:
 * jose accepts a token with no `exp` unless told otherwise, and such a token
 * would never expire. A token with no `email` proves nothing the allowlist can
 * use, so it is refused here too.
 *
 * Every failure is `null`, including Neon's keys being unreachable: the caller
 * answers 401 and the client asks for a fresh token.
 */
export const verifyUserToken = async (
  token: string,
  baseUrl: string,
): Promise<{ sub: string; email: string } | null> => {
  try {
    const origin = new URL(baseUrl).origin;
    const { payload } = await jwtVerify(token, userJwksFor(baseUrl), {
      algorithms: ["EdDSA"],
      issuer: origin,
      audience: origin,
      requiredClaims: ["exp", "sub"],
    });
    const { sub } = payload;
    const email: unknown = payload["email"];
    if (typeof sub !== "string" || sub === "") return null;
    if (typeof email !== "string" || email === "") return null;
    return { sub, email };
  } catch {
    return null;
  }
};

/** The outcome of checking a request's `Authorization` header. */
export type Caller =
  | { ok: true; userId: string }
  | { ok: false; status: 401 | 403 | 500; error: string };

/**
 * Token first, then the allowlist, on every request.
 *
 * No `NEON_AUTH_BASE_URL` means no token can be checked at all. That is this
 * deployment's fault, not the caller's, so it is a 500 — the webhook answers
 * the same way — and nothing is read.
 */
export const identify = async (header: string | undefined): Promise<Caller> => {
  const baseUrl = process.env["NEON_AUTH_BASE_URL"];
  if (!baseUrl) {
    return { ok: false, status: 500, error: "sign-in is not configured" };
  }

  const token = /^Bearer\s+(\S+)$/i.exec(header ?? "")?.[1];
  if (!token) return { ok: false, status: 401, error: "no token" };

  const user = await verifyUserToken(token, baseUrl);
  if (!user) return { ok: false, status: 401, error: "invalid token" };

  if (!isAllowed(user.email, parseAllowlist(process.env["ALLOWED_EMAILS"]))) {
    return { ok: false, status: 403, error: "not allowed" };
  }
  return { ok: true, userId: user.sub };
};
