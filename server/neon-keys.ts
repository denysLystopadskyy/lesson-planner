import type { webcrypto } from "node:crypto";

import { createRemoteJWKSet } from "jose";

/**
 * Neon's public keys: the set the allowlist webhook checks a signature with,
 * and the set the documents API checks a user's token with. Both are fetched
 * from the same `/.well-known/jwks.json` of the auth URL and cached.
 */

// Typed as Node's own JWK rather than a local shape, so the key goes into
// `createPublicKey` with no cast — and a malformed key is a type error here
// instead of a runtime one inside the crypto library.
// Node's own JWK, so the key goes into `createPublicKey` with no cast. The
// intersection adds `kid`, which the JOSE spec has and Node's type does not —
// it is how the right key is picked out of the set.
type Jwks = { keys: (webcrypto.JsonWebKey & { kid?: string })[] };
let jwksCache: { at: number; jwks: Jwks } | null = null;

/**
 * Neon's signing keys, cached for a minute.
 *
 * Fetched rather than configured because they rotate, and cached because this
 * runs on the path of every sign-up. A minute is short enough that a rotation
 * is picked up promptly and long enough that a burst does not hammer Neon.
 */
/**
 * The base URL with any trailing `/` removed, so that a value pasted as
 * `…/auth/` still names `…/auth/.well-known/jwks.json` and not `…//.well-known`
 * (batch 6.1 review). Used by both key fetches.
 */
const trimSlash = (url: string): string => url.replace(/\/+$/, "");

export const neonJwks = async (baseUrl: string): Promise<Jwks> => {
  if (jwksCache && Date.now() - jwksCache.at < 60_000) return jwksCache.jwks;

  const response = await fetch(`${trimSlash(baseUrl)}/.well-known/jwks.json`);
  if (!response.ok) {
    throw new Error(`JWKS fetch failed with ${String(response.status)}`);
  }
  const jwks = (await response.json()) as Jwks;
  jwksCache = { at: Date.now(), jwks };
  return jwks;
};

/**
 * Neon's key set for each auth URL, made once and reused.
 *
 * `createRemoteJWKSet` caches the keys itself and fetches them again when a
 * token names a `kid` it has not seen, which is how a key rotation is picked
 * up. Keyed by URL so that a test, or a change of variable, never reuses a set
 * for another issuer.
 */
const userJwks = new Map<string, ReturnType<typeof createRemoteJWKSet>>();

export const userJwksFor = (
  baseUrl: string,
): ReturnType<typeof createRemoteJWKSet> => {
  let jwks = userJwks.get(baseUrl);
  if (!jwks) {
    jwks = createRemoteJWKSet(
      new URL(`${trimSlash(baseUrl)}/.well-known/jwks.json`),
    );
    userJwks.set(baseUrl, jwks);
  }
  return jwks;
};

/** Forget the cached keys, the webhook's and the documents API's. Tests only. */
export const resetJwksCache = (): void => {
  jwksCache = null;
  userJwks.clear();
};
