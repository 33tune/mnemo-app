-- Candados que solo estaban en el navegador (2026-12-25). Aplicar DESPUÉS de publicar la conversión de fotos
-- (src/lib/storage/shrinkImage.ts): la última parte deja de aceptar HEIC, SVG y archivos sin tipo.

-- 1. Visitas: nadie puede anotarlas a nombre de otra persona ni con otra fecha. La misma cuenta cuenta una vez cada 30
--    min por perfil; sin cuenta, hasta 60 por minuto y 300 por hora por perfil (el máximo real de una semana, con y sin
--    cuenta, fue 30 y 74). El orden de Explorar pasa a contar cuentas distintas: recargar no sube a nadie.
drop policy if exists "Anyone can insert views" on public.profile_views;
create policy "Anyone can insert views" on public.profile_views for insert
  with check (viewer_user_id is null or viewer_user_id = (select auth.uid()));

create or replace function public._profile_views_guard() returns trigger
language plpgsql security definer set search_path to 'public' as $$
begin
  new.viewed_at := now();
  if new.viewer_user_id is not null then
    if new.viewer_user_id = new.profile_user_id or exists (select 1 from public.profile_views v
         where v.viewer_user_id = new.viewer_user_id and v.profile_user_id = new.profile_user_id and v.viewed_at > now() - interval '30 minutes') then
      return null;
    end if;
  elsif (select count(*) >= 300 or count(*) filter (where z.viewed_at > now() - interval '1 minute') >= 60
         from (select v.viewed_at from public.profile_views v where v.viewer_user_id is null and v.profile_user_id = new.profile_user_id
               and v.viewed_at > now() - interval '1 hour' order by v.viewed_at desc limit 300) z) then
    return null;
  end if;
  return new;
end $$;
revoke execute on function public._profile_views_guard() from public, anon, authenticated;
drop trigger if exists profile_views_guard on public.profile_views;
create trigger profile_views_guard before insert on public.profile_views for each row execute function public._profile_views_guard();

do $$
declare
  d text := pg_get_functiondef('public.explore_signals(uuid[])'::regprocedure);
  viejo constant text := '(select count(*) from public.profile_views v where v.profile_user_id = t.uid';
  nuevo constant text := '(select count(distinct v.viewer_user_id) from public.profile_views v where v.profile_user_id = t.uid';
begin
  if position(nuevo in d) > 0 then return; end if; -- ya aplicada
  if position(viejo in d) = 0 then raise exception 'explore_signals no es la esperada: no se cambia nada'; end if;
  execute replace(d, viejo, nuevo);
end $$;

-- 2. Perfiles: cada quien escribe solo lo que la app escribe. handle_changed_at, created_at y post_style quedan para las
--    funciones de la base (corren como postgres: no cambian).
revoke insert, update on public.profiles from anon, authenticated;
grant insert (user_id, handle, display_name, onboarding_completed) on public.profiles to authenticated;
grant update (handle, display_name, onboarding_completed, comments_off) on public.profiles to authenticated;

-- 3. El @: volver a «temp_…» ya no saltea la espera de 14 días, y un @ reservado tampoco se toma al crear la cuenta.
create or replace function public.profiles_handle_guard() returns trigger
language plpgsql security definer set search_path to 'public' as $$
declare v_old text := case when tg_op = 'UPDATE' then old.handle end;
begin
  if auth.uid() is null or public.is_admin() or new.handle is not distinct from v_old then return new; end if;
  if exists (select 1 from public.handle_holds h where h.handle = lower(new.handle) and h.until > now() and h.user_id <> new.user_id) then
    raise exception 'handle_taken' using errcode = '23505';
  end if;
  if tg_op = 'INSERT' or v_old like 'temp\_%' then return new; end if;
  if new.handle like 'temp\_%' then raise exception 'handle_invalid'; end if;
  if old.handle_changed_at is not null and old.handle_changed_at > now() - interval '14 days' then
    raise exception 'handle_cooldown';
  end if;
  new.handle_changed_at := now();
  insert into public.handle_holds (handle, user_id, until) values (old.handle, old.user_id, now() + interval '14 days')
    on conflict (handle) do update set user_id = excluded.user_id, until = excluded.until;
  delete from public.handle_holds where handle = lower(new.handle) and user_id = old.user_id;
  return new;
end $$;
drop trigger if exists profiles_handle_guard on public.profiles;
create trigger profiles_handle_guard before insert or update of handle on public.profiles
  for each row execute function public.profiles_handle_guard();

-- 4. MyBoard: crear boards y sumar imágenes es Pro también para la base (3 boards, 15 imágenes: src/lib/myBoard.ts).
--    Sin Pro se puede seguir suscribiéndose, ordenando y borrando lo que ya estaba.
create or replace function public._myboard_guard() returns trigger
language plpgsql security definer set search_path to 'public' as $$
declare
  -- Leído de la tabla y no de OLD: la app guarda con upsert, que pasa primero por acá como INSERT.
  antes jsonb := (select c.data->'boards' from public.canvases c where c.user_id = new.user_id and c.type = 'myboard' limit 1);
  ahora jsonb := new.data->'boards';
begin
  if auth.uid() is null then return new; end if;
  if jsonb_typeof(antes) is distinct from 'array' then antes := '[]'; end if;
  if ahora is null then return new; end if;
  if jsonb_typeof(ahora) <> 'array' or jsonb_array_length(ahora) > 3
     or exists (select 1 from jsonb_array_elements(ahora) b where jsonb_typeof(b->'imgs') = 'array' and jsonb_array_length(b->'imgs') > 15) then
    raise exception 'board_limit';
  end if;
  if public.pro_tier(new.user_id) is null and (
       jsonb_array_length(ahora) > jsonb_array_length(antes)
       or exists (select i->>'src' from jsonb_path_query(ahora, '$[*].imgs[*]') i
                  except select i->>'src' from jsonb_path_query(antes, '$[*].imgs[*]') i)) then
    raise exception 'pro_required';
  end if;
  return new;
end $$;
revoke execute on function public._myboard_guard() from public, anon, authenticated;
drop trigger if exists canvases_myboard_guard on public.canvases;
create trigger canvases_myboard_guard before insert or update of data, type on public.canvases
  for each row when (new.type = 'myboard') execute function public._myboard_guard();

-- 5. Archivos: solo las imágenes que la moderación sabe revisar (jpeg, png, webp, gif, avif), MP3 y fuentes.
update storage.buckets set allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif',
  'audio/mpeg', 'audio/mp3', 'font/*', 'application/font-woff', 'application/x-font-ttf', 'application/x-font-otf']
where id = 'canvas-assets';
