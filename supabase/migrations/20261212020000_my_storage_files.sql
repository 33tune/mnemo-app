-- Limpieza de archivos más rápida (2026-12-12): la limpieza diaria de cada persona (runStorageCleanup) listaba su
-- carpeta con storage.list(), que pasa por storage.search y tardaba 10–25 s; con muchas a la vez saturaba la base.
-- Esto lee lo mismo (primer nivel de "<uid>/" en canvas-assets) por el índice (bucket_id, name COLLATE "C"): ~50 ms.
-- Aplicada el 2026-12-12.
create or replace function public.my_storage_files() returns table (name text, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select o.name, o.created_at from storage.objects o
  where auth.uid() is not null and o.bucket_id = 'canvas-assets'
    and o.name collate "C" >= (auth.uid()::text || '/') collate "C"
    and o.name collate "C" < (auth.uid()::text || '0') collate "C"
    and strpos(substr(o.name, 38), '/') = 0
  order by o.name collate "C" limit 5000
$$;
revoke all on function public.my_storage_files() from public, anon;
grant execute on function public.my_storage_files() to authenticated;
