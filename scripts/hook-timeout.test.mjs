import { describe, expect, it } from "vitest";

import api from "../api/vitest.config.ts";
import scripts from "./vitest.config.mjs";

/**
 * Batch 8.6c, C14. The test files of these two projects start a PGlite
 * database in `beforeAll`. That start is slow, and slower on a busy machine:
 * with Vitest's default of 10 seconds for a hook, whole files failed in setup
 * ("Hook timed out in 10000ms") and all their tests were skipped, while the
 * two files that start a database inside a test passed on the same run,
 * because a test had 30 seconds. `checks` is a required job, so such a run
 * blocks a merge.
 */
describe("C14 a hook that starts a database gets time for it — error guessing", () => {
  it.each([
    ["api", api],
    ["scripts", scripts],
  ])("%s: a hook has at least a minute", (_name, config) => {
    expect(config.test?.hookTimeout ?? 10_000).toBeGreaterThanOrEqual(60_000);
  });
});
