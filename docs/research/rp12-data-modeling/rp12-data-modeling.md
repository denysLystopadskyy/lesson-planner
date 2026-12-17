# RP-12 — How to organise the data: documents, tables or NoSQL

| Field        | Value                                                                                                                                                   |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Report id    | RP-12                                                                                                                                                   |
| Date         | 2026-12-17                                                                                                                                              |
| Question     | The owner expects a NoSQL database for the lesson tracking work. Does it fit, and which rules should the data follow?                                    |
| Result       | The rules are in [data-modeling.md](../../../.claude/context/data-modeling.md). **The owner chose Postgres with tables for groups and lessons on 2026-12-17.**                 |
| Method       | Official vendor pages read on 2026-12-17, one read-only size query on production, and a small test on this project's own packages (PGlite 0.5.8, `pg`). |
| Not verified | See [the last section](#not-verified).                                                                                                                  |

## Short answer

1. **The app already stores data the NoSQL way.** Each user has up to three JSON
   documents in a Postgres table. NoSQL here would mean a new provider, not a
   new idea.
2. **Lessons do not fit inside a document, in any database.** The list grows
   without a limit, and each lesson changes on its own. MongoDB and Firestore
   both advise against a growing list inside one document [M3, F1].
3. **So both choices give one record per lesson.** What differs is who checks
   the links, how totals are calculated, and what has to be rebuilt.
4. **Recommendation: stay on Neon Postgres.** Use tables for groups and lessons.
   Keep the settings and the message template as documents.

## Requirements

**What the app must do**

- Show one week of lessons across all groups.
- Calculate the earnings of a week, per currency, from completed lessons only.
- List past lessons that wait for confirmation.
- Change one lesson: completed, cancelled or moved.
- Later: connect a lesson to a Google Calendar event, and find completed lessons
  that are not paid.

**Limits**

- One maintainer and almost no budget.
- Live data that must not be lost. Data of each user stays separate.
- Sign-in, the API, the local tests and the previews all use Neon Postgres.

**Size.** The largest planner on production is about 16 KB (read on 2026-12-17;
sizes and counts only, no content). An estimate of 30 lessons a week for 45
weeks gives 1,350 lessons a year. Every database on this page can hold that for
many years. **Size and speed are not a reason to choose either side.**

## The options

| Question                                  | Documents in Postgres (today)                   | NoSQL service (MongoDB Atlas, Firestore, DynamoDB)                                                                  | Tables in Postgres (recommended)                         |
| ----------------------------------------- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| Change one lesson                         | Saves the whole planner again                   | Saves one record                                                                                                    | Saves one row                                            |
| Two devices open                          | Conflict about all groups                       | Conflict about one lesson, if we build the check                                                                    | Conflict about one lesson                                |
| A lesson that points to a missing group   | Cannot happen: lessons are inside the group     | Possible: no check of links was found in the vendor pages [M5, F2]                                                  | Refused by the database [P2]                             |
| Week total per currency                   | Calculated in the browser                       | MongoDB can group. Firestore has sums; no grouping by currency was found [F3]                                        | One query                                                |
| Completed lessons that are not paid       | Needs all data in the browser                   | MongoDB joins, and warns about too many joins [M3]. No join was found for Firestore, so it needs an extra "paid" field | One query                                                |
| Free plan: backups                        | 6-hour restore, 50 versions                     | Atlas Free has none [A1]. Firestore backups need the paid plan [F4]                                                  | 6-hour restore [N2]; our own history must be built       |
| Free plan: unused for a time              | Sleeps after 5 minutes, wakes by itself [N2]    | Atlas Free pauses after 30 days without a connection [A1]                                                            | The same as today                                        |
| Work to get there                         | None, but the problems above stay               | Everything in the next section, plus a new provider, a new agreement about personal data, a new local test database and a new preview setup. Sign-in stays on Neon | Everything in the next section                           |

## The cost of one record per lesson

This work is needed for **both** NoSQL and tables. It is the real price of
leaving one document, and it is not small:

- the save and retry loop, and the conflict dialog;
- the backup file, the CSV file, the import and its undo;
- Clear All, deleting a group, and deleting an account;
- a history that replaces the 50 versions, and a new restore runbook;
- one migration of live data. Prices are plain numbers today, so the move to
  whole minor units needs a rounding rule;
- the signed-out mode, which keeps its data in the browser (issue #104). 42 of
  the 45 browser test files refer to that data, so the test setup changes first.

## Why not NoSQL here

- **The vendors' own advice leads to separate lesson records.** The main benefit
  of a document, one read for everything, is then gone for lessons.
- **The questions are the kind tables are good at.** DynamoDB's guide says to
  know every query before the design, and lists flexible queries as a strength
  of relational databases [D1, D2]. Payments will bring questions we do not know
  yet.
- **Payments will change several records together.** MongoDB can do that in a
  transaction, but it costs more than a change to one record, and MongoDB
  advises a design that rarely needs it [M4]. In Postgres it is the normal way to
  work.
- **We would run two databases.** Sign-in lives in Neon (`neon_auth`). A lesson
  and its user would be in two systems, with two backups.
- **The free plans give less safety, not more** (the table above).

**What NoSQL would do better.** A record can get new fields without a migration.
DynamoDB's free storage is larger: 25 GB, and Neon gives 1 GB [D3, N2]. These are
real, but the teacher would not notice them.

## What this research changed

In the chat on 2026-12-17 the proposal was: lessons in a table, groups stay in
the document. **That proposal has a weak point.** The database cannot check that
a lesson belongs to a real group when the group is inside a document. Deleting a
group could leave lessons that belong to nothing. The recommendation is now to
give **groups and lessons** a table each, in one migration.

## Proposed shape

A proposal for the design, not a decision.

```text
groups ──< group_month_prices        a price that differs in one month
   │
   └────< lessons                    date, start, minutes, time zone, status,
             │                       price and students saved on confirmation
             ├──< calendar links     later: Google calendar, event, etag
             └──< payments           later: never edited, only corrected

documents: settings, template        stay as they are
```

- Every table has `user_id` and a permanent `id`.
- The old `data` document is copied into the tables, compared, and left as it is
  until the teacher confirms her data.
- The week total is a sum over completed lessons, grouped by currency. It is
  never stored.

## Checked on this project's packages

Run on 2026-12-17 with PGlite (PostgreSQL 18.3) and the installed `pg`.

| Check                                                    | Result                                                                      |
| -------------------------------------------------------- | --------------------------------------------------------------------------- |
| A lesson for a group that does not exist                 | Refused by the foreign key                                                  |
| A lesson for a group of another user                     | Refused, because `user_id` is part of the foreign key                       |
| `integer` read through `pg`                              | A number                                                                    |
| `bigint` and `numeric` read through `pg`                 | Text                                                                        |
| `sum` of an `integer` column                             | A `bigint`. PGlite returns a number, `pg` returns text                      |
| `date` `2026-12-17` read through `pg` on this Mac        | A `Date` of 16 December, 23:00 UTC                                          |
| 17:00 in `Europe/Warsaw` before and after the spring change | 16:00 UTC on 26 March 2027, 15:00 UTC on 29 March 2027                   |
| A UUID without dashes against Google's event id rule     | Valid (32 characters, only `a`–`v` and digits)                              |

## When to look again

- The app must work for hours with no network, on several devices.
- A single user has far more data than estimated, and a measured query is slow.
- Neon changes its free plan or its terms.

## Not verified

- The Postgres pages describe version 19, the current one. The project runs
  version 18. The rules used here were not compared with the version 18 pages.
- Whether Atlas Free and Firestore's free plan offer Frankfurt.
- Whether Atlas Free supports transactions.
- A separate database for each Vercel preview with a NoSQL service: not found
  for Atlas, not checked for the others.
- Offline use. No option was tested for it.
- Copying the price at confirmation (DM-5) was not found in the pages read. The
  reason is our own.

## Sources

All read on 2026-12-17. The text above gives their content in our own words.

| Id | Page                                              | URL                                                                                              |
| -- | ------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| P1 | PostgreSQL: JSON types                            | https://www.postgresql.org/docs/current/datatype-json.html                                       |
| P2 | PostgreSQL: constraints                           | https://www.postgresql.org/docs/current/ddl-constraints.html                                     |
| P3 | PostgreSQL: numeric types, and the money type     | https://www.postgresql.org/docs/current/datatype-numeric.html and https://www.postgresql.org/docs/current/datatype-money.html |
| P4 | PostgreSQL: date and time types                   | https://www.postgresql.org/docs/current/datatype-datetime.html                                   |
| P5 | PostgreSQL: UUID type                             | https://www.postgresql.org/docs/current/datatype-uuid.html                                       |
| P6 | PostgreSQL: enumerated types                      | https://www.postgresql.org/docs/current/datatype-enum.html                                       |
| P7 | PostgreSQL: row security policies                 | https://www.postgresql.org/docs/current/ddl-rowsecurity.html                                     |
| N1 | Neon: connection pooling                          | https://neon.com/docs/connect/connection-pooling                                                 |
| N2 | Neon: plans                                       | https://neon.com/docs/introduction/plans                                                         |
| M1 | MongoDB: data modeling                            | https://www.mongodb.com/docs/manual/data-modeling/                                               |
| M2 | MongoDB: embedded data versus references          | https://www.mongodb.com/docs/manual/data-modeling/concepts/embedding-vs-references/              |
| M3 | MongoDB: design anti-patterns, unbounded arrays   | https://www.mongodb.com/docs/manual/data-modeling/design-antipatterns/unbounded-arrays/ and https://www.mongodb.com/docs/manual/data-modeling/design-antipatterns/ |
| M4 | MongoDB: transactions                             | https://www.mongodb.com/docs/manual/core/transactions/                                           |
| M5 | MongoDB: schema validation                        | https://www.mongodb.com/docs/manual/core/schema-validation/                                      |
| A1 | MongoDB Atlas: Free cluster limits                | https://www.mongodb.com/docs/atlas/reference/free-shared-limitations/                            |
| D1 | DynamoDB: NoSQL design                            | https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/bp-general-nosql-design.html    |
| D2 | DynamoDB: relational or NoSQL                     | https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/SQLtoNoSQL.WhyDynamoDB.html     |
| D3 | DynamoDB: pricing                                 | https://aws.amazon.com/dynamodb/pricing/                                                         |
| F1 | Firestore: choose a data structure                | https://firebase.google.com/docs/firestore/manage-data/structure-data                            |
| F2 | Firestore: data model                             | https://firebase.google.com/docs/firestore/data-model                                            |
| F3 | Firestore: aggregation queries                    | https://firebase.google.com/docs/firestore/query-data/aggregation-queries                        |
| F4 | Firestore: backups                                | https://firebase.google.com/docs/firestore/backups                                               |
| W1 | W3C: working with time and time zones             | https://www.w3.org/TR/timezone/                                                                  |
| W2 | Martin Fowler: Money                              | https://martinfowler.com/eaaCatalog/money.html                                                   |
| W3 | Martin Fowler: Accounting Entry, Retroactive Event | https://martinfowler.com/eaaDev/AccountingEntry.html and https://martinfowler.com/eaaDev/RetroactiveEvent.html |
| R1 | RFC 5545, section 3.3.5: date and time            | https://www.rfc-editor.org/rfc/rfc5545                                                           |
| R2 | RFC 5545, section 3.8.1.11: status                | https://icalendar.org/iCalendar-RFC-5545/3-8-1-11-status.html                                    |
| G1 | Google Calendar: synchronise, and the event status | https://developers.google.com/workspace/calendar/api/guides/sync and https://developers.google.com/workspace/calendar/v3/reference/events |
| G2 | Google Calendar: resource versions                | https://developers.google.com/workspace/calendar/api/guides/version-resources                    |
| S1 | Stripe: currencies                                | https://docs.stripe.com/currencies                                                               |
| S2 | Stripe: webhooks                                  | https://docs.stripe.com/webhooks                                                                 |

Earlier work on the same question: the
[RP-10 database page](../rp10-service-evaluation/database.md) (2026-09-09), which
chose Neon over Firestore and others. One figure there has changed: Neon's free
storage is now 1 GB for each project, not 0.5 GB [N2].
