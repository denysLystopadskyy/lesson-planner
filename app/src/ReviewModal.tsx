import {
  useEffect,
  useEffectEvent,
  useImperativeHandle,
  useRef,
  useState,
  type Ref,
} from "react";
import { DiscardQuestion } from "./AccountQuestions";
import { Dialog } from "./Dialog";
import type { EditorHandle } from "./editor-handle";
import { CrossIcon } from "./icons";
import { unfilledPlaceholders } from "./message";

/**
 * The review dialog: the generated message, editable before it is copied.
 *
 * **DEF-011, fixed in plan batch 3.4a.** `navigator.clipboard.writeText` used
 * to be fired and not awaited, so the button said "Copied!" and the dialog
 * closed whether or not the write had succeeded — which is exactly what happens
 * when the document is not focused or permission is denied. The user then went
 * to paste a message that was never on the clipboard, and the rejection
 * surfaced only as an unhandled promise in a console she will never open.
 *
 * The write is now awaited. On success nothing changes. On failure the label
 * does not claim anything, the dialog **stays open** so the text can still be
 * selected and copied by hand, and the reason is said out loud — a failure the
 * user can work around is only useful if she knows to work around it.
 */

type Props = {
  ref: Ref<EditorHandle>;
  /** "Beginners A, June 2026": in a series of messages the steps look alike. */
  about: string;
  /** The message as the app made it. A later value does not replace hers. */
  message: string;
  /**
   * The browser's Back has led away from the page, so `App` asks the question.
   * One question is enough: the message takes its own back.
   */
  isAskedByPage: boolean;
  /** To the text for all groups, on Account (batch 10.2). */
  onEditText: () => void;
  onClose: () => void;
};

const COPY_LABEL = "Copy & Close";
const TITLE = "Payment message";

/**
 * How long "Copied!" stays before the message closes, in milliseconds. Long
 * enough to read one word. With a full second the message looked stuck, and it
 * was closed by hand before it closed itself (DEF-102).
 */
const COPIED_PAUSE = 500;

/**
 * The buttons are always in view, so she can press one while the end of the
 * panel is not. The line that says why nothing was copied comes to her.
 */
const scrollToLine = (line: HTMLElement | null) => {
  line?.scrollIntoView({ block: "nearest" });
};

export const ReviewModal = ({
  ref,
  about,
  message,
  isAskedByPage,
  onEditText,
  onClose,
}: Props) => {
  const [first] = useState(message);
  const [draft, setDraft] = useState(message);
  /** "Discard what you typed?" is open, and this is where she was going. */
  const [leavingTo, setLeavingTo] = useState<"planner" | "text" | null>(null);
  if (isAskedByPage && leavingTo !== null) setLeavingTo(null);
  const [isCopied, setIsCopied] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);
  // The page Account asks her to fill these in; this is the last place that
  // can notice she has not — plan batch 3.5. A message still carrying
  // `<account>` looks finished, copies cleanly, and reaches a parent who cannot
  // pay it.
  const unfilled = unfilledPlaceholders(draft);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const gone = useRef(false);
  useImperativeHandle(ref, () => ({
    hasTyped: () => !gone.current && draft !== first,
    letGo: () => {
      gone.current = true;
    },
  }));

  /** Every way out but Copy & Close: a change that is not copied asks first. */
  const leave = (to: "planner" | "text") => {
    if (draft !== first && !isCopied) setLeavingTo(to);
    else go(to);
  };
  const go = (to: "planner" | "text") => {
    if (to === "text") onEditText();
    else onClose();
  };

  const copyAndClose = async () => {
    setCopyError(null);
    try {
      await navigator.clipboard.writeText(draft);
    } catch (error) {
      // Deliberately not "Copy failed" alone. The two realistic causes — the
      // document losing focus, and permission being denied — both have the same
      // workaround, and naming it is the difference between a dead end and a
      // message she can still send.
      setCopyError(
        `The message could not be copied (${error instanceof Error ? error.message : String(error)}). ` +
          `Select the text above and copy it yourself.`,
      );
      return;
    }
    setIsCopied(true);
  };

  // The message closes soon after its copy. An effect, so that the timer goes
  // with this message: when she has closed it herself, the next one that she
  // opens within the pause must stay.
  const closeCopied = useEffectEvent(onClose);
  useEffect(() => {
    if (!isCopied) return;
    const timer = setTimeout(closeCopied, COPIED_PAUSE);
    return () => {
      clearTimeout(timer);
    };
  }, [isCopied]);

  useEffect(() => {
    textarea.current?.focus();
  }, []);

  return (
    <>
      {/* Before the message, not after it: on "Discard it" both close in this
          order, and the message can give the focus back only when the question
          no longer makes the page inert. */}
      {leavingTo !== null && (
        <DiscardQuestion
          onDiscard={() => {
            go(leavingTo);
          }}
          onKeep={() => {
            setLeavingTo(null);
          }}
        />
      )}
      <Dialog
        id="reviewModal"
        label={TITLE}
        onClose={() => {
          leave("planner");
        }}
        escapeCloses={leavingTo === null && !isAskedByPage}
      >
        <div className="modal">
          <div className="review-head">
            <button
              type="button"
              className="quiet"
              aria-label="Close"
              onClick={() => {
                leave("planner");
              }}
            >
              <CrossIcon size="24px" />
            </button>
            <h3>{TITLE}</h3>
          </div>
          <p className="review-about">{about}</p>
          <textarea
            id="reviewTextarea"
            // Same as the template editor: a heading above a control is not that control's name.
            aria-label="Payment message"
            ref={textarea}
            value={draft}
            onChange={(event) => {
              setDraft(event.target.value);
            }}
          />
          {unfilled.length > 0 && (
            <p
              id="reviewPlaceholderWarning"
              role="status"
              className="template-help"
            >
              <strong>
                This message still has {unfilled.join(" and ")} in it.
              </strong>{" "}
              Put in your payment details once with “Edit the text”.
            </p>
          )}
          <p className="review-note">
            A change here is for this message only. For all groups:{" "}
            <button
              type="button"
              className="link"
              onClick={() => {
                leave("text");
              }}
            >
              Edit the text
            </button>
          </p>
          {copyError !== null && (
            <p
              id="copyError"
              ref={scrollToLine}
              role="alert"
              className="field-error"
            >
              {copyError}
            </p>
          )}
          <div className="dialog-actions no-rule">
            <button
              id="cancelReviewBtn"
              type="button"
              className="quiet"
              onClick={() => {
                leave("planner");
              }}
            >
              Cancel
            </button>
            <button
              id="copyAndCloseBtn"
              type="button"
              className="primary"
              onClick={() => {
                void copyAndClose();
              }}
            >
              {isCopied ? "Copied!" : COPY_LABEL}
            </button>
          </div>
        </div>
      </Dialog>
    </>
  );
};
