-- Release-day count of batch 8.2 (limits for stored values).
--
-- Read only. It returns one row per kind of break with a count, and no value.
-- Every count must be 0 before the merge, except the last row, which batch 8.3
-- needs: a date that does not exist, such as 2026-02-30, is not a limit of
-- this batch, but a `date` column cannot hold it.
--
-- `api/limit-count.test.ts` runs this file on PGlite and checks it against the
-- app's own rules (`shared/limits.ts`).

with groups as (
  select d.user_id, g.value as grp
  from documents d,
       jsonb_array_elements(
         case when jsonb_typeof(d.body) = 'array' then d.body else '[]'::jsonb end
       ) as g(value)
  where d.key = 'data'
),
months as (
  select user_id, grp, m.value as row
  from groups,
       jsonb_each(
         case when jsonb_typeof(grp->'monthlyOverrides') = 'object'
              then grp->'monthlyOverrides' else '{}'::jsonb end
       ) as m(month, value)
),
prices as (
  select 'group price' as kind, grp->'price' as price from groups
  union all
  select 'month price', row->'price' from months
),
date_lists as (
  select row_number() over () as list, dates
  from (
    select grp->'dates' as dates from groups
    union all
    select row->'dates' from months
  ) as all_lists
),
dates as (
  select list, d.value as date
  from date_lists,
       jsonb_array_elements_text(
         case when jsonb_typeof(dates) = 'array' then dates else '[]'::jsonb end
       ) as d(value)
)
-- The join keeps a row for a kind that has no price at all, so that a missing
-- row can never be read as 0.
select k.kind, count(*) filter (where checked_prices.bad) as breaks
from (values ('group price'), ('month price')) as k(kind)
left join (
  select kind,
         case
           when price is null or jsonb_typeof(price) <> 'number' then true
           else (price)::numeric < 0
                or (price)::numeric > 1000000
                or (price)::numeric * 100 <> round((price)::numeric * 100)
         end as bad
  from prices
) as checked_prices using (kind)
group by k.kind

union all

select 'currency', count(*)
from groups
where grp ? 'currency'
  and (jsonb_typeof(grp->'currency') <> 'string'
       or (grp->>'currency') collate "C" !~ '^[A-Z]{3}$')

union all

select 'default currency', count(*)
from documents
where key = 'settings'
  and (jsonb_typeof(body->'defaultCurrency') is distinct from 'string'
       or (body->>'defaultCurrency') collate "C" !~ '^[A-Z]{3}$')

union all

select 'repeated date', coalesce(sum(extra), 0)
from (
  select count(*) - 1 as extra
  from dates
  group by list, date
  having count(*) > 1
) as repeats

union all

-- A separate row from the limits: the month's first day plus one month less one
-- day tells whether the day exists. `case` keeps the casts away from a text
-- that is not a date, which counts as one that does not exist.
select 'date that does not exist', count(*)
from (select distinct list, date from dates) as each_date
where case
  when date ~ '^[1-9]\d{3}-(0[1-9]|1[0-2])-\d{2}$'
  then substr(date, 9, 2)::int not between 1 and extract(
         day from make_date(substr(date, 1, 4)::int, substr(date, 6, 2)::int, 1)
                  + interval '1 month - 1 day')::int
  else true
end;
