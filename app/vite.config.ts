import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

/**
 * The React build. It produces `app/dist/`, which Vercel serves from `/`.
 *
 * **`base` is deliberately absent.** The app is served from `/`, Vite's
 * default. (The GitHub Pages build passed `--base=/lesson-planner/`; Pages was
 * retired in batch 4.4.) The storage-key prefix that the staging build read
 * from `VITE_STORAGE_PREFIX` went in batch 7.5: the app reads and writes no
 * planner key any more. Recorded in .claude/context/react-migration.md.
 *
 * `npm run dev:app` does not start Vite from the command line: it runs
 * `scripts/dev.mjs`, which uses this file in middleware mode (batch 7.5).
 */
export default defineConfig({
  root: __dirname,
  plugins: [react()],
  build: {
    outDir: "dist",
    emptyOutDir: true,
  },
  test: {
    // Unit tests for the pure modules only. The Playwright suite lives in
    // `e2e/` and must never be picked up here: both runners define `test` and
    // `expect`, and a Playwright spec collected by Vitest fails in a way that
    // looks like a broken test rather than a broken config.
    include: ["src/**/*.test.ts"],
    // Pure functions. No DOM, no jsdom — a module that needs one is a module
    // that belongs in a component test, which is Playwright's job here.
    environment: "node",
    // Processes, not worker threads. `message.test.ts` moves the machine's time
    // zone with `process.env.TZ` to prove the payment message names the right
    // month west of Greenwich, and a worker thread ignores that — the tests
    // would pass while reading this machine's own zone. The helper there
    // asserts the zone actually changed, so this pin and that guard fail
    // together rather than silently.
    pool: "forks",
    // The sign-in library keeps its session cache in a module variable. Node
    // loads a package from `node_modules` once, so `vi.resetModules()` does
    // not clear it, and a token cached in one test is returned in the next.
    // Inlined, the package is part of the module graph that Vitest resets, and
    // every test of `auth-client.http.test.ts` starts with an empty cache
    // (batch 7.3; without this line about half of its tests fail).
    server: { deps: { inline: ["@neon/auth"] } },
  },
});
