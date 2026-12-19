-- Open ONE user's planner again after return-to-documents.sql (batch 8.6a;
-- design, "Going back", step 3). Run by a maintainer, on a Neon branch of
-- production first, then on production. api/return-runbook.test.ts runs this
-- file on PGlite (test condition C3).
--
-- WHEN: only after a release that moves again is deployed (the switch,
-- repaired). Until then the planner must stay locked: the new version still
-- running would move the old document again at the next page load.
--
-- It clears `locked` for a planner that went back (not moved, locked). The
-- next `open` of this user moves the old document again, as on the first day.
-- Check that it says "UPDATE 1"; "UPDATE 0" means the planner was not locked
-- by the return, and nothing changed.
--
--   {{SUB}}  the user's id: neon_auth."user".id, the token's sub

begin;

update planners
set locked = false,
    updated_at = date_trunc('milliseconds', clock_timestamp())
where user_id = '{{SUB}}' and moved_at is null and locked;

commit;
