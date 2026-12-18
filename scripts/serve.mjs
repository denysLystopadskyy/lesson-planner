// Serves the built app and the API from one origin on port 4173, which is what
// `npm run serve` runs and therefore what Playwright's `webServer` starts.
//
// It replaces `vite preview`. The reason is the API: `vite preview` serves
// static files and nothing else, so an end-to-end spec could never reach
// `/api/health`. Serving both from one process also means the suite exercises
// the same-origin arrangement the deployment has, rather than a local-only
// split that would hide a path or CORS mistake until after a deploy.
//
// The Hono application comes from `api/[...all].js` (through `local-api.mjs`):
// the built file that Vercel deploys, so this server and the end-to-end suite
// run the same bytes as production (batch 7.4). `npm run serve` builds it from
// `server/` first.
//
// Note what this is *not*: a guarantee that the platform runs it the same way.
// Vercel packs the file with what it traces in `node_modules`, and a working
// local server has coexisted with a production function that could not start
// (lessons 26 and 31). `api/deployed-entry.test.ts` loads the file alone, and
// a preview deployment is the last check.

import { readFileSync } from "node:fs";

import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { Hono } from "hono";

import { createLocalApi } from "./local-api.mjs";

const PORT = 4173;
const ROOT = "app/dist";

// A real Postgres, with no account and no secret.
//
// When `DATABASE_URL` is unset — a fresh clone, CI, and any machine that has
// not linked Neon — the API gets PGlite instead: Postgres compiled to
// WebAssembly, in this process, with the project's own migrations applied. So
// `npm run serve` and the whole Playwright suite work with no `.env.local`,
// which is the decision recorded in .claude/context/backend.md.
//
// When `DATABASE_URL` *is* set, nothing is injected and the API opens its own
// pool against that database, exactly as the deployed function does.
//
// `createLocalApi` (batch 7.5) does this before the server listens, so the
// first request already has a database. It also mounts the test-token routes
// (batch 6.1) and the local test sign-in (batch 7.5), and fills the two
// sign-in settings a person running this by hand did not set. The rules,
// including "nothing with a real database", are in `local-api.mjs`,
// `test-tokens.mjs` and `local-sign-in.mjs`.
//
// A stale server is worse than it looks: one started before a change here
// serves the old routes, and Playwright reuses it outside CI.
const localApi = await createLocalApi(PORT);

// The same response headers the deployment sets, read from the same file.
//
// `vercel.json` is the record — the decision that headers are set there is in
// security-auth.md — and Vercel applies it in production. Nothing applies it
// locally, so without this the end-to-end spec that reads these headers could
// only ever be run against a deployment, and a Content-Security-Policy would
// first be tested by the teacher.
//
// Read rather than restated, so the two cannot drift: a header added to
// `vercel.json` appears here on the next start, and one removed disappears.
const vercelConfig = JSON.parse(readFileSync("vercel.json", "utf8"));
const responseHeaders = (vercelConfig.headers ?? []).flatMap(
  (/** @type {{ headers: { key: string, value: string }[] }} */ entry) =>
    entry.headers,
);

const server = new Hono();

server.use("/*", async (c, next) => {
  await next();
  for (const { key, value } of responseHeaders) c.header(key, value);
});

// The API, the test tokens and the local sign-in first. The API already
// carries its own `/api` base path, so mounting at the root keeps one spelling
// of every route across this file, the Vercel entry and the specs.
server.route("/", localApi);

// Then the build. Anything that is not an API route is a static file.
server.use("/*", serveStatic({ root: ROOT }));

const node = serve({ fetch: server.fetch, port: PORT }, (info) => {
  console.log(`Serving ${ROOT} and /api on http://localhost:${info.port}`);
});

// Refuse a busy port instead of quietly picking another one.
//
// This is the `--strictPort` behaviour `vite preview` gave us, and it matters
// more than it looks. `playwright.config.ts` waits on a TCP listen at 4173, not
// on an HTTP response, and `reuseExistingServer` is on outside CI. A server
// that started somewhere else, or a stale one left listening here, would let
// the whole suite run green against the wrong bytes — the failure CLAUDE.md
// warns about, except silent.
node.on("error", (error) => {
  if (/** @type {NodeJS.ErrnoException} */ (error).code === "EADDRINUSE") {
    console.error(
      `Port ${PORT} is already in use. Stop whatever is listening there — a ` +
        `preview started by hand serves a stale build — and run this again.`,
    );
    process.exit(1);
  }
  throw error;
});
