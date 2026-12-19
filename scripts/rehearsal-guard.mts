// The guards of scripts/rehearse-move.mts (batch 8.6a, review findings 1 and
// 2). Not written yet.

/** Why the rehearsal must not run against this database, or `null`. */
export const targetRefusal = (
  _url: string | undefined,
  _productionEndpoint: string | undefined,
  _args: readonly string[],
): string | null => {
  throw new Error("not implemented");
};

/** What an error may show: its kind and SQLSTATE, never its message. */
export const safeErrorText = (_error: unknown): string => {
  throw new Error("not implemented");
};
