-- Friends Hub: persistent member directory
create table if not exists public.members (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  role text not null default 'عضو گروه',
  bio text not null default '',
  seed text,
  avatar_url text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.members add column if not exists seed text;
alter table public.members add column if not exists created_by uuid references auth.users(id) on delete set null;
alter table public.members enable row level security;
drop policy if exists "Members are visible to everyone" on public.members;
create policy "Members are visible to everyone" on public.members for select using (true);
drop policy if exists "Only group owner can add members" on public.members;
create policy "Only group owner can add members" on public.members
for insert to authenticated
with check (auth.uid() = 'c0e7c4ab-d22f-4c91-a5cc-d9b9b0744882'::uuid);
drop policy if exists "Only group owner can delete members" on public.members;
create policy "Only group owner can delete members" on public.members
for delete to authenticated
using (auth.uid() = 'c0e7c4ab-d22f-4c91-a5cc-d9b9b0744882'::uuid);
grant select on public.members to anon, authenticated;
grant insert, delete on public.members to authenticated;
