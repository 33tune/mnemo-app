-- Imágenes en los posts, para todos (2026-12-27, pedido del usuario). SIN APLICAR hasta tener la cuenta de Cloudflare R2.
-- La foto va del navegador a R2 (nunca a Supabase ni a Vercel); acá queda solo una fila por foto: de quién es, si pasó la revisión y en qué
-- post está. La edge function post-image da el permiso para subir, la revisa con OpenAI y recién entonces la marca 'ok'. Un post solo puede
-- llevar una foto 'ok', propia y sin usar: el navegador no decide nada.
-- Clave del adjunto: 'pi:<id>' (comments.attach, igual que 'st:', 'im:' y 'bd:'). Se puede aplicar antes que el código: no cambia nada de hoy.
create table if not exists public.post_images (
  id uuid primary key default gen_random_uuid(),
  -- Sin referencia a auth.users a propósito: si se borra la cuenta, la fila queda para que la limpieza borre el archivo.
  user_id uuid not null,
  ext text not null check (ext in ('webp', 'jpg', 'png')),
  status text not null default 'new' check (status in ('new', 'checking', 'ok', 'no')),
  tries int not null default 0,
  src text check (src is null or char_length(src) between 8 and 600),
  verdict text, scores jsonb,
  post_id uuid references public.comments(id) on delete set null,
  used_at timestamptz,
  created_at timestamptz not null default now(),
  checked_at timestamptz,
  -- Los archivos ya se borraron de R2.
  gone boolean not null default false
);
create index if not exists post_images_user_idx on public.post_images (user_id, created_at desc);
create index if not exists post_images_post_idx on public.post_images (post_id) where post_id is not null;
create index if not exists post_images_loose_idx on public.post_images (created_at) where not gone and post_id is null;
alter table public.post_images enable row level security;
revoke all on public.post_images from public, anon, authenticated;
grant select, insert, update, delete on public.post_images to service_role;

-- ── Lo que usa la edge function (solo ella) ──
-- Permiso para subir una: cuenta verificada, sin baneo, hasta 20 en 24 horas (freno contra spam) y no después de 3 rechazadas en el día.
create or replace function public.post_image_start(p_user uuid, p_ext text) returns uuid
language plpgsql security definer set search_path to 'public' as $$
declare n uuid;
begin
  if p_user is null then raise exception 'not_signed_in'; end if;
  if public.is_banned(p_user) then raise exception 'unavailable'; end if;
  if not public.is_verified(p_user) then raise exception 'verify_required'; end if;
  perform pg_advisory_xact_lock(hashtextextended('post_image:' || p_user::text, 0));
  if (select count(*) from public.post_images where user_id = p_user and created_at > now() - interval '24 hours') >= 20 then raise exception 'image_limit'; end if;
  if (select count(*) from public.post_images where user_id = p_user and created_at > now() - interval '24 hours' and verdict in ('nude', 'gore', 'extreme')) >= 3 then raise exception 'image_paused'; end if;
  insert into public.post_images (user_id, ext) values (p_user, p_ext) returning id into n;
  return n;
end $$;

-- La toma para revisarla (una vez a la vez, hasta 4 intentos y dentro de la hora). Si ya estaba aprobada, devuelve su dirección.
create or replace function public.post_image_claim(p_user uuid, p_id uuid) returns table(status text, ext text, src text)
language plpgsql security definer set search_path to 'public' as $$
begin
  return query update public.post_images i set status = 'checking', tries = i.tries + 1, checked_at = now()
    where i.id = p_id and i.user_id = p_user and not i.gone and i.tries < 4 and i.created_at > now() - interval '1 hour'
      and (i.status = 'new' or (i.status = 'checking' and i.checked_at < now() - interval '1 minute'))
    returning 'mine'::text, i.ext, i.src;
  if not found then return query select i.status, i.ext, i.src from public.post_images i where i.id = p_id and i.user_id = p_user and not i.gone; end if;
end $$;

-- El resultado: 'ok' (con su dirección), 'no' (rechazada) o 'new' (no se pudo revisar: se puede volver a intentar).
create or replace function public.post_image_done(p_id uuid, p_status text, p_verdict text default null, p_scores jsonb default null, p_src text default null) returns void
language sql security definer set search_path to 'public' as $$
  update public.post_images set status = p_status, verdict = p_verdict, scores = p_scores, src = p_src, checked_at = now() where id = p_id and status = 'checking';
$$;

-- ── Limpieza ── El archivo sobra cuando se borra su post, cuando pasó un día sin publicarse, o cuando no se aprobó (a la hora).
create or replace function public._post_images_loose() returns setof public.post_images
language sql stable security definer set search_path to 'public' as $$
  select * from public.post_images where not gone and post_id is null
    and ((status = 'ok' and (used_at is not null or created_at < now() - interval '1 day')) or (status <> 'ok' and created_at < now() - interval '1 hour'))
  order by created_at limit 100;
$$;
create or replace function public.post_images_to_delete(p_secret text) returns table(id uuid, ext text)
language plpgsql security definer set search_path to 'public' as $$
begin
  perform public.moderation_check_secret(p_secret);
  return query select l.id, l.ext from public._post_images_loose() l;
end $$;
create or replace function public.post_images_gone(p_secret text, p_ids uuid[]) returns void
language plpgsql security definer set search_path to 'public' as $$
begin
  perform public.moderation_check_secret(p_secret);
  update public.post_images set gone = true where id = any (p_ids) and post_id is null;
end $$;
-- Cada 10 minutos, y solo llama a la función si hay algo para borrar.
create or replace function public.post_images_tick() returns void
language plpgsql security definer set search_path to 'public' as $$
begin
  delete from public.post_images where gone and created_at < now() - interval '30 days';
  if exists (select 1 from public._post_images_loose()) then
    perform net.http_post(
      url := 'https://xfefrruwyrhkiijrhxtp.supabase.co/functions/v1/post-image',
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-mod-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'moderation_secret')),
      body := '{"action":"clean"}'::jsonb, timeout_milliseconds := 60000);
  end if;
end $$;

-- ── Los posts ──
create or replace function public.post_image_ok(p_owner uuid, p_key text, p_src text) returns boolean
language sql stable security definer set search_path to 'public' as $$
  select exists (select 1 from public.post_images i where i.id = substr(p_key, 4)::uuid and i.user_id = p_owner and i.src = p_src and i.status = 'ok' and not i.gone);
$$;
revoke execute on function public.post_image_start(uuid, text), public.post_image_claim(uuid, uuid), public.post_image_done(uuid, text, text, jsonb, text),
  public._post_images_loose(), public.post_images_to_delete(text), public.post_images_gone(text, uuid[]), public.post_images_tick(), public.post_image_ok(uuid, text, text)
  from public, anon, authenticated;
grant execute on function public.post_image_start(uuid, text), public.post_image_claim(uuid, uuid), public.post_image_done(uuid, text, text, jsonb, text),
  public.post_images_to_delete(text), public.post_images_gone(text, uuid[]) to service_role;

-- ¿Se sigue viendo la imagen de este post? Igual que antes, más las 'pi:'.
create or replace function public.attach_ok(p_owners uuid[], p_keys text[], p_srcs text[])
returns table (i int, ok boolean) language sql stable security definer set search_path to 'public' as $$
  select x.i::int, case
    when x.k ~ '^pi:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then not public.is_banned(x.o) and public.post_image_ok(x.o, x.k, x.s)
    when x.k like 'bd:%' then not public.is_banned(x.o) and public.board_src_ok(x.o, x.k, x.s)
    else (not public.is_banned(x.o) and not public.resource_blocked(x.o, x.k) and public.resource_src_ok(x.o, x.s)) end
  from unnest(p_owners, p_keys, p_srcs) with ordinality x(o, k, s, i);
$$;

-- Publicar: la función de hoy (leída de la base el 2026-12-27) más las 'pi:'.
create or replace function public.post_wall_v2(p_owner uuid, p_body text, p_parent uuid default null, p_style jsonb default null, p_attach jsonb default null, p_title text default null)
returns public.comments language plpgsql security definer set search_path to 'public' as $function$
declare me uuid := auth.uid(); b text := btrim(coalesce(p_body, '')); c public.comments; par public.comments;
  ao uuid; ak text; asrc text; att jsonb := null;
  t text := btrim(regexp_replace(p_title, '\s+', ' ', 'g'));
  img uuid;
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
      -- Subida para este post: mía, aprobada y sin usar. La dirección la pone la base, no el navegador.
      if ao <> me then raise exception 'bad_attach'; end if;
      select i.id, i.src into img, asrc from public.post_images i
        where i.id = substr(ak, 4)::uuid and i.user_id = me and i.status = 'ok' and not i.gone and i.used_at is null and i.created_at > now() - interval '23 hours'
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
  insert into public.comments (profile_user_id, author_user_id, body, parent_id, style, attach, title)
  values (p_owner, me, b, p_parent, public._post_style_for(me, p_style), att, t) returning * into c;
  if img is not null then update public.post_images set post_id = c.id, used_at = now() where id = img; end if;
  return c;
end $function$;

-- Admin › Muros: «ya no se ve» sale ahora de attach_ok (antes marcaba como borradas las de un board, y marcaría estas).
create or replace function public.admin_wall_v2(p_q text default '', p_filter text default 'all', p_limit integer default 60, p_before timestamptz default null)
returns table(id uuid, created_at timestamptz, body text, parent_id uuid, pinned boolean, author_id uuid, author_handle text, author_verified boolean, owner_id uuid, owner_handle text, likes bigint, reports bigint, replies bigint, attach jsonb, attach_owner text, attach_ok boolean)
language plpgsql stable security definer set search_path to 'public' as $function$
declare q text := '%' || replace(replace(lower(coalesce(p_q, '')), '%', '\%'), '_', '\_') || '%';
begin
  perform public.admin_guard();
  return query
  select c.id, c.created_at, concat_ws(E'\n', nullif(c.title, ''), c.body), c.parent_id, coalesce(c.pinned, false),
    c.author_user_id, pa.handle, exists (select 1 from public.verified_users v where v.user_id = c.author_user_id),
    c.profile_user_id, po.handle,
    (select count(*) from public.comment_likes l where l.comment_id = c.id),
    (select count(*) from public.comment_reports r where r.comment_id = c.id),
    (select count(*) from public.comments x where x.parent_id = c.id),
    c.attach,
    case when c.attach is not null then public.admin_handle((c.attach->>'o')::uuid) end,
    case when c.attach is not null then (select k.ok from public.attach_ok(array[(c.attach->>'o')::uuid], array[c.attach->>'k'], array[c.attach->>'s']) k) end
  from public.comments c
  left join public.profiles pa on pa.user_id = c.author_user_id
  left join public.profiles po on po.user_id = c.profile_user_id
  where (p_before is null or c.created_at < p_before)
    and (coalesce(p_q, '') = '' or lower(concat_ws(' ', c.title, c.body)) like q or lower(coalesce(pa.handle, '')) like q or lower(coalesce(po.handle, '')) like q)
    and (coalesce(p_filter, 'all') = 'all'
      or (p_filter = 'others' and c.author_user_id <> c.profile_user_id)
      or (p_filter = 'images' and c.attach is not null)
      or (p_filter = 'reported' and exists (select 1 from public.comment_reports r where r.comment_id = c.id))
      or (p_filter = 'unverified' and not exists (select 1 from public.verified_users v where v.user_id = c.author_user_id)))
  order by c.created_at desc
  limit greatest(1, least(p_limit, 200));
end $function$;

select cron.schedule('post-images-clean', '*/10 * * * *', 'select public.post_images_tick()');
notify pgrst, 'reload schema';
