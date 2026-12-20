create or replace function public.manage_conversation_member_by_phone(
  p_conversation_id uuid, p_phone text, p_action text
) returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  actor_role text;
  target_id uuid;
  target_role text;
begin
  if auth.uid() is null then raise exception 'ورود لازم است'; end if;
  select role into actor_role from public.conversation_members
    where conversation_id=p_conversation_id and user_id=auth.uid();
  if actor_role is null or actor_role not in ('owner','admin') then
    raise exception 'اجازه مدیریت این گروه را نداری';
  end if;
  select id into target_id from auth.users where phone=p_phone limit 1;
  if target_id is null then raise exception 'کاربری با این شماره پیدا نشد'; end if;
  select role into target_role from public.conversation_members
    where conversation_id=p_conversation_id and user_id=target_id;
  if p_action='add' then
    insert into public.conversation_members(conversation_id,user_id,role)
      values(p_conversation_id,target_id,'member')
      on conflict(conversation_id,user_id) do nothing;
    return 'added';
  elsif p_action='promote' then
    if actor_role<>'owner' then raise exception 'فقط سازنده گروه می‌تواند مدیر تعیین کند'; end if;
    update public.conversation_members set role='admin'
      where conversation_id=p_conversation_id and user_id=target_id and role='member';
    if not found then raise exception 'عضو قابل ارتقا نیست'; end if;
    return 'promoted';
  elsif p_action='demote' then
    if actor_role<>'owner' then raise exception 'فقط سازنده گروه می‌تواند مدیر را عزل کند'; end if;
    update public.conversation_members set role='member'
      where conversation_id=p_conversation_id and user_id=target_id and role='admin';
    if not found then raise exception 'مدیر موردنظر پیدا نشد'; end if;
    return 'demoted';
  elsif p_action='remove' then
    if target_role='owner' then raise exception 'سازنده گروه قابل حذف نیست'; end if;
    if actor_role='admin' and target_role<>'member' then raise exception 'مدیر نمی‌تواند مدیر دیگر را حذف کند'; end if;
    delete from public.conversation_members where conversation_id=p_conversation_id and user_id=target_id;
    if not found then raise exception 'عضو گروه پیدا نشد'; end if;
    return 'removed';
  end if;
  raise exception 'عملیات نامعتبر است';
end;
$$;
revoke all on function public.manage_conversation_member_by_phone(uuid,text,text) from public, anon;
grant execute on function public.manage_conversation_member_by_phone(uuid,text,text) to authenticated;

create or replace function public.manage_channel_member_by_phone(
  p_channel_id uuid, p_phone text, p_action text
) returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  actor_role text;
  target_id uuid;
  target_role text;
begin
  if auth.uid() is null then raise exception 'ورود لازم است'; end if;
  select role into actor_role from public.channel_members
    where channel_id=p_channel_id and user_id=auth.uid();
  if actor_role is null or actor_role not in ('owner','admin') then
    raise exception 'اجازه مدیریت این کانال را نداری';
  end if;
  select id into target_id from auth.users where phone=p_phone limit 1;
  if target_id is null then raise exception 'کاربری با این شماره پیدا نشد'; end if;
  select role into target_role from public.channel_members
    where channel_id=p_channel_id and user_id=target_id;
  if p_action='add' then
    insert into public.channel_members(channel_id,user_id,role)
      values(p_channel_id,target_id,'member')
      on conflict(channel_id,user_id) do nothing;
    return 'added';
  elsif p_action='promote' then
    if actor_role<>'owner' then raise exception 'فقط سازنده کانال می‌تواند مدیر تعیین کند'; end if;
    update public.channel_members set role='admin'
      where channel_id=p_channel_id and user_id=target_id and role='member';
    if not found then raise exception 'عضو قابل ارتقا نیست'; end if;
    return 'promoted';
  elsif p_action='demote' then
    if actor_role<>'owner' then raise exception 'فقط سازنده کانال می‌تواند مدیر را عزل کند'; end if;
    update public.channel_members set role='member'
      where channel_id=p_channel_id and user_id=target_id and role='admin';
    if not found then raise exception 'مدیر موردنظر پیدا نشد'; end if;
    return 'demoted';
  elsif p_action='remove' then
    if target_role='owner' then raise exception 'سازنده کانال قابل حذف نیست'; end if;
    if actor_role='admin' and target_role<>'member' then raise exception 'مدیر نمی‌تواند مدیر دیگر را حذف کند'; end if;
    delete from public.channel_members where channel_id=p_channel_id and user_id=target_id;
    if not found then raise exception 'عضو کانال پیدا نشد'; end if;
    return 'removed';
  end if;
  raise exception 'عملیات نامعتبر است';
end;
$$;
revoke all on function public.manage_channel_member_by_phone(uuid,text,text) from public, anon;
grant execute on function public.manage_channel_member_by_phone(uuid,text,text) to authenticated;
