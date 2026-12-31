import { describe, expect, it } from "vitest";
import type { ServerDocuments } from "./documents-api";
import { failedMoveBackup } from "./move-failed-backup";

/**
 * The backup that the screen of a failed move offers (batch 8.6b, test
 * condition C26; final review, finding 7). The accounts whose move fails are
 * the ones with values the new version cannot hold, so the file must keep
 * the stored documents exactly when the app's loader cannot read them or had
 * to mend them, and say so. Equivalence partitioning on what the loader
 * makes of the documents: readable, mended, unreadable.
 */

const NOW = new Date("2026-12-19T10:00:00.000Z");
const ORIGIN = "https://planner.example";

const docs = (data: unknown): ServerDocuments => ({
  data: { body: data, schemaVersion: 1, updatedAt: "2026-12-18T10:00:00.000Z" },
  settings: {
    body: { defaultCurrency: "UAH" },
    schemaVersion: 1,
    updatedAt: "2026-12-18T10:00:00.000Z",
  },
  template: null,
});

describe("C26 the backup of a failed move — equivalence partitioning", () => {
  it("readable documents: a version 1 backup the app reads back", () => {
    const groups = [{ name: "Kunze", price: 100, currency: "UAH", dates: [] }];
    const backup = failedMoveBackup(docs(groups), NOW, ORIGIN);

    expect(backup.asStored).toBe(false);
    expect(backup.filename).toMatch(/^lesson-planner-backup-/);
    expect(JSON.parse(backup.contents)).toMatchObject({
      schemaVersion: 1,
      data: { groupLessonPlannerData: groups },
    });
  });

  it("documents the loader has to mend: the file holds them as stored, and says so", () => {
    const groups = [{ name: "Kunze", price: 100, currency: "UAH" }]; // no dates
    const backup = failedMoveBackup(docs(groups), NOW, ORIGIN);

    expect(backup.asStored).toBe(true);
    expect(JSON.parse(backup.contents)).toMatchObject({
      documents: { data: groups, settings: { defaultCurrency: "UAH" } },
    });
  });

  it("documents the loader cannot read: the file holds them as stored, and says so", () => {
    const backup = failedMoveBackup(docs({ not: "a list" }), NOW, ORIGIN);

    expect(backup.asStored).toBe(true);
    expect(JSON.parse(backup.contents)).toMatchObject({
      documents: { data: { not: "a list" } },
    });
  });

  // Scoped review 1, finding 3: the loader turns a template that is not
  // text into the default one, with no word about it.
  it("a stored template that is not text: the file holds the documents as stored, and says so", () => {
    const groups = [{ name: "Kunze", price: 100, currency: "UAH", dates: [] }];
    const backup = failedMoveBackup(
      {
        ...docs(groups),
        template: {
          body: { not: "text" },
          schemaVersion: 1,
          updatedAt: "2026-12-18T10:00:00.000Z",
        },
      },
      NOW,
      ORIGIN,
    );

    expect(backup.asStored).toBe(true);
    expect(JSON.parse(backup.contents)).toMatchObject({
      documents: { template: { not: "text" } },
    });
  });

  // Scoped review 2, finding 1: the screen of a failed move must not fail
  // when an answer leaves the template out.
  it("documents with no template key: a version 1 backup, no error", () => {
    const groups = [{ name: "Kunze", price: 100, currency: "UAH", dates: [] }];
    const withoutTemplate: Partial<ServerDocuments> = docs(groups);
    delete withoutTemplate.template;
    const backup = failedMoveBackup(
      withoutTemplate as ServerDocuments,
      NOW,
      ORIGIN,
    );

    expect(backup.asStored).toBe(false);
    expect(JSON.parse(backup.contents)).toMatchObject({
      data: { paymentTemplate: null },
    });
  });

  // Scoped review 3, finding 1: the same for the other two keys. The screen
  // of a failed first start must make a file, never throw.
  it("documents with no data or settings key: an empty version 1 backup, no error", () => {
    const backup = failedMoveBackup(
      { template: null } as unknown as ServerDocuments,
      NOW,
      ORIGIN,
    );

    expect(backup.asStored).toBe(false);
    expect(JSON.parse(backup.contents)).toMatchObject({
      data: {
        groupLessonPlannerData: [],
        groupLessonPlannerSettings: { defaultCurrency: "UAH" },
      },
    });
  });
});
