// The guards of scripts/rehearse-move.mts (batch 8.6a, final review findings
// 1 and 2). Pure functions, tested in api/rehearsal-guard.test.ts.
//
// The rehearsal moves the data it is given. On production that is the real
// move, and the deployed app (planner: false) would then get 410 for every
// old route: so production is refused by its endpoint id, which the person
// running the script names from outside the repository. And the repository is
// public: nothing printed may hold the connection string, a user id or her
// data, also when something fails.

/** A Neon endpoint id, such as `ep-cool-darkness-123456`. */
const ENDPOINT_ID = /^ep-[a-z0-9-]+$/;

/** The endpoint id of a Neon host, pooled (`-pooler`) or direct. */
const endpointOf = (host: string): string =>
  (host.split(".")[0] ?? "").replace(/-pooler$/, "");

/**
 * Why the rehearsal must not run against this database, or `null` when it
 * may. A refusal never repeats the connection string.
 */
export const targetRefusal = (
  url: string | undefined,
  productionEndpoint: string | undefined,
  _branchEndpoint: string | undefined,
  args: readonly string[],
): string | null => {
  if (url === undefined || url === "") {
    return "Set REHEARSAL_DATABASE_URL to the branch's connection string.";
  }
  let host: string;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "postgres:" && parsed.protocol !== "postgresql:") {
      return "REHEARSAL_DATABASE_URL is not a postgres:// or postgresql:// URL. Paste the connection string alone, not a psql command.";
    }
    host = parsed.hostname;
  } catch {
    return "REHEARSAL_DATABASE_URL is not a URL. Paste the connection string alone, not a psql command.";
  }
  if (
    productionEndpoint === undefined ||
    !ENDPOINT_ID.test(productionEndpoint)
  ) {
    return "Set REHEARSAL_PRODUCTION_ENDPOINT to the endpoint id of production (ep-…), so that production can be refused.";
  }
  if (endpointOf(host) === productionEndpoint) {
    return "Refused: this is production's endpoint. The rehearsal moves the data; run it on a branch.";
  }
  if (!args.includes("--on-a-branch")) {
    return "Refused: add --on-a-branch to say that the database is a Neon branch. The script moves the data.";
  }
  return null;
};

/** The SQLSTATE of an error or of one of its causes, or `null`. */
const codeOf = (error: unknown): string | null => {
  let current: unknown = error;
  for (let depth = 0; depth < 5; depth += 1) {
    if (typeof current !== "object" || current === null) return null;
    const { code, cause } = current as { code?: unknown; cause?: unknown };
    if (typeof code === "string" && /^[0-9A-Z]{5}$/.test(code)) return code;
    current = cause;
  }
  return null;
};

/**
 * What an error may show: its kind and SQLSTATE, never its message. A
 * driver's message can hold the query's parameters (her groups) or the
 * connection string.
 */
export const safeErrorText = (error: unknown): string => {
  if (!(error instanceof Error)) return "an unknown error";
  const code = codeOf(error);
  return code === null ? error.name : `${error.name} (SQLSTATE ${code})`;
};

/** The last line of a rehearsal, and its exit code. Not written yet. */
export const verdict = (
  _compared: number,
  _allEqual: boolean,
): { line: string; code: number } => {
  throw new Error("not implemented");
};
