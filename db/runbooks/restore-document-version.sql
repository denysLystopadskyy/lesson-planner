-- Restore ONE document of ONE user from ONE document_versions row.
-- Runbook C1, batch 6.5. Run by a maintainer, on a Neon branch first.
-- backend.md, "Built in batch 6.5", says when to use it and how.
--
-- Replace the three placeholders before running. Nothing else changes.
--   {{SUB}}        the user's id: neon_auth."user".id, the token's sub
--   {{KEY}}        data, settings or template
--   {{VERSION_ID}} document_versions.id of the body to put back
--
-- What it does, in one transaction:
--   1. keeps the document as it is now, as a new version, so the restore
--      can itself be undone;
--   2. puts the chosen version's body back into documents;
--   3. moves updated_at forward by at least one millisecond, so a browser
--      that still holds the old stamp meets a conflict on its next save
--      and she chooses. Without this, that browser would overwrite the
--      restore without a word.
-- A version id of another user, or of another key, matches no row: the
-- insert and the update both change nothing ("INSERT 0 0" and "UPDATE 0").
-- Read those counts: UPDATE 1 means it worked.
-- The version cap (50 per key) is applied by the next save, not here.

begin;

insert into document_versions (user_id, key, body, schema_version, updated_at)
select user_id, key, body, schema_version, updated_at
from documents
where user_id = '{{SUB}}' and key = '{{KEY}}'
  and exists (
    select 1 from document_versions
    where id = {{VERSION_ID}} and user_id = '{{SUB}}' and key = '{{KEY}}'
  );

update documents d
set body = v.body,
    schema_version = v.schema_version,
    updated_at = greatest(
      date_trunc('milliseconds', clock_timestamp()),
      d.updated_at + interval '1 millisecond')
from document_versions v
where v.id = {{VERSION_ID}}
  and v.user_id = d.user_id
  and v.key = d.key
  and d.user_id = '{{SUB}}'
  and d.key = '{{KEY}}';

commit;
