-- Run this once in Supabase > SQL Editor
create table parties (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  phone text,
  created_at timestamptz not null default now()
);
create table entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  party_id uuid not null references parties(id) on delete cascade,
  kind text not null check (kind in ('purchase','payment')),
  item text,
  amount numeric(12,2) not null check (amount > 0),
  entry_date date not null default current_date,
  created_at timestamptz not null default now()
);
create index on entries(party_id);
alter table parties enable row level security;
alter table entries enable row level security;
create policy "own parties" on parties for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own entries" on entries for all using (user_id = auth.uid()) with check (user_id = auth.uid());
