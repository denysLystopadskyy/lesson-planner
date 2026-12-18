// `npm run dev:app`: Vite with hot reload, and the API and the local test
// sign-in on the same origin (plan batch 7.5).
//
// Before batch 7.5 this command ran Vite alone. It served no API, and the
// planner opened signed out, in local mode. That planner is gone, so a
// signed-in planner needs the API and a way to sign in. Vite runs here in
// middleware mode, the documented way to put it inside one's own Node server
// (https://vite.dev/guide/ssr): requests for `/api` and `/__neon-auth` go to
// the local API (`local-api.mjs`), and everything else goes to Vite.
//
// Not a Vite plugin in `app/vite.config.ts`: Vitest starts a Vite server from
// that file too, and a plugin there would start a database inside the unit
// tests.
//
// No response headers from `vercel.json` here: the Content-Security-Policy
// would block Vite's own client. `npm run serve` keeps them.

import { createServer } from "node:http";

import { getRequestListener } from "@hono/node-server";
import { createServer as createViteServer } from "vite";

import { createLocalApi } from "./local-api.mjs";

const PORT = 5173;

// The app's sign-in client is pointed here, unless the person set it. Vite
// reads `VITE_` variables from the environment at start.
process.env.VITE_NEON_AUTH_URL ??= `http://localhost:${String(PORT)}/__neon-auth`;

const api = getRequestListener((await createLocalApi(PORT)).fetch);

const server = createServer();
const vite = await createViteServer({
  configFile: "app/vite.config.ts",
  appType: "spa",
  server: { middlewareMode: true, hmr: { server } },
});

server.on("request", (request, response) => {
  const path = request.url ?? "/";
  if (/^\/(api|__neon-auth)(\/|$|\?)/.test(path)) {
    void api(request, response);
    return;
  }
  vite.middlewares(request, response);
});

// Refuse a busy port, as `serve.mjs` does, rather than serve somewhere else.
server.on("error", (error) => {
  if (/** @type {NodeJS.ErrnoException} */ (error).code === "EADDRINUSE") {
    console.error(
      `Port ${String(PORT)} is already in use. Stop whatever is listening there and run this again.`,
    );
    process.exit(1);
  }
  throw error;
});

// `localhost` only, as plain Vite listens: the local test sign-in and the
// mint must not be reachable from the network the machine is on.
server.listen(PORT, "localhost", () => {
  console.log(
    `Vite, /api and the local test sign-in on http://localhost:${String(PORT)}`,
  );
});
