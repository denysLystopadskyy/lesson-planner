-- Restore planner rows of ONE user from row_history (batch 8.4).
-- Run by a maintainer, on a Neon branch first. backend.md, "Built in batch
-- 8.4", says when to use it. api/planner-history.test.ts runs this file on
-- PGlite (C23, C24).
--
-- Run ONE part, not the whole file. Each part is one transaction.
--
--   PART A puts back ONE row: a group (with its month prices), a lesson, or
--          the planner's time zone, as one row_history entry holds it.
--          Placeholders: {{SUB}} and {{HISTORY_ID}}.
--   PART B puts back EVERY group and lesson, and the time zone, as they were
--          at one moment. Placeholders: {{SUB}} and {{AT}}.
--
--   {{SUB}}        the user's id: neon_auth."user".id, the token's sub
--   {{HISTORY_ID}} row_history.id of the version to put back
--   {{AT}}         a moment, such as 2027-01-12T18:00:00Z
--
-- Both parts first lock the planner row, as every saving route does, so no
-- save commits in between. They keep every row they replace in row_history,
-- and a row they insert gets a new created_at (as after a PUT), so a restore
-- can itself be undone with PART B. Both move updated_at forward and raise
-- the revision, so an open tab meets a conflict or loads the planner again.
-- Part B is a replacement of the whole planner, so it also raises
-- replaced_revision (batch 8.6c): a tab with an unsent change from before it
-- can only reload. Part A puts back one row and leaves that value alone.
--
-- What they do not do:
--   - the settings and the template live in documents; restore them with
--     restore-document-version.sql;
--   - a restored lesson whose day another active lesson holds now, or whose
--     group is gone, makes PART A fail and change nothing: read the error,
--     restore the group first or move the other lesson;
--   - a restored free lesson (free_for, batch 8.11) whose own lesson is gone
--     makes PART A fail too, with lessons_free_for_fk, and change nothing:
--     restore the lesson that it is for first;
--   - row_history keeps 90 days (a save removes older versions), so PART B
--     refuses a moment older than that, and a moment with no offset;
--   - PART A does not check the moves of the lesson it puts back (DEF-046):
--     after it, check that no two lessons move to one lesson, and that a
--     moved lesson points to a lesson of its own group;
--   - PART A does not check a free lesson either (batch 8.11). After it, check
--     that each lesson with free_for points to a lesson of its own group with
--     called_off = 'teacher-late' and free_written_off = false, that no two
--     lessons with the same free_for are both not 'moved', and that a moved
--     lesson and its new lesson have the same free_for. The server refuses
--     every save of a group that breaks one of these.
--
-- This file needs the columns groups.color and groups.letters (migration
-- 0003, batch 10.4), and lessons.called_off, free_for and free_written_off
-- (migration 0004, batch 8.11). On a database that has not got them yet it
-- stops with an error and changes nothing: run `rollback;`, and use the version
-- of this file from before (`git show <commit>:db/runbooks/restore-planner.sql`:
-- 978921f without the columns of 0004, fd944b4 without those of 0003 too).
--
-- A version of a lesson from before the columns of 0004 holds none of them. It
-- comes back with nobody named, and its free lesson is not due.
--
-- The colour and the letters of a group (batch 10.4) come back with it. A
-- version that holds none, such as one from before those columns, leaves the
-- group the ones it has now: a group keeps its sign for life. If the group is
-- gone, they stay empty and the app gives new ones.
-- A restored group can come back with the letters that a newer group took in
-- the meantime. Then both show the same letters until she changes one in Edit:
-- look at `select name, letters from groups where user_id = '{{SUB}}'`.
-- A history id of another user matches no row: every statement of PART A
-- changes nothing ("INSERT 0 0", "UPDATE 0").

-- PART A — one row

begin;

-- A0. The planner row lock, as every saving route takes it first: no save
-- commits between keeping a row (A1) and replacing it.
select 1 from planners where user_id = '{{SUB}}' for update;

-- A1. Keep the row as it is now.
insert into row_history (user_id, table_name, row_id, body, change, changed_at)
select l.user_id, 'lessons', l.id::text, to_jsonb(l), 'update', clock_timestamp()
from lessons l
join row_history h
  on h.user_id = l.user_id and h.table_name = 'lessons' and h.row_id = l.id::text
where h.id = {{HISTORY_ID}} and h.user_id = '{{SUB}}';

insert into row_history (user_id, table_name, row_id, body, change, changed_at)
select g.user_id, 'groups', g.id::text,
  to_jsonb(g) || jsonb_build_object('months', coalesce(
    (select jsonb_object_agg(m.month, m.price_minor)
     from group_months m
     where m.user_id = g.user_id and m.group_id = g.id),
    '{}'::jsonb)),
  'update', clock_timestamp()
from groups g
join row_history h
  on h.user_id = g.user_id and h.table_name = 'groups' and h.row_id = g.id::text
where h.id = {{HISTORY_ID}} and h.user_id = '{{SUB}}';

insert into row_history (user_id, table_name, row_id, body, change, changed_at)
select p.user_id, 'planners', p.user_id, to_jsonb(p), 'update', clock_timestamp()
from planners p
join row_history h on h.user_id = p.user_id and h.table_name = 'planners'
where h.id = {{HISTORY_ID}} and h.user_id = '{{SUB}}';

-- A2. A group: the row, then its month prices.
insert into groups (user_id, id, name, price_minor, currency, participants,
  usual_times, usual_minutes, position, color, letters, created_at, updated_at)
select r.user_id, r.id, r.name, r.price_minor, r.currency, r.participants,
  r.usual_times, r.usual_minutes, r.position, r.color, r.letters,
  date_trunc('milliseconds', clock_timestamp()),
  date_trunc('milliseconds', clock_timestamp())
from row_history h, jsonb_populate_record(null::groups, h.body) r
where h.id = {{HISTORY_ID}} and h.user_id = '{{SUB}}' and h.table_name = 'groups'
on conflict (user_id, id) do update set
  name = excluded.name, price_minor = excluded.price_minor,
  currency = excluded.currency, participants = excluded.participants,
  usual_times = excluded.usual_times, usual_minutes = excluded.usual_minutes,
  position = excluded.position,
  color = coalesce(excluded.color, groups.color),
  letters = coalesce(excluded.letters, groups.letters),
  updated_at = greatest(excluded.updated_at,
    groups.updated_at + interval '1 millisecond');

delete from group_months m
using row_history h
where h.id = {{HISTORY_ID}} and h.user_id = '{{SUB}}' and h.table_name = 'groups'
  and m.user_id = h.user_id and m.group_id = h.row_id::uuid;

insert into group_months (user_id, group_id, month, price_minor)
select h.user_id, h.row_id::uuid, e.key, e.value::integer
from row_history h, jsonb_each_text(h.body -> 'months') e
where h.id = {{HISTORY_ID}} and h.user_id = '{{SUB}}' and h.table_name = 'groups';

-- A3. A lesson.
insert into lessons (user_id, id, group_id, local_date, start_time, minutes,
  time_zone, status, moved_to, charged_month, still_paid, closed_at,
  earned_price_minor, earned_participants, earned_currency,
  called_off, free_for, free_written_off, created_at, updated_at)
select r.user_id, r.id, r.group_id, r.local_date, r.start_time, r.minutes,
  r.time_zone, r.status, r.moved_to, r.charged_month, r.still_paid,
  r.closed_at, r.earned_price_minor, r.earned_participants, r.earned_currency,
  r.called_off, r.free_for, coalesce(r.free_written_off, false),
  date_trunc('milliseconds', clock_timestamp()),
  date_trunc('milliseconds', clock_timestamp())
from row_history h, jsonb_populate_record(null::lessons, h.body) r
where h.id = {{HISTORY_ID}} and h.user_id = '{{SUB}}' and h.table_name = 'lessons'
on conflict (user_id, id) do update set
  group_id = excluded.group_id, local_date = excluded.local_date,
  start_time = excluded.start_time, minutes = excluded.minutes,
  time_zone = excluded.time_zone, status = excluded.status,
  moved_to = excluded.moved_to, charged_month = excluded.charged_month,
  still_paid = excluded.still_paid, closed_at = excluded.closed_at,
  earned_price_minor = excluded.earned_price_minor,
  earned_participants = excluded.earned_participants,
  earned_currency = excluded.earned_currency,
  called_off = excluded.called_off, free_for = excluded.free_for,
  free_written_off = excluded.free_written_off,
  updated_at = greatest(excluded.updated_at,
    lessons.updated_at + interval '1 millisecond');

-- A4. The time zone.
update planners p
set time_zone = h.body ->> 'time_zone',
    updated_at = greatest(date_trunc('milliseconds', clock_timestamp()),
      p.updated_at + interval '1 millisecond')
from row_history h
where h.id = {{HISTORY_ID}} and h.user_id = '{{SUB}}'
  and h.table_name = 'planners' and p.user_id = h.user_id;

-- A5. Open tabs load the planner again.
update planners
set revision = revision + 1
where user_id = '{{SUB}}'
  and exists (
    select 1 from row_history
    where id = {{HISTORY_ID}} and user_id = '{{SUB}}'
  );

commit;

-- PART B — everything at a moment

begin;

-- B0. The planner row lock (see A0), and the moment checked: it must name
-- its offset, and the history reaches back 90 days only.
select 1 from planners where user_id = '{{SUB}}' for update;

do $$
begin
  if '{{AT}}' !~ '(Z|[+-][0-9]{2}(:?[0-9]{2})?)$' then
    raise exception 'AT must end with Z or an offset, such as 2027-01-12T18:00:00Z';
  end if;
  if '{{AT}}'::timestamptz < now() - interval '90 days' then
    raise exception 'AT is older than 90 days: the history does not reach it';
  end if;
end
$$;

-- B1. The rows as they were at the moment: for a row changed after it, the
-- body of its first change after it; otherwise the row as it is now. A row
-- created after the moment is left out.
create temp table restore_groups on commit drop as
with first_after as (
  select distinct on (row_id) row_id, body
  from row_history
  where user_id = '{{SUB}}' and table_name = 'groups'
    and changed_at > '{{AT}}'::timestamptz
  order by row_id, changed_at, id
)
select body from first_after
where (body ->> 'created_at')::timestamptz <= '{{AT}}'::timestamptz
union all
select to_jsonb(g) || jsonb_build_object('months', coalesce(
    (select jsonb_object_agg(m.month, m.price_minor)
     from group_months m
     where m.user_id = g.user_id and m.group_id = g.id),
    '{}'::jsonb))
from groups g
where g.user_id = '{{SUB}}' and g.created_at <= '{{AT}}'::timestamptz
  and g.id::text not in (select row_id from first_after);

create temp table restore_signs on commit drop as
select id, color, letters from groups where user_id = '{{SUB}}';

create temp table restore_lessons on commit drop as
with first_after as (
  select distinct on (row_id) row_id, body
  from row_history
  where user_id = '{{SUB}}' and table_name = 'lessons'
    and changed_at > '{{AT}}'::timestamptz
  order by row_id, changed_at, id
)
select body from first_after
where (body ->> 'created_at')::timestamptz <= '{{AT}}'::timestamptz
union all
select to_jsonb(l)
from lessons l
where l.user_id = '{{SUB}}' and l.created_at <= '{{AT}}'::timestamptz
  and l.id::text not in (select row_id from first_after);

create temp table restore_zone on commit drop as
select coalesce(
  (select body ->> 'time_zone'
   from row_history
   where user_id = '{{SUB}}' and table_name = 'planners'
     and changed_at > '{{AT}}'::timestamptz
   order by changed_at, id
   limit 1),
  (select time_zone from planners where user_id = '{{SUB}}')) as time_zone;

-- B2. Keep every row as it is now.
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

-- B3. Remove them: lessons, month prices, groups (every link is restrict).
delete from lessons where user_id = '{{SUB}}';
delete from group_months where user_id = '{{SUB}}';
delete from groups where user_id = '{{SUB}}';

-- B4. Write the state at the moment, with new versions. The lessons are one
-- statement: no day is taken on the way, and moved_to is checked at its end.
insert into groups (user_id, id, name, price_minor, currency, participants,
  usual_times, usual_minutes, position, color, letters, created_at, updated_at)
select r.user_id, r.id, r.name, r.price_minor, r.currency, r.participants,
  r.usual_times, r.usual_minutes, r.position,
  coalesce(r.color, s.color), coalesce(r.letters, s.letters),
  date_trunc('milliseconds', clock_timestamp()),
  date_trunc('milliseconds', clock_timestamp())
from restore_groups t
cross join lateral jsonb_populate_record(null::groups, t.body) r
left join restore_signs s on s.id = r.id
where r.user_id = '{{SUB}}';

insert into group_months (user_id, group_id, month, price_minor)
select t.body ->> 'user_id', (t.body ->> 'id')::uuid, e.key, e.value::integer
from restore_groups t, jsonb_each_text(t.body -> 'months') e
where t.body ->> 'user_id' = '{{SUB}}';

insert into lessons (user_id, id, group_id, local_date, start_time, minutes,
  time_zone, status, moved_to, charged_month, still_paid, closed_at,
  earned_price_minor, earned_participants, earned_currency,
  called_off, free_for, free_written_off, created_at, updated_at)
select r.user_id, r.id, r.group_id, r.local_date, r.start_time, r.minutes,
  r.time_zone, r.status, r.moved_to, r.charged_month, r.still_paid,
  r.closed_at, r.earned_price_minor, r.earned_participants, r.earned_currency,
  r.called_off, r.free_for, coalesce(r.free_written_off, false),
  date_trunc('milliseconds', clock_timestamp()),
  date_trunc('milliseconds', clock_timestamp())
from restore_lessons t, jsonb_populate_record(null::lessons, t.body) r
where r.user_id = '{{SUB}}';

-- B5. The time zone, and open tabs load the planner again.
update planners
set time_zone = (select time_zone from restore_zone),
    updated_at = greatest(date_trunc('milliseconds', clock_timestamp()),
      updated_at + interval '1 millisecond'),
    revision = revision + 1,
    replaced_revision = replaced_revision + 1
where user_id = '{{SUB}}';

commit;
