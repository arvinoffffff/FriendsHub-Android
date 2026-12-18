-- Allow each signed-in member to change only their own profile photo.
drop policy if exists "Members update their own avatar" on public.members;
create policy "Members update their own avatar"
on public.members for update to authenticated
using (
  exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.display_name = members.name
  )
)
with check (
  exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.display_name = members.name
  )
);
grant update (avatar_url) on public.members to authenticated;
