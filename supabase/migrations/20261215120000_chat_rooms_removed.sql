-- Salas de chat borradas (2026-12-15, pedido del usuario). APLICADA por el conector.
-- Nadie puede usarlas: las funciones chat_* y las tablas chat_* quedan sin permisos para la app.
-- Tablas, funciones, cron y mensajes se conservan (borrarlos = SQL aparte, con OK del usuario).
do $$
declare r record;
begin
  for r in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname like 'chat\_%' loop
    execute format('revoke execute on function %s from public, anon, authenticated', r.sig);
  end loop;
  for r in select tablename from pg_tables where schemaname = 'public' and tablename like 'chat\_%' loop
    execute format('revoke all on table public.%I from anon, authenticated', r.tablename);
  end loop;
end $$;
update public.app_flags set enabled = false where key in ('chat_open_all', 'salas_visible_all');
