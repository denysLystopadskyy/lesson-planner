# Security and authentication

Referenced from [CLAUDE.md](../../CLAUDE.md). Background:
[RP-06 auth and data protection](../../docs/research/rp06-auth-gdpr/rp06-auth-gdpr.md)
(2026-08-20) and the
[RP-10 sign-in page](../../docs/research/rp10-service-evaluation/auth.md)
(2026-09-09).

## Personal data rule (applies to every document and commit)

No tracked file contains the owner's payment identifiers any more: the cutover
in plan batch 2a.4 deleted `index.html`, which held the full name, bank account
number (IBAN) and tax id at lines **387–392** and a personal first name at line
**400**. **They are still in git history**, and the research reports still cite
those line numbers.

The rule is unchanged in force: refer to the values only by line number in the
history, and never copy them into any file, commit message, ticket, or chat.

### Tests must not render the real template

**Any spec that opens the payment template, or renders a message generated from
it, must seed its own template** through the `template` field of
`serverState`, which fills the account. The reason has changed but the rule has not: the shipped default
is now the neutral one in `app/src/message.ts`, so an unseeded spec renders
placeholders rather than real values — and a spec that asserts a message must
say which template produced it, or it is asserting a default that batch 3.5 may
still change.

Why this is separate from the cleanup below: `playwright.config.ts` keeps
`trace`, `video` and `screenshot` on failure, so an unseeded spec that fails
copies those values into CI artifacts. DEF-015 is about the values shipping in
the source; this is about them escaping into build output. Fixing one does not
fix the other, and this rule stops mattering only when batch 3.5 removes the
values from the app.

Known affected specs: `template-editing.spec.ts` (seeded in plan batch 1.4) and
`payment-messages.spec.ts` (arrives in batch 1.5).

### The React port ships neutral placeholders

`app/src/message.ts` defines its own `DEFAULT_TEMPLATE` with `<recipient>` and
`<account>` in place of the payment block. It is **not** a copy of
`App.config.defaultTemplate`: copying it would put the identifiers in a second
tracked file, which the rule above forbids, and batch 3.5 would then have two
places to clean instead of one (decision, plan batch 2a.3d).

The seeding rule above still applies unchanged. It protects against the legacy
page, which the suite keeps testing until cutover.

One consequence belongs to the cutover, not here: a browser with no
`paymentTemplate` key falls back to this neutral default, so the owner fills the
block in once in the template editor. Recorded as a task on plan batch 2a.4.

### When the data reaches a server (plan Phase 6)

**Updated on 2026-11-15:** server-first means the data reaches the server when
she signs in and the move runs (batch 6.3). The paragraph below still holds.

The teacher's own template — with her own payment block — will be stored in
her own authenticated row on the database. That is her data, stored for her,
under the processors' data-processing agreements; it is not the leak this rule
is about. The rule keeps forbidding the values in any tracked file, fixture,
log, ticket or chat. Batch 3.5 (the grep gate) lands before Phase 6, as the
research required.

## Status of the cleanup

**Done in the working tree, and now enforced.** Plan batch 3.5 closed it. The
user marked it **low priority** (decision, 2026-08-20) and the values are
treated as already public, because they are in git history.

What landed:

- The cutover in plan batch 2a.4 deleted the file that held the values, and the
  React default template has carried neutral placeholders since 2a.3d.
- `npm run check:pii` (`scripts/check-no-personal-data.mjs`) fails the build
  when an IBAN-shaped string or a run of ten or more digits appears in a tracked
  file under `app/src`, `e2e` or `scripts`. It runs in CI.
- It matches **shapes, never values**. A script that grepped for the real IBAN
  would put the value back into the repository it exists to keep it out of, in
  the one file whose purpose advertises what it holds.
- It runs a `--self-test` on every invocation, so a regex edited into
  uselessness fails loudly instead of passing forever. A guard that has never
  failed is indistinguishable from one that cannot.

**Cleaning git history remains open, optional, and the owner's decision.** It
needs a history rewrite and a force push, which invalidates every existing
clone and every commit SHA cited in `docs/research/`. Nothing in the plan
depends on it. The build check deliberately reads the working tree only, and
says so in its own header: a build step is the wrong place to decide something
that rewrites published history.

## Sign-in as it runs now (batches 5.5–5.8) — read this first

Written in batch [5.9](../../docs/plan/p5-09-review-and-records.md), after the
[RP-11 review](../../docs/research/rp11-docs-process-review/records.md) found
that many rules below still describe the self-run server that batch 5.7
removed. Those rules are kept for the history and marked **Superseded**. Where
this section and a rule below disagree, this section is right.

- **Who runs sign-in:** Neon Auth, which is Neon's managed Better Auth (owner's
  decision, batch [5.5](../../docs/plan/p5-05-switch-to-neon-auth.md)). Google is
  the only identity provider. **Superseded on 2026-11-15 (production uses our own
  Google client):** through **Neon's shared OAuth application**. This project
  registers no redirect URI and holds no Google credential.
- **The client:** `app/src/auth-client.ts` uses `@neon/auth` (0.9.0 since batch
  7.3; before that the same package had the name `@neondatabase/auth`). It reads
  the Neon Auth URL from the build variable `VITE_NEON_AUTH_URL`. That value is
  public, not a secret. Without it, the app renders no account control and works
  exactly as it did before sign-in existed (batch 5.7).
- **The session** is a token from Neon's origin (`*.neon.tech`), not a cookie on
  our origin. So the Content-Security-Policy allows
  `connect-src https://*.neon.tech` (batch 5.7).
- **The allowlist is a webhook.** Neon calls `POST /api/hooks/neon-auth` with
  the blocking event `user.before_create` before it creates a user (batch
  [5.6](../../docs/plan/p5-06-allowlist-webhook.md)). The handler:
  - checks Neon's Ed25519 signature with keys from
    `<NEON_AUTH_BASE_URL>/.well-known/jwks.json`, and refuses an old request;
  - compares the e-mail with `ALLOWED_EMAILS`, trimmed and lower-cased on both
    sides; an empty or missing list admits **nobody**;
  - **fails closed**: no `NEON_AUTH_BASE_URL`, a bad signature or any error is a
    refusal, never an admission;
  - is idempotent, because the answer depends only on the e-mail and the list.
- **Superseded on 2026-11-15 (the documents API checks every request):** the gate runs when a user is created, not on every sign-in. A check on
  every request comes with the first route that reads user data, in Phase 6
  (batch 5.4, checklist row 13). Until then no route reads user data.
- **Neon Auth's settings live in Neon's console**, not in the repository. Batch
  5.5 records them: e-mail and password sign-in is off, and sign-up for it is off
  too.
- **Tests never sign in for real.** The `signedIn` fixture answers the client's
  `get-session` request in the browser (batch
  [5.8](../../docs/plan/p5-08-a-session-for-specs.md)). Deployed code has **no
  test-only door**. A person checks real Google sign-in on production and
  records it on the batch page. Rules in
  [testing.md](testing.md).
- **Variables.** Secret: `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, and
  `VERCEL_AUTOMATION_BYPASS_SECRET` for the hand-run probe only (batch 4.3b,
  below). Server-side configuration, not secret: `NEON_BRANCH`,
  `ALLOWED_EMAILS`, `NEON_AUTH_BASE_URL`. Public build value:
  `VITE_NEON_AUTH_URL`. **Read by nothing now:** `BETTER_AUTH_SECRET`,
  `BETTER_AUTH_URL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` and
  `AUTH_TEST_MODE`. `.env.example` keeps the list of names.
- **DEF-028, closed in batch 5.10:** `scripts/serve.mjs` set `AUTH_TEST_MODE`
  and added a test address to `ALLOWED_EMAILS` on the local server long after
  nothing read them. Both lines are gone; the local server now uses the same
  allowlist as any other environment.

## Built in batch 6.1 (2026-11-16) — the token check as it runs

Batch [6.1](../../docs/plan/p6-01-documents-api.md). It adds to the section
below; nothing there is changed.

- **`jwtVerify` also requires `exp` and `sub`** (`requiredClaims`). `jose`
  accepts a token with no `exp` unless told otherwise, and such a token would
  never expire. A token with no `email`, or an empty one, is refused as
  invalid (`401`), because the allowlist has nothing to check.
- **Any failure is a `401`**, including Neon's keys being unreachable: the
  client gets a fresh token once and retries (batch 6.2). A missing
  `NEON_AUTH_BASE_URL` is a `500`, and nothing is read (owner decision,
  2026-11-16).
- **The scheme word is `Bearer`, in any letter case**, followed by one token.
- **A trailing `/` on `NEON_AUTH_BASE_URL` is ignored** when the key set
  address is built, by the documents check and by the webhook alike (batch 6.1
  review). The issuer and audience use the URL's origin, which has no path.
- **The test-token mint answers `403` when `DATABASE_URL` is set**, so a local
  server pointed at Neon cannot mint a way into it (testing.md §2.9).
- **The keys are cached per auth URL** by `createRemoteJWKSet`, which fetches
  again when a token names a `kid` it has not seen. That is how a key rotation
  reaches the API.
- **No test door in deployed code.** The throwaway key, its JWKS route and the
  mint route live in `scripts/serve.mjs`, which is never deployed.
  `api/documents.test.ts` asks the application object for the mint and JWKS
  paths and expects `404`. Decided in the Red step of batch 6.1.

## Built in batch 6.2 (2026-11-16) — how the browser gets its token

Batch [6.2](../../docs/plan/p6-02-remote-store.md). It adds to the sections
around it; nothing there is changed.

- **The client reads the JWT from `getSession()` → `data.session.token`**
  (`getAccessToken` in `app/src/auth-client.ts`). Neon's server sends the JWT
  in a `set-auth-jwt` header, and the installed `@neondatabase/auth`
  0.5.0-beta (`@neon/auth` 0.9.0 since batch 7.3) puts it into
  `session.token`. Its own `getJWTToken` reads the
  same field.
- **`token()` is not used.** **Updated in batch 7.3:** the reason below is
  about 0.5.0-beta; in `@neon/auth` 0.9.0 `/token` has its own handler (see
  "Built in batch 7.3"). The package also has Better Auth's JWT plugin
  (`GET /token`), but its fetch hook files every URL that contains `/token`
  under `getSession` and answers it from the cached session, so `token()` can
  return a session object where a `{token}` was expected. Read in
  `node_modules/@neondatabase/auth/dist/adapter-core-*.mjs` on 2026-11-16.
- **The session is cached until shortly before the JWT expires.** A fresh
  token, after a `401`, skips the cache with the `X-Force-Fetch: true` header,
  as the package's own Supabase adapter does. One fresh token and one retry,
  then the edit stays on screen and she is asked to sign in
  (`withToken` in `app/src/documents-api.ts`).
- **An auth server that cannot answer is not "signed out".** `getAccessToken`
  throws then, and returns `null` only when the answer is "no session", so an
  outage is retried as a network failure and never shown as "Sign in to save".
- **"Sign in to save" offers sign-in in a new tab**, not in this one: Google
  sign-in leaves the page, and leaving would lose the unsaved edit the prompt
  is about. The session cookie is shared, so the next retry in the first tab
  succeeds. The owner confirmed this flow on 2026-11-16.

## Built in batch 7.3 (2026-12-18) — the renamed sign-in package

Batch [7.3](../../docs/plan/p7-03-vite-and-neon-auth.md). It changes two rules
of the 6.2 section above and keeps the rest.

- **The package is `@neon/auth`, pinned at 0.9.0, in `devDependencies`.** Neon
  renamed `@neondatabase/auth`. Vite bundles it into the app; no server file
  imports it. 0.9.0 asks for `better-auth` `~1.7.16`; the lockfile holds
  1.7.30. This meets the condition of D4 below, and DEF-034 records the result.
- **Unchanged: the token comes from `getSession()` → `data.session.token`.**
  The library still copies the `set-auth-jwt` header into that field, still
  caches the session, and still skips the cache for a request with
  `X-Force-Fetch`, which it removes before the request leaves.
- **Every request to Neon Auth is sent with `credentials: "include"`.** The
  session is a cookie on Neon's origin, and a request from our origin carries
  it only with that setting. The library sets it by default, the old package
  and the new one alike (measured on 2026-12-18). Neon's
  [JWT guide](https://neon.com/docs/auth/guides/plugins/jwt) asks for it in an
  app on another origin. `auth-client.http.test.ts` fails if it changes; no
  other test can see a cookie.
- **Changed: `/token` has its own handler in 0.9.0.** It is no longer filed
  under `getSession` and answered from the cached session, so `token()` really
  asks `GET /token` (run in a scratch folder on 2026-12-18). Neon's changelog
  names it as a fix of 0.9.0
  ([neondatabase/neon-pkgs#1318](https://github.com/neondatabase/neon-pkgs/pull/1318)).
  The app still does not use `token()`: one request gives the session and the
  token, and Neon's JWT guide documents `getSession()` as the way to read it.
- **Tests check this with the real library.** `app/src/auth-client.http.test.ts`
  runs `auth-client.ts` with the library and stubs only `fetch`. The app's
  Vitest config inlines the package, because the library keeps its cache in a
  module variable. Rules in [testing.md](testing.md) §2.9.
- **The way back from Google.** Neon adds a one-time value to the address,
  `neon_auth_session_verifier`. The library sends it with `get-session` and
  then takes it out of the address. 0.9.0 does the second step in another
  hook than 0.5.0-beta: for an answer that is 2xx, or a 4xx with one of a
  fixed list of codes. `e2e/features/sign-in-screen.spec.ts` checks the
  browser's half with a stubbed session; it passes with both packages. That
  Neon accepts the value is checked by a person on production.
- **A refused sign-out switches the library's session cache off** until a
  sign-out succeeds or the page loads again. Every read then asks the server.
  Both packages do this, and a test checks it.
- **The `X-Neon-Client-Info` request header has a new value.** The library
  adds this header to every request, as before, so Neon's CORS rules need
  nothing new for its name. The value now names `@neon/auth` 0.9.0 and has two
  new fields: `betterAuthVersion` (`1.7.16`) and `adapter`
  (`better-auth-react`).
- **A `401` from the auth server makes `getAccessToken` throw** (DEF-041). The
  6.2 rule "returns `null` only when the answer is no session" is true for the
  answer Better Auth gives (status 200 and `null`). The branch for status 401
  in the code is never reached, with the old package and with the new one.
- **The built script** holds `better-auth` 1.7.30 and `zod` 4.6.7 now (before:
  1.6.23 and 4.3.6), and the client part of `@better-auth/oauth-provider`. It
  is 417,678 bytes, down from 592,374 (local builds with a source map, to
  read what they contain; the normal build is 43 bytes smaller).
- **A preview cannot check Google sign-in** (read on 2026-12-18). A preview is
  built with production's `VITE_NEON_AUTH_URL`: the script of the preview of
  `5066e60` has the same content-hash name as a local build with production's
  address, and another name than a local build with the branch's address. So
  this statement of DEF-035 is now read, not only recorded. Production's Neon
  Auth trusts no preview URL. The Neon–Vercel integration adds a preview's
  URLs to the trusted origins of the preview's own Neon branch. So a person
  checks sign-in on production, after the merge. The step back is in
  [deployment.md](deployment.md).
- **Production's trusted origins grow by one with each production
  deployment** (read on 2026-12-18): 13 now, the 3 stable ones and the URLs of
  the 10 production deployments since the clean-up of 2026-12-08 (D3 below).
  None of the 10 has left the list. It is a line for issue #105 (DEF-033).
- **A preview branch's Neon Auth has production's webhook URL, and the webhook
  is on** (read on 2026-12-18, on the branch of #143). This is the second
  statement of DEF-035 that a read confirms. `allow_localhost` is off on
  production and on that branch. The server-side variables
  (`NEON_AUTH_BASE_URL`, `ALLOWED_EMAILS`) were not read.
- **A session request that fails opens the local planner, whatever the
  browser holds** (rule R1 of `startMode`). In an empty browser that is an
  empty planner, not the sign-in screen (probed once on the local build on
  2026-12-18 with a 500, a 401 and no answer). Only an answer of 200 and
  `null` opens the sign-in screen. The sign is a planner whose header has no
  account button and no sign-in button. Whether her browser on production is
  empty is not read (issue #105 holds that check). The record of 2026-11-15 in
  [state-management.md](state-management.md) names only "no auth URL" for R1;
  the code also counts a server that cannot answer (batch 5.3b). Both are
  older than her move. **This is DEF-042**, opened on 2026-12-18 on the
  owner's word. The plan already has the fix: batch 7.5 (#104) gives
  `startMode` a third result, "cannot reach sign-in", and says that an
  editable planner never appears without a session. Until then the desired
  behaviour is pinned in `e2e/features/sign-in-screen.spec.ts`. **Fixed in
  batch 7.5** (see the next section).
- **A sign-in session lasts 7 days, and use extends it** (read on 2026-12-18
  in production's `neon_auth.session` table, timestamps only). Sessions that
  were not used ended 7 days after they began; one that was used had a later
  end. A sign-out is expected to delete the row, as Better Auth does; that was
  **not read** here. This is row 14 of the checklist in issue #105.
- **The sign-in check of batch 7.3 is passed** (owner, 2026-12-18). The owner
  saw a new Google sign-in work on production; the planning session saw the
  signed-out screen there. Why one older browser was signed out is not proven
  (the 7.3 page, "Open").
- **Alerts after #143** (read on 2026-12-18): 5 open, all medium, all
  development tools: 2 `minimatch`, 2 `@vitest/mocker`, 1 `esbuild`.

## Built in batch 7.5 (2026-12-18) — no planner without a session, and a local test sign-in

Batch [7.5](../../docs/plan/p7-05-signed-out-planner-goes.md), issue #104
(option B, owner, 2026-12-17).

- **An editable planner never appears without a session.** Signed out, the
  sign-in screen. Sign-in unreachable: "We can't reach sign-in right now. Your
  planner is safe in your account." and **Try again**. DEF-042 is fixed; its
  pin is a confirmation test now.
- **A `401` from the session request counts as "nobody is signed in"**: the
  sign-in screen, not "cannot reach" (ruling 1 of the batch page).
  `getAccessToken` and DEF-041 are unchanged.
- **The local test sign-in** (`scripts/local-sign-in.mjs`) answers
  `GET /__neon-auth/get-session`, `POST /__neon-auth/sign-in/social` and
  `POST /__neon-auth/sign-out` on the local server, for one test user
  (`planner-e2e@example.test`). `npm run serve` and `npm run dev:app` point
  the app's sign-in client at it. **It cannot work on production**, for four
  reasons, each tested or read:
  1. no deployed file imports it, and the deployed app answers none of its
     routes (`scripts/local-sign-in.test.mjs`; `api/deployed-entry.test.ts`
     already proves the function imports packages only);
  2. the deployed app's sign-in URL is Neon's;
  3. its tokens are signed by a key made when the local process starts;
  4. every route answers `403` when `DATABASE_URL` is set, like the mint.
- **The local servers fill two settings when they are unset**, and only
  without `DATABASE_URL`: `NEON_AUTH_BASE_URL` (the local `/__neon-auth`) and
  `ALLOWED_EMAILS` (the test address). Neither is a secret.

## Decided on 2026-11-15 — the documents API and our own Google client (batch 6.0)

Owner decisions, confirmed in chat on 2026-11-15 and 2026-11-16. Plan:
[Phase 6 server-first](../../docs/superpowers/plans/2026-11-15-phase-6-server-first.md). Rules marked **Superseded on 2026-11-15** in
the sections below stay for the history.

- **Google sign-in uses our own OAuth client on `production`.** This replaces
  batch 5.5's decision to use Neon's shared credentials. The owner created the
  client in Google Cloud, pasted the Client ID and secret into the Neon Console,
  and signed in once on production on 2026-11-15; the existing user still
  matched. `get_neon_auth_config` shows `google` with `type: "standard"`.
  **Preview branches keep Neon's shared credentials**, because only the owner
  uses previews. Neither the Client ID nor the secret is written in any file.
- **Accepted, known behaviour (owner, 2026-11-15):** Google's consent screen
  says "Sign in to neon.tech" ("Увійдіть у додаток neon.tech"). The line comes
  from the redirect host, which Neon owns. Brand verification needs a domain we
  own, and there is none. The teacher steps in batch 4.3 tell her this is
  expected.
- **Every documents request is checked, not only user creation.** The entry
  verifies the Neon Auth token with `jose`: `createRemoteJWKSet` over the Neon
  Auth JWKS, `algorithms: ['EdDSA']`, and issuer and audience both equal to
  `new URL(NEON_AUTH_BASE_URL).origin`. The user id is the token's `sub`. Then
  the allowlist is checked on the token's `email` (trimmed and lower-cased on
  both sides). The check **fails closed**: any error, a missing list or a
  missing variable is a refusal. This is the first route that reads user data,
  so it closes the deferred row 13 of the batch 5.4 checklist.
- **A token already issued is not revoked by sign-out.** It lives up to 15
  minutes. This is accepted for one trusted user; batch 6.6 re-reads it.
- **Request body limit: 256 KB (262 144 bytes).** A larger body is a `413`. A
  Vercel function body is capped at 4.5 MB, so the limit is well inside it.
- **No rate limit in code.** Only allowlisted people get past the first check,
  and Vercel Hobby has no shared state for a counter. Batch 6.6 re-checks this.
- **Isolation:** every documents query has `WHERE user_id = <sub>`. There is no
  admin route and no user listing.
- **Open finding for batch 6.6 (found 2026-11-16, owner: maintainer):** Vercel
  flags `DATABASE_URL`, `DATABASE_URL_UNPOOLED` and `NEON_AUTH_BASE_URL` as
  `readable-secret` (type `encrypted`, not `sensitive`). The rule "every secret
  is created as Sensitive" and the setting disagree, so the record or the
  setting is wrong. 6.6 decides which, and the owner changes the setting if
  needed. **Updated on 2026-12-08 (batch 6.6):** the recommendation is to change
  the record, not the setting. **Answered 2026-12-08: accepted exception (D1,
  see "Decided on 2026-12-08").**
- **The Organization plugin in Neon Auth is on and unused, and 19 trusted
  origins exist, most of them one per deployment.** Batch 6.6 reviews the
  plugin and replaces the per-deployment origins with one wildcard.
  **Corrected on 2026-12-08 (batch 6.6):** there are 28 origins now, and the
  wildcard cannot be done. Neon accepts only a whole leftmost label, and the
  only pattern that matches Vercel's hosts is `https://*.vercel.app`, which
  trusts every site on Vercel. See the section below.

## Checked on 2026-12-08 — the data layer (batch 6.6)

Page: [6.6](../../docs/plan/p6-06-security-closeout.md). The checks were reads.
After the owner's answers, the writes listed on the page were made (production
settings, a preview branch's auth, and the repository's Dependabot setting).
The results, by what they change in this record:

- **Isolation holds (read and tested).** All 8 queries on `documents` and
  `document_versions` carry the caller's id, and `api/documents-scope.test.ts`
  now fails the build if one stops. The user id comes from the token's `sub`
  only. The two-user run (B cannot read or change A's rows), the 256 KB limit
  and the version cap of 50 passed on a local build and **on the preview** on
  2026-12-08.
- **The no-rate-limit decision still holds, with one reason weaker.** The
  allowlist check runs before any body is read or any database call.
  "No shared state for a counter" is about a counter in code; Vercel's
  firewall has rate-limit rules that need no code. Whether Hobby includes one
  was not checked.
- **The 15-minute token that sign-out does not revoke is unchanged and
  accepted.** Row 17 of the 5.4 checklist (what Neon does on sign-out) is still
  to be checked during the teacher's first real sign-in.
- **Dependencies.** `jose` 6.2.19, `hono` 4.13.24 and `@hono/node-server`
  2.1.11 (production dependencies are at 0 advisories). `@neondatabase/auth`
  stays at 0.5.0-beta: it has no later patch, and 0.7.0-beta fixes none of the
  advisories in its chain (tried, not shipped). The `better-auth` advisories are
  about server code that Neon runs. **The sign-in browser bundle does contain**
  `zod` 4.3.6 (below the fixed 4.6.6) and the `better-auth` client, but no
  `oauth-proxy`, `device-authorization` or `drizzle` code (read from the source
  map of the Vercel build). Judged low; recorded as DEF-034 and accepted (D4,
  below). **Updated on 2026-12-18 (batch 7.3):** the package is `@neon/auth`
  0.9.0 now, with `better-auth` 1.7.30 and `zod` 4.6.7.
- **The owner's answers are in the next section.** Two things were not as the
  owner was told: the integration setting that adds origins was not found, and
  the owner did not look (D3).
- **Neon was at 10 of 10 branches** (Free plan) while this pull request's
  preview branch existed alongside nine others. Five merged batches' preview
  branches were deleted on 2026-12-08, so it is at 5 of 10.
- **A preview trusts production's auth** (a security finding, DEF-035).
  `NEON_AUTH_BASE_URL`, `VITE_NEON_AUTH_URL` and `ALLOWED_EMAILS` are set once
  for Preview and Production, with no branch. So a preview verifies production's
  tokens and checks production's allowlist, although its Neon branch has its
  own auth. **Every preview Neon branch also copies production's webhook URL**,
  so a user created on a preview branch is checked against **production's**
  allowlist. The preview run needed three branch-scoped overrides and the
  branch's webhook off. **The fix is `TBD`** (below). "No data of hers is
  reachable" is true only while production holds 0 documents (read on
  2026-12-08): after the move in 4.3, every new preview branch copies her rows,
  and its API accepts her production token. **Re-assessed on 2026-12-09
  (owner): high.** She moved on 2026-12-09 and production holds her data.
  **Partial mitigation, decided 2026-12-09:** a pull request that cannot change
  the deployment builds no preview, so no preview deployment serves her data
  ([DEF-035a](../../docs/plan/def-035-skip-docs-previews.md); the rule is in
  deployment.md). A pull request that changes the app still gets a preview
  with a copy of her data; only the fix closes that. **Observed on 2026-12-09
  (#99):** the Neon integration creates the preview branch, with a copy of her
  rows, before the Ignored Build Step runs. So every pull request, docs only
  included, still makes a Neon branch with her data in it. **Decided on
  2026-12-10 (owner, in chat): accept this, and delete each preview Neon branch
  after its pull request merges.** Previews stay as they are; the copy of her
  data lives only while the pull request is open. The fix itself stays `TBD`.
  **Superseded on 2027-01-01 (owner): "No automatic previews (Recommended)".** A
  pull request gets no preview and so no copy
  ([DEF-035b](../../docs/plan/def-035-no-automatic-previews.md)).

## Decided in batch 8.6d (2026-12-19) — the Neon API key in GitHub Actions

Decided by the batch, for the owner's review in its pull request. Page:
[8.6d](../../docs/plan/p8-06d-rehearsal-workflow.md). The workflow itself is
in [deployment.md](deployment.md).

- **The secrets: this workflow reads only `NEON_REHEARSAL_API_KEY` and
  `NEON_REHEARSAL_PROJECT_ID`, which exist only as secrets of the environment
  `neon-rehearsal`. Never create a repository or organization secret with
  either name.** Only a job of that environment gets them, and only after the
  owner approved the run; the environment allows the branch `main` only, so a
  workflow file changed on another branch never gets them. GitHub gives a job
  the repository's secret when its environment has none of that name, and that
  one needs no approval.
- **Why the names are its own** (fix round 4, read on GitHub on 2026-12-21).
  The repository has a secret `NEON_API_KEY` and a variable `NEON_PROJECT_ID`,
  both created on 2026-09-17 by Neon's GitHub integration (its guide says it
  makes exactly these). With the name `NEON_API_KEY` a run could have got that
  key with nobody asked. This batch does not touch it: it stays open finding
  (1) under "Three findings the review turned up", for the owner. A workflow
  file on any pushed branch can read it without an approval, and what it can
  do is not known here (the Neon console shows it).
- **The run stops first unless the environment is the one the owner set up**
  (batch 8.6d, widened in 8.6e on 2026-12-21): GitHub makes a missing
  environment with no rules. The first command, `check-environment`, reads
  the environment with the job's own token (`actions: read`, no wider) and
  refuses unless **all three** hold: a required reviewer with at least one
  person; `can_admins_bypass` is `false`; and the branch rule is custom, with
  one deployment branch policy, named `main`, of type `branch` (read from
  `…/deployment-branch-policies`). It fails closed: an answer it cannot read,
  a missing field, a field of the wrong type or a failed request is a refusal,
  and then no step of the chosen branch runs and no key is used. It prints
  every gap as a fixed line, never what GitHub answered. **Why the branch
  rule:** the trial run of 2026-12-21 passed with no branch rule
  ([DEF-063](../../docs/plan/def-registry.md), found then); without it, a
  hand-started run on any branch uses that branch's copy of the workflow file,
  so an edited copy could get the key once the run is approved. The check
  makes a missing rule visible; the rule itself is the owner's step. Making
  the environment and its rules before the merge of 8.6d was the cleaner
  order; a run before that gets no key at all. Page:
  [8.6e](../../docs/plan/p8-06e-environment-branch-rule.md).
- **The environment holds no key between releases:** the owner makes a new one
  just before a run, checks after it that no `rehearsal/…` branch is left, and
  revokes the key (two clicks in the Neon console each time). The project id
  is a secret of the same environment: not because it opens anything, but
  because the runner prints a step's `env:` values in the log header and masks
  only secrets.
- **What the key can do — said plainly.** Take the narrowest key the Neon
  console offers: a project-scoped key of the organization has Editor access
  to this project and cannot delete it. Editor access is still a lot. The key
  can make and delete branches, make another branch the default, restore
  production from a snapshot, reset a role's password, take and delete
  snapshots, and **read the connection string of production**, which reads and
  writes all of her data. The Vercel integration restricts the delete of the
  production branch, but "not production" is not a limit of the key. So the
  key is as strong as `DATABASE_URL`, and more. The approval of each run is
  what stands between the key and a use of it.
- **Who can start the workflow:** anyone with write access to the repository
  can start a run; today that is the owner, and sessions that use the owner's
  GitHub login. **Who approves:** the owner, in GitHub's web interface.
  GitHub cannot tell the owner from a session that uses the owner's login,
  and its API can approve a pending run. **Rule: a session never starts,
  approves or re-runs this workflow.** It may prepare the owner's steps.
- **What the code of the chosen branch can reach (fix rounds 1 and 2).** It
  runs only in `docker run` containers that the helper starts: uid and gid
  `65534:65534`, a constant and never the runner's own, so a way out that
  gives file access is not the runner; `--cap-drop ALL`, `no-new-privileges`,
  memory and process limits, no Docker socket, no runner command files, and
  the values it needs passed by name. The tests compare the whole `docker run`
  line of every container. No container writes the checkout, because
  `actions/checkout` runs `git` in it at the end of the job on the runner: it
  is mounted read-only and copied into a work folder, where `npm ci` and the
  rehearsal run. The host never opens a file of the checkout and never runs
  code from it; every `run:` step of the workflow calls the helper of the
  workflow's own commit. Never GitHub's `container:`, `services:` or
  `docker://` for that code: GitHub mounts the Docker socket and the command
  files into them. The key and that code are on one machine, in separate
  containers, with a shared kernel: a kernel or Docker escape would cross the
  boundary. Three jobs on three machines would not share a machine, at the
  cost of one more secret and a second approval; the batch page compares the
  two.
- **What the chosen code can always do:** it holds a connection to a copy of
  her data and has network access, so it can send that copy away. Only the
  rule "run `main` or a reviewed branch of this repository" protects the copy;
  the workflow refuses `refs/pull/…` and checks that the branch is at the
  commit the owner named. The copy holds the sign-in tables too
  (`neon_auth.session` and the others). Whether a session token from it could
  be used on production is not confirmed either way; Better Auth signs its
  cookie with a secret that is not in the database, so probably not directly.
  The containers with a network can also reach the
  runner's Docker host gateway and the cloud's metadata address; nobody has
  checked what answers there.
- **A branch of production carries production's password (fix round 1,
  HIGH 2).** On Neon's Free plan a child branch's roles keep the parent's
  passwords (protected branches, which change them, are a paid feature). So
  the workflow resets the branch's role password (`reset_password`, which Neon
  documents as branch-scoped) before it reads the connection string, and stops
  unless the string carries the new password. **The same is true of every
  Vercel preview branch today:** its connection string opens production. It
  belongs to DEF-035 (#102).
- **What the log shows** (the log is public): fixed texts only. "N of N
  accounts equal" (the helper counts them before the chosen code runs), the
  names of failed checks, known statuses and exit codes, the states of
  `moved_at` and `locked`, whether the branch was deleted, and whether a
  snapshot was taken. Every Neon call is in `scripts/rehearsal-workflow.mjs`,
  which masks the connection string, the passwords, the host, the endpoint and
  branch ids and every user id of the branch before anything could print them
  (the user ids before the chosen code runs, and none after it), prints none
  of them, reads the rehearsal's output by fixed lists of its own lines (its
  hashes are dropped; a line not on the lists is withheld), and prints a Neon
  API error as the step and the status only. psql gets its password in
  `PGPASSWORD`, never on a command line. The chosen code can still choose
  which of the fixed texts appear and up to two SQLSTATEs of five characters
  each. The project id is masked as a secret. The branch name and the commit
  are printed.
- **Not used:** Neon's `create-branch-action` (its outputs are not masked)
  and `delete-branch-action` (it installs `neonctl@v2` unpinned with the key
  in its environment). Details on the batch page.
- **Every action in the workflow is pinned to a commit SHA**, both container
  images to a digest, and its permissions are `contents: read` and `actions: read`.

## Decided on 2026-12-08 — the findings of batch 6.6

The owner's answers, relayed by the orchestrator session and quoted on page
6.6. Each is decided by the owner on **2026-12-08**.

- **D1 — the Vercel `readable-secret` flags: accepted exception** (owner,
  2026-12-08). `DATABASE_URL` and `DATABASE_URL_UNPOOLED` are made and refreshed
  by the Neon integration, which makes a new copy for every preview branch, so
  marking them Sensitive by hand would not last. The Vercel team has one member,
  the owner. `NEON_AUTH_BASE_URL` is a public URL, kept as `config`. The rule
  "every secret is Sensitive" applies to secrets this project creates by hand.
  Written where the rule is stated: this file (secrets inventory, and Vercel
  account hygiene), deployment.md and backend.md.
- **D2 — Neon Auth's Organization plugin: off on `production`** (owner,
  2026-12-08). Done 2026-12-08, about 07:57 to 08:00 UTC, by the orchestrator.
  **Owed:** a real owner Google sign-in on production, to show nothing
  depended on the plugin (owner).
- **D3 — `allow_localhost` off on `production`, and the 25 per-deployment
  trusted origins deleted** (owner, 2026-12-08). Done the same morning, by the
  orchestrator; the list holds the 3 stable origins. No wildcard is possible on
  Vercel's hosts. **The condition that was not met:** the owner approved "prune
  25 origins" on a question that said "after first checking the Vercel–Neon
  integration setting that keeps adding them". The owner did not look. This
  session looked in Vercel's record of the Neon integration, which shows only
  its scopes and projects, and found no such setting. The orchestrator then
  pruned anyway, reading the approval as covering the prune. The owner was told
  afterwards that the list may grow again. A preview branch's list gained its
  own deployment URLs by itself during the run, so it probably does. **Re-read
  the list after this batch is merged and deployed** (owner).
- **D4 — `@neondatabase/auth` 0.5.0-beta and the advisories in its chain
  (DEF-034): accepted** (owner, 2026-12-08). Re-check when Neon ships a release
  on `better-auth` 1.7.7 or later. **Met on 2026-12-18 (batch 7.3):**
  `@neon/auth` 0.9.0 is on `better-auth` 1.7.30.
- **D5 — Dependabot alerts: on** (owner, 2026-12-08). Done the same morning.
  The first read found 34 open alerts on `main`'s lockfile; page 6.6 says which
  this branch fixes. Re-read the count after the merge.

## Decided on 2026-09-09 — sign-in, secrets and processors (plan Phases 5–6)

- **Superseded on 2026-09-17 — sign-in moves to Neon's Managed Better Auth**
  (owner's decision, batch [5.5](../../docs/plan/p5-05-switch-to-neon-auth.md)).
  It is the same library, run by Neon rather than by us. The reason is delivery
  speed and it is concrete: Neon offers Google through **its own shared OAuth
  application**, so the Google Cloud project, consent screen and OAuth client —
  the largest owner-blocked item in the phase — disappear.
  RP-10 rejected this option on one axis, "no allowlist is documented", and that
  axis moved: `user.before_create` is a **blocking** webhook event, so the
  allowlist becomes an endpoint this project hosts.
  **Three things get worse, and they are the price rather than a surprise.**
  (1) The gate fires on user _creation_, not on every returning sign-in as
  `validateUserInfo` did — so the allowlist is enforced **per request** in the
  API function instead, which Phase 6 needs anyway. (2) A blocking webhook can
  fail open; the handler must be idempotent on `X-Neon-Event-Id` and must treat
  its own errors as refusals. (3) **The session stops being a first-party cookie
  on our origin.** Neon Auth answers on a `*.neon.tech` host with a JWKS URL, so
  it is a token from a third party. Everything below that says "first-party
  cookie" describes the parked design, not the running one.
  The client SDK is `@neondatabase/auth@0.5.0-beta` (`@neon/auth` 0.9.0 since
  batch 7.3). Neon Auth's configuration
  lives in Neon's console, not in `neon.ts`, which accepts only `auth: boolean`
  — so it sits outside code review and outside the test suite, and the batch
  page records what it is set to.
- ~~**Sign-in is Better Auth, self-run inside the project's one API function,
  with Google as the only identity provider.**~~ Why this and not Firebase Auth,
  Auth.js, Clerk, Auth0, Supabase Auth, Cloudflare Access or Neon's managed
  auth: the RP-10 sign-in page. The Firebase `signInWithPopup` preference of
  2026-08-20 is **superseded in mechanism, not in identity**. Better Auth uses
  the standard authorization-code redirect to a same-origin callback
  (`/api/auth/callback/google`) and sets a first-party cookie. The 2024
  redirect problem was specific to Firebase's flow, which relied on third-party
  storage on the Firebase auth domain; it does not apply here. What stays:
  Google only (RP-06's deciding axis — recovery after a device wipe), and a
  visible button starts sign-in. Never start sign-in on page load.
- **Superseded in batch 5.6 — the allowlist is a webhook now; see the first
  section.** ~~**Exactly two accounts may sign in.** The allowlist is enforced server-side
  in Better Auth's `user.validateUserInfo`, from the `ALLOWED_EMAILS` variable
  (trimmed, lower-cased), on user creation, account linking and every returning
  sign-in. Once both accounts exist, `disableSignUp` on the provider is the
  second lock.~~ What stays: exactly two accounts may sign in, and the allowlist
  is never enforced only in the client.
- **Superseded in batches 5.5 and 5.7 — Neon holds the session as a token.**
  ~~**Sessions** are database-backed, carried by a first-party cookie with
  `HttpOnly`, `Secure` and `SameSite=Lax`, with the library defaults for
  expiry and refresh. CSRF: `trustedOrigins` lists our origins only. Rate
  limiting stores its counters in the database (memory does not survive a
  serverless instance).~~
- **Secrets inventory.** Secret: `DATABASE_URL`, `DATABASE_URL_UNPOOLED`.
  Configuration, not secret but server-side: `NEON_BRANCH`,
  `NEON_AUTH_BASE_URL`, `ALLOWED_EMAILS`. Where they live: Vercel environment
  variables, marked **Sensitive** (**exception, decided 2026-12-08 by the owner:**
  the Neon-made `DATABASE_URL` pair and the public `NEON_AUTH_BASE_URL` keep
  the `readable-secret` flag; see "Decided on 2026-12-08" above), for Production and Preview; `.env.local`
  (gitignored from plan batch 4.2) for the developer's machine; `.env.example`
  holds names only. **GitHub Actions holds no secret by default.** If a
  workflow ever needs one (for example the preview-bypass header), it is named
  here first. Values are never written into a document, a ticket or a chat.
  **Named on 2026-12-19, renamed on 2026-12-21 (batch 8.6d):**
  `NEON_REHEARSAL_API_KEY` and `NEON_REHEARSAL_PROJECT_ID`, secrets of the
  environment `neon-rehearsal` only — see "Decided in batch
  8.6d" below.
  **Corrected on 2026-10-17:** until then this list still named
  `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `GOOGLE_CLIENT_ID` and
  `GOOGLE_CLIENT_SECRET`. They belonged to the self-run server that batch 5.7
  removed, and nothing reads them; `.env.example` already said so, and batch
  5.4 (rows 1 and 23) asks the owner to delete them from Vercel.
- **`VERCEL_AUTOMATION_BYPASS_SECRET` — Protection Bypass for Automation, named
  here on 2026-10-17 before it exists** (batch
  [4.3b](../../docs/plan/p4-03b-deployment-probe.md)). A secret, generated by
  Vercel on the project's Deployment Protection card and never chosen by hand.
  It lets a request through Vercel Authentication on previews and deployment
  URLs; production is public and needs none. **Its one reader is
  `scripts/probe-deployment.mjs`, run by hand**, which sends it only to this
  project's own preview hosts. It lives on that Vercel card and in
  `.env.local`, and nowhere else: it is **not** designated as the system
  variable of the same name, which Vercel documents as "available at both
  build and runtime" and which no deployment reads, and it is **not** a GitHub
  Actions secret. It passes Vercel's login wall only — not the "Vercel Security
  Checkpoint" 403 ([deployment.md](deployment.md)), and not this project's own
  allowlist. Rotation is in batch 5.4's _Rotating a credential_. The owner
  creates it in the dashboard rather than through the Vercel MCP, because
  `update_project_protection_bypass` returns the value, which would put it in a
  transcript.
- **The database values sit on the maintainer's machine from plan batch 5.0,
  and nothing is stored yet.** `neon deploy` wrote `DATABASE_URL`,
  `DATABASE_URL_UNPOOLED` and `NEON_BRANCH` into the gitignored `.env.local`
  when the Neon project was linked. `NEON_BRANCH` is configuration, not a
  secret: it is a branch name. No code reads any of the three — batch 5.0 adds
  no database client, and a grep of `app/dist` for `neon.tech`, `neon.com`,
  `-pooler` and `DATABASE_URL` returns nothing. **The DPA gate is untouched.**
  The owner still reads and accepts Neon's and Vercel's data processing
  agreements in batch 5.1, before any of the teacher's data reaches a server.
  Linking a project stores no data.
- **From 2026-09-17 the production function opens a connection to Neon, and
  the owner should know that before the DPAs are signed.** `GET /api/health`
  runs `SELECT 1` on every request, and production answers
  `db: "ok"` — so `DATABASE_URL` is set in Vercel's production environment by
  batch 5.0's integration, and the deployed function reaches the database.
  **Nothing is stored, read or written beyond that one statement**: there are
  no tables, `db/schema.ts` defines none, and no migration has been applied to
  any Neon branch. The batch 5.1 rule — "nothing is stored before the DPAs are
  accepted" — is intact on its own terms.
  This is recorded rather than decided. A connection is not storage, but it is
  a live relationship with a processor, and whether to leave the health check
  querying the database before the DPAs are accepted is **the owner's call**.
  Turning it off is one line: the route reports `unconfigured` when
  `DATABASE_URL` is unset, so removing the variable from Vercel's production
  environment disables it without a deploy.
- **Superseded in batch 5.7 (the self-run server is gone).** ~~**Decided
  2026-09-17, batch 5.2a — the allowlist gate was verified in the library, not
  taken from its documentation.** `user.validateUserInfo` is
  invoked from three places in better-auth 1.7.5: `db/internal-adapter.mjs`
  with `action: "create-user"`, and `oauth2/link-account.mjs` with
  `action: "link-account"` and — on the branch where the account already exists
  — `action: "sign-in"`. So it runs on **every** returning sign-in, which is
  what batch 5.4 checklist row 13 requires. The library also fails closed: a
  throwing hook is caught and rejected with 403, never allowed.~~
- **An empty or missing `ALLOWED_EMAILS` admits nobody, deliberately.** That is
  the direction to fail: locking the owner out produces a complaint within the
  minute, and admitting anyone with a Google account produces nothing anyone
  would notice. `parseAllowlist` and `isAllowed` are exported pure functions so
  the boundary is tested directly, including that a listed address is not
  matched as a prefix or a substring.
- **Superseded in batches 5.7 and 5.8 — there is no test-only door; nothing
  reads `AUTH_TEST_MODE`** (DEF-028 covered the dead lines left in
  `scripts/serve.mjs` until batch 5.10). ~~**`AUTH_TEST_MODE` must be exactly `"1"`.** Not "truthy": `"0"`, `"false"` and
  an empty value would each open a password door on a deployment under a truthy
  test, and two of those look like someone switching it off. `scripts/serve.mjs`
  sets it; Vercel never does; `api/auth.test.ts` asserts the configuration built
  without it carries no e-mail-and-password provider at all, checked on the
  built object rather than on the flag.~~
- **Superseded in batch 5.7.** ~~**Decided 2026-09-17, batch 5.3a —
  `AUTH_TEST_MODE` switches two things, and both mean "this is not a
  deployment".** It enables the e-mail-and-password
  provider, and it turns rate limiting **off**. The second is because there is
  no client IP locally, so Better Auth uses one shared bucket and the suite
  throttles itself — nine specs signing in were answered 429. Throttling the
  suite proves nothing about throttling an attacker. `api/auth.test.ts` asserts
  the production configuration keeps rate limiting on and carries no password
  provider, so neither can quietly become the default.~~
- **Superseded in batch 5.8.** ~~**The allowlist applies to the test-only path
  exactly as it applies to Google**, and that is proven over real HTTP rather than argued: with
  `ALLOWED_EMAILS` unset the sign-up endpoint answers 403 `not_allowed`.
  `scripts/serve.mjs` appends one address, `planner-e2e@example.test`, on a
  reserved TLD that can never resolve. It appends rather than assigns, so a
  developer testing real Google sign-in locally keeps their own value. The same
  endpoint refuses `stranger@example.test` with 403 — which is stronger evidence
  than any unit test, because it exercises the handler that deploys.~~
- **Superseded in batch 5.7 (rate limiting is Neon's now).**
  ~~**`advanced.ipAddress.ipAddressHeaders` names `x-vercel-forwarded-for` and
  `x-forwarded-for`, and nothing else.** Without it Better Auth cannot resolve a
  client and warns that it is using a single shared bucket, so one person's
  failed attempts would throttle the other. **An IP header is worth exactly what
  the thing that set it is worth**: both of these are set by Vercel's edge, which
  overwrites a client-supplied value. Never add one an origin does not control —
  that turns a rate limit into something the caller opts out of.~~ The rule
  that survives: trust an IP header only if our own edge sets it.
- **The sign-in button is rendered before the session is known.** Gating it on
  the session leaves the banner with no account control until a network
  round-trip finishes, so the control appears late and the header shifts, on
  every load, for everyone. The cost of the other direction is that a signed-in
  person sees "Sign in with Google" for the length of one request. Never start
  sign-in on load remains absolute; this is only about what is drawn.
- **The `app/dist` grep is about secret _values_, not variable names** (refined
  2026-09-17, batch 5.3a). `better-auth`'s client ships an environment shim
  whose frozen object declares a `BETTER_AUTH_SECRET` getter; it reads from an
  object Vite replaced with a literal `{}` at build time, so it returns
  `undefined` and can never return anything else in a browser. That is a
  property name in a library, not a leak. A **value** in the bundle is the
  thing that matters, and remains an acceptance criterion. The grep still runs,
  because its real job is to make somebody look at what is actually in there —
  which is how this was found.
- **Amended in batch 5.7 — `connect-src` allows `https://*.neon.tech`.** The
  policy below said `connect-src 'self'`, which was right for the design it was
  written against: auth ran on our own origin. Batch 5.5 moved it to a third
  party and silently invalidated that, and the browser blocked every session
  request. **Nothing would have caught it before a person clicked "Sign in" on
  production**, because nothing else in this app makes a cross-origin request.
  It surfaced locally only because the suite points the client at a real URL and
  stubs the network beneath it; a module-level mock would have sailed past a
  policy that blocks the fetch before it is made. The suite still runs under the
  **strict** policy — `scripts/serve.mjs` builds with a same-origin auth URL —
  rather than a relaxed one written to make tests pass.
- **Decided 2026-09-17, batch 5.4a — the Content-Security-Policy is set**, and
  the 5.4 TBD is closed: `default-src 'self'; script-src 'self'; style-src
'self'; img-src 'self' data:; connect-src 'self'; form-action 'self';
frame-ancestors 'none'; base-uri 'none'; object-src 'none'`. RP-10 called a
  strict policy "feasible" because Vite emits no inline script; that was a
  reading, and two things were checked before it became a decision. Vite's built
  `index.html` carries one external module script and nothing inline. And
  React's `style={{ … }}` does **not** violate `style-src 'self'`, because CSP
  blocks the style _attribute_ and React assigns through the CSSOM — a
  `setAttribute("style", …)` is blocked and reported, `element.style.display =
…` is not.
- **`scripts/serve.mjs` reads the headers out of `vercel.json` rather than
  restating them**, so the two cannot drift and the end-to-end spec means
  something locally. Otherwise a policy would first be tested by the teacher.
- **A spec that watches for policy violations proves its own collector.** It
  injects an inline script on purpose and fails if that is not blocked.
  "Nothing was blocked" is the same observation whether the policy is strict,
  permissive, absent, or simply not applied to the thing being measured — which
  was found the hard way, by a probe that ran `eval` in a devtools context and
  concluded the policy was off.
- **Reviewed 2026-09-17, batch 5.4 — the processor posture changed with the
  architecture.** Google is reached through **Neon's** OAuth application now, so
  the consent screen names Neon and this project registers no redirect URI and
  holds no Google credential. Neon is therefore a processor for the sign-in flow
  itself, not only for the database. Regions verified live: functions report
  `fra1`, the Neon project is Frankfurt. **There is nothing to "accept" for the
  DPAs** — RP-10 records Neon's as _"embedded in our terms of service"_, so it
  applied at signup; the task is to read them and record the date, and the plan
  page saying "accept" was wrong about what is possible.
- **What is stored about a person:** `neon_auth.user` holds `id`, `name`,
  `email`, `emailVerified`, `image`, `createdAt`, `updatedAt`, and Better Auth's
  unused admin columns `role`, `banned`, `banReason`, `banExpires`. **No planner
  data is on any server**: `public` holds no tables at all until Phase 6.
- **Three findings the review turned up, all open and all the owner's.**
  (1) The repository holds a GitHub Actions secret, `NEON_API_KEY`, that **no
  workflow uses** and that was never named here first, which this file requires.
  (Still open on 2026-12-21: Neon's GitHub integration made it on 2026-09-17;
  see "Decided in batch 8.6d".) **Decided on 2027-01-01 (owner, on a question
  card): "Remove it (Recommended)".** The owner disconnects Neon's **GitHub**
  integration (not the Vercel one, which the live site needs), which removes the key, the secret and the variable
  `NEON_PROJECT_ID` (step O3 on the
  [DEF-035b](../../docs/plan/def-035-no-automatic-previews.md) page). Not done
  yet when this was written. No workflow reads either name.
  (2) The review found that `main` had **no branch protection**, so a red
  suite could merge and deploy, and the CI gate deployment.md chose was not in
  force. **The rule was set on 2026-12-21:** at first with `checks` and
  `tdd-evidence` and administrators bound ("bind everyone"), then, decided by
  the owner in chat the same day ("Checks only"), with `checks` as the one
  required job, administrators still bound (deployment.md, "The `checks` job
  is a required check on `main`"). (3) Neon's trusted-origin
  list has grown to **ten entries**, seven of them per-deployment URLs that
  something adds automatically; all are ours, but an unbounded list stops being
  auditable.
- **The observed OAuth request is sound.** Read off the live flow:
  `response_type=code`, `state` present, `code_challenge` present with
  `code_challenge_method=S256`, and `scope=email profile openid` — the three
  non-sensitive scopes and nothing else.
- **"A static site cannot hold a secret" is re-scoped, not deleted.** The
  client bundle cannot: anything under `app/` that reads a `VITE_` variable
  ships it to the browser, and a secret must never carry a `VITE_` name. Only
  the code under `api/` may read secrets, from the environment. A grep of the
  built `app/dist` for the secret names and the database hosts is an
  acceptance criterion in batches 5.1 and 5.2.
- **Superseded in batch 5.8 — no test-only path exists.** ~~**A test-only
  sign-in path exists and is fenced.** The e-mail-and-password
  provider is enabled only when `AUTH_TEST_MODE=1`. A unit test asserts that
  the production configuration has no such provider. The local server sets
  the flag; Vercel never does. Real Google sign-in is exercised on production
  and on `localhost` only, because Google allows no wildcard redirect URIs and
  preview URLs change per commit.~~ What stays: real Google sign-in is checked
  by a person on production.
- **Superseded in batch 5.5 — Neon's shared OAuth application is used, so
  there is no Google Cloud project of ours.** ~~**Google Cloud console:** consent screen External with the non-sensitive
  scopes `openid`, `email`, `profile` only — no app verification and no
  "unverified" warning; publishing status Testing (two test users) first, then
  In production (in Testing, an authorization expires after seven days).
  Authorized redirect URIs: the production callback and the `localhost`
  callback, nothing else.~~
- **Security feed.** Better Auth published about ten advisories in the twelve
  months to 2026-09-09; three touched the core OAuth path and were fixed
  in-train. Rules: Dependabot security alerts on for the repository (owner);
  ~~`better-auth` kept at the latest patch~~ (no `better-auth` dependency since
  batch 5.7; `@neondatabase/auth` is a beta and is kept at its latest release;
  **from batch 7.3** the package is `@neon/auth`, pinned at an exact version);
  `npm audit` in batches 5.2, 5.4 and
  6.6 (was 6.5); no Better Auth plugins installed.
- **Response headers** are set through `vercel.json`: HSTS, `X-Content-Type-
Options: nosniff`, `Referrer-Policy`, and the Content-Security-Policy that
  batch 5.4a set (above).
- **The security review (plan batch 5.4) is the gate for storing app data.**
  Its checklist covers secret management, deployment security, the Google
  OAuth flow, sessions, headers, logging and GDPR. No Phase 6 batch starts
  before every row has a result.
- **Processors and regions (GDPR).** RP-06 §5's "nothing contractual to do"
  was Google-specific. Vercel (functions in `fra1`, Frankfurt) and Neon
  (Frankfurt) are new processors: the owner reads and accepts both DPAs before
  any data is stored (batch 5.1) and reviews the subprocessor lists. The
  account data stored is what Google returns for the basic scopes: e-mail,
  name, picture URL. Firebase Authentication's US-only processing was one
  reason not to keep the earlier choice. Erasure is one action in batch 6.5 (was 6.4), built: **Delete my account and data** on the account view deletes her documents and versions, then asks Neon to delete her sign-in user, then signs her out. See backend.md, "Built in batch 6.5", for what it does not reach (Neon's restore window) and for the owner's `delete_auth_user` fallback. **Since batch 8.6a (2026-12-19):** for an account whose planner moved into the tables, `DELETE /api/documents` answers `410` and deletes nothing, so an old tab's erasure says that nothing was deleted, which is true. Erasure of a moved account goes through `DELETE /api/planner` (batch 8.4); since batch 8.6b the app's **Delete my account and data** sends it (the planner, its history, and the old documents with their versions).
  Retention stays `TBD` (below). These remarks are an engineer's reading of
  vendor documentation, not legal advice.
- **Vercel account hygiene:** MFA on; every variable Sensitive; the April 2026
  incident exposed non-sensitive variables of some customers. **Exception, decided 2026-12-08 (owner):** the
  Neon-made database pair and the public `NEON_AUTH_BASE_URL` stay as they are
  (D1 above).

## Decided (earlier, still in force)

- **The client bundle cannot hold a secret.** Anything shipped to the browser
  is public. Vite env variables prefixed for the client are embedded in the
  bundle — they are not hidden. Never put a secret in client code or config.
  (Re-scoped on 2026-09-09: the `api/` code may read secrets.)
- Secrets, if ever needed locally, live in `.env.local` (gitignored from plan
  batch 4.2; before that, no secret existed).
- The XSS sink (group name into `innerHTML`, `index.html:1046-1051`) is mostly
  dissolved by React/JSX escaping during the port. Import sanitation (currency
  whitelist, month-key validation) lands in plan batch 3.2.
- Public API keys are not secrets **only if** the server-side authorization
  does the work. In the Google sign-in design the client id is public and the
  client secret, the auth secret and the database URL are not. Details and the
  GDPR posture: RP-06 and the 2026-09-09 section above.
- **Superseded on 2026-09-09:** "Phase 4 sign-in preference: Google account
  (OAuth) via Firebase `signInWithPopup`, never `signInWithRedirect`." Kept
  here so the history reads correctly; see the first bullet of the 2026-09-09
  section for what replaced it and why.

## TBD (all assigned to Phases 5–6)

Each open item names its owner and the date it was raised. A due date is given
only where the records already set one (batch 6.6 rule, 2026-12-08).

- The date the owner read Neon's and Vercel's DPAs — owner. Raised 2026-09-17
  (batch 5.4). Batch 5.4 found there is nothing to "accept": both apply from
  signup. No due date recorded.
- Retention period for her data — **owner: her accountant, asked through the
  owner** (RP-06 §6, RP-09 D9). Raised 2026-09-09. No due date recorded. **The question:** how long must the lesson
  dates, prices and payment messages be kept, and from when? Never guessed,
  never automated. It stays `TBD` after batch 6.5, which built erasure without
  a retention rule: erasure is her choice, and no job deletes anything.
- Neon's 90-day inactivity sentence — **open question to the owner** (batch
  6.5; raised 2026-11-30; no due date recorded): whether it applies in the Frankfurt region, and whether a monthly
  keep-alive is added. Recorded in backend.md's TBD list.
- Preview branches copy production's auth webhook, and the auth variables are
  shared between Preview and Production (DEF-035, found in batch 6.6) — **fix
  `TBD`; owner. Raised 2026-12-08.** A user made on a preview Neon branch is
  checked against production's allowlist, and a preview verifies production's
  tokens. No fix is chosen. No due date recorded. Until it is, a test on a
  preview needs three branch-scoped variables and the branch's webhook off, as
  in batch 6.6. **Re-assessed on 2026-12-09 (owner): high**, because
  production now holds her data. Partly mitigated by DEF-035a (no preview for a
  pull request that cannot change the deployment). **Decided on 2027-01-01
  (owner, on a question card): "No automatic previews (Recommended)"**
  ([DEF-035b](../../docs/plan/def-035-no-automatic-previews.md); the rule is in
  [deployment.md](deployment.md)). A pull request gets no preview, so Neon
  makes no copy. **What stays open:** a preview made on request still copies
  her rows, carries production's database password and verifies production's
  tokens. The manual Neon snapshot is a copy of production too.
- The findings D1 to D5 of batch 6.6 are decided; see "Decided on 2026-12-08"
  above. What is still owed from them is in that section.
- Resolved on 2026-09-09: "everything database-related is Phase 4
  brainstorming first". The options document is RP-10; the implementation is
  plan Phases 4–6.
