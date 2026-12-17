-- Run once in Supabase > SQL Editor (safe to re-run). Adds Dreams & goals and "Allocate to" on trades.
create table if not exists public.dreams (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name       text not null check (char_length(name) between 1 and 60),
  target     numeric not null default 0 check (target >= 0),                  -- price, in `currency`
  currency   text not null default 'usd' check (currency in ('usd', 'cent', 'idr')),
  pos        int  not null default 0,
  imgs       jsonb not null default '[]',                                     -- [{path}] paths in Storage bucket "media"
  created_at timestamptz not null default now()
);
create index if not exists dreams_user_pos on public.dreams (user_id, pos);

-- profit of a trade can be allocated to one dream; deleting the dream just clears the link
alter table public.trades add column if not exists dream_id uuid references public.dreams(id) on delete set null;

grant select, insert, update, delete on public.dreams to authenticated;
alter table public.dreams enable row level security;
drop policy if exists "own rows" on public.dreams;
create policy "own rows" on public.dreams for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- a trade can only point to an album and a dream of the same user
drop policy if exists "own rows" on public.trades;
create policy "own rows" on public.trades for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid()
    and exists (select 1 from public.albums a where a.id = album_id and a.user_id = auth.uid())
    and (dream_id is null or exists (select 1 from public.dreams d where d.id = dream_id and d.user_id = auth.uid())));
