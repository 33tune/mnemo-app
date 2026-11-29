-- Miniaturas guardadas en Supabase (2026-11-29, pedido del usuario: que Vercel deje de calcular y entregar imágenes).
-- Cada imagen puede tener copias chicas al lado de la original, en la MISMA carpeta (mismo acceso que la original):
--   <nombre original>.v1a<ancho>.webp   (animada, la que usa el celular / Feed / Stickers)
--   <nombre original>.v1s<ancho>.webp   (quieta, primer cuadro: miniaturas de Fragmentos)
-- Son exactamente lo que devolvía /api/thumb (src/server/thumbRender.ts). Este cambio hace que:
--   · la limpieza diaria NO las borre mientras exista su original (y sí cuando la original ya no está);
--   · no cuenten para el tope de archivos por usuario (100 / 8 sin verificar);
--   · el moderador no las revise (revisa la original; lo borroso / borrado ya alcanza a las copias por el nombre).
-- Los originales no se tocan. /api/thumb sigue existiendo como respaldo.

create or replace function public.is_thumb_variant(p_name text) returns boolean
language sql immutable set search_path = '' as $$
  select p_name ~ '\.v1[as](160|240|400|640|960|1280)\.webp$';
$$;

create or replace function public.thumb_variant_original(p_name text) returns text
language sql immutable set search_path = '' as $$
  select regexp_replace(p_name, '\.v1[as](160|240|400|640|960|1280)\.webp$', '');
$$;

create or replace function public.storage_gc_candidates(p_secret text, p_limit integer default 500)
 returns setof text
 language plpgsql stable security definer set search_path to ''
as $function$
declare
  v_secret text;
  v_blob   text;
begin
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'storage_gc_secret';
  if v_secret is null or p_secret is distinct from v_secret then
    raise exception 'forbidden';
  end if;
  select coalesce(string_agg(t, ' '), '') into v_blob from (
    select data::text as t from public.canvases
    union all select row_to_json(o)::text from public.canvas_ops o
    union all select row_to_json(p)::text from public.profiles p
    union all select coalesce(e.thumb, '') from public.explore_cards e
  ) s;
  return query
    select o.name from storage.objects o
    where o.bucket_id = 'canvas-assets'
      and o.created_at < now() - interval '24 hours'
      and (
        -- a picture / file: unused anywhere
        (not public.is_thumb_variant(o.name) and strpos(v_blob, o.name) = 0)
        -- a thumbnail: its original is gone
        or (public.is_thumb_variant(o.name) and not exists (
              select 1 from storage.objects x where x.bucket_id = 'canvas-assets' and x.name = public.thumb_variant_original(o.name)))
      )
    order by o.created_at
    limit greatest(1, least(p_limit, 1000));
end;
$function$;

create or replace function public.storage_user_file_count(uid uuid)
 returns integer
 language sql stable security definer set search_path to ''
as $function$
  select count(*)::int from storage.objects
  where bucket_id = 'canvas-assets' and name like uid::text || '/%'
    and not public.is_thumb_variant(name);
$function$;

-- Which pictures already have their thumbnails (the phone profile asks for its own pictures).
create or replace function public.thumbs_ready(p_names text[]) returns setof text
language sql stable security definer set search_path = '' as $$
  -- All the copies of a picture are made together: the smallest animated one stands for them (an exact, indexed lookup).
  select public.thumb_variant_original(o.name)
  from storage.objects o
  where o.bucket_id = 'canvas-assets'
    and o.name = any (select n || '.v1a160.webp' from unnest((p_names)[1:400]) n);
$$;
grant execute on function public.thumbs_ready(text[]) to anon, authenticated;

-- The moderator checks originals only.
create or replace function public.moderation_take(p_secret text, p_limit int default 20)
returns table (name text, owner_id uuid, mimetype text, backfill boolean)
language plpgsql volatile security definer set search_path = public as $$
declare since timestamptz;
begin
  perform public.moderation_check_secret(p_secret);
  select decrypted_secret::timestamptz into since from vault.decrypted_secrets where vault.decrypted_secrets.name = 'moderation_since';
  return query
  with c as (
    select o.name, o.created_at, o.metadata->>'mimetype' mt,
      case when split_part(o.name, '/', 1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
           then split_part(o.name, '/', 1)::uuid
           when o.owner_id ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then o.owner_id::uuid end ow
    from storage.objects o
    left join public.image_moderation m on m.name = o.name
    where o.bucket_id = 'canvas-assets'
      and coalesce(o.metadata->>'mimetype', '') ~ '^image/(jpeg|png|webp|gif|avif)$'
      and o.name not like '%/explore-thumb.jpg'
      and not public.is_thumb_variant(o.name)
      and (m.name is null
           or (m.status = 'pending' and m.checked_at < now() - interval '5 minutes' and m.tries < 4)
           or (m.status = 'error' and m.tries < 4 and m.checked_at < now() - interval '10 minutes'))
    order by o.created_at desc
    limit least(greatest(coalesce(p_limit, 20), 1), 60)
  ),
  ins as (
    insert into public.image_moderation as im (name, owner_id, status, tries, uploaded_at, backfill, checked_at)
    select c.name, c.ow, 'pending', 1, c.created_at, c.created_at < since, now() from c
    on conflict on constraint image_moderation_pkey do update set status = 'pending', tries = im.tries + 1, checked_at = now()
    returning im.name, im.owner_id, im.backfill
  )
  select ins.name, ins.owner_id, c.mt, ins.backfill from ins join c on c.name = ins.name;
end $$;
revoke all on function public.moderation_take(text, int) from public, anon, authenticated;
grant execute on function public.moderation_take(text, int) to service_role;

-- Backfill progress (read by Claude / admin): originals with and without thumbnails.
create or replace function public.thumbs_progress() returns jsonb
language sql stable security definer set search_path = '' as $$
  with o as (
    select x.name from storage.objects x
    where x.bucket_id = 'canvas-assets' and coalesce(x.metadata->>'mimetype', '') ~ '^image/(jpeg|png|webp|gif|avif)$'
      and x.name not like '%/explore-thumb.jpg' and not public.is_thumb_variant(x.name)
  ),
  v as (select distinct public.thumb_variant_original(x.name) n from storage.objects x where x.bucket_id = 'canvas-assets' and public.is_thumb_variant(x.name))
  select jsonb_build_object('originals', (select count(*) from o), 'with_thumbs', (select count(*) from o join v on v.n = o.name),
    'variants_size', (select coalesce(sum((x.metadata->>'size')::bigint), 0) from storage.objects x where x.bucket_id = 'canvas-assets' and public.is_thumb_variant(x.name)));
$$;
revoke all on function public.thumbs_progress() from public, anon, authenticated;

-- Backfill (run once from a script with the secret): originals still without their copies, newest first (most seen).
create or replace function public.thumbs_backfill_list(p_secret text, p_limit int default 200)
returns table (name text, mimetype text, size bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.moderation_check_secret(p_secret);
  return query
  select o.name, o.metadata->>'mimetype', (o.metadata->>'size')::bigint
  from storage.objects o
  where o.bucket_id = 'canvas-assets'
    and coalesce(o.metadata->>'mimetype', '') ~ '^image/(jpeg|png|webp|gif|avif)$'
    and o.name ~ '^[0-9a-f-]{36}/'
    and o.name not like '%/explore-thumb.jpg'
    and not public.is_thumb_variant(o.name)
    and not exists (select 1 from storage.objects v where v.bucket_id = 'canvas-assets' and v.name = o.name || '.v1a160.webp')
    and not exists (select 1 from public.thumb_backfill_skip s where s.name = o.name)
  order by o.created_at desc
  limit least(greatest(coalesce(p_limit, 200), 1), 1000);
end $$;
revoke all on function public.thumbs_backfill_list(text, int) from public;
grant execute on function public.thumbs_backfill_list(text, int) to anon;

-- Pictures the backfill could not convert after its retries (a broken file): skipped, /api/thumb keeps answering.
create table if not exists public.thumb_backfill_skip (name text primary key, reason text, at timestamptz default now());
alter table public.thumb_backfill_skip enable row level security;
create or replace function public.thumbs_backfill_skip(p_secret text, p_name text, p_reason text) returns void
language plpgsql volatile security definer set search_path = public as $$
begin
  perform public.moderation_check_secret(p_secret);
  insert into public.thumb_backfill_skip (name, reason) values (p_name, left(p_reason, 300)) on conflict (name) do nothing;
end $$;
revoke all on function public.thumbs_backfill_skip(text, text, text) from public;
grant execute on function public.thumbs_backfill_skip(text, text, text) to anon;
