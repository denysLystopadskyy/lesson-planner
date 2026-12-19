import type { ServerDocuments } from "./documents-api";

/** Stub (batch 8.6b, second cycle, Red). */
export const failedMoveBackup = (
  _documents: ServerDocuments,
  _now: Date,
  _origin: string,
): { filename: string; contents: string; asStored: boolean } => {
  throw new Error("not implemented");
};
