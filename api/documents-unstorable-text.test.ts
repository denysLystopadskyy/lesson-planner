import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { createPgliteDb } from "@lesson-planner/db/testing";

import { setDb } from "../server/index.ts";

import { call, mint, stubSignIn } from "./planner-harness.ts";

/**
 * DEF-049, pinned (batch 8.4). The documents route answers `500` for a body
 * with a lone surrogate: `validateDocument` refuses U+0000 but not a lone
 * surrogate, and Postgres refuses the `jsonb`. The app repeats a `500`
 * without end. This test describes the desired answer, a `400`, and is
 * skipped until a fix (Vitest has no `fixme`; testing.md §2.8). The planner
 * routes refuse the same text (`api/planner-save.test.ts`, C4).
 */

let db: Awaited<ReturnType<typeof createPgliteDb>>;

beforeAll(async () => {
  db = await createPgliteDb();
});

beforeEach(() => {
  setDb(db);
  stubSignIn();
});

afterEach(() => {
  setDb(null);
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("DEF-049 a lone surrogate in a document — error guessing", () => {
  it.skip("DEF-049: PUT /api/documents/template with a lone surrogate answers 400", async () => {
    const token = await mint("def-049-user");
    const raw = '{"body":"Hi \\ud800","schemaVersion":1,"baseUpdatedAt":null}';
    const response = await call("PUT", "/api/documents/template", token, raw);
    expect(response.status).toBe(400);
  });
});
