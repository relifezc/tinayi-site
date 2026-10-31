-- 违规内容自动拦截：黄赌毒关键词，投稿与讨论板都一样
create or replace function public.club_banned_hit(txt text) returns text
language plpgsql immutable as $$
declare
  w text;
  body text := coalesce(txt, '');
begin
  if body = '' then return null; end if;
  foreach w in array array[
    '约炮','一夜情','色情','黄片','黄图','成人视频','裸聊','露点','性交易','嫖娼','卖淫','招嫖','外围女','援交',
    '赌博','博彩','网赌','赌场','六合彩','时时彩','百家乐','下注网站','棋牌套现',
    '冰毒','大麻','摇头丸','海洛因','可卡因','吸毒','贩毒','制毒','麻古','氯胺酮'
  ] loop
    if position(w in body) > 0 then return w; end if;
  end loop;
  return null;
end $$;

-- 投稿：命中就整条拒绝，作者能直接看到提示
create or replace function public.club_entries_banword() returns trigger
language plpgsql as $$
declare hit text;
begin
  hit := public.club_banned_hit(coalesce(new.title, '') || ' ' || coalesce(new.body, ''));
  if hit is not null then
    raise exception '这条内容里有违规词「%」，按站规不能发布。', hit using errcode = 'P0001';
  end if;
  return new;
end $$;

drop trigger if exists trg_entries_banword on public.club_entries;
create trigger trg_entries_banword before insert or update on public.club_entries
for each row execute function public.club_entries_banword();

-- 讨论板帖子 / 回复：同样拦
create or replace function public.club_posts_banword() returns trigger
language plpgsql as $$
declare hit text;
begin
  hit := public.club_banned_hit(coalesce(new.body, ''));
  if hit is not null then
    raise exception '这条内容里有违规词「%」，发不出去。', hit using errcode = 'P0001';
  end if;
  return new;
end $$;

drop trigger if exists trg_posts_banword on public.club_posts;
create trigger trg_posts_banword before insert or update on public.club_posts
for each row execute function public.club_posts_banword();

drop trigger if exists trg_replies_banword on public.club_replies;
create trigger trg_replies_banword before insert or update on public.club_replies
for each row execute function public.club_posts_banword();
