import { Hono } from "hono";

import { documentRoutes } from "./documents/routes.ts";
import { healthRoutes } from "./health.ts";
import { plannerRoutes } from "./planner/routes.ts";
import { webhookRoutes } from "./webhook.ts";

/**
 * The whole backend, as one Hono application under `/api`.
 *
 * Each subject keeps its routes in its own file, as one `Hono` instance, and
 * this file mounts them: the pattern of Hono's guide for larger applications
 * (https://hono.dev/docs/guides/best-practices#building-a-larger-application).
 * Each sub-application writes its paths in full below `/api`, so a route is
 * found by searching for its path.
 *
 * Handlers stay on the Web-standard `Request` and `Response`, so the same
 * object runs as a Vercel function, under the local servers on Node, and on
 * Cloudflare Workers — the hedge for the hosting risk in deployment.md.
 * Nothing here imports a Vercel helper: `hono/vercel`'s `handle()` is exactly
 * `(req) => app.fetch(req)`, which `app.fetch` already is.
 *
 * Why one application and not one function per route: Vercel's Hobby plan
 * caps a deployment at 12 functions, and one is easy to count. The budget and
 * the reasoning are in .claude/context/backend.md.
 */
export const createApp = ({ planner }: { planner: boolean }) => {
  const built = new Hono().basePath("/api");
  built.route("/", webhookRoutes);
  built.route("/", documentRoutes);
  // The planner routes (batch 8.3). Tests of the old documents routes can
  // still build the app without them; production mounts them since 8.6b.
  if (planner) built.route("/", plannerRoutes);
  built.route("/", healthRoutes);
  return built;
};

/**
 * The deployed application. `planner: true` since batch 8.6b, the switch: the
 * first signed-in `open` moves her old document into the tables. This line
 * and test condition C16 of `api/deployed-entry.test.ts` change together.
 */
export const app = createApp({ planner: true });
