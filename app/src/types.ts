/**
 * The stored shapes, exactly as the legacy app writes them.
 *
 * These mirror .claude/context/storage-data-contract.md. Nothing here may be
 * renamed or reshaped: the React app has to read what the legacy app wrote,
 * and write what the legacy app can still read. Phase 6 keeps these shapes as
 * the server's document bodies (storage-data-contract.md, 2026-11-15).
 *
 * Since batch 8.3 they are defined in `shared/planner/types.ts`, because the
 * conversion between the document and the planner's rows reads them on the
 * server too. This file re-exports them, so the app's imports do not change.
 */

export {
  DEFAULT_CURRENCY,
  type DateKey,
  type Group,
  type MonthKey,
  type MonthOverride,
  type Settings,
} from "../../shared/planner/types";
