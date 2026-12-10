-- Friends Hub: persistent member directory
create table if not exists public.members (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  role text not null default 'عضو گروه',
  bio text not null default '',
  avatar_url text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.members enable row level security;
drop policy if exists "Members are visible to everyone" on public.members;
create policy "Members are visible to everyone" on public.members for select using (true);
drop policy if exists "Only group owner can add members" on public.members;
create policy "Only group owner can add members" on public.members for insert to authenticated
with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.display_name = 'آروین'));
drop policy if exists "Only group owner can delete members" on public.members;
create policy "Only group owner can delete members" on public.members for delete to authenticated
using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.display_name = 'آروین'));
grant select on public.members to anon, authenticated;
grant insert, delete on public.members to authenticated;
