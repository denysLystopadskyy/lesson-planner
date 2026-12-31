/**
 * Words the server answers with and the app must recognise (batch 8.6b,
 * scoped review 1, finding 2). A `503` with `CLOSED` is the way back's lock;
 * any other `503` is an ordinary fault of the network or the platform.
 */
export const MOVE_FAILED =
  "Your planner could not be opened in the new version. Nothing was changed.";
export const CLOSED = "The planner is closed for a few minutes.";
