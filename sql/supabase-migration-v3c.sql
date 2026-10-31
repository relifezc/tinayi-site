-- v3c：Supabase 默认给 anon / authenticated 开了 TRUNCATE、REFERENCES、TRIGGER，
-- TRUNCATE 不受 RLS 约束，等于谁都能清表。这里一律收回。
do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' and tablename like 'club_%'
  loop
    execute format('revoke truncate, references, trigger, maintain on public.%I from anon, authenticated', t);
  end loop;
end $$;

revoke truncate, references, trigger, maintain on public.contact_messages from anon, authenticated;
