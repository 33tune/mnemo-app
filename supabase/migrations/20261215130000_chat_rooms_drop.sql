-- Salas de chat: tablas, funciones, cron y reglas de Realtime BORRADOS (2026-12-15, OK del usuario). APLICADA por el conector.
-- Se perdieron 29 salas y 135 mensajes (el usuario lo pidió). chat_participants / chat_windows son del chat viejo, no de esto.
select cron.unschedule('chat-rooms-tick') where exists (select 1 from cron.job where jobname = 'chat-rooms-tick');
drop policy if exists chat_room_listen on realtime.messages;
drop policy if exists chat_room_presence on realtime.messages;
do $$
declare r record;
begin
  for r in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and (p.proname like 'chat\_%' or p.proname like '\_chat\_%') loop
    execute format('drop function %s cascade', r.sig);
  end loop;
end $$;
drop table if exists public.chat_messages, public.chat_members, public.chat_blocks, public.chat_trials,
  public.chat_prefs, public.chat_rooms cascade;
delete from public.app_flags where key in ('chat_open_all', 'salas_visible_all');
create or replace function public.ui_flags()
 returns jsonb language sql stable security definer set search_path to 'public' as $function$
  select jsonb_build_object(
    'admin', coalesce(public.is_admin(), false),
    'widgets', coalesce(public.is_admin(), false) or coalesce((select enabled from public.app_flags where key = 'widgets_visible_all'), false)
  )
$function$;
