-- v3p：删帖改成「软删除」，删掉的东西能在「申请进度」里恢复。
-- ---------------------------------------------------------------------------
-- 思路：不再 physical delete，而是把 status 打成 'deleted' 并把删之前的状态
-- 记到 status_before 里。
--   · 站内所有列表查的都是 status='approved' / 'pending'，
--     所以一打 'deleted' 就自然从各处消失，前端查询一句都不用改；
--   · RLS 的 p_entries_read 只放行 approved / 本人 / 管理员，
--     所以别人看不到被删的，本人和管理员看得到，恢复才有据可依。
-- 恢复规则：
--   · 自己删的      → 回到删除前的状态（原本 approved 就还是 approved）
--   · 被管理员删的  → 回到 pending，重新排一次审核（不给绕过管理的口子）

alter table public.club_entries
  add column if not exists deleted_at    timestamptz,
  add column if not exists deleted_by    text,
  add column if not exists status_before text;

comment on column public.club_entries.deleted_at    is '软删除时间；非空即在回收站里';
comment on column public.club_entries.deleted_by    is '谁删的（uid），用来区分「自己删的」和「管理员删的」';
comment on column public.club_entries.status_before is '删除前的 status，恢复时按它还原';

-- 查回收站要按时间倒序翻，加个部分索引
create index if not exists club_entries_deleted_idx
  on public.club_entries (deleted_at desc)
  where deleted_at is not null;

-- ---------------------------------------------------------------- 删除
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
  if r.status = 'deleted' then
    -- 重复点，当成功处理，免得前端报错
    return jsonb_build_object('ok', true, 'id', p_id, 'already', true);
  end if;

  boss := public.club_is_admin();
  if r.owner_id is distinct from uid and not boss then
    raise exception '只能删自己发的' using errcode = '42501';
  end if;

  update public.club_entries
     set status_before = r.status,
         status        = 'deleted',
         deleted_at    = now(),
         deleted_by    = uid
   where id = p_id;

  return jsonb_build_object(
    'ok', true,
    'id', p_id,
    'by', case when boss and r.owner_id is distinct from uid then 'admin' else 'author' end,
    'restorable', true
  );
end $function$;

-- ---------------------------------------------------------------- 恢复
create or replace function public.club_entry_restore(p_id bigint)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  r       record;
  uid     text := auth.uid()::text;
  boss    boolean;
  mine    boolean;
  back    text;
begin
  if uid is null or uid = '' then
    raise exception '请先登录' using errcode = '42501';
  end if;

  select * into r from public.club_entries where id = p_id;
  if r.id is null then
    raise exception '这条内容已经不在了，刷新看看' using errcode = '22023';
  end if;
  if r.status is distinct from 'deleted' then
    raise exception '这条现在没被删，不用恢复' using errcode = '22023';
  end if;

  boss := public.club_is_admin();
  if r.owner_id is distinct from uid and not boss then
    raise exception '只能恢复自己发的' using errcode = '42501';
  end if;

  mine := (r.deleted_by is not distinct from r.owner_id);
  -- 自己删的：原样放回；管理员删的：退回待审，重新过一遍
  back := case
            when mine then coalesce(nullif(r.status_before, 'deleted'), 'approved')
            else 'pending'
          end;

  update public.club_entries
     set status        = back,
         status_before = null,
         deleted_at    = null,
         deleted_by    = null,
         reviewed_at   = case when back = 'pending' then null else reviewed_at end,
         reviewed_by   = case when back = 'pending' then null else reviewed_by end
   where id = p_id;

  return jsonb_build_object(
    'ok', true,
    'id', p_id,
    'status', back,
    're_review', (not mine)
  );
end $function$;

revoke all on function public.club_entry_delete(bigint)  from public;
revoke all on function public.club_entry_restore(bigint) from public;
grant execute on function public.club_entry_delete(bigint)  to authenticated;
grant execute on function public.club_entry_restore(bigint) to authenticated;
