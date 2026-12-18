import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * The auth client together with the real sign-in library — batch 7.3.
 *
 * Test object: `auth-client.ts` and the library it wraps, as one unit. Only
 * `fetch` is stubbed, so every answer passes through the library's own code:
 * its session cache, its `set-auth-jwt` handling and its error handling.
 * `auth-client.test.ts` replaces the library with a mock instead, and so it
 * passes with any library behind it.
 *
 * **This file names no package on purpose.** Sixteen of its tests were written
 * before the library was swapped for its renamed successor, and they ran
 * unchanged after the swap. Two were added after it: the test about
 * `credentials` and the test about a refused sign-out. For those two the old
 * library was checked for the same behaviour outside the suite. All are tests
 * for existing behaviour: each one was shown to fail for a seeded fault,
 * recorded on the batch page.
 *
 * **Each test starts with an empty session cache.** The library keeps the
 * cache in a module variable. `app/vite.config.ts` inlines the package, so
 * `vi.resetModules()` in `loadClient` gives every test a new copy of it.
 */

const AUTH_URL = "https://auth.example.test/neondb/auth";

/** One request that reached the network. */
interface Sent {
  method: string;
  path: string;
  headers: Headers;
  credentials: RequestCredentials;
}

let sent: Sent[] = [];
let answer: (request: Sent) => Response = () => json(null);

const json = (
  body: unknown,
  status = 200,
  headers: Record<string, string> = {},
): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });

/** Fifteen minutes from the start of the run, as a JWT `exp` claim. */
const EXPIRY = Math.floor(Date.now() / 1000) + 15 * 60;

/**
 * A string with the shape of a JWT. Nothing here checks a signature; the
 * library reads only `exp`, to decide how long it may cache the session.
 */
const jwtNamed = (name: string): string => {
  const part = (value: unknown) => btoa(JSON.stringify(value));
  return `${part({ alg: "EdDSA" })}.${part({ sub: name, exp: EXPIRY })}.unsigned`;
};

/** What the auth server answers for a signed-in browser. All of it is made up. */
const session = (bodyToken: string) => ({
  session: {
    id: "session-1",
    token: bodyToken,
    userId: "user-1",
    expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
  },
  user: {
    id: "user-1",
    email: "planner-unit@example.test",
    name: "Planner Unit",
    emailVerified: true,
    image: null,
  },
});

/** A new copy of the auth client and of the library under it. */
const loadClient = async () => {
  vi.resetModules();
  return import("./auth-client");
};

/** How many requests an action sends. */
const requestsOf = async (action: () => Promise<unknown>): Promise<number> => {
  const before = sent.length;
  await action();
  return sent.length - before;
};

const line = ({ method, path }: Sent): string => `${method} ${path}`;

beforeEach(() => {
  sent = [];
  answer = () => json(null);
  vi.stubEnv("VITE_NEON_AUTH_URL", AUTH_URL);
  vi.stubGlobal("fetch", (input: RequestInfo | URL, init?: RequestInit) => {
    const request = new Request(input, init);
    const record: Sent = {
      method: request.method,
      path: new URL(request.url).pathname,
      headers: request.headers,
      credentials: request.credentials,
    };
    sent.push(record);
    return Promise.resolve().then(() => answer(record));
  });
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("getAccessToken: where the token comes from — equivalence partitioning of the get-session answer", () => {
  it("returns the JWT of the set-auth-jwt header when the answer carries one", async () => {
    // This is the path production uses: Neon sends the JWT in the header, and
    // the body holds a session token that the documents API would refuse.
    const jwt = jwtNamed("from-the-header");
    answer = () =>
      json(session("token-of-the-body"), 200, { "set-auth-jwt": jwt });
    const { getAccessToken } = await loadClient();

    await expect(getAccessToken()).resolves.toBe(jwt);
  });

  it("returns the token of the body when the answer has no such header", async () => {
    // The end-to-end suite answers this way (`sessionBody` in `e2e/ui`).
    answer = () => json(session("token-of-the-body"));
    const { getAccessToken } = await loadClient();

    await expect(getAccessToken()).resolves.toBe("token-of-the-body");
  });

  it("returns null when the answer is no session", async () => {
    answer = () => json(null);
    const { getAccessToken } = await loadClient();

    await expect(getAccessToken()).resolves.toBeNull();
    expect(sent.map(line)).toEqual(["GET /neondb/auth/get-session"]);
  });
});

describe("the auth client: which requests it sends — error guessing", () => {
  it("asks only GET …/get-session, and never a path that contains /token", async () => {
    // The weak spot: the library also has `token()` (`GET /token`), and one
    // release of it answered that call from the cached session.
    answer = () =>
      json(session("token-of-the-body"), 200, {
        "set-auth-jwt": jwtNamed("a"),
      });
    const { getAccessToken } = await loadClient();

    await getAccessToken();
    await getAccessToken({ fresh: true });

    expect(sent.map(line)).toEqual([
      "GET /neondb/auth/get-session",
      "GET /neondb/auth/get-session",
    ]);
  });

  it("removes the X-Force-Fetch header before the request leaves", async () => {
    // The auth server is on another origin. A custom header on such a request
    // makes the browser ask for permission first (a CORS preflight), and the
    // server would have to allow this header by name.
    answer = () => json(session("token-of-the-body"));
    const { getAccessToken } = await loadClient();

    await getAccessToken({ fresh: true });

    expect(sent).toHaveLength(1);
    expect(sent[0]?.headers.has("x-force-fetch")).toBe(false);
  });

  it("sends a read, a fresh read, a deletion and a sign-out with credentials, so the session cookie goes along", async () => {
    // The session is a cookie on the auth server's origin, which is not the
    // app's origin. A request to another origin carries cookies only with
    // `credentials: "include"`. Without it the server sees no session and
    // answers "nobody is signed in" — on production only, because the
    // end-to-end suite stubs that answer. Neon's JWT guide asks for this
    // setting; the library sets it by default (batch 7.3). The start of Google
    // sign-in is not here: it reads `window`, which this environment lacks.
    answer = ({ path }) => {
      if (path.endsWith("/sign-out")) return json({ success: true });
      if (path.endsWith("/delete-user")) {
        return json({ success: true, message: "User deleted" });
      }
      return json(session("token-of-the-body"));
    };
    const { deleteAuthUser, getAccessToken, signOut } = await loadClient();

    await getAccessToken();
    await getAccessToken({ fresh: true });
    await deleteAuthUser();
    await signOut();

    expect(sent.map(line)).toEqual([
      "GET /neondb/auth/get-session",
      "GET /neondb/auth/get-session",
      "POST /neondb/auth/delete-user",
      "POST /neondb/auth/sign-out",
    ]);
    expect(sent.map(({ credentials }) => credentials)).toEqual([
      "include",
      "include",
      "include",
      "include",
    ]);
  });

  it("asks the server on every read after a sign-out that the server refused", async () => {
    // The library switches its session cache off when a sign-out starts, and
    // on again only when the sign-out succeeds. So after a refused sign-out
    // no read is answered from the cache: a token that the server may have
    // ended is not handed out again without asking.
    answer = ({ path }) =>
      path.endsWith("/sign-out")
        ? json({ message: "the session store is down" }, 500)
        : json(session("token-of-the-body"));
    const { getAccessToken, signOut } = await loadClient();
    await getAccessToken();
    expect(await requestsOf(() => getAccessToken())).toBe(0);

    await expect(signOut()).rejects.toThrow("the session store is down");

    expect(await requestsOf(() => getAccessToken())).toBe(1);
    expect(await requestsOf(() => getAccessToken())).toBe(1);
  });
});

describe("getAccessToken: the session cache — state transition testing, all transitions", () => {
  // States: empty (no session is cached) and cached. Events: a read, a fresh
  // read and a sign-out that succeeds. All six pairs are below. Two things are
  // outside this model: a sign-out that the server refuses (it has a test of
  // its own above), and the end of the cache when the JWT expires. Each test makes one event
  // and then one more read, which shows the next state: a read sends no
  // request from "cached" and one request from "empty".

  /** Every get-session answer carries a new JWT: token-1, token-2, … */
  const serveNumberedTokens = () => {
    let issued = 0;
    answer = ({ path }) => {
      if (path.endsWith("/sign-out")) return json({ success: true });
      issued += 1;
      return json(session("token-of-the-body"), 200, {
        "set-auth-jwt": jwtNamed(`token-${String(issued)}`),
      });
    };
  };

  beforeEach(serveNumberedTokens);

  it("empty, a read: one request, and the session is cached", async () => {
    const { getAccessToken } = await loadClient();

    expect(await requestsOf(() => getAccessToken())).toBe(1);

    expect(await requestsOf(() => getAccessToken())).toBe(0);
  });

  it("cached, a read: no request, the same token, still cached", async () => {
    const { getAccessToken } = await loadClient();
    const first = await getAccessToken();

    let second: string | null = null;
    expect(
      await requestsOf(async () => {
        second = await getAccessToken();
      }),
    ).toBe(0);
    expect(second).toBe(first);
    expect(second).toBe(jwtNamed("token-1"));

    expect(await requestsOf(() => getAccessToken())).toBe(0);
  });

  it("empty, a fresh read: one request, and the session is cached", async () => {
    const { getAccessToken } = await loadClient();

    expect(await requestsOf(() => getAccessToken({ fresh: true }))).toBe(1);

    expect(await requestsOf(() => getAccessToken())).toBe(0);
    await expect(getAccessToken()).resolves.toBe(jwtNamed("token-1"));
  });

  it("cached, a fresh read: one request, a new token, and the cache holds the new one", async () => {
    const { getAccessToken } = await loadClient();
    await getAccessToken();

    let fresh: string | null = null;
    expect(
      await requestsOf(async () => {
        fresh = await getAccessToken({ fresh: true });
      }),
    ).toBe(1);
    expect(fresh).toBe(jwtNamed("token-2"));

    expect(await requestsOf(() => getAccessToken())).toBe(0);
    await expect(getAccessToken()).resolves.toBe(jwtNamed("token-2"));
  });

  it("cached, a sign-out: the cache is emptied, so the next read asks the server", async () => {
    const { getAccessToken, signOut } = await loadClient();
    await getAccessToken();

    await signOut();

    expect(await requestsOf(() => getAccessToken())).toBe(1);
    expect(sent.map(line)).toEqual([
      "GET /neondb/auth/get-session",
      "POST /neondb/auth/sign-out",
      "GET /neondb/auth/get-session",
    ]);
  });

  it("empty, a sign-out: still empty, so the next read asks the server", async () => {
    const { getAccessToken, signOut } = await loadClient();

    await signOut();

    expect(await requestsOf(() => getAccessToken())).toBe(1);
    expect(sent.map(line)).toEqual([
      "POST /neondb/auth/sign-out",
      "GET /neondb/auth/get-session",
    ]);
  });
});

describe("getAccessToken: the auth server cannot answer — equivalence partitioning of the failure", () => {
  it("rejects, with the server's message, when the answer is status 500", async () => {
    answer = () => json({ message: "the session store is down" }, 500);
    const { getAccessToken } = await loadClient();

    await expect(getAccessToken()).rejects.toThrow("the session store is down");
  });

  it("rejects when the answer is status 401", async () => {
    // DEF-041, asserted as the behaviour of today, not as correct. The
    // function's own comment says it returns `null` when "nobody is signed
    // in", and it has a branch for status 401. The library throws on every
    // answer that is not 2xx, so that branch is never reached.
    //
    // Right behaviour: not decided. Either a 401 means "signed out" and this
    // returns `null`, or the branch is dead code and goes. The batch that
    // fixes DEF-041 changes this expectation.
    answer = () => json({ message: "no valid session" }, 401);
    const { getAccessToken } = await loadClient();

    await expect(getAccessToken()).rejects.toThrow("no valid session");
  });

  it("rejects when the request gets no answer at all", async () => {
    answer = () => {
      throw new TypeError("fetch failed");
    };
    const { getAccessToken } = await loadClient();

    await expect(getAccessToken()).rejects.toThrow("fetch failed");
  });
});

describe("signOut over HTTP — equivalence partitioning of the sign-out answer", () => {
  it("resolves after one POST …/sign-out when the answer is status 200", async () => {
    answer = () => json({ success: true });
    const { signOut } = await loadClient();

    await expect(signOut()).resolves.toBeUndefined();
    expect(sent.map(line)).toEqual(["POST /neondb/auth/sign-out"]);
  });

  it("rejects, with the server's message, when the answer is status 500", async () => {
    answer = () => json({ message: "the session store is down" }, 500);
    const { signOut } = await loadClient();

    await expect(signOut()).rejects.toThrow("the session store is down");
  });
});
