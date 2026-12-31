import { createBackup, serializeBackup } from "./backup";
import type { ServerDocuments } from "./documents-api";
import { backupFilename } from "./download";
import { loadedFromServer } from "./remote-sync";

/**
 * The backup that the screen of a failed move offers (batch 8.6b, final
 * review, finding 7).
 *
 * The move fails for an account whose documents hold values the new version
 * cannot keep. So the loader of the old app may refuse the same documents,
 * or mend them. A backup made from what the loader gave would then be empty
 * or changed, without a word. Instead:
 *
 * - the loader reads every document cleanly: a version 1 backup, which this
 *   version reads back (`asStored: false`);
 * - otherwise: the documents exactly as the server stored them, in a file
 *   this version does not import, and the screen says so (`asStored: true`).
 *   Nothing is lost, and the owner can mend the file by hand.
 */
export type FailedMoveBackup = {
  filename: string;
  contents: string;
  /** True when the file holds the stored documents, not a backup. */
  asStored: boolean;
};

export const failedMoveBackup = (
  documents: ServerDocuments,
  now: Date,
  origin: string,
): FailedMoveBackup => {
  const { groups, settings, template } = loadedFromServer(documents);
  // The loader turns a template that is not text into the default one,
  // with no repair to say so (scoped review 1, finding 3). Read with `?.`:
  // this screen must not fail when an answer leaves the template out
  // (scoped review 2, finding 1).
  const templateBody = documents.template?.body;
  const templateKept =
    templateBody === undefined || typeof templateBody === "string";
  if (
    templateKept &&
    groups.ok &&
    groups.repairs === undefined &&
    settings.ok &&
    settings.repairs === undefined
  ) {
    const backup = createBackup(
      {
        groupLessonPlannerData: groups.value,
        groupLessonPlannerSettings: settings.value,
        paymentTemplate: template,
      },
      now,
      origin,
    );
    return {
      filename: backupFilename(now),
      contents: serializeBackup(backup),
      asStored: false,
    };
  }
  const stored = {
    note: "The documents as the server stored them. The planner cannot import this file.",
    exportedAt: now.toISOString(),
    source: { origin },
    documents: {
      data: documents.data?.body ?? null,
      settings: documents.settings?.body ?? null,
      template: documents.template?.body ?? null,
    },
  };
  return {
    filename: backupFilename(now).replace("-backup-", "-stored-documents-"),
    contents: `${JSON.stringify(stored, null, 2)}\n`,
    asStored: true,
  };
};
