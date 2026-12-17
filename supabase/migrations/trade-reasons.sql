-- Run once in Supabase > SQL Editor (safe to re-run). A trade can point to the Playbook models / logic it was taken on.
-- Ids of playbook_items, kept as a list (no foreign key: deleting a playbook item must not touch trades; the app ignores ids that no longer exist).
alter table public.trades add column if not exists reason_ids uuid[] not null default '{}';
