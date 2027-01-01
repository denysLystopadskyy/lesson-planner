import { useEffect, useState, type SyntheticEvent } from "react";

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
 * not get through, and neither does a press that began too early and ends after
 * the time.
 *
 * Nothing shows it. The buttons are not disabled: a disabled button loses the
 * focus, and a screen reader would call the safe answer "unavailable".
 */
export const useEarlyPressGuard = (on: boolean) => {
  const [tooEarly, setTooEarly] = useState(on);
  const [ignored, setIgnored] = useState(0);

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
      if (tooEarly) setIgnored((count) => count + 1);
    },
    // Before any button of the dialog, and before the click beside it.
    onClickCapture: (event: SyntheticEvent) => {
      if (!tooEarly) return;
      event.preventDefault();
      event.stopPropagation();
    },
  };
};
