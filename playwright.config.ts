import { defineConfig } from "@playwright/test";
import {
  APP_BASE_PATH,
  APP_STORAGE_PREFIX,
} from "./e2e/ui/support/environment";
import type { TestOptions } from "./e2e/ui/fixtures/test";

/**
 * One app, one project.
 *
 * Between batches 2a.3a and 2a.4 there were two: `legacy` served the original
 * `index.html` at `/`, and `ported` served the React build at `/next/` with
 * prefixed storage keys. Specs carried `@ported` to run against both and
 * `@portedonly` to run against the port alone. The cutover deleted the legacy
 * page, so both tags and the second project went with it.
 *
 * `npm run serve` builds the app the way the deploy workflow does — base `/`,
 * no storage prefix — and previews it, so the suite runs against the same
 * output that ships.
 */
export default defineConfig<TestOptions>({
  testDir: "e2e/features",
  retries: process.env.CI ? 2 : 0,
  // A test that fails and then passes on a retry is reported "flaky", and by
  // default the run still exits 0. That is fine for a slow locator and wrong
  // for a screenshot: a pixel comparison that passes on the second attempt is
  // telling you the two renders differ. The suite fails on flaky.
  failOnFlakyTests: true,
  forbidOnly: !!process.env.CI,
  // One worker per core in CI (issue #153). Playwright's default is half of the
  // cores, and its CI guide recommends 1. This suite already ran on 2, and each
  // test signs in as its own user, so no two tests share rows on the server.
  // A percentage keeps this right if the runner gets fewer cores.
  workers: process.env.CI ? "100%" : undefined,
  reporter: process.env.CI
    ? [["list"], ["junit", { outputFile: "test-results/junit.xml" }], ["html"]]
    : [["list"], ["html"]],
  use: {
    timezoneId: "UTC",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
  },

  projects: [
    {
      name: "app",
      use: {
        baseURL: "http://localhost:4173",
        basePath: APP_BASE_PATH,
        storagePrefix: APP_STORAGE_PREFIX,
      },
    },
  ],

  webServer: {
    command: "npm run serve",
    port: 4173,
    reuseExistingServer: !process.env.CI,
    timeout: 120000,
    // Remote-mode sessions (plan batch 6.1, testing.md §2.9). The API checks
    // tokens against the local server's throwaway key, served under
    // `/__neon-auth`, and admits the one test address. Neither value is a
    // secret: the address is on a reserved TLD and the key dies with the
    // process.
    env: {
      NEON_AUTH_BASE_URL: "http://localhost:4173/__neon-auth",
      ALLOWED_EMAILS: "planner-e2e@example.test",
    },
  },
});
