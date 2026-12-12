-- Run once in Supabase: SQL Editor -> paste -> Run. Safe to re-run.
-- Every table is private per user (RLS: user_id = auth.uid()). The app only ever uses the anon key; never put the service_role key in the browser.

create table if not exists public.albums (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name       text not null check (char_length(name) between 1 and 40),
  icon       text not null default 'coin',
  pos        int  not null default 0,
  currency   text not null default 'usd' check (currency in ('usd', 'cent', 'idr')),
  start_balance numeric not null default 0,
  created_at timestamptz not null default now()
);

-- existing project: these two lines add the new album columns (safe to re-run)
alter table public.albums add column if not exists currency text not null default 'usd' check (currency in ('usd', 'cent', 'idr'));
alter table public.albums add column if not exists start_balance numeric not null default 0;

create table if not exists public.trades (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  album_id    uuid not null references public.albums(id) on delete cascade,   -- deleting an album deletes its trades (same as the app)
  sym         text not null,
  dir         text not null check (dir in ('long', 'short')),
  result      text check (result in ('profit', 'loss', 'be')),
  ts          timestamptz not null,
  rr          numeric,
  entry_price numeric,
  exit_price  numeric,
  session     text,
  why         text not null default '',
  pnl         numeric,                                                         -- signed amount in the album's currency (trade form P&L field)
  imgs        jsonb not null default '[]',                                     -- [{path, tf}] paths in Storage bucket "media"
  created_at  timestamptz not null default now()
);

create table if not exists public.playbook_items (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  type       text not null check (type in ('model', 'logic', 'note')),
  name       text not null,
  body       text not null default '',
  pos        int  not null default 0,
  imgs       jsonb not null default '[]',
  created_at timestamptz not null default now()
);

create index if not exists albums_user_pos        on public.albums (user_id, pos);
create index if not exists trades_user_created    on public.trades (user_id, created_at desc);
create index if not exists trades_album           on public.trades (album_id);
create index if not exists playbook_user_pos      on public.playbook_items (user_id, pos);

-- Explicit grants, so this file works whatever the project's "Grant API access to new tables automatically" setting is.
-- Only signed-in users get access (the anon role gets nothing); RLS below limits them to their own rows.
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.albums, public.trades, public.playbook_items to authenticated;

alter table public.albums         enable row level security;
alter table public.trades         enable row level security;
alter table public.playbook_items enable row level security;

drop policy if exists "own rows" on public.albums;
create policy "own rows" on public.albums for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "own rows" on public.playbook_items;
create policy "own rows" on public.playbook_items for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- a trade can only point to an album of the same user
drop policy if exists "own rows" on public.trades;
create policy "own rows" on public.trades for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (select 1 from public.albums a where a.id = album_id and a.user_id = auth.uid()));

-- images: private bucket, first folder of the path = the user id
insert into storage.buckets (id, name, public, file_size_limit)
values ('media', 'media', false, 8388608)
on conflict (id) do update set public = false, file_size_limit = 8388608;

drop policy if exists "own files" on storage.objects;
create policy "own files" on storage.objects for all to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);

-- ---- Dreams & goals (same as supabase/migrations/dreams.sql; for a project that already ran the older schema, run that file) ----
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

-- trade -> Playbook models / logic (see migrations/trade-reasons.sql)
alter table public.trades add column if not exists reason_ids uuid[] not null default '{}';
