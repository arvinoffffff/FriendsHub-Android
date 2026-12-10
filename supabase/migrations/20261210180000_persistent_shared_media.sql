create table if not exists public.gallery_media (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  file_path text not null unique,
  public_url text not null,
  media_type text not null check (media_type in ('image','video','audio')),
  mime_type text not null,
  size_bytes bigint not null check (size_bytes > 0),
  uploaded_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now()
);

alter table public.gallery_media enable row level security;
grant select on public.gallery_media to anon, authenticated;
grant insert on public.gallery_media to authenticated;

drop policy if exists "Shared media is visible to everyone" on public.gallery_media;
create policy "Shared media is visible to everyone"
on public.gallery_media for select to anon, authenticated
using (true);

drop policy if exists "Signed-in members can add shared media" on public.gallery_media;
create policy "Signed-in members can add shared media"
on public.gallery_media for insert to authenticated
with check (auth.uid() = uploaded_by);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'friends-hub-media',
  'friends-hub-media',
  true,
  104857600,
  array[
    'image/jpeg','image/png','image/webp','image/gif',
    'video/mp4','video/webm','video/quicktime',
    'audio/mpeg','audio/mp4','audio/aac','audio/ogg','audio/wav','audio/x-wav','audio/flac'
  ]
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Members upload their own shared media" on storage.objects;
create policy "Members upload their own shared media"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'friends-hub-media'
  and (storage.foldername(name))[1] = (select auth.uid()::text)
);
