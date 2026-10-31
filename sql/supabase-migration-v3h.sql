-- 给投稿追加图片：作者本人可以加（加完回 pending）；站长可以在任意板块给任意投稿加（状态不变）
create or replace function public.club_entry_add_images(p_id bigint, p_images text[] default '{}')
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  r public.club_entries;
  uid text := auth.uid()::text;
  imgs text[];
  boss boolean;
  n int;
begin
  if auth.uid() is null then
    raise exception '请先登录' using errcode = '42501';
  end if;

  select * into r from public.club_entries where id = p_id;
  if r.id is null then
    raise exception '没有这条投稿' using errcode = '22023';
  end if;

  boss := public.club_is_owner();
  if not boss and r.owner_id is distinct from uid then
    raise exception '只能给自己的投稿加图' using errcode = '42501';
  end if;

  imgs := coalesce(r.images, '{}'::text[]) || coalesce(p_images, '{}'::text[]);
  if array_length(imgs, 1) > 40 then
    imgs := imgs[1:40];
  end if;
  n := coalesce(array_length(imgs, 1), 0);

  update public.club_entries
     set images = imgs,
         status = case when boss then status else 'pending' end,
         reviewed_at = case when boss then reviewed_at else null end,
         reviewed_by = case when boss then reviewed_by else null end
   where id = p_id;

  return jsonb_build_object(
    'id', p_id,
    'count', n,
    'status', (select status from public.club_entries where id = p_id)
  );
end $$;

revoke all on function public.club_entry_add_images(bigint, text[]) from public, anon;
grant execute on function public.club_entry_add_images(bigint, text[]) to authenticated;
