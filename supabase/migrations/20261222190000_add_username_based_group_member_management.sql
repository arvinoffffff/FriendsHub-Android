create or replace function public.manage_conversation_member_by_user(
  p_conversation_id uuid,
  p_user_id uuid,
  p_action text
) returns text
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_actor uuid := auth.uid();
  v_actor_role text;
  v_target_role text;
begin
  if v_actor is null then raise exception 'ابتدا وارد حساب شو.'; end if;
  if p_user_id is null or p_action not in ('add','remove','promote','demote') then
    raise exception 'درخواست معتبر نیست.';
  end if;
  select role into v_actor_role from public.conversation_members
    where conversation_id=p_conversation_id and user_id=v_actor;
  if v_actor_role not in ('owner','admin') then
    raise exception 'اجازه مدیریت اعضای این گروه را نداری.';
  end if;
  if not exists (select 1 from public.conversations where id=p_conversation_id and kind='group') then
    raise exception 'گروه پیدا نشد.';
  end if;
  if not exists (select 1 from public.profiles where id=p_user_id) then
    raise exception 'کاربر پیدا نشد.';
  end if;
  select role into v_target_role from public.conversation_members
    where conversation_id=p_conversation_id and user_id=p_user_id;
  if p_action='add' then
    insert into public.conversation_members(conversation_id,user_id,role)
      values(p_conversation_id,p_user_id,'member')
      on conflict (conversation_id,user_id) do nothing;
    return 'added';
  elsif p_action='promote' then
    if v_actor_role <> 'owner' then raise exception 'فقط سازنده گروه می‌تواند مدیر تعیین کند.'; end if;
    update public.conversation_members set role='admin'
      where conversation_id=p_conversation_id and user_id=p_user_id and role='member';
    if not found then raise exception 'این عضو قابل ارتقا نیست.'; end if;
    return 'promoted';
  elsif p_action='demote' then
    if v_actor_role <> 'owner' then raise exception 'فقط سازنده گروه می‌تواند مدیر را عزل کند.'; end if;
    update public.conversation_members set role='member'
      where conversation_id=p_conversation_id and user_id=p_user_id and role='admin';
    if not found then raise exception 'مدیر موردنظر پیدا نشد.'; end if;
    return 'demoted';
  elsif p_action='remove' then
    if v_target_role='owner' then raise exception 'سازنده گروه قابل حذف نیست.'; end if;
    if v_actor_role='admin' and v_target_role<>'member' then
      raise exception 'مدیر نمی‌تواند مدیر دیگر را حذف کند.';
    end if;
    delete from public.conversation_members
      where conversation_id=p_conversation_id and user_id=p_user_id;
    if not found then raise exception 'عضو گروه پیدا نشد.'; end if;
    return 'removed';
  end if;
  raise exception 'عملیات نامعتبر است.';
end;
$$;
revoke all on function public.manage_conversation_member_by_user(uuid,uuid,text) from public, anon;
grant execute on function public.manage_conversation_member_by_user(uuid,uuid,text) to authenticated;
