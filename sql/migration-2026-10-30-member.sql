-- =========================================================
-- 部活の記憶 · 增量迁移脚本
-- 2026-10-30
--
-- 作用：为「个人中心 / 讨论版 / 在线统计」补上数据库结构。
-- 执行位置：WorkBuddy 应用预览 → 标题旁「云服务」→ 数据库，
--           或「设置 > 数据管理 > 应用」→ 云服务 → 数据库 → SQL。
--
-- 执行前请先备份这三张表（导出 CSV）：
--   contact_messages / club_revisions / club_profiles
--
-- 脚本可重复执行（全部 if not exists / drop policy if exists）。
-- =========================================================


-- ---------------------------------------------------------
-- 1. 归属字段：让「我的发言」查得到
--    default auth.uid() 之后，前端不用改一行代码，
--    新插入的记录会自动带上提交人。
-- ---------------------------------------------------------
alter table contact_messages add column if not exists owner_id uuid;
alter table contact_messages alter column owner_id set default auth.uid();

alter table club_revisions add column if not exists owner_id uuid;
alter table club_revisions alter column owner_id set default auth.uid();

create index if not exists idx_contact_messages_owner on contact_messages (owner_id, created_at desc);
create index if not exists idx_club_revisions_owner  on club_revisions  (owner_id, created_at desc);


-- ---------------------------------------------------------
-- 2. 个人资料扩展：把「简历」需要的字段补上
-- ---------------------------------------------------------
alter table club_profiles add column if not exists bio          text;         -- 自我介绍 / 简历正文
alter table club_profiles add column if not exists role_name    text;         -- 社内身份，如「2019 届 · 宣传部」
alter table club_profiles add column if not exists year_joined  int;          -- 加入年份
alter table club_profiles add column if not exists contact_info text;         -- 微信 / QQ，仅社内可见
alter table club_profiles add column if not exists updated_at   timestamptz default now();


-- ---------------------------------------------------------
-- 3. 讨论版：帖子 + 回复
-- ---------------------------------------------------------
create table if not exists club_posts (
  id            bigserial primary key,
  owner_id      uuid        not null default auth.uid(),
  author_name   text        not null default '匿名',
  title         text        not null,
  body          text        not null,
  reply_count   int         not null default 0,
  last_reply_at timestamptz not null default now(),
  created_at    timestamptz not null default now()
);

create table if not exists club_replies (
  id          bigserial primary key,
  post_id     bigint      not null references club_posts(id) on delete cascade,
  owner_id    uuid        not null default auth.uid(),
  author_name text        not null default '匿名',
  body        text        not null,
  created_at  timestamptz not null default now()
);

create index if not exists idx_club_posts_created   on club_posts (created_at desc);
create index if not exists idx_club_replies_post    on club_replies (post_id, created_at asc);


-- ---------------------------------------------------------
-- 4. 在线统计：心跳表
--    每个访客一行，前端每 25 秒打一次点；
--    2 分钟内有过心跳的算在线。
-- ---------------------------------------------------------
create table if not exists club_presence (
  visitor_id text        primary key,
  owner_id   uuid,
  last_seen  timestamptz not null default now()
);

create index if not exists idx_club_presence_seen on club_presence (last_seen desc);


-- ---------------------------------------------------------
-- 5. 行级安全策略
-- ---------------------------------------------------------
alter table club_posts    enable row level security;
alter table club_replies  enable row level security;
alter table club_presence enable row level security;

-- 帖子：所有人可读，登录后可发，只能改删自己的
drop policy if exists club_posts_read   on club_posts;
drop policy if exists club_posts_insert on club_posts;
drop policy if exists club_posts_update on club_posts;
drop policy if exists club_posts_delete on club_posts;

create policy club_posts_read   on club_posts for select using (true);
create policy club_posts_insert on club_posts for insert with check (auth.uid() = owner_id);
create policy club_posts_update on club_posts for update using (auth.uid() = owner_id);
create policy club_posts_delete on club_posts for delete using (auth.uid() = owner_id);

-- 回复：同上
drop policy if exists club_replies_read   on club_replies;
drop policy if exists club_replies_insert on club_replies;
drop policy if exists club_replies_delete on club_replies;

create policy club_replies_read   on club_replies for select using (true);
create policy club_replies_insert on club_replies for insert with check (auth.uid() = owner_id);
create policy club_replies_delete on club_replies for delete using (auth.uid() = owner_id);

-- 心跳：匿名的也要能打点，所以放开
drop policy if exists club_presence_all on club_presence;
create policy club_presence_all on club_presence for all using (true) with check (true);

-- 自己的留言 / 自己的提交：只读自己的
drop policy if exists contact_messages_read_own on contact_messages;
create policy contact_messages_read_own on contact_messages
  for select using (owner_id = auth.uid());

drop policy if exists club_revisions_read_own on club_revisions;
create policy club_revisions_read_own on club_revisions
  for select using (owner_id = auth.uid());

-- 自己的资料：读写自己的
drop policy if exists club_profiles_read_own on club_profiles;
create policy club_profiles_read_own on club_profiles
  for select using (owner_id = auth.uid());

drop policy if exists club_profiles_write_own on club_profiles;
create policy club_profiles_write_own on club_profiles
  for update using (owner_id = auth.uid()) with check (owner_id = auth.uid());

drop policy if exists club_profiles_insert_own on club_profiles;
create policy club_profiles_insert_own on club_profiles
  for insert with check (owner_id = auth.uid());


-- ---------------------------------------------------------
-- 6. 在线心跳函数
-- ---------------------------------------------------------
create or replace function club_touch_presence(p_visitor text)
returns void
language plpgsql
security definer
as $$
begin
  if p_visitor is null or length(p_visitor) < 8 then
    return;
  end if;

  insert into club_presence (visitor_id, owner_id, last_seen)
  values (p_visitor, auth.uid(), now())
  on conflict (visitor_id) do update
    set last_seen = now(),
        owner_id  = coalesce(auth.uid(), club_presence.owner_id);
end;
$$;


-- ---------------------------------------------------------
-- 7. 统计函数：注册人数 / 在线人数 / 帖子数
--    以 security definer 跑，才能读到 auth.users
-- ---------------------------------------------------------
create or replace function club_stats()
returns jsonb
language sql
security definer
as $$
  select jsonb_build_object(
    'registered', (select count(*) from auth.users),
    'members',    (select count(*) from club_profiles),
    'online',     (select count(*) from club_presence where last_seen > now() - interval '2 minutes'),
    'posts',      (select count(*) from club_posts)
  );
$$;

grant execute on function club_touch_presence(text) to anon, authenticated;
grant execute on function club_stats()               to anon, authenticated;


-- ---------------------------------------------------------
-- 8. 回复数自动维护：回复后同步 club_posts 的冗余计数
-- ---------------------------------------------------------
create or replace function club_reply_touch()
returns trigger
language plpgsql
security definer
as $$
begin
  update club_posts
     set reply_count   = (select count(*) from club_replies where post_id = new.post_id),
         last_reply_at = now()
   where id = new.post_id;
  return new;
end;
$$;

drop trigger if exists trg_club_reply_touch on club_replies;
create trigger trg_club_reply_touch
  after insert on club_replies
  for each row execute function club_reply_touch();


-- ---------------------------------------------------------
-- 9. 清理长时间无心跳的记录（可选，手动跑即可）
-- ---------------------------------------------------------
-- delete from club_presence where last_seen < now() - interval '7 days';


-- =========================================================
-- 备注
-- 1) 如果你的库没有 auth.users 这张表（不是 Supabase 结构），
--    club_stats() 里的 registered 会报错，把它换成：
--      'registered', (select count(*) from club_profiles)
-- 2) contact_messages / club_profiles 若已存在同名策略，
--    脚本里的 drop policy if exists 会先清掉再建，不影响数据。
-- 3) 历史留言没有 owner_id（当时没记），只有上线后新提交的
--    才能在「我的发言」里看到。
-- =========================================================
