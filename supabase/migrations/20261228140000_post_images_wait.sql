-- Publicar sin esperar la revisión de la foto (2026-12-28, aplicada el 2026-12-27; pedido del usuario: «que la persona lo vea al instante, los demás segundos después, y si no
-- pasa el filtro que se borre»). El post entra enseguida con review = 'wait': solo lo ve quien lo escribió (regla comments_read). La revisión, que ya
-- estaba corriendo en el servidor, lo muestra (review = null) o lo borra. No depende de que la persona siga en la app.
-- Si la revisión no terminó (OpenAI ocupado, se cortó la conexión), post-images-wait la vuelve a pedir: mira un índice casi siempre vacío, una vez por minuto.
set local lock_timeout = '5s';
alter table public.comments drop constraint if exists comments_review_ok;
alter table public.comments add constraint comments_review_ok check (review is null or review in ('held', 'kept', 'test', 'wait')) not valid;
create index if not exists post_images_wait_idx on public.post_images (used_at) where post_id is not null and status in ('new', 'checking') and not gone;

-- La dirección se sabe desde el permiso para subir: así el post puede salir antes que la revisión.
drop function if exists public.post_image_start(uuid, text);
create or replace function public.post_image_start(p_user uuid, p_ext text, p_site text default null) returns uuid
language plpgsql security definer set search_path to 'public' as $$
declare n uuid := gen_random_uuid();
begin
  if p_user is null then raise exception 'not_signed_in'; end if;
  if public.is_banned(p_user) then raise exception 'unavailable'; end if;
  if not public.is_verified(p_user) then raise exception 'verify_required'; end if;
  perform pg_advisory_xact_lock(hashtextextended('post_image:' || p_user::text, 0));
  if (select count(*) from public.post_images where user_id = p_user and created_at > now() - interval '24 hours') >= 20 then raise exception 'image_limit'; end if;
  if (select count(*) from public.post_images where user_id = p_user and created_at > now() - interval '24 hours' and verdict in ('nude', 'gore', 'extreme')) >= 3 then raise exception 'image_paused'; end if;
  insert into public.post_images (id, user_id, ext, src) values (n, p_user, p_ext, p_site || '/p/' || n || '.' || p_ext);
  return n;
end $$;

-- Tomarla para revisar: la que ya está en un post se intenta hasta que haya respuesta (un día); una suelta, como antes.
create or replace function public.post_image_claim(p_user uuid, p_id uuid) returns table(status text, ext text, src text)
language plpgsql security definer set search_path to 'public' as $$
begin
  return query update public.post_images i set status = 'checking', tries = i.tries + 1, checked_at = now()
    where i.id = p_id and i.user_id = p_user and not i.gone
      and (i.post_id is not null or (i.tries < 4 and i.created_at > now() - interval '1 hour'))
      and (i.status = 'new' or (i.status = 'checking' and i.checked_at < now() - interval '1 minute'))
    returning 'mine'::text, i.ext, i.src;
  if not found then return query select i.status, i.ext, i.src from public.post_images i where i.id = p_id and i.user_id = p_user and not i.gone; end if;
end $$;

-- El resultado, y con él el post que la estaba esperando: 'ok' lo muestra, 'no' lo borra, 'new' lo deja esperando.
create or replace function public.post_image_done(p_id uuid, p_status text, p_verdict text default null, p_scores jsonb default null, p_src text default null) returns void
language plpgsql security definer set search_path to 'public' as $$
declare pid uuid;
begin
  update public.post_images set status = p_status, verdict = p_verdict, scores = p_scores, src = coalesce(p_src, src), checked_at = now()
    where id = p_id and status = 'checking' returning post_id into pid;
  if pid is null then return; end if;
  if p_status = 'ok' then update public.comments set review = null where id = pid and review = 'wait';
  elsif p_status = 'no' then delete from public.comments where id = pid; end if;
end $$;

-- Las que están en un post y siguen sin respuesta. Cada intento espera un poco más que el anterior (20 s, 40 s… hasta 10 min).
create or replace function public._post_images_waiting() returns setof public.post_images
language sql stable security definer set search_path to 'public' as $$
  select * from public.post_images where post_id is not null and status in ('new', 'checking') and not gone
    and coalesce(checked_at, used_at) < now() - make_interval(secs => 20 * least(greatest(tries, 1), 30))
  order by used_at limit 40;
$$;
create or replace function public.post_images_waiting(p_secret text) returns table(id uuid, user_id uuid)
language plpgsql security definer set search_path to 'public' as $$
begin
  perform public.moderation_check_secret(p_secret);
  return query select w.id, w.user_id from public._post_images_waiting() w;
end $$;
create or replace function public.post_images_wait_tick() returns void
language plpgsql security definer set search_path to 'public' as $$
begin
  if not exists (select 1 from public.post_images where post_id is not null and status in ('new', 'checking') and not gone) then return; end if;
  -- Un día sin respuesta: no sale nunca sin revisar.
  delete from public.comments c using public.post_images i where i.post_id = c.id and i.status in ('new', 'checking') and not i.gone and i.used_at < now() - interval '1 day';
  if exists (select 1 from public._post_images_waiting()) then
    perform net.http_post(
      url := 'https://xfefrruwyrhkiijrhxtp.supabase.co/functions/v1/post-image',
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-mod-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'moderation_secret')),
      body := '{"action":"retry"}'::jsonb, timeout_milliseconds := 60000);
  end if;
end $$;

-- Quien lo escribió ve su foto mientras espera (el post es invisible para los demás).
create or replace function public.post_image_ok(p_owner uuid, p_key text, p_src text) returns boolean
language sql stable security definer set search_path to 'public' as $$
  select exists (select 1 from public.post_images i where i.id = substr(p_key, 4)::uuid and i.user_id = p_owner and i.src = p_src and not i.gone
    and (i.status = 'ok' or (i.status in ('new', 'checking') and i.post_id is not null)));
$$;
revoke execute on function public.post_image_start(uuid, text, text), public.post_image_claim(uuid, uuid), public.post_image_done(uuid, text, text, jsonb, text),
  public._post_images_waiting(), public.post_images_waiting(text), public.post_images_wait_tick(), public.post_image_ok(uuid, text, text) from public, anon, authenticated;
grant execute on function public.post_image_start(uuid, text, text), public.post_images_waiting(text) to service_role;

-- «Te mencionó» sale cuando el post se ve, no antes.
drop trigger if exists comments_mentions on public.comments;
create trigger comments_mentions after insert on public.comments for each row when (new.review is null) execute function public._comment_mentions_fill();
drop trigger if exists comments_mentions_late on public.comments;
create trigger comments_mentions_late after update of review on public.comments for each row when (old.review = 'wait' and new.review is null) execute function public._comment_mentions_fill();

-- Publicar: la de 20261227180000_post_images.sql, y con la foto sin revisar el post entra esperando.
create or replace function public.post_wall_v2(p_owner uuid, p_body text, p_parent uuid default null, p_style jsonb default null, p_attach jsonb default null, p_title text default null)
returns public.comments language plpgsql security definer set search_path to 'public' as $function$
declare me uuid := auth.uid(); b text := btrim(coalesce(p_body, '')); c public.comments; par public.comments;
  ao uuid; ak text; asrc text; att jsonb := null;
  t text := btrim(regexp_replace(p_title, '\s+', ' ', 'g'));
  img uuid; hold boolean := false;
begin
  if me is null then raise exception 'not_signed_in'; end if;
  if me <> p_owner and not public.is_verified(me) then raise exception 'verify_required'; end if;
  -- Sin título ni imagen no hay portada: sale entero.
  if t = '' and p_attach is null then t := null; end if;
  if t is not null and (p_parent is not null or me <> p_owner or char_length(t) > 90) then raise exception 'bad_title'; end if;
  if p_attach is not null then
    if p_parent is not null then raise exception 'bad_attach'; end if;
    begin ao := (p_attach->>'o')::uuid; exception when others then raise exception 'bad_attach'; end;
    ak := p_attach->>'k'; asrc := p_attach->>'s';
    if ak is null or asrc is null or char_length(asrc) > 600 then raise exception 'bad_attach'; end if;
    if ak ~ '^pi:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      -- Subida para este post: mía, sin usar y no rechazada. La dirección la pone la base, no el navegador. Sin revisar todavía: el post espera.
      if ao <> me then raise exception 'bad_attach'; end if;
      select i.id, i.src, i.status <> 'ok' into img, asrc, hold from public.post_images i
        where i.id = substr(ak, 4)::uuid and i.user_id = me and i.src is not null and not i.gone and i.used_at is null
          and ((i.status = 'ok' and i.created_at > now() - interval '23 hours') or (i.status in ('new', 'checking') and i.created_at > now() - interval '50 minutes'))
        for update;
      if img is null then raise exception 'unavailable'; end if;
    elsif ak ~ '^bd:[a-z0-9]{6,24}-[a-z0-9]{6,24}$' then
      if ao <> me and not exists (select 1 from public.canvases s where s.user_id = me and s.type = 'myboard'
          and s.data->'subs' @> jsonb_build_array(jsonb_build_object('u', ao::text, 'b', split_part(substr(ak, 4), '-', 1)))) then
        raise exception 'bad_attach';
      end if;
      if public.is_banned(ao) or not public.board_src_ok(ao, ak, asrc) then raise exception 'unavailable'; end if;
    else
      if ak !~ '^(st|im):[A-Za-z0-9_-]{1,64}$' then raise exception 'bad_attach'; end if;
      if ao <> me and not exists (select 1 from public.reposts r where r.user_id = me and r.kind = 'resource' and r.owner_id = ao and r.rkey = ak) then raise exception 'bad_attach'; end if;
      if public.is_banned(ao) or public.resource_blocked(ao, ak) or not public.resource_src_ok(ao, asrc) then raise exception 'unavailable'; end if;
    end if;
    att := jsonb_build_object('o', ao, 'k', ak, 's', asrc);
  end if;
  if char_length(b) > (case when t is null then public.post_max(me) else 3000 end) or (char_length(b) < 1 and att is null) then raise exception 'bad_length'; end if;
  if public.is_banned(me) or public.is_banned(p_owner) then raise exception 'unavailable'; end if;
  if not exists (select 1 from public.profiles where user_id = p_owner) then raise exception 'no_profile'; end if;
  if me <> p_owner then
    if exists (select 1 from public.profiles where user_id = p_owner and comments_off) then raise exception 'comments_off'; end if;
    if exists (select 1 from public.wall_blocks where owner_user_id = p_owner and blocked_user_id = me) then raise exception 'blocked'; end if;
  end if;
  if p_parent is not null then
    select * into par from public.comments where id = p_parent;
    if par.id is null or par.profile_user_id <> p_owner then raise exception 'bad_parent'; end if;
    if par.parent_id is not null then p_parent := par.parent_id; end if;
  end if;
  if (select count(*) from public.comments where author_user_id = me and created_at > now() - interval '30 seconds') >= 5
     or (select count(*) from public.comments where author_user_id = me and created_at > now() - interval '1 hour') >= 60 then
    raise exception 'too_fast';
  end if;
  insert into public.comments (profile_user_id, author_user_id, body, parent_id, style, attach, title, review)
  values (p_owner, me, b, p_parent, public._post_style_for(me, p_style), att, t, case when hold then 'wait' end) returning * into c;
  if img is not null then update public.post_images set post_id = c.id, used_at = now() where id = img; end if;
  return c;
end $function$;

select cron.schedule('post-images-wait', '* * * * *', 'select public.post_images_wait_tick()');
notify pgrst, 'reload schema';
