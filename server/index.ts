/**
 * The server's public surface, and the source of the deployed entry.
 *
 * `npm run build:api` bundles this file, everything it imports from `server/`
 * and `shared/`, into `api/[...all].js` — the one file Vercel deploys (batch
 * 7.4). Every npm package stays a bare import in that file, and the file is
 * committed. So Vercel receives one file that imports published packages
 * only, which is the shape production has run since batch 5.1b.
 *
 * Why not let Vercel compile `server/` itself: it compiles each traced
 * TypeScript file on its own and rewrites no import specifier, so `./x.ts`
 * fails after its compile and `./x.js` fails under Node 24's type stripping
 * (lesson 26); and it ships no TypeScript from `node_modules`, which is what
 * the workspace package of batch 5.1a ran into (lesson 31). The whole
 * reasoning, and the options that were looked at, are on the batch 7.4 page.
 *
 * Source files import each other as `./x.ts`. Node 24 strips the types when a
 * test or a script loads them, and the bundler reads the same spelling.
 *
 * The API unit tests import this file. The local servers import the built
 * entry instead (`scripts/local-api.mjs`), so the end-to-end suite runs the
 * bytes that deploy. No process imports both: each would have its own
 * database seam, and `setDb()` on one would not reach the other.
 */
import { app, createApp } from "./app.ts";

export { app, createApp };
export { isAllowed, parseAllowlist } from "./allowlist.ts";
export {
  getDb,
  pingDb,
  setDb,
  type Db,
  type DbExecutor,
  type DbHealth,
} from "./db.ts";
export { validateDocument } from "./documents/validate.ts";
export { authHealth, type AuthHealth } from "./health.ts";
export { verifyUserToken } from "./identify.ts";
export { resetJwksCache } from "./neon-keys.ts";
export {
  decideSignUp,
  verifyNeonWebhook,
  type WebhookDecision,
} from "./webhook.ts";
export type { DocumentKey } from "../shared/documents.ts";

/**
 * The Vercel entry point. One catch-all file takes every `/api/*` request, so
 * the deployment has one function rather than one per route.
 *
 * **Export the application, not `app.fetch`.** Vercel's Web-standard export is
 * an *object carrying a `fetch` method* — its documented example is
 * `export default { fetch(request) { … } }` — and a Hono app is exactly that.
 * A bare function is read as the other supported shape, a Node.js
 * `(request, response)` handler. Exporting `app.fetch` therefore did not fail
 * loudly: Vercel called it with Node's `IncomingMessage` and `ServerResponse`,
 * threw away the `Response` it returned, and waited for a `response.end()` that
 * a Web-standard handler never calls. Every request hung for the full function
 * timeout. `hono/vercel`'s `handle()` has the same bare-function shape and is
 * not the fix either.
 *
 * The catch-all file matches one path segment only. The `/api/:path*` rewrite
 * in `vercel.json` sends deeper paths to it (lesson 33).
 */
export default app;
