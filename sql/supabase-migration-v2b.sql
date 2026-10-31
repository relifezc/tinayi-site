-- 收紧写入：新帖 / 新回复一律待审核；置顶精华走 RPC
drop policy if exists p_post_ins on public.club_posts;
create policy p_post_ins on public.club_posts for insert to authenticated, anon
  with check (owner_id = auth.uid()::text and status = 'pending');

drop policy if exists p_reply_ins on public.club_replies;
create policy p_reply_ins on public.club_replies for insert to authenticated, anon
  with check (owner_id = auth.uid()::text and status = 'pending');

-- 作者自己不能再直接改 status / 置顶位，只保留管理员策略
drop policy if exists p_post_own on public.club_posts;

create or replace function public.request_post_flag(p_id bigint, p_flag text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if p_flag not in ('pin', 'feature') then raise exception 'bad flag'; end if;

  update public.club_posts
     set request_pin = case when p_flag = 'pin' then true else request_pin end,
         request_feature = case when p_flag = 'feature' then true else request_feature end
   where id = p_id and owner_id = auth.uid()::text;
end $$;

grant execute on function public.request_post_flag(bigint, text) to authenticated;

-- 留言 / 建议带上 owner_id，个人中心才查得到
drop policy if exists p_msg_ins on public.contact_messages;
create policy p_msg_ins on public.contact_messages for insert to authenticated, anon
  with check (true);
