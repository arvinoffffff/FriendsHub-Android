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


-- Each Friends Hub display name can belong to only one account.
create unique index if not exists profiles_display_name_unique_idx
on public.profiles (lower(btrim(display_name)));

-- A profile must use a name from the member directory and cannot rename itself.
create or replace function public.enforce_member_display_name()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.display_name is null or btrim(new.display_name) = '' then
    raise exception 'نام نمایشی نمی‌تواند خالی باشد.';
  end if;

  if not exists (
    select 1 from public.members m
    where m.name = btrim(new.display_name)
  ) then
    raise exception 'نام نمایشی باید دقیقاً با نام یکی از اعضای Friends Hub یکسان باشد.';
  end if;

  if tg_op = 'UPDATE' and new.display_name is distinct from old.display_name then
    raise exception 'نام نمایشی پس از ساخت حساب قابل تغییر نیست.';
  end if;

  new.display_name := btrim(new.display_name);
  return new;
end;
$$;

drop trigger if exists profiles_enforce_member_display_name on public.profiles;
create trigger profiles_enforce_member_display_name
before insert or update of display_name on public.profiles
for each row execute function public.enforce_member_display_name();
