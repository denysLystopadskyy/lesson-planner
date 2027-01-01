import { useEffect, useRef, useState, type MouseEvent } from "react";

/**
 * How long a question takes no press after it opened, in milliseconds.
 *
 * Chromium guards its own prompts in this way for the length of a double click,
 * and Firefox for 500 ms (the links are on docs/plan/p10-02-account.md, "Fix
 * round 1"). 500 ms is also how long Windows waits for the second click.
 */
export const EARLY_PRESS_MS = 500;

/**
 * Keeps a question from being answered by a press that was meant for the page
 * (batch 10.2). A question can open with "Yes, clear all data" right over the
 * button that she pressed, and the second tap of a double tap then deleted
 * everything before she could read it. No layout can rule that out: where the
 * two meet depends on the window and on how far the page is scrolled.
 *
 * **An ignored press starts the time again.** So a third and a fourth tap do
 * not get through.
 *
 * **A press counts by its beginning.** One that began too early is no answer,
 * however long it is held: its click comes at the release, when the time can be
 * over. The next press begins anew. A click of the keyboard has no press before
 * it (`detail` is 0), so an early press that ended without a click, because the
 * finger slid away, does not swallow a later Enter.
 *
 * Nothing shows it. The buttons are not disabled: a disabled button loses the
 * focus, and a screen reader would call the safe answer "unavailable".
 */
export const useEarlyPressGuard = (on: boolean) => {
  const [tooEarly, setTooEarly] = useState(on);
  const [ignored, setIgnored] = useState(0);
  const beganTooEarly = useRef(false);

  useEffect(() => {
    if (!on) return;
    const timer = setTimeout(() => {
      setTooEarly(false);
    }, EARLY_PRESS_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [on, ignored]);

  return {
    tooEarly,
    onPointerDownCapture: () => {
      beganTooEarly.current = tooEarly;
      if (tooEarly) setIgnored((count) => count + 1);
    },
    // A browser gives the focus to what is under a `mousedown`, and the next
    // Enter would answer for it. So the safe answer keeps the focus. A touch
    // sends its `mousedown` when the finger leaves, so the beginning counts
    // here too.
    onMouseDownCapture: (event: MouseEvent) => {
      if (beganTooEarly.current) event.preventDefault();
    },
    // Before any button of the dialog, and before the click beside it.
    onClickCapture: (event: MouseEvent) => {
      const ofEarlyPress = beganTooEarly.current && event.detail !== 0;
      if (!tooEarly && !ofEarlyPress) return;
      event.preventDefault();
      event.stopPropagation();
    },
  };
};
