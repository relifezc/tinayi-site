-- v3l：首页浏览量
-- 一个极简计数器：一张表 + 两个函数。
-- 前端每次开新会话调一次 club_view_hit（同一次会话内只用 club_view_get 读），
-- 避免刷新一次加一次。

create table if not exists public.club_views (
  key        text primary key,
  count      bigint not null default 0,
  updated_at timestamptz not null default now()
);

alter table public.club_views enable row level security;

drop policy if exists club_views_read on public.club_views;
create policy club_views_read on public.club_views for select using (true);

-- 客户端只能读，加数必须走函数
revoke all on public.club_views from anon, authenticated;
grant select on public.club_views to anon, authenticated;

create or replace function public.club_view_hit(p_key text default 'home')
returns bigint
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  c bigint;
begin
  insert into public.club_views (key, count, updated_at)
  values (coalesce(nullif(btrim(p_key), ''), 'home'), 1, now())
  on conflict (key) do update
    set count = public.club_views.count + 1,
        updated_at = now()
  returning count into c;
  return c;
end $$;

create or replace function public.club_view_get(p_key text default 'home')
returns bigint
language sql
stable
security definer
set search_path to 'public'
as $$
  select coalesce((select v.count from public.club_views v
                    where v.key = coalesce(nullif(btrim(p_key), ''), 'home')), 0)::bigint
$$;

grant execute on function public.club_view_hit(text) to anon, authenticated;
grant execute on function public.club_view_get(text) to anon, authenticated;

insert into public.club_views (key, count) values ('home', 0)
on conflict (key) do nothing;
