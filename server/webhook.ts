import { createPublicKey, verify } from "node:crypto";

import { Hono } from "hono";

import { isAllowed, parseAllowlist } from "./allowlist.ts";
import { neonJwks } from "./neon-keys.ts";

/**
 * The allowlist, as a webhook Neon calls before it creates a user.
 *
 * Neon Auth runs the sign-in server (batch 5.5), and the self-run Better Auth
 * server with its `validateUserInfo` gate was removed in batch 5.7. This is
 * the gate now: `user.before_create` is a **blocking** event, and the response
 * here decides whether the sign-up completes.
 *
 * It sits under `/api/hooks/`, not `/api/auth/`. When batch 5.6 added it,
 * `/api/auth/*` still went to the self-run handler, which would have swallowed
 * it. That handler is gone, and the path stays where Neon is configured to
 * call it.
 *
 * Two properties this handler has to have, and one it gets for free.
 *
 * - **It fails closed.** Every path that is not "verified, and on the list"
 *   refuses. A webhook that answers "allowed" when it is confused is a door.
 * - **It is idempotent**, which Neon requires because a retry carries the same
 *   `X-Neon-Event-Id`. That is free here rather than built: the answer is a pure
 *   function of the e-mail against the allowlist, so the same event always gets
 *   the same reply and nothing has to be remembered.
 *
 * What it does **not** do is run on a returning sign-in — that event only fires
 * on creation. The per-request allowlist check arrived with the first route
 * that reads user data: `identify()`, below, runs on every documents request
 * (batch 6.1, closing batch 5.4's checklist row 13).
 */

/** How long a signed webhook stays acceptable. Replay protection. */
const WEBHOOK_MAX_AGE_MS = 5 * 60 * 1000;

/**
 * Is this really Neon, and is it recent?
 *
 * Ed25519 over a detached JWS, exactly as Neon documents it. **The raw body is
 * the input** — re-serialising the parsed JSON would produce different bytes
 * and a signature that never verifies, which is the trap their own guide warns
 * about.
 */
export const verifyNeonWebhook = async (
  rawBody: string,
  headers: Headers,
  baseUrl: string,
): Promise<boolean> => {
  const signature = headers.get("x-neon-signature");
  const kid = headers.get("x-neon-signature-kid");
  const timestamp = headers.get("x-neon-timestamp");
  if (!signature || !kid || !timestamp) return false;

  // Replay protection before any cryptography: an old signature is a valid
  // signature, and this is the cheaper check.
  const age = Date.now() - Number(timestamp);
  if (!Number.isFinite(age) || age > WEBHOOK_MAX_AGE_MS) return false;

  const [headerB64, detached, signatureB64] = signature.split(".");
  if (headerB64 === undefined || detached !== "" || !signatureB64) return false;

  const jwks = await neonJwks(baseUrl);
  const jwk = jwks.keys.find((key) => key.kid === kid);
  if (!jwk) return false;

  const payloadB64 = Buffer.from(rawBody, "utf8").toString("base64url");
  const signed = Buffer.from(`${timestamp}.${payloadB64}`, "utf8").toString(
    "base64url",
  );

  return verify(
    null,
    Buffer.from(`${headerB64}.${signed}`),
    createPublicKey({ key: jwk, format: "jwk" }),
    Buffer.from(signatureB64, "base64url"),
  );
};

/** What the webhook answers. `allowed: false` is a refusal, not an error. */
export type WebhookDecision = {
  allowed: boolean;
  error_message?: string;
  error_code?: string;
};

/** The decision itself, separated so it can be tested without a signature. */
export const decideSignUp = (
  email: string | null | undefined,
): WebhookDecision =>
  isAllowed(email, parseAllowlist(process.env["ALLOWED_EMAILS"]))
    ? { allowed: true }
    : {
        allowed: false,
        error_message:
          "This account is not allowed to sign in to this planner.",
        error_code: "NOT_ALLOWED",
      };

/** The webhook's route, mounted under `/api` by `app.ts`. */
export const webhookRoutes = new Hono();

webhookRoutes.post("/hooks/neon-auth", async (c) => {
  const baseUrl = process.env["NEON_AUTH_BASE_URL"];
  // No base URL means the signature cannot be checked, and an unverifiable
  // request is not one to say yes to.
  if (!baseUrl)
    return c.json({ allowed: false } satisfies WebhookDecision, 500);

  const rawBody = await c.req.text();

  let verified: boolean;
  try {
    verified = await verifyNeonWebhook(rawBody, c.req.raw.headers, baseUrl);
  } catch {
    // Our own failure — Neon's keys were unreachable, say. A 500 is retried
    // (three attempts), which is kinder to a real person than an immediate
    // refusal, and still ends in a refusal if it never succeeds.
    return c.json({ allowed: false } satisfies WebhookDecision, 500);
  }

  // Not signed by Neon, so not Neon. 401 rather than a decision: there is no
  // sign-up here to allow or deny.
  if (!verified) return c.json({ error: "invalid signature" }, 401);

  let email: string | null = null;
  try {
    const body = JSON.parse(rawBody) as { user?: { email?: string } };
    email = body.user?.email ?? null;
  } catch {
    return c.json({ allowed: false } satisfies WebhookDecision, 400);
  }

  return c.json(decideSignUp(email));
});
