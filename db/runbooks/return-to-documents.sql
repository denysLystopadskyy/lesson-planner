-- Return ONE user's planner from the tables to the old data document
-- (batch 8.6a, for the switch of batch 8.6b; design, "Going back"). Run by a
-- maintainer, on a Neon branch of production first, then on production. api/return-runbook.test.ts runs this
-- file on PGlite (test condition C3): move, change, go back, compare, move
-- again.
--
-- WHEN: the switch (batch 8.6b) went wrong, and batch 8.7 is NOT merged yet.
-- Until 8.7 the tables hold nothing that the old document cannot hold: every
-- lesson is planned and has no time, and no group has participants or usual
-- times. This file refuses to run when that is no longer true.
--
-- THE ORDER (design, "Going back"):
--   1. This file, once for each user whose planner moved.
--   2. `git revert` of the pull request of batch 8.6b, merged and deployed.
--      Not Vercel's Instant Rollback: it reaches only the deployment directly
--      before, and every merge to main makes a new one.
--   3. Once the revert is live, read again:
--        select user_id from planners where moved_at is not null;
--      It must be empty. An account that opened the app between 1 and the
--      revert moved after the first list was made: run this file for it too
--      (review finding 6 of batch 8.6a).
--   4. Later, when a release that moves again is deployed:
--      db/runbooks/reopen-after-return.sql. It is a file of its own, so that
--      running this whole file can never clear the lock again (review
--      finding 4 of batch 8.6a).
--
-- Between 1 and the revert the new version still runs. This file sets `locked`, so its
-- `open` answers 503 ("closed for a few minutes") and does not move the old
-- document again. The old version does not read `locked`. This file clears
-- `moved_at`, so the old routes (/api/documents) work again at once.
--
-- The whole file is one transaction: run it whole, once for each user.
--
--   {{SUB}}  the user's id: neon_auth."user".id, the token's sub
--
-- To find the users whose planner moved:
--   select user_id from planners where moved_at is not null;
--
-- What it does, step by step:
--   A0 locks the planner row, as every saving route does: no save commits in
--      between;
--   A1 refuses (and changes nothing) when the planner has not moved, or holds
--      what the old document cannot hold: a lesson that is not planned, has a
--      time, is not 60 or 90 minutes or is charged in another month than its date,
--      or a group with participants, usual times or another usual length (60
--      is what a move before batch 8.7 wrote, 90 a move since). A
--      lesson that moves is not planned. A refusal aborts the transaction:
--      run `rollback;` after it. The refusal does not name the user;
--   A2 keeps the data document as it is now in document_versions, then
--      writes the old document from the tables: the groups in their order,
--      each with its price, currency, dates and month rows. Its updated_at
--      moves forward, so a tab that holds the old version meets a conflict;
--   A3 keeps every lesson, group (with its month prices) and the planner row
--      in row_history, then removes the lessons, month prices and groups;
--   A4 clears moved_at, sets locked, and raises the revision.
-- The settings and the template stay where they always were: in documents.
--
-- Check after it: `select body from documents where user_id = '{{SUB}}'
-- and key = 'data';` holds her groups; the app's old version shows them. The
-- rehearsal script (scripts/rehearse-move.mts) compares the payment messages by
-- hash.

begin;

-- A0. The planner row lock.
select 1 from planners where user_id = '{{SUB}}' for update;

-- A1. Refuse what this part cannot do without a loss.
do $$
begin
  if not exists (
    select 1 from planners
    where user_id = '{{SUB}}' and moved_at is not null
  ) then
    raise exception 'return refused: this planner has not moved';
  end if;
  if exists (
    select 1 from lessons
    where user_id = '{{SUB}}'
      and (status <> 'planned' or start_time is not null
           or minutes not in (60, 90)
           or charged_month <> to_char(local_date, 'YYYY-MM'))
  ) then
    raise exception 'return refused: the old document cannot hold a lesson that is not planned, has a time, is not 60 or 90 minutes, or is charged in another month than its date';
  end if;
  if exists (
    select 1 from groups
    where user_id = '{{SUB}}'
      and (participants is not null or usual_times <> '{}'::jsonb
           or usual_minutes not in (60, 90))
  ) then
    raise exception 'return refused: the old document cannot hold the participants, usual times or usual length of a group';
  end if;
end $$;

-- A2. Keep the data document as it is now, then write it from the tables.
insert into document_versions (user_id, key, body, schema_version, updated_at)
select user_id, key, body, schema_version, updated_at
from documents
where user_id = '{{SUB}}' and key = 'data';

insert into documents (user_id, key, body, schema_version, updated_at)
select '{{SUB}}', 'data',
  coalesce(
    (select jsonb_agg(
       jsonb_build_object(
         'name', g.name,
         'price', round(g.price_minor / 100.0, 2),
         'currency', g.currency,
         'dates', coalesce(
           (select jsonb_agg(to_char(l.local_date, 'YYYY-MM-DD')
                             order by l.local_date)
            from lessons l
            where l.user_id = g.user_id and l.group_id = g.id),
           '[]'::jsonb),
         'monthlyOverrides', coalesce(
           (select jsonb_object_agg(
              m.month,
              jsonb_build_object(
                'price', round(m.price_minor / 100.0, 2),
                'dates', coalesce(
                  (select jsonb_agg(to_char(l.local_date, 'YYYY-MM-DD')
                                    order by l.local_date)
                   from lessons l
                   where l.user_id = g.user_id and l.group_id = g.id
                     and to_char(l.local_date, 'YYYY-MM') = m.month),
                  '[]'::jsonb)))
            from group_months m
            where m.user_id = g.user_id and m.group_id = g.id),
           '{}'::jsonb))
       order by g.position, g.created_at)
     from groups g
     where g.user_id = '{{SUB}}'),
    '[]'::jsonb),
  1,
  date_trunc('milliseconds', clock_timestamp())
on conflict (user_id, key) do update
  set body = excluded.body,
      schema_version = 1,
      updated_at = greatest(
        excluded.updated_at,
        documents.updated_at + interval '1 millisecond');

-- A3. Keep every row in row_history, then remove the rows.
insert into row_history (user_id, table_name, row_id, body, change, changed_at)
select l.user_id, 'lessons', l.id::text, to_jsonb(l), 'delete', clock_timestamp()
from lessons l
where l.user_id = '{{SUB}}';

insert into row_history (user_id, table_name, row_id, body, change, changed_at)
select g.user_id, 'groups', g.id::text,
  to_jsonb(g) || jsonb_build_object('months', coalesce(
    (select jsonb_object_agg(m.month, m.price_minor)
     from group_months m
     where m.user_id = g.user_id and m.group_id = g.id),
    '{}'::jsonb)),
  'delete', clock_timestamp()
from groups g
where g.user_id = '{{SUB}}';

insert into row_history (user_id, table_name, row_id, body, change, changed_at)
select p.user_id, 'planners', p.user_id, to_jsonb(p), 'update', clock_timestamp()
from planners p
where p.user_id = '{{SUB}}';

delete from lessons where user_id = '{{SUB}}';
delete from group_months where user_id = '{{SUB}}';
delete from groups where user_id = '{{SUB}}';

-- A4. Not moved, and closed until reopen-after-return.sql.
update planners
set moved_at = null,
    locked = true,
    revision = revision + 1,
    updated_at = date_trunc('milliseconds', clock_timestamp())
where user_id = '{{SUB}}';

commit;
