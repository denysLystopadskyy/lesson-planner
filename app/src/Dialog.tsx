import { useLayoutEffect, useRef, type ReactNode } from "react";
import { cx } from "./cx";
import styles from "./Dialog.module.css";
import { useEarlyPressGuard } from "./use-early-press-guard";

/**
 * The shell every dialog in the app sits in.
 *
 * It is the native `<dialog>` element, opened with `showModal()`, and that is
 * the whole point: the browser then supplies what batch 2b.2 measured this app
 * failing to do by hand (DEF-023).
 *
 * - **Focus goes into the dialog** when it opens, and Tab cycles inside it.
 * - **Everything behind becomes inert.** Not hidden, not merely covered —
 *   inert, so a screen reader cannot reach it either. The old markup set
 *   `aria-modal="true"`, which *claimed* that and could not deliver it: three
 *   tabs walked the dialog and the fourth landed on the toolbar behind.
 * - **Escape closes**, as the platform's `cancel` event. In a time field the
 *   key itself is handled (batch 8.7): Chromium sends `cancel` twice for one
 *   Escape there, and the second cannot be refused.
 * - **Focus returns** to whatever opened the dialog.
 *
 * A hand-rolled trap can do all of this and usually gets one case wrong —
 * Shift+Tab off the first control, a control that becomes disabled while open,
 * the calendar swapping the dialog's contents mid-edit. None of those is our
 * problem now.
 *
 * The element keeps the `id` the frozen test contract locates. Its overlay
 * class is scoped to this component since batch 2b.7 — nothing locates the
 * overlay by class — while `.modal`, the panel inside it, stays a global name
 * because three page objects read it as `#<id> .modal`.
 *
 * `Dialog.module.css` resets the user-agent dialog box and moves the page tint
 * to `::backdrop`. The `show` class is gone with the rules that used it: they
 * were an opacity transition that could never run, because this component
 * always rendered both classes together.
 */

type Props = {
  id: string;
  /** Names the dialog for assistive technology. */
  label: string;
  /** The id of text that describes the dialog, announced after its name. */
  describedBy?: string;
  /** For a question that she must answer before she goes on (batch 10.2). */
  role?: "alertdialog";
  /** Escape, or a click on the backdrop. */
  onClose: () => void;
  /**
   * False while another dialog is open on top of this one, so a single Escape
   * closes a single dialog. Without it both handlers fire and two dialogs go.
   */
  escapeCloses?: boolean;
  /**
   * For a question whose answer can lose something: it takes no press in its
   * first half second (`use-early-press-guard.ts`). Escape works at once.
   */
  ignoresEarlyPress?: boolean;
  /** A sheet that stands on the foot of the window (batch 10.4). */
  fromBelow?: boolean;
  children: ReactNode;
};

/**
 * Keeps a dialog modal when the browser does not let it refuse to close.
 *
 * Chromium takes a refusal of Escape, or of the back gesture of a phone, only
 * for a while without a click or a typed key. After that `cancel` cannot be
 * prevented, and the browser closes the element while React still draws it:
 * no dark ground, and the page behind in reach (batch 10.3, fix round 2).
 *
 * The close comes right after this event, for the opening that it began with.
 * A new opening is not closed. It is made here and not on `close`, which comes
 * later: by then a question can be open, and this dialog would cover it.
 */
const openAgain = (element: HTMLDialogElement) => {
  const focused = document.activeElement;
  element.close();
  element.showModal();
  if (focused instanceof HTMLElement && element.contains(focused)) {
    focused.focus({ preventScroll: true });
  }
};

export const Dialog = ({
  id,
  label,
  describedBy,
  role,
  onClose,
  escapeCloses = true,
  ignoresEarlyPress = false,
  fromBelow = false,
  children,
}: Props) => {
  const dialog = useRef<HTMLDialogElement>(null);
  const guard = useEarlyPressGuard(ignoresEarlyPress);

  useLayoutEffect(() => {
    const element = dialog.current;
    if (element === null || element.open) return;

    // Remembered here, restored below. A `<dialog>` restores focus itself when
    // it is closed, but React unmounts this one instead — by the time any
    // cleanup runs the element is on its way out of the document, and the
    // browser has nothing to restore from. Without this the user lands back at
    // the top of the page after every dialog.
    const opener = document.activeElement;
    element.showModal();

    return () => {
      if (element.open) element.close();
      // `isConnected` because the opener can be gone: renaming a group replaces
      // its card. `focus` on a detached node silently does nothing, so the
      // check is about saying that out loud rather than about avoiding a throw.
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, []);

  return (
    <dialog
      id={id}
      ref={dialog}
      role={role}
      className={cx(styles.overlay, fromBelow && styles.fromBelow)}
      aria-label={label}
      aria-describedby={describedBy}
      // For the tests: a press before this is gone is ignored on purpose.
      data-too-early={guard.tooEarly || undefined}
      onPointerDownCapture={guard.onPointerDownCapture}
      onMouseDownCapture={guard.onMouseDownCapture}
      onClickCapture={guard.onClickCapture}
      onKeyDown={(event) => {
        // Only in a time field. Preventing the key ends the browser's own
        // close request, so no `cancel` follows. With the picker open, the
        // picker takes the key and nothing arrives here.
        const { target } = event;
        const inTimeField =
          target instanceof HTMLInputElement && target.type === "time";
        if (event.key !== "Escape" || !inTimeField) return;
        event.preventDefault();
        if (escapeCloses) onClose();
      }}
      onCancel={(event) => {
        // The platform's Escape. Prevented so the browser does not close the
        // element behind React's back, leaving the component mounted and the
        // dialog gone.
        event.preventDefault();
        if (!event.cancelable) openAgain(event.currentTarget);
        if (escapeCloses) onClose();
      }}
      onClick={(event) => {
        // A modal `<dialog>` fills the viewport, so a click on the backdrop is
        // reported on the dialog itself. Anything inside the panel has a
        // different target.
        if (event.target === event.currentTarget) onClose();
      }}
    >
      {children}
    </dialog>
  );
};
