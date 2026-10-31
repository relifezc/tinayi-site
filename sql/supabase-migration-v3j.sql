-- v3j：合册分组标题可以「申请修改」，审核通过后生效
-- 任何登录用户都能提交，但不会立刻改页面——要站长在后台通过。
-- 表里只存「已通过」的覆盖值，页面读这张表；未通过的一律躺在 club_entries 里待审。

create table if not exists public.club_album_titles (
  era        text not null,
  grp        text not null,               -- 该届里第几组（从 0 开始的下标）
  title      text not null,
  updated_at timestamptz not null default now(),
  primary key (era, grp)
);

alter table public.club_album_titles enable row level security;

drop policy if exists album_titles_read on public.club_album_titles;
create policy album_titles_read on public.club_album_titles
  for select using (true);

-- 只让函数写，客户端不能直接改（否则绕过审核）
revoke all on public.club_album_titles from anon, authenticated;
grant select on public.club_album_titles to anon, authenticated;

-- 提交一条改标题申请
create or replace function public.club_album_title_submit(p_era text, p_grp text, p_title text)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  uid text;
  t   text;
  hit text;
  rid bigint;
begin
  uid := auth.uid()::text;
  if uid is null then
    raise exception '请先登录再改标题' using errcode = '42501';
  end if;

  t := btrim(coalesce(p_title, ''));
  if t = '' then
    raise exception '标题不能是空的';
  end if;
  if char_length(t) > 60 then
    raise exception '标题最多 60 个字';
  end if;

  hit := public.club_banned_hit(t);
  if hit is not null then
    raise exception '这条内容里有违规词「%」，发不出去。', hit;
  end if;

  insert into public.club_entries (kind, era, title, body, owner_id, status)
  values ('album-title', p_era, t, p_grp, uid, 'pending')
  returning id into rid;

  return jsonb_build_object('id', rid, 'status', 'pending', 'title', t);
end $$;

-- 审核通过时，把新标题写进覆盖表
create or replace function public.club_album_title_apply()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  if new.kind = 'album-title'
     and new.status = 'approved'
     and (old.status is distinct from 'approved') then
    insert into public.club_album_titles (era, grp, title)
    values (new.era, new.body, new.title)
    on conflict (era, grp) do update
      set title = excluded.title, updated_at = now();
  end if;
  return new;
end $$;

drop trigger if exists trg_album_title_apply on public.club_entries;
create trigger trg_album_title_apply
  after update on public.club_entries
  for each row execute function public.club_album_title_apply();
