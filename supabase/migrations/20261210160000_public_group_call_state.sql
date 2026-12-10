-- Friends Hub: shared active room for public group audio/video calls
create table if not exists public.public_call_state (
  id smallint primary key default 1 check (id = 1),
  room_name text not null,
  started_by uuid not null references auth.users(id) on delete cascade,
  started_at timestamptz not null default now()
);
alter table public.public_call_state enable row level security;
drop policy if exists "Members can read public call state" on public.public_call_state;
create policy "Members can read public call state"
  on public.public_call_state for select to authenticated using (true);
drop policy if exists "Members can create public call state" on public.public_call_state;
create policy "Members can create public call state"
  on public.public_call_state for insert to authenticated
  with check ((select auth.uid()) = started_by);
drop policy if exists "Host or expired call can be renewed" on public.public_call_state;
create policy "Host or expired call can be renewed"
  on public.public_call_state for update to authenticated
  using ((select auth.uid()) = started_by or started_at < now() - interval '4 hours')
  with check ((select auth.uid()) = started_by);
drop policy if exists "Host can end public call state" on public.public_call_state;
create policy "Host can end public call state"
  on public.public_call_state for delete to authenticated
  using ((select auth.uid()) = started_by);
grant select, insert, update, delete on public.public_call_state to authenticated;
