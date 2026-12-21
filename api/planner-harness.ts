import { generateKeyPairSync, randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { SignJWT } from "jose";
import { vi } from "vitest";

import { createApp, resetJwksCache } from "../server/index.ts";
import type { Change } from "../shared/planner/changes.ts";
import type {
  GroupItem,
  LessonItem,
  Planner,
} from "../shared/planner/types.ts";

/**
 * The test harness of the saving routes (batch 8.4): real EdDSA tokens, the
 * Hono app with `planner: true`, and builders for valid items.
 *
 * Nothing here calls the code under test except through `request`. It lives
 * in its own file because several test files use it, and one test file must not
 * import another. Every `.ts` file at the top of `api/` becomes a Vercel
 * function, so `.vercelignore` names this file, and `api/one-function.test.ts`
 * checks that it does.
 */

const BASE_URL = "https://auth.example.test/neondb/auth";
const ORIGIN = "https://auth.example.test";
const KID = "planner-save-test-key";
export const HER = "her@example.test";
export const STRANGER = "stranger@example.test";

const own = generateKeyPairSync("ed25519");
const jwks = {
  keys: [{ ...own.publicKey.export({ format: "jwk" }), kid: KID }],
};

export const mint = (sub: string, email = HER): Promise<string> =>
  new SignJWT({ email })
    .setProtectedHeader({ alg: "EdDSA", kid: KID })
    .setSubject(sub)
    .setIssuer(ORIGIN)
    .setAudience(ORIGIN)
    .setIssuedAt()
    .setExpirationTime(Math.floor(Date.now() / 1000) + 15 * 60)
    .sign(own.privateKey);

/** Sign-in works against the keys above, and only `HER` is allowlisted. */
export const stubSignIn = (): void => {
  resetJwksCache();
  vi.stubEnv("NEON_AUTH_BASE_URL", BASE_URL);
  vi.stubEnv("ALLOWED_EMAILS", HER);
  vi.stubGlobal("fetch", (input: string | URL | Request) => {
    const url = input instanceof Request ? input.url : String(input);
    return Promise.resolve(
      url === `${BASE_URL}/.well-known/jwks.json`
        ? new Response(JSON.stringify(jwks), {
            status: 200,
            headers: { "content-type": "application/json" },
          })
        : new Response("not found", { status: 404 }),
    );
  });
};

export const planner = createApp({ planner: true });

/** One request to the app; a string body is sent as it is. */
export const call = async (
  method: string,
  path: string,
  token: string | null,
  body?: unknown,
): Promise<Response> => {
  const headers = new Headers({ "content-type": "application/json" });
  if (token !== null) headers.set("authorization", `Bearer ${token}`);
  return planner.request(path, {
    method,
    headers,
    body:
      body === undefined
        ? null
        : typeof body === "string"
          ? body
          : JSON.stringify(body),
  });
};

/**
 * The last replacement each token was told of. The app sends it with every
 * save (batch 8.6c, DEF-059), so the helpers below do too: a test about
 * anything else acts like a device that is up to date.
 */
const known = new Map<string, unknown>();

const remembered = async (
  token: string,
  response: Response,
): Promise<Response> => {
  if (response.status === 200) {
    const planner = (await response.clone().json()) as Record<string, unknown>;
    known.set(token, planner["replacedRevision"]);
  }
  return response;
};

export const open = async (token: string): Promise<Response> =>
  remembered(
    token,
    await call("POST", "/api/planner/open", token, {
      timeZone: "Europe/Warsaw",
    }),
  );

export const send = (token: string, changes: unknown): Promise<Response> =>
  call("POST", "/api/planner/changes", token, {
    changes,
    replacedRevision: known.get(token),
  });

export const replace = async (
  token: string,
  body: unknown,
): Promise<Response> =>
  remembered(token, await call("PUT", "/api/planner", token, body));

export const remove = (token: string): Promise<Response> =>
  call("DELETE", "/api/planner", token);

/** A signed-in user with an empty, opened planner. */
export const newUser = async (): Promise<{ sub: string; token: string }> => {
  const sub = randomUUID();
  const token = await mint(sub);
  const response = await open(token);
  if (response.status !== 200) {
    throw new Error(`open answered ${String(response.status)}`);
  }
  return { sub, token };
};

export const readOpen = async (token: string): Promise<Planner> =>
  (await (await open(token)).json()) as Planner;

export const group = (overrides: Partial<GroupItem> = {}): GroupItem => ({
  id: randomUUID(),
  name: "Tuesday Group",
  priceMinor: 25000,
  currency: "UAH",
  participants: null,
  usualTimes: {},
  usualMinutes: 60,
  position: 0,
  months: {},
  ...overrides,
});

export const lesson = (
  groupId: string,
  overrides: Partial<LessonItem> = {},
): LessonItem => ({
  id: randomUUID(),
  groupId,
  localDate: "2027-01-12",
  startTime: null,
  minutes: 60,
  timeZone: "Europe/Warsaw",
  status: "planned",
  movedTo: null,
  chargedMonth: "2027-01",
  stillPaid: false,
  closedAt: null,
  earned: null,
  ...overrides,
});

/** A completed lesson: closed, with what it earned. */
export const completed = (
  groupId: string,
  overrides: Partial<LessonItem> = {},
): LessonItem =>
  lesson(groupId, {
    status: "completed",
    closedAt: "2027-01-12T18:00:00.000Z",
    earned: { priceMinor: 25000, participants: 4, currency: "UAH" },
    ...overrides,
  });

export const put = (
  kind: Change["kind"],
  value: unknown,
  base: string | null = null,
  id?: string,
): Change => ({
  kind,
  id:
    id ??
    (typeof value === "object" && value !== null && "id" in value
      ? String(value.id)
      : kind),
  base,
  value,
});

/**
 * A deletion. A group deletion lists the lessons of the group that the
 * sender knows, each with its version (batch 8.5); none by default.
 */
export const drop = (
  kind: "group" | "lesson",
  id: string,
  base: string | null,
  lessons: { id: string; base: string }[] = [],
): Change =>
  kind === "group"
    ? { kind, id, base, deleted: true, lessons }
    : { kind, id, base, deleted: true };

type Executes = {
  execute: (query: ReturnType<typeof sql>) => Promise<unknown>;
};

export const rowsIn = async (
  db: Executes,
  query: ReturnType<typeof sql>,
): Promise<Record<string, unknown>[]> =>
  ((await db.execute(query)) as { rows: Record<string, unknown>[] }).rows;

/** How many rows a user has in each table. */
export const countsOf = async (db: Executes, sub: string) => {
  const [row] = await rowsIn(
    db,
    sql`select
          (select count(*) from planners where user_id = ${sub})::int as planners,
          (select count(*) from groups where user_id = ${sub})::int as groups,
          (select count(*) from group_months where user_id = ${sub})::int as months,
          (select count(*) from lessons where user_id = ${sub})::int as lessons,
          (select count(*) from row_history where user_id = ${sub})::int as history,
          (select count(*) from documents where user_id = ${sub})::int as documents,
          (select count(*) from document_versions where user_id = ${sub})::int as versions`,
  );
  return row;
};

export const revisionOf = async (
  db: Executes,
  sub: string,
): Promise<number> => {
  const [row] = await rowsIn(
    db,
    sql`select revision from planners where user_id = ${sub}`,
  );
  return Number(row?.["revision"]);
};
