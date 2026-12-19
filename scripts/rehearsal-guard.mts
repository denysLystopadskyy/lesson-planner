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

/**
 * The endpoint id of a Neon host, pooled (`-pooler`) or direct. A host name
 * has no case, and `pg` decodes a percent-encoded host, so both are undone
 * first (scoped review, finding 1).
 */
const endpointOf = (host: string): string => {
  let decoded = host;
  try {
    decoded = decodeURIComponent(host);
  } catch {
    // Not valid percent-encoding: compared as written, and then it matches
    // no endpoint id.
  }
  return (decoded.toLowerCase().split(".")[0] ?? "").replace(/-pooler$/, "");
};

/**
 * Why the rehearsal must not run against this database, or `null` when it
 * may. It may run only on the branch the person names, and never on the
 * endpoint named as production. A refusal never repeats the connection
 * string.
 */
export const targetRefusal = (
  url: string | undefined,
  productionEndpoint: string | undefined,
  branchEndpoint: string | undefined,
  args: readonly string[],
): string | null => {
  if (url === undefined || url === "") {
    return "Set REHEARSAL_DATABASE_URL to the branch's connection string.";
  }
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return "REHEARSAL_DATABASE_URL is not a URL. Paste the connection string alone, not a psql command.";
  }
  if (parsed.protocol !== "postgres:" && parsed.protocol !== "postgresql:") {
    return "REHEARSAL_DATABASE_URL is not a postgres:// or postgresql:// URL. Paste the connection string alone, not a psql command.";
  }
  if (parsed.hostname === "") {
    return "REHEARSAL_DATABASE_URL names no host. Paste the branch's connection string.";
  }
  if (parsed.searchParams.has("host") || parsed.searchParams.has("hostaddr")) {
    return "REHEARSAL_DATABASE_URL has a host or hostaddr parameter, which would replace its host. Paste the connection string as Neon gives it.";
  }
  if (
    productionEndpoint === undefined ||
    !ENDPOINT_ID.test(productionEndpoint)
  ) {
    return "Set REHEARSAL_PRODUCTION_ENDPOINT to the endpoint id of production (ep-…), so that production can be refused.";
  }
  // `localhost` is the one name besides an endpoint id: a local container,
  // for trying the script (C6). Production is never on localhost.
  if (
    branchEndpoint === undefined ||
    !(ENDPOINT_ID.test(branchEndpoint) || branchEndpoint === "localhost")
  ) {
    return "Set REHEARSAL_BRANCH_ENDPOINT to the endpoint id of the branch (ep-…): the rehearsal runs only there.";
  }
  const endpoint = endpointOf(parsed.hostname);
  if (
    endpoint === productionEndpoint ||
    branchEndpoint === productionEndpoint
  ) {
    return "Refused: this is production's endpoint. The rehearsal moves the data; run it on a branch.";
  }
  if (endpoint !== branchEndpoint) {
    return "Refused: the connection string is not for the branch named in REHEARSAL_BRANCH_ENDPOINT.";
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

/**
 * The last line of a rehearsal, and its exit code. A rehearsal that compared
 * no account has not shown anything, so it fails (scoped review, finding 2):
 * the wrong branch, or one that has moved already, must not look like a pass.
 */
export const verdict = (
  compared: number,
  _messages: number,
  allEqual: boolean,
): { line: string; code: number } => {
  if (compared === 0) {
    return {
      line: "Result: NOTHING COMPARED (no account to move: is this the right branch?)",
      code: 1,
    };
  }
  return allEqual
    ? { line: "Result: all equal", code: 0 }
    : { line: "Result: NOT all equal", code: 1 };
};
