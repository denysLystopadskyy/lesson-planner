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
  _Load Backup_ previews what would change and asks before it changes
  anything.
- **CSV.** A separate export for opening the groups in a spreadsheet. It does
  **not** carry the payment message — use a backup to restore the app.

## Where the data lives

**When you are signed in, your planner is stored in a database.** It is a Neon
Postgres database in the EU (Frankfurt). You sign in with Google, through Neon,
so the Google consent screen names Neon. While you are signed in, the app does
not save the planner in your browser. Planner data that was in your browser
before you signed in stays there until you let the app move it into your
account.

- **Who can read it.** The owner of the database (the maintainer of this app)
  can read it. Neon, which runs the database and the sign-in, and Vercel, which
  runs the app, process it for the maintainer. The maintainer's check of their
  data-processing terms is still open. The sign-in record holds the e-mail
  address, the name and the picture link that Google gives for the basic
  sign-in.
- **Who can sign in.** Only e-mail addresses on the maintainer's list. The
  server checks the list on every request, and every query is limited to your
  own rows.
- **How long it is kept.** There is no retention rule yet, and nothing deletes
  your data unless you do.
- **Save a backup.** Open **Backup** on the toolbar and choose **Save Backup**.
  You get one JSON file with everything in it. **Load Backup** shows what would
  change and asks before it changes anything.
- **Delete your account.** Open the account view (`#/account`, after you sign
  in) and choose **Delete my account and data**. The app first offers to
  download a backup. It then deletes your planner and every earlier saved
  version of it, asks Neon to delete your sign-in record, and signs you out. It
  cannot be undone.
  - It is not yet known whether Neon accepts the request to delete the sign-in
    record on production. If Neon refuses, the app tells you, and the
    maintainer removes the record by hand.
  - Neon keeps a short history of its database for recovery. A deleted row stays
    in that history for up to 6 hours on Neon's Free plan, which this project
    uses. A copy of the database made earlier (a branch or a snapshot) holds
    your data until it is deleted. Since 2027-01-01 a pull request to this
    repository normally makes no such copy. A preview that the maintainer asks
    for still makes one, and the maintainer's rule is to delete it after the
    check ([DEF-035](docs/plan/def-registry.md)).
  - Deleting does not clear this browser. A second tab that is still open can
    save your planner into the account again. A sign-in token stays valid for up
    to 15 minutes. Close other tabs before you delete.
  - Backup files you saved are yours. Delete them yourself.

**Signed out, you see only the sign-in screen** (issue
[#104](https://github.com/denysLystopadskyy/lesson-planner/issues/104), batch
7.5). If the sign-in service cannot be reached, the app says so and offers
**Try again**; it never opens an empty planner. A planner that an older version
of the app kept in your browser is not read and not deleted. To bring it into
your account, load a backup file (Backup → Load Backup).

## Running it

```bash
npm ci          # install the pinned toolchain
npm run dev:app # hot reload on http://localhost:5173, with the API
npm run serve   # build, then serve on http://localhost:4173
```

Both commands have a **local test sign-in**: press "Sign in with Google" and a
planner opens as the test address `planner-e2e@example.test`, on an in-process
database. It exists only on your machine (`scripts/local-sign-in.mjs`), and it
is off when `DATABASE_URL` is set.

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
- **[docs/research/](docs/research/README.md)** — fourteen research reports the plan
  was built from.
- **[CLAUDE.md](CLAUDE.md)** — how to work in this repository, and where each
  kind of decision is recorded.

## Licence

Apache-2.0. See [LICENSE](LICENSE).
