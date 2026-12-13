-- 2026-12-13 · Alma eliminado (pedido del usuario). Aplicado en producción el 2026-12-13 02:35–02:36 UTC.
-- Alma (estadísticas y títulos) se probó solo en la rama experimental `claude/upbeat-euler-gervfz` y nunca llegó a
-- main, pero sus migraciones se habían aplicado en la base. Esto la deja como si nunca hubiera existido.
-- Todo es «if exists»: correrlo de nuevo no hace nada. No toca usuarios, perfiles, posts ni otros datos.

-- Triggers (estaban vacíos desde el 13/12 00:10) en tablas compartidas: solo se quitan los de Alma.
drop trigger if exists alma6_comment on public.comments;
drop trigger if exists alma6_like on public.comment_likes;
drop trigger if exists alma6_fav on public.favorites;
drop trigger if exists alma6_repost on public.reposts;
drop trigger if exists alma6_view on public.profile_views;
drop trigger if exists alma6_note on public.note_its;

do $$ begin
  perform cron.unschedule(jobid) from cron.job where jobname = 'alma-gc';
end $$;

-- ui_flags() como en 20261201160000_chat_rooms_style.sql (sin la clave «alma»).
create or replace function public.ui_flags() returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'admin', coalesce(public.is_admin(), false),
    'salas', coalesce(public.is_admin(), false) or coalesce((select enabled from public.app_flags where key = 'salas_visible_all'), false),
    'widgets', coalesce(public.is_admin(), false) or coalesce((select enabled from public.app_flags where key = 'widgets_visible_all'), false)
  )
$$;

drop function if exists public.alma_me(), public.alma_public(uuid), public.alma_refresh(uuid), public.alma_seen(text[]),
  public.alma_set_pins(text[]), public.alma_set_title(text), public.alma_titles(uuid[]),
  public._alma6_on_comment(), public._alma6_on_fav(), public._alma6_on_like(), public._alma6_on_note(),
  public._alma6_on_repost(), public._alma6_on_view(), public._alma6_meet(uuid, uuid, date, smallint, text, smallint, text),
  public._alma6_pair(uuid, uuid, smallint, date), public._alma6_bump(uuid, date, jsonb), public._alma6_grant(uuid, text),
  public._alma6_sums(uuid, date), public._alma6_stats(jsonb), public._alma6_today(), public._alma5_needs(),
  public._alma5_curve(numeric, numeric, numeric), public._alma4_pro(uuid), public._alma_day(timestamptz),
  public._alma_from(date), public._alma_local(timestamptz);
do $$ begin
  if to_regclass('public.alma_state') is not null then
    execute 'drop function if exists public._alma4_json(public.alma_state)';
  end if;
end $$;

-- Datos de prueba exclusivos de Alma (169 + 451 filas y los títulos de admins del 12/12).
drop table if exists public.alma_pairs, public.alma_day, public.alma_state, public.alma_last;
delete from public.app_flags where key = 'alma_visible_all';
