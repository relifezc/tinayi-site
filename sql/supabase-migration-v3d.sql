-- v3d：修正 v3b 收紧过头的地方
-- v3b 把 club_entries 的 update/delete 从 authenticated 收回，导致管理员
-- 在后台点「通过」时 update 会被表权限直接挡掉（RLS 还没轮到）。
-- 正确做法：把 update 还回去，靠 RLS 限定只有管理员能改；
-- 删除仍然只给站长，普通用户只能提交删除申请（走 security definer 的审核函数）。

grant update on public.club_entries to authenticated;
grant delete on public.club_entries to authenticated;

drop policy if exists p_entries_admin on public.club_entries;

-- 审核（通过 / 驳回）：管理员 + 站长
drop policy if exists p_entries_upd on public.club_entries;
create policy p_entries_upd on public.club_entries for update to authenticated
  using (public.club_is_admin())
  with check (public.club_is_admin());

-- 直接删除：只有站长。普通用户改不动、删不掉，只能提交申请。
drop policy if exists p_entries_del on public.club_entries;
create policy p_entries_del on public.club_entries for delete to authenticated
  using (public.club_is_owner());

-- 复核：这几张表不能再有 TRUNCATE 之类的旁路权限
do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname='public' and tablename like 'club_%'
  loop
    execute format('revoke truncate, references, trigger, maintain on public.%I from anon, authenticated', t);
  end loop;
end $$;

select c.relname, c.relacl::text
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
 where n.nspname='public' and c.relname = 'club_entries';
