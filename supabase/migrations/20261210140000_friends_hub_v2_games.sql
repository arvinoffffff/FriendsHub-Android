-- Friends Hub v2: multiplayer quiz rooms
create table if not exists public.game_rooms (
  id uuid primary key default gen_random_uuid(),
  room_code text not null unique check (room_code ~ '^[0-9]{6}$'),
  host_id uuid not null references auth.users(id) on delete cascade,
  game_type text not null default 'quiz' check (game_type in ('quiz')),
  status text not null default 'waiting' check (status in ('waiting','playing','finished')),
  round integer not null default 0 check (round between 0 and 5),
  question jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create table if not exists public.game_players (
  room_id uuid not null references public.game_rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null,
  score integer not null default 0,
  answer_index integer,
  answered_round integer not null default -1,
  joined_at timestamptz not null default now(),
  primary key(room_id,user_id)
);
alter table public.game_rooms enable row level security;
alter table public.game_players enable row level security;
drop policy if exists "Authenticated can read game rooms" on public.game_rooms;
create policy "Authenticated can read game rooms" on public.game_rooms for select to authenticated using (true);
drop policy if exists "Users create rooms as host" on public.game_rooms;
create policy "Users create rooms as host" on public.game_rooms for insert to authenticated with check ((select auth.uid())=host_id);
drop policy if exists "Hosts update their rooms" on public.game_rooms;
create policy "Hosts update their rooms" on public.game_rooms for update to authenticated using ((select auth.uid())=host_id) with check ((select auth.uid())=host_id);
drop policy if exists "Authenticated can read game players" on public.game_players;
create policy "Authenticated can read game players" on public.game_players for select to authenticated using (true);
drop policy if exists "Users join as themselves" on public.game_players;
create policy "Users join as themselves" on public.game_players for insert to authenticated with check ((select auth.uid())=user_id);
grant select,insert,update on public.game_rooms to authenticated;
grant select,insert on public.game_players to authenticated;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to authenticated;

create or replace function private.fh_submit_game_answer_impl(p_room_id uuid,p_answer_index integer)
returns void
language plpgsql
security definer
set search_path=''
as $fn$
declare
  r public.game_rooms%rowtype;
  p public.game_players%rowtype;
  correct integer;
begin
  if auth.uid() is null then raise exception 'ورود لازم است'; end if;
  if p_answer_index not between 0 and 3 then raise exception 'پاسخ نامعتبر است'; end if;
  select * into r from public.game_rooms where id=p_room_id for update;
  if not found or r.status <> 'playing' then raise exception 'بازی فعال نیست'; end if;
  select * into p from public.game_players where room_id=p_room_id and user_id=auth.uid() for update;
  if not found then raise exception 'در این اتاق عضو نیستی'; end if;
  if p.answered_round=r.round then raise exception 'پاسخت قبلاً ثبت شده'; end if;
  correct := (r.question->>'c')::integer;
  update public.game_players
    set answer_index=p_answer_index,
        answered_round=r.round,
        score=score+case when p_answer_index=correct then 1 else 0 end
    where room_id=p_room_id and user_id=auth.uid();
end;
$fn$;
revoke all on function private.fh_submit_game_answer_impl(uuid,integer) from public;
grant execute on function private.fh_submit_game_answer_impl(uuid,integer) to authenticated;

create or replace function public.fh_submit_game_answer(p_room_id uuid,p_answer_index integer)
returns void
language sql
security invoker
set search_path=public
as $fn$
  select private.fh_submit_game_answer_impl(p_room_id,p_answer_index);
$fn$;
revoke all on function public.fh_submit_game_answer(uuid,integer) from public;
grant execute on function public.fh_submit_game_answer(uuid,integer) to authenticated;

do $fn$ begin
  if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='game_rooms') then
    alter publication supabase_realtime add table public.game_rooms;
  end if;
  if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='game_players') then
    alter publication supabase_realtime add table public.game_players;
  end if;
end $fn$;
