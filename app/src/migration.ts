/* eslint-disable @typescript-eslint/no-unused-vars -- Red-commit stubs: the bodies arrive in the Green commit. */
import type { WriteResult } from "./storage";
import type { BackupData } from "./backup";
import type { GetToken, ServerDocuments } from "./documents-api";
import type { LoadedData } from "./store";

/**
 * Moving this browser's planner into the account — plan batch 6.3.
 *
 * (Red-commit stub: the bodies arrive in the Green commit.)
 */

/** What this browser holds. Empty means no groups **and** a null template. */
export type LocalSnapshot = LoadedData & { isEmpty: boolean };

export type StartDecision = "use-server" | "upload" | "choose" | "clear-local";

/** What will be sent, and what had to change to make it sendable. */
export type UploadPlan = { data: BackupData; repairs: string[] };

export type UploadResult =
  { ok: true; documents: ServerDocuments } | { ok: false; error: string };

export const decideStart = (
  _local: LocalSnapshot,
  _server: ServerDocuments,
): StartDecision => {
  throw new Error("not implemented");
};

export const prepareUpload = (
  _local: LocalSnapshot,
): UploadPlan | { error: string } => {
  throw new Error("not implemented");
};

export const uploadAndVerify = (
  _local: LocalSnapshot,
  _getToken: GetToken,
): Promise<UploadResult> => {
  throw new Error("not implemented");
};

/**
 * Upload, verify, and only then clear. The one place the two meet, so the
 * order is testable without a browser (risk R8).
 */
export type MoveResult =
  | {
      ok: true;
      documents: ServerDocuments;
      cleared: boolean;
      clearError?: string;
    }
  | { ok: false; error: string };

export const moveLocalData = (
  _local: LocalSnapshot,
  _getToken: GetToken,
  _clear: () => WriteResult,
): Promise<MoveResult> => {
  throw new Error("not implemented");
};
