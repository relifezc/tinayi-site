-- ============================================================
-- 部活の記憶 · v3b：收紧「改站点布局」的口子
-- 之前 apply_revision / apply_expired_revisions 对 anon、authenticated 都开了
-- execute，而 club_revisions 的插入策略没有 WITH CHECK——
-- 等于任何注册用户都能塞一条 revision 再自己 apply，把整站年份内容改掉。
-- 按「普通用户只有投稿新增权限」的要求，这里收回：
--   1) 两个 apply 函数只留给 service_role / postgres
--   2) club_revisions 的插入必须 owner_id = 自己且 status = 'pending'
--   3) 顺手确认投稿表：普通用户只能 insert，不能 update / delete
-- ============================================================

revoke execute on function public.apply_revision(bigint, boolean) from public, anon, authenticated;
revoke execute on function public.apply_expired_revisions() from public, anon, authenticated;
grant execute on function public.apply_revision(bigint, boolean) to service_role;
grant execute on function public.apply_expired_revisions() to service_role;

drop policy if exists p_rev_ins on public.club_revisions;
create policy p_rev_ins on public.club_revisions for insert to authenticated
  with check (owner_id = auth.uid()::text and status = 'pending');

-- 投稿：普通用户只加不改（更新 / 删除都交给站长或 definer 函数）
revoke update, delete on public.club_entries from anon, authenticated;

-- 帖子 / 回复：普通用户不能直接删别人的（自己的删除走 takedown 申请）
drop policy if exists p_post_del on public.club_posts;
create policy p_post_del on public.club_posts for delete to authenticated
  using (public.club_is_owner());

drop policy if exists p_reply_del on public.club_replies;
create policy p_reply_del on public.club_replies for delete to authenticated
  using (public.club_is_owner());
