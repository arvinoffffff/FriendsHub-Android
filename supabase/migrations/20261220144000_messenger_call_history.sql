create table if not exists public.call_history (
  id uuid primary key default gen_random_uuid(),
  caller_id uuid not null references auth.users(id) on delete cascade,
  receiver_id uuid not null references auth.users(id) on delete cascade,
  mode text not null check (mode in ('audio','video')),
  status text not null default 'completed' check (status in ('completed','missed','rejected','cancelled')),
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  created_at timestamptz not null default now(),
  constraint call_history_distinct_users check (caller_id <> receiver_id)
);
alter table public.call_history enable row level security;
drop policy if exists "Users can read their call history" on public.call_history;
create policy "Users can read their call history" on public.call_history
  for select to authenticated
  using ((select auth.uid()) = caller_id or (select auth.uid()) = receiver_id);
drop policy if exists "Call participants can record call history" on public.call_history;
create policy "Call participants can record call history" on public.call_history
  for insert to authenticated
  with check ((select auth.uid()) = caller_id or (select auth.uid()) = receiver_id);
create index if not exists call_history_caller_created_idx on public.call_history(caller_id, created_at desc);
create index if not exists call_history_receiver_created_idx on public.call_history(receiver_id, created_at desc);
