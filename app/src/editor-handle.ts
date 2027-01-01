/**
 * What a page that edits tells `App` (batch 10.3). The browser's Back changes
 * the address before anyone can ask, so `App` asks the page at that moment.
 */
export type EditorHandle = {
  /** She would lose something: also a value typed only in part. */
  hasTyped: () => boolean;
  /**
   * She saved it or let it go. From then on the page holds nothing and takes no
   * press: the browser's Back comes a moment later, and a second press until
   * then would go back twice (DEF-068).
   */
  letGo: () => void;
};
