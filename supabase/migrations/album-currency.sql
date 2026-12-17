-- Run once in Supabase > SQL Editor (safe to re-run).
-- Adds the album currency + starting balance used by Equity / Calendar / Overview.
alter table public.albums add column if not exists currency text not null default 'usd' check (currency in ('usd', 'cent', 'idr'));
alter table public.albums add column if not exists start_balance numeric not null default 0;
