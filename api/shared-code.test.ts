import { globSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import * as shared from "../shared/documents.ts";

/**
 * The app's module, imported by a path TypeScript does not follow, as in
 * `validation-parity.test.ts`: a static import would make `typecheck:api`
 * check app code under the API's Node settings. Vitest runs the real module.
 */
type AppDocuments = { DOCUMENT_KEYS: unknown; SCHEMA_VERSION: unknown };
const APP_DOCUMENTS = path.resolve(
  import.meta.dirname,
  "../app/src/documents-api.ts",
);
const appDocuments = (await import(APP_DOCUMENTS)) as AppDocuments;

/**
 * C9. The app and the server use one copy of the documents API's names
 * (batch 7.4).
 *
 * Until batch 7.4 the server could import nothing of this repository (lesson
 * 31), so `DocumentKey`, `DOCUMENT_KEYS` and `SCHEMA_VERSION` were written
 * twice: in the deployed entry and in `app/src/documents-api.ts`. Now both
 * import them from `shared/documents.ts`, which the app's Vite build and the
 * server bundle each copy into their own output. This is the first file in
 * `shared/`, and it proves that path for the batches that follow (8.2, 8.3).
 */
describe("one copy of the documents names — equivalence partitioning: one copy / two copies", () => {
  it("the app's names are the shared ones, not copies", () => {
    expect(appDocuments.DOCUMENT_KEYS).toBe(shared.DOCUMENT_KEYS);
    expect(appDocuments.SCHEMA_VERSION).toBe(shared.SCHEMA_VERSION);
  });

  it("only shared/ declares them", () => {
    const declares = /\b(?:const|let|var)\s+(?:DOCUMENT_KEYS|SCHEMA_VERSION)\b/;
    const owners = globSync("{app/src,server,shared,api}/**/*.{ts,tsx}")
      .filter((file) => !file.endsWith(".test.ts"))
      .filter((file) => declares.test(readFileSync(file, "utf8")));

    expect(owners).toEqual(["shared/documents.ts"]);
  });
});
