alter table public.profiles
  add column if not exists last_seen_at timestamptz;

create index if not exists profiles_username_lower_idx
  on public.profiles (lower(username))
  where username is not null and username <> '';
