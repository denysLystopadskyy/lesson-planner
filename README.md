# Lesson Planner

A small web app for one teacher. She plans lesson dates for her teaching
groups, sets prices per group and per month, and copies a payment message to
send to each group's parents.

It runs at **<https://lesson-planner-lac.vercel.app>**, and her data is in her
account (Neon Postgres, signed in with Google).

## What it does

- **Groups.** A group has a name, a default price and a currency. It tracks the
  group, not the individual students.
- **A calendar per group.** Pick the dates the group meets. Arrow keys move
  between days, Space selects, and Arrow Up from the top row reaches the
  weekday headings, where Space selects every Monday — or every Friday — in the
  month at once.
- **A price per month.** A month can override the group's default price.
- **A payment message.** One editable template, with `{{month}}`,
  `{{lessons}}` and `{{total}}` filled in per month. Copy it and paste it
  wherever you talk to parents.
- **Backups.** _Save Backup_ writes one JSON file with everything in it.
  _Load Backup_ previews what would change, asks, and can be undone. The
  toolbar says how long ago the last one was.
- **CSV.** A separate export for opening the groups in a spreadsheet. It does
  **not** carry the payment message — use a backup to restore the app.

## Where the data lives

**When you are signed in, your planner is stored in a database.** It is a Neon
Postgres database in the EU (Frankfurt). You sign in with Google. The app keeps
no copy of the planner in your browser while you are signed in.

- **Who can read it.** The owner of the database (the maintainer of this app)
  can read it. It is not encrypted against the owner. Neon, which runs the
  database, and Vercel, which runs the app, process it for the maintainer. The sign-in record holds the e-mail address, the name and the
  picture link that Google gives for the basic sign-in.
- **Who can sign in.** Only e-mail addresses on the maintainer's list. The
  server checks the list on every request, and every query is limited to your
  own rows.
- **Save a backup.** Open **Backup** on the toolbar and choose **Save Backup**.
  You get one JSON file with everything in it. **Load Backup** shows what would
  change, asks, and can be undone.
- **Delete your account.** Open the account view (`#/account`, after you sign
  in) and choose **Delete my account and data**. The app first offers to
  download a backup. It then deletes your planner and every earlier saved
  version of it, asks Neon to delete your sign-in record, and signs you out. It
  cannot be undone.
  - Neon keeps a short history of its database for recovery. A deleted row stays
    in that history for up to 6 hours on Neon's Free plan, which this project
    uses.
  - Each pull request to this repository makes a copy of the database for its
    preview. The maintainer deletes the copy after the merge
    ([DEF-035](docs/plan/def-registry.md)). Deleting your account does not reach
    a copy that still exists.
  - Neon may refuse to delete the sign-in record. The app tells you, and the
    maintainer removes it by hand.
  - Backup files you saved are yours. Delete them yourself.

**Signed out, the planner still runs in your browser** until the signed-out
mode is removed (issue [#104](https://github.com/denysLystopadskyy/lesson-planner/issues/104)).
If this browser holds planner data and you are not signed in, the data is in
`localStorage`, on this device only, and nothing is sent to a server.
**Clearing your browser data deletes it.** Save a backup file. When you sign in,
the app offers to move that data into your account. If this browser holds no
planner data and you are signed out, you see only a sign-in screen.

## Running it

```bash
npm ci          # install the pinned toolchain
npm run dev:app # a dev server with hot reload
npm run serve   # build, then preview on http://localhost:4173
```

## Testing it

```bash
npm run test:unit   # Vitest over the pure modules
npm run test:e2e    # the Playwright suite, against a fresh build
npm run lint
npm run typecheck   # the e2e tree
npm run typecheck:app
npm run check:pii   # no bank or tax identifier shapes in tracked source
npm run format:check
```

`npx playwright test --grep @a11y` runs the accessibility scans on their own.

Playwright starts and stops its own preview server, so a suite run always
rebuilds. A preview you started by hand is reused and serves a **stale build** —
stop it before running the suite after editing `app/`.

## How it is built

React 19 and TypeScript, built by Vite, deployed to Vercel with one API function. `app/src/`
holds the components, a CSS Module beside each one that needs styling, and the
pure modules that hold all the logic worth reading on its own — `store.ts`,
`schedule.ts`, `csv.ts`, `backup.ts`, `message.ts`, `storage.ts`, `route.ts`,
`format.ts`, `contrast.ts`. Nothing in those touches React or the browser, so
they are unit-tested without either.

## The documents

- **[docs/plan/](docs/plan/README.md)** — the phased execution plan, one page
  per pull request, plus the [defect registry](docs/plan/def-registry.md) and
  [what executing it taught us](docs/plan/lessons-learned.md).
- **[docs/research/](docs/research/README.md)** — twelve research reports the plan
  was built from.
- **[CLAUDE.md](CLAUDE.md)** — how to work in this repository, and where each
  kind of decision is recorded.

## Licence

Apache-2.0. See [LICENSE](LICENSE).
