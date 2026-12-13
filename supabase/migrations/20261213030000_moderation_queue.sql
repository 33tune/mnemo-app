-- 2026-12-13 · Moderación sin recorrer Storage.
--
-- Antes: moderation_take() buscaba las imágenes sin revisar recorriendo TODA storage.objects (231 mil archivos,
-- 241 MB) en cada corrida (cada 2 min) y cruzándola con image_moderation. ~270 MB leídos del disco por corrida:
-- vaciaba la caché de la base y fue lo que más gastó Disk IO en los incidentes del 12 y 13/12.
--
-- Ahora:
--  1) Cada imagen original que se sube entra sola a la cola (`image_moderation`, status 'pending', tries 0) con un
--     trigger AFTER INSERT/UPDATE en storage.objects. Las miniaturas (.v1a/.v1s…webp) y las fotos de Explorar
--     (explore-thumb.jpg) no entran, igual que antes. Si un archivo se reemplaza con otro contenido (misma ruta,
--     nueva versión) y ya estaba aprobado o con error, vuelve a la cola (antes se escapaba).
--     El trigger nunca rompe una subida: si algo falla, deja un aviso en el log y la subida sigue.
--  2) moderation_take() lee SOLO la cola (índice parcial chico) y va a storage.objects por nombre exacto (índice
--     existente idx_objects_bucket_id_name, de ahí el collate "C") para leer el tipo y confirmar que el archivo sigue ahí.
--     FOR UPDATE SKIP LOCKED: dos corridas a la vez nunca toman el mismo archivo.
--     Mismas reglas que antes: pendientes cada 5 min y errores cada 10 min, hasta 4 intentos; las más nuevas primero.
--     Un archivo que ya no existe sale de la cola como error 'gone' (no va a la lista pública de ocultas).
--
-- No recorre Storage, no reprocesa nada viejo, no toca los 10,5k 'pending' que ya agotaron sus 4 intentos.
-- moderate-images sigue cada 2 min, sin cambios en la edge function.
--
-- Aplicar en este orden (el índice va solo, fuera de una transacción):
--   A) el bloque «Trigger»  →  B) esperar 1 corrida de moderate-images (≤ 2 min: la función vieja encola lo que se
--   subió antes del trigger)  →  C) el índice  →  D) la función nueva.
-- Volver atrás: drop trigger moderation_enqueue on storage.objects; y la moderation_take de
-- 20261129010000_thumb_variants.sql.

-- ── A) Trigger ───────────────────────────────────────────────────────────────────────────────────────────────
create or replace function public._moderation_enqueue() returns trigger
language plpgsql security definer set search_path = '' as $$
declare ow uuid; re constant text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
begin
  if coalesce(new.metadata->>'mimetype', '') !~ '^image/(jpeg|png|webp|gif|avif)$'
     or new.name like '%/explore-thumb.jpg' or public.is_thumb_variant(new.name) then
    return null;
  end if;
  -- Un UPDATE que no cambia el contenido (versión) ni el tipo no hace nada.
  if tg_op = 'UPDATE' and new.version is not distinct from old.version
     and coalesce(old.metadata->>'mimetype', '') ~ '^image/(jpeg|png|webp|gif|avif)$' then
    return null;
  end if;
  begin
    ow := case when split_part(new.name, '/', 1) ~ re then split_part(new.name, '/', 1)::uuid
               when new.owner_id ~ re then new.owner_id::uuid end;
    insert into public.image_moderation as m (name, owner_id, status, tries, uploaded_at, backfill, checked_at)
    values (new.name, ow, 'pending', 0, coalesce(new.created_at, now()), false, now())
    on conflict (name) do update set status = 'pending', tries = 0, checked_at = now(), uploaded_at = excluded.uploaded_at
      where m.status in ('ok', 'error');
  exception when others then
    raise warning 'moderation_enqueue % : %', new.name, sqlerrm;
  end;
  return null;
end $$;
revoke all on function public._moderation_enqueue() from public, anon, authenticated;

drop trigger if exists moderation_enqueue on storage.objects;
create trigger moderation_enqueue after insert or update of metadata, version on storage.objects
  for each row when (new.bucket_id = 'canvas-assets') execute function public._moderation_enqueue();

-- ── C) Índice (llamada aparte: CONCURRENTLY no corre dentro de una transacción) ──────────────────────────────
-- Solo las filas que todavía se pueden tomar (hoy ~600 de 97 mil).
create index concurrently if not exists image_moderation_queue on public.image_moderation (uploaded_at desc nulls last)
  where status in ('pending', 'error') and tries < 4;

-- ── D) Función nueva ─────────────────────────────────────────────────────────────────────────────────────────
create or replace function public.moderation_take(p_secret text, p_limit int default 20)
returns table (name text, owner_id uuid, mimetype text, backfill boolean)
language plpgsql volatile security definer set search_path = public as $$
declare lim int := least(greatest(coalesce(p_limit, 20), 1), 60);
begin
  perform public.moderation_check_secret(p_secret);
  return query
  with q as (
    select m.name from public.image_moderation m
    where m.status in ('pending', 'error') and m.tries < 4
      and ((m.status = 'pending' and (m.tries = 0 or m.checked_at < now() - interval '5 minutes'))
        or (m.status = 'error' and m.checked_at < now() - interval '10 minutes'))
    order by m.uploaded_at desc nulls last
    limit lim
    for update of m skip locked
  ),
  j as (
    select q.name, o.metadata->>'mimetype' mt, o.name is not null present
    from q left join storage.objects o on o.bucket_id = 'canvas-assets' and o.name = q.name collate "C"
  ),
  gone as (
    update public.image_moderation m set status = 'error', tries = 4, action = 'gone', checked_at = now()
    from j where m.name = j.name and not j.present
    returning m.name
  ),
  upd as (
    update public.image_moderation m set status = 'pending', tries = m.tries + 1, checked_at = now()
    from j where m.name = j.name and j.present
    returning m.name, m.owner_id, m.backfill
  )
  select upd.name, upd.owner_id, j.mt, upd.backfill from upd join j on j.name = upd.name;
end $$;
revoke all on function public.moderation_take(text, int) from public, anon, authenticated;
grant execute on function public.moderation_take(text, int) to service_role;
