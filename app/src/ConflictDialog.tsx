import { conflictLine } from "./conflict-lines";
import { Dialog } from "./Dialog";
import type { PlannerItems } from "./planner-sync";
import type { SyncConflict } from "./store";

/**
 * The planner changed on another device — plan batch 6.2, and since batch
 * 8.6b item by item (the design, "Two devices").
 *
 * A save met a newer version on the server, so the server answered `409`
 * with every item in conflict. Nothing is merged automatically: she sees
 * what happened and chooses **once for all of them**.
 *
 * - **Keep this screen** sends what is on screen again, knowingly.
 * - **Use the saved version** puts the account's version on screen.
 *
 * The five reasons each have their sentence (`conflict-lines.ts`); the fifth,
 * `lessons-changed`, was made a conflict by the owner on 2026-12-19.
 *
 * A replacement (a restore, an import, an undo, Clear All) that met a newer
 * revision replaced nothing: she can only **Reload** and see the saved
 * planner, then do it again.
 *
 * Escape and the backdrop do nothing: closing without a choice would leave
 * the save stopped with nothing on screen saying why.
 */

type Props = {
  conflict: SyncConflict;
  /** What is on screen now, to name the groups. */
  items: PlannerItems;
  onKeep: () => void;
  onUseSaved: () => void;
  onReload: () => void;
};

export const ConflictDialog = ({
  conflict,
  items,
  onKeep,
  onUseSaved,
  onReload,
}: Props) => (
  <Dialog
    id="conflictModal"
    label="Changed on another device"
    onClose={() => undefined}
  >
    <div className="modal">
      <h3>Changed on another device</h3>
      {conflict.kind === "replaced" ? (
        <>
          <p>
            Your planner was saved from another device or tab since this page
            loaded it, so nothing was replaced. Reload to see the saved planner,
            then do it again if you still want to.
          </p>
          <div className="dialog-actions no-rule">
            <button type="button" className="primary" onClick={onReload}>
              Reload
            </button>
          </div>
        </>
      ) : (
        <>
          <p>
            Your planner was saved from another device or tab while you were
            working here. Nothing has been overwritten — choose which version to
            keep. The choice is the same for everything below.
          </p>
          <ul>
            {conflict.conflicts.map((item) => (
              <li key={`${item.kind}/${item.id}/${item.reason}`}>
                {conflictLine(items, item)}
              </li>
            ))}
          </ul>
          <div className="dialog-actions no-rule">
            <button type="button" className="primary" onClick={onKeep}>
              Keep this screen
            </button>
            <button type="button" onClick={onUseSaved}>
              Use the saved version
            </button>
          </div>
        </>
      )}
    </div>
  </Dialog>
);
