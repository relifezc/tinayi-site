-- v3o：投稿可以删掉。
-- 发布人删自己的，站长（含审核员）删任何一条；其他人一律不行。
-- 走 SECURITY DEFINER 而不是放开 club_entries 的 DELETE 策略，
-- 是因为别的板块还走「申请删除 → 站长审核」那套流程，不想顺手把口子开大。

create or replace function public.club_entry_delete(p_id bigint)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  r    record;
  uid  text := auth.uid()::text;
  boss boolean;
begin
  if uid is null or uid = '' then
    raise exception '请先登录' using errcode = '42501';
  end if;

  select * into r from public.club_entries where id = p_id;
  if r.id is null then
    raise exception '这条内容已经不在了，刷新看看' using errcode = '22023';
  end if;

  boss := public.club_is_admin();
  if r.owner_id is distinct from uid and not boss then
    raise exception '只能删自己发的' using errcode = '42501';
  end if;

  delete from public.club_entries where id = p_id;

  return jsonb_build_object(
    'ok', true,
    'id', p_id,
    'by', case when boss and r.owner_id is distinct from uid then 'admin' else 'author' end
  );
end $function$;

revoke all on function public.club_entry_delete(bigint) from public;
grant execute on function public.club_entry_delete(bigint) to authenticated;
