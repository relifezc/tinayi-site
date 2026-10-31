-- v3e：用户编辑自己的投稿（09 游记 / 各类投稿通用）
-- 普通用户没有 club_entries 的 update 权限（只有管理员能审核改状态），
-- 所以这里开一个 security definer 函数：只能改自己的那一条，改完自动回到待审核。

create or replace function public.club_entry_edit(
  p_id bigint,
  p_title text,
  p_body text,
  p_images text[] default '{}'
) returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  r record;
  uid text := auth.uid()::text;
begin
  if uid is null or uid = '' then
    raise exception '请先登录' using errcode = '42501';
  end if;

  select * into r from public.club_entries where id = p_id;
  if r.id is null then
    raise exception '没有这条投稿' using errcode = '22023';
  end if;
  if r.owner_id is distinct from uid then
    raise exception '只能改自己的投稿' using errcode = '42501';
  end if;

  update public.club_entries
     set title = left(coalesce(btrim(p_title), ''), 60),
         body  = left(coalesce(p_body, ''), 20000),
         images = coalesce(p_images, '{}'),
         status = 'pending',
         reviewed_at = null,
         reviewed_by = null
   where id = p_id;

  return jsonb_build_object('ok', true, 'id', p_id, 'status', 'pending');
end $$;

revoke all on function public.club_entry_edit(bigint, text, text, text[]) from public, anon;
grant execute on function public.club_entry_edit(bigint, text, text, text[]) to authenticated;
