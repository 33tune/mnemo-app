-- Espacio por cuenta y recompresión (2026-11-30). APLICADAS (`my_storage_bytes`, `recompress_candidates`).
-- my_storage_bytes: lo que ocupan MIS archivos (sin miniaturas), para el tope de 100 MB antes de subir.
create or replace function public.my_storage_bytes() returns bigint
language sql stable security definer set search_path = '' as $$
  select coalesce(sum((o.metadata->>'size')::bigint), 0)::bigint from storage.objects o
  where o.bucket_id = 'canvas-assets' and auth.uid() is not null
    and o.name collate "C" >= auth.uid()::text || '/' and o.name collate "C" < auth.uid()::text || '0'
    and not public.is_thumb_variant(o.name);
$$;
revoke all on function public.my_storage_bytes() from public, anon;
grant execute on function public.my_storage_bytes() to authenticated;

-- Recompresión única de imágenes pesadas EN SU LUGAR (mismo nombre). FRENADA tras 18 archivos: 13 PNG animados (APNG)
-- de una cuenta quedaron quietos (sharp no lee la animación APNG; los originales no se pueden recuperar). La edge
-- function `recompress-once` responde 410. recompress_done guarda lo hecho (before / after).
create table if not exists public.recompress_done (name text primary key, before bigint, after bigint, at timestamptz default now());
alter table public.recompress_done enable row level security;
create or replace function public.recompress_candidates(p_secret text, p_limit int default 100)
returns table (name text, mimetype text, size bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.moderation_check_secret(p_secret);
  return query
  select o.name, o.metadata->>'mimetype', (o.metadata->>'size')::bigint
  from storage.objects o
  where o.bucket_id = 'canvas-assets' and o.name ~ '^[0-9a-f-]{36}/'
    and (o.metadata->>'mimetype') in ('image/gif', 'image/png', 'image/webp')
    and (o.metadata->>'size')::bigint > 2000000
    and not public.is_thumb_variant(o.name)
    and o.name not like '%/explore-thumb.jpg'
    and not exists (select 1 from public.recompress_done d where d.name = o.name)
  order by (o.metadata->>'size')::bigint desc
  limit least(greatest(coalesce(p_limit, 100), 1), 500);
end $$;
