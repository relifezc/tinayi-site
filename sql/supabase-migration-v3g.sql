-- v3g：注册闸门的「放行一次」开关
-- 站长用管理接口加人时，GoTrue 是直接写 auth.users 的，拿不到 JWT 角色，
-- 所以给一个一次性的开关：先把它置 1，下一条插入就放行并自动复位。
--   update public.club_settings set value='1' where key='register_allow_once';

insert into public.club_settings (key, value, note) values
  ('register_allow_once', '0', '置 1 后允许下一条注册插入，插入后自动复位为 0')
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
  allow text := '0';
  role_now text := '';
begin
  -- 放行开关：置 1 就放过这一条，并立刻复位
  select coalesce(value, '0') into allow
    from public.club_settings where key = 'register_allow_once';
  if allow = '1' then
    update public.club_settings set value = '0', updated_at = now()
     where key = 'register_allow_once';
    return new;
  end if;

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

select (select count(*) from auth.users)::text as users,
       (select value from public.club_settings where key = 'register_limit') as limit;
