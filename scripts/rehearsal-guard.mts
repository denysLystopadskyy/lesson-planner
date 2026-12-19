// The guards of scripts/rehearse-move.mts (batch 8.6a: the final review,
// findings 1 and 2, and the scoped reviews of its fixes). Pure functions,
// tested in api/rehearsal-guard.test.ts.
//
// The rehearsal moves the data it is given. On production that is the real
// move: an account moved before the switch (batch 8.6b) would get 410 from
// every old route of the app that was live then. So the script runs only on the branch the person names, and
// never on the endpoint named as production; both ids come from outside the
// repository. And the repository is public: nothing printed may hold the
// connection string, a user id or her data, also when something fails.
//
// The connection string is checked by an allowlist, not a list of tricks:
// the host must be exactly `localhost` or a Neon endpoint host, whose
// pattern allows letters, digits, `-` and `.` only (so no percent sign, and
// the guard and the driver cannot read the host differently), and only the
// query parameters that Neon's console writes are allowed.

/** A Neon endpoint id, such as `ep-cool-darkness-123456`. */
const ENDPOINT_ID = /^ep-[a-z0-9-]+$/;

/** An endpoint id written with the pooled suffix (DEF-058). */
const POOLED = /-pooler$/;

/**
 * A Neon endpoint host: the endpoint id, `-pooler` for the pooled
 * connection, then the region's domain under `neon.tech`, in which no label
 * is another endpoint id. The first group is the endpoint id.
 */
const NEON_HOST =
  /^(ep-[a-z0-9-]+?)(?:-pooler)?(?:\.(?!ep-)[a-z0-9-]+)+\.neon\.tech$/;

/** The query parameters Neon's console puts into a connection string. */
const ALLOWED_PARAMETERS = new Set(["sslmode", "channel_binding"]);

/**
 * Why the rehearsal must not run against this database, or `null` when it
 * may. A refusal never repeats the connection string.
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
  // DEF-057 (batch 8.6b): `new URL` trims spaces around the string and drops
  // tabs and new lines inside it; the driver does not. So the guard and the
  // driver would read different hosts. A string with any of them is refused.
  if (/\s/.test(url)) {
    return "REHEARSAL_DATABASE_URL holds a space, a tab or a new line. Paste the connection string alone, with nothing before or after it.";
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
  for (const key of parsed.searchParams.keys()) {
    if (!ALLOWED_PARAMETERS.has(key)) {
      return "REHEARSAL_DATABASE_URL has a parameter that Neon does not write (only sslmode and channel_binding are allowed). Paste the connection string as Neon gives it.";
    }
  }
  if (
    productionEndpoint === undefined ||
    !ENDPOINT_ID.test(productionEndpoint) ||
    POOLED.test(productionEndpoint)
  ) {
    return "Set REHEARSAL_PRODUCTION_ENDPOINT to the endpoint id of production (ep-…), without -pooler.";
  }
  // `localhost` is the one name besides an endpoint id: a local container,
  // for trying the script (C6). Production is never on localhost, but an SSH
  // tunnel to it can be: so localhost needs its own flag (below), and the
  // script asks the server whether it is Neon (`serverRefusal`). An id with
  // `-pooler` is refused (DEF-058): the host is matched without it, so a
  // production id written with it would never match production's host.
  if (
    branchEndpoint === undefined ||
    !(
      (ENDPOINT_ID.test(branchEndpoint) && !POOLED.test(branchEndpoint)) ||
      branchEndpoint === "localhost"
    )
  ) {
    return "Set REHEARSAL_BRANCH_ENDPOINT to the endpoint id of the branch (ep-…), without -pooler: the rehearsal runs only there.";
  }
  if (branchEndpoint === productionEndpoint) {
    return "Refused: the branch named is production's endpoint. The rehearsal moves the data; run it on a branch.";
  }
  const host = parsed.hostname.toLowerCase();
  const endpoint =
    branchEndpoint === "localhost"
      ? host === "localhost"
        ? "localhost"
        : null
      : (NEON_HOST.exec(host)?.[1] ?? null);
  if (endpoint !== branchEndpoint) {
    return "Refused: the connection string is not for the branch named in REHEARSAL_BRANCH_ENDPOINT.";
  }
  if (branchEndpoint === "localhost") {
    return args.includes("--on-a-local-container")
      ? null
      : "Refused: localhost runs only with --on-a-local-container, never on release day. A rehearsal of production runs on a Neon branch.";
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
 * no account, or no payment message, has not shown anything, so it fails:
 * the wrong branch, one rehearsed already (the script moves every account),
 * or an account with no message must not look like a pass.
 */
export const verdict = (
  compared: number,
  messages: number,
  allEqual: boolean,
): { line: string; code: number } => {
  if (compared === 0) {
    return {
      line: "Result: NOTHING COMPARED (no account to move: a branch that is not a fresh copy of production, or one rehearsed already?)",
      code: 1,
    };
  }
  if (messages === 0) {
    return {
      line: "Result: NOTHING COMPARED (no payment message in any account)",
      code: 1,
    };
  }
  return allEqual
    ? { line: "Result: all equal", code: 0 }
    : { line: "Result: NOT all equal", code: 1 };
};

/**
 * Why the server reached must not be rehearsed on, or `null` (batch 8.6b).
 * The script asks the server `current_setting('neon.timeline_id', true)`:
 * every Neon compute has it (read on production, 2026-12-19), a plain
 * Postgres does not. So `localhost` that answers as Neon is a tunnel to a
 * Neon database, maybe production, and a branch that does not answer as Neon
 * is not the branch named.
 */
export const serverRefusal = (
  isNeon: boolean,
  branchEndpoint: string,
): string | null => {
  if (branchEndpoint === "localhost") {
    return isNeon
      ? "Refused: localhost answers as a Neon database (a tunnel?). The rehearsal runs on a local container or on a Neon branch named by its endpoint."
      : null;
  }
  return isNeon
    ? null
    : "Refused: the server does not answer as a Neon database, so it is not the branch named.";
};
