# Batch 4.3 — Cutover to the new origin

Phase 4 · [Plan home](README.md) · Prev: [4.2](p4-02-api-skeleton-local-server.md) · Next: [4.4](p4-04-retire-github-pages.md)

**Done** on 2026-12-09: the teacher moved her data into her account and
confirmed it (owner, in chat, 2026-12-09). Closed and shortened on 2026-12-09;
the full page, with the rehearsal record and the superseded 2026-10-17 draft of
her steps, is `39106ad:docs/plan/p4-03-cutover-to-vercel.md`.

## Goal

The teacher opens the new URL, signs in with Google, loads her backup file into
her account and finds all her data. Since 2026-11-15 this batch ran after
[6.6](p6-06-security-closeout.md), so she moved once, into her account
(owner, 2026-11-15).

## What happened

- **Procedure B rehearsal, 2026-10-17:** RP-07 §6 Procedure B ran twice in an
  isolated browser profile with invented data — once into a planner that held
  data and once into an empty one, which was her case. Every step passed. The
  export recorded `source.origin`, and the import ignored it, as designed. The
  second pass found [DEF-029](def-registry.md) (the dialog promises an undo
  that an empty planner does not get) and [DEF-030](def-registry.md) (`Clear
All Data` left the `.pre-import.*` copies).
- **Pricing and fair-use re-check, 2026-10-17:** no material change since
  RP-10. Recorded in [deployment.md](../../.claude/context/deployment.md).
- **Her steps** were drafted on 2026-10-17 and rewritten for server-first on
  2026-11-16 (below).
- **The move, 2026-12-09:** she saved a backup on the old site, signed in on
  the new one, loaded the file into her account and confirmed her data.
  Production then held 3 documents from 2 distinct users (read through the
  Neon MCP server on 2026-12-09). The owner also signed in on production that
  day (6.6, D2).
- **Her first real sign-in was the system integration check.** Sign-out was
  checked and invalidated the session, which closes row 17 of the
  [5.4](p5-04-security-review.md) checklist (owner, in chat, 2026-12-09).

## Runbook results

| Step                                | Date       | Result                                                                                                |
| ----------------------------------- | ---------- | ----------------------------------------------------------------------------------------------------- |
| Custom domain decision              | 2026-09-15 | No, for now (owner). Recorded in deployment.md.                                                       |
| Pricing and fair-use re-check       | 2026-10-17 | No material change since RP-10. Recorded in deployment.md.                                            |
| Procedure B rehearsal               | 2026-10-17 | Pass, both passes. Found DEF-029 and DEF-030.                                                         |
| Banner live on Pages                | —          | **Not used.** `MOVED_TO` was never set. Pages retires at once in [4.4](p4-04-retire-github-pages.md). |
| CI gate choice                      | —          | **Still `TBD`** (deployment.md). Listed in the hub's Open items.                                      |
| Her first real sign-in (5.4 row 17) | 2026-12-09 | Pass: sign-out invalidates the session (owner, in chat).                                              |
| Teacher migrated; data confirmed    | 2026-12-09 | Pass: she confirmed her data in her account (owner, in chat).                                         |
| Suite green against production      | —          | **Not run.**                                                                                          |
| Window end date                     | 2026-12-09 | **No window.** The owner chose to retire Pages at once (in chat, 2026-12-09).                         |

## The teacher's steps — as sent

Six lines in Ukrainian, her language. The app's buttons are in English, so
their names are quoted as they appear on her screen. The English version is in
the full page.

> 1. Відкрийте старий сайт, натисніть **Backup**, потім **Save Backup**.
>    Збережеться файл — не видаляйте його.
> 2. Відкрийте новий сайт і натисніть **Sign in with Google**. На екрані Google
>    буде слово «neon.tech» — так і має бути.
> 3. Натисніть **Backup**, потім **Load Backup** і виберіть файл із кроку 1.
> 4. У вікні буде два рядки: **Now** — що зараз у вашому акаунті, **File** — що
>    у файлі. У рядку **File** мають бути ваші групи. Якщо щось не так —
>    натисніть **Cancel** і подзвоніть мені. Скасування нічого не змінює. Якщо
>    все гаразд — підтвердіть.
> 5. Перевірте: кількість груп і кількість занять у одній групі, яку ви
>    пам'ятаєте.
> 6. Натисніть **Edit Template** і перевірте, що ваш текст для оплати на місці.
>    Якщо щось не так — нічого не виправляйте, подзвоніть мені. Старий сайт
>    працює далі, і всі ваші дані там на місці.

## Defects and lessons

- DEF-029 and DEF-030 were found here. Both are fixed in remote mode (6.3) and
  stay open in local mode, which still runs on Vercel (start rules R1 and R4).
- [Lesson 29](lessons-learned.md): a full suite run from one address provoked
  Vercel's DDoS mitigation on 2026-09-15. Run the suite against production once,
  with `--workers=1`.

## TDD log

**Exception: docs only.** This batch changed no code; the move was the
teacher's action.

## Open after the merge

- The CI gate: make the `checks` job a required status check for `main`, or
  deploy from Actions (owner; `TBD` in deployment.md). After 4.4 deletes
  `deploy.yml`, nothing stops a red suite from deploying.
- The full suite against production, once, with `--workers=1` (maintainer).
- The R4 and R8 production checks named on [6.2](p6-02-remote-store.md) and
  [6.3](p6-03-move-local-data.md), unless those pages record them as done.

## Merge order and dependencies

Depended on 3.7, 4.2 and [6.6](p6-06-security-closeout.md). Closed on
2026-12-09. [4.4](p4-04-retire-github-pages.md) retires GitHub Pages next.
