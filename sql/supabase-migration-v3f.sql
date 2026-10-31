-- v3f：注册人数上限（软闸门）
-- 站内所有内容都是静态文件，真正会被注册用户吃掉的是 Supabase 的
-- 1GB 文件存储（头像 + 投稿配图）与每月流量，所以这里给注册加一个上限，
-- 到点就不再放新号进来，站长手动改 club_settings 里的数字即可放开。

create table if not exists public.club_settings (
  key        text primary key,
  value      text not null default '',
  note       text not null default '',
  updated_at timestamptz not null default now()
);

insert into public.club_settings (key, value, note) values
  ('register_limit', '200', '注册人数上限；0 表示不限。改这个数字就能放开或收紧。')
on conflict (key) do nothing;

create or replace function public.club_guard_register()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  lim int := 0;
  cur int := 0;
  role_now text := '';
begin
  -- 站长用管理接口建号（service_role）不受限制
  begin
    role_now := coalesce(current_setting('request.jwt.claims', true)::jsonb ->> 'role', '');
  exception when others then
    role_now := '';
  end;
  if role_now = 'service_role' then
    return new;
  end if;

  select coalesce(nullif(btrim(value), ''), '0')::int into lim
    from public.club_settings where key = 'register_limit';
  if lim is null or lim <= 0 then
    return new;
  end if;

  select count(*) into cur from auth.users;
  if cur >= lim then
    raise exception '本站注册名额已满（上限 % 人），联系站长加名额', lim
      using errcode = 'P0001';
  end if;

  return new;
end $$;

drop trigger if exists trg_club_guard_register on auth.users;
create trigger trg_club_guard_register
  before insert on auth.users
  for each row execute function public.club_guard_register();

-- 只有站长能读改这张表
alter table public.club_settings enable row level security;

drop policy if exists p_settings_owner on public.club_settings;
create policy p_settings_owner on public.club_settings
  for all to authenticated
  using (public.club_is_owner())
  with check (public.club_is_owner());

revoke all on public.club_settings from anon;
revoke truncate, references, trigger, maintain on public.club_settings from anon, authenticated;

-- 随手看一下当前数据
select (select count(*) from auth.users)::text as users,
       (select value from public.club_settings where key = 'register_limit') as limit;
