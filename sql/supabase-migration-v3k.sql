-- v3k：站长可在后台给账号授予 / 撤销「审核员」权限
-- 另外修掉后台账号列表的重复行：club_presence 是按 visitor_id 存的，
-- 同一个人换浏览器或设备就会多一行，admin_accounts 直接 join 就会把一个人显示成好几行。

-- 1) 授予 / 撤销
create or replace function public.club_admin_set(p_uid text, p_role text)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  me          text := auth.uid()::text;
  target_role text;
begin
  if not exists (select 1 from public.club_admins where owner_id = me and role = 'owner') then
    raise exception '只有站长能改权限' using errcode = '42501';
  end if;

  if p_uid is null or btrim(p_uid) = '' then
    raise exception '缺少账号';
  end if;

  if p_uid = me then
    raise exception '不能改自己的权限';
  end if;

  select role into target_role from public.club_admins where owner_id = p_uid limit 1;
  if target_role = 'owner' then
    raise exception '不能改站长的权限';
  end if;

  if p_role = 'none' then
    delete from public.club_admins where owner_id = p_uid;
    return jsonb_build_object('ok', true, 'role', null);
  elsif p_role = 'reviewer' then
    delete from public.club_admins where owner_id = p_uid;   -- 顺手清掉可能的历史重复行
    insert into public.club_admins (owner_id, role) values (p_uid, 'reviewer');
    return jsonb_build_object('ok', true, 'role', 'reviewer');
  else
    raise exception '未知角色：%', p_role;
  end if;
end $$;

revoke all on function public.club_admin_set(text, text) from public;
grant execute on function public.club_admin_set(text, text) to authenticated;

-- 2) 账号列表：在线时间按人聚合，一个人只出一行
create or replace function public.admin_accounts()
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  me text := auth.uid()::text;
begin
  if me is null then
    raise exception '请先登录' using errcode = '42501';
  end if;

  if not exists (select 1 from public.club_admins where owner_id = me and role = 'owner') then
    raise exception '只有站长能看后台账号信息' using errcode = '42501';
  end if;

  return jsonb_build_object(
    'ok', true,
    'generatedAt', now(),
    'users', coalesce((
      select jsonb_agg(row_data order by sort_at desc)
      from (
        select u.created_at as sort_at,
          jsonb_build_object(
            'id', u.id::text,
            'email', u.email,
            'phone', u.phone,
            'createdAt', u.created_at,
            'lastSignInAt', u.last_sign_in_at,
            'emailConfirmed', (u.email_confirmed_at is not null),
            'provider', u.raw_app_meta_data ->> 'provider',
            'providers', coalesce(u.raw_app_meta_data -> 'providers', '[]'::jsonb),
            'nickname', p.nickname,
            'roleName', p.role_name,
            'yearJoined', p.year_joined,
            'bio', p.bio,
            'contact', p.contact_info,
            'avatarPath', p.avatar_path,
            'profileAt', p.created_at,
            'deletionRequestedAt', p.deletion_requested_at,
            'adminRole', a.role,
            'lastSeenAt', pr.last_seen,
            'posts', (select count(*) from public.club_posts x where x.owner_id = u.id::text),
            'replies', (select count(*) from public.club_replies x where x.owner_id = u.id::text),
            'entries', (select count(*) from public.club_entries x where x.owner_id = u.id::text)
          ) as row_data
        from auth.users u
        left join public.club_profiles p on p.owner_id = u.id::text
        left join public.club_admins a on a.owner_id = u.id::text
        left join (
          select owner_id, max(last_seen) as last_seen
            from public.club_presence
           where owner_id is not null
           group by owner_id
        ) pr on pr.owner_id = u.id::text
      ) t
    ), '[]'::jsonb)
  );
end $function$;
