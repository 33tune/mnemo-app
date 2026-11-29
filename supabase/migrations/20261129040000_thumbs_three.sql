-- Miniaturas v1, versión corta (2026-11-29, pedido del usuario: "no me gusta que se hagan tantas copias"): de 8 copias
-- por imagen a 3 como máximo — a400 (animada, chica), a960 (animada, mediana) y s240 (quieta, Fragmentos) — y solo
-- las que quedan MÁS LIVIANAS que la original; si no, la app usa la original. APLICADA.
-- Las sobrantes las borra la función `thumbs-prune` (por la API de Storage) con thumbs_prune_list.

-- Which of the kept copies exist (the phone profile chooses copy or original with this).
create or replace function public.thumbs_ready(p_names text[]) returns setof text
language sql stable security definer set search_path = '' as $$
  select o.name from storage.objects o
  where o.bucket_id = 'canvas-assets'
    and o.name = any (select n || s from unnest((p_names)[1:400]) n, unnest(array['.v1a400.webp', '.v1a960.webp', '.v1s240.webp']) s);
$$;
grant execute on function public.thumbs_ready(text[]) to anon, authenticated;

-- Copies to delete: the sizes no longer used, and kept sizes not lighter than their original.
create or replace function public.thumbs_prune_list(p_secret text, p_limit int default 1000) returns setof text
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.moderation_check_secret(p_secret);
  return query
  select v.name from storage.objects v
  left join storage.objects o on o.bucket_id = 'canvas-assets' and o.name = public.thumb_variant_original(v.name)
  where v.bucket_id = 'canvas-assets' and public.is_thumb_variant(v.name)
    and (v.name !~ '\.v1(a400|a960|s240)\.webp$'
         or (o.name is not null and (v.metadata->>'size')::bigint >= (o.metadata->>'size')::bigint))
  limit least(greatest(coalesce(p_limit, 1000), 1), 1000);
end $$;
revoke all on function public.thumbs_prune_list(text, int) from public;
grant execute on function public.thumbs_prune_list(text, int) to anon;

-- Admin: per person, only the original pictures (not their copies).
create or replace function public.admin_space()
 returns jsonb language plpgsql stable security definer set search_path to 'public', 'auth', 'storage'
as $function$
begin
  perform public.admin_guard();
  return jsonb_build_object(
    'db', pg_database_size(current_database()),
    'tables', (select coalesce(jsonb_agg(x order by (x->>'bytes')::bigint desc), '[]') from (
      select jsonb_build_object('name', n.nspname || '.' || c.relname, 'bytes', pg_total_relation_size(c.oid), 'rows', coalesce(s.n_live_tup, 0)) x
      from pg_class c join pg_namespace n on n.oid = c.relnamespace left join pg_stat_user_tables s on s.relid = c.oid
      where n.nspname in ('public', 'auth', 'storage') and c.relkind = 'r'
      order by pg_total_relation_size(c.oid) desc limit 20) q),
    'files', (select coalesce(sum((metadata->>'size')::bigint), 0) from storage.objects),
    'file_count', (select count(*) from storage.objects where not public.is_thumb_variant(name)),
    'thumbs', (select coalesce(sum((metadata->>'size')::bigint), 0) from storage.objects where public.is_thumb_variant(name)),
    'by_user', (select coalesce(jsonb_agg(x order by (x->>'bytes')::bigint desc), '[]') from (
      select jsonb_build_object('handle', public.admin_handle(case when f ~ '^[0-9a-f-]{36}$' then f::uuid end), 'folder', f,
        'bytes', sum((metadata->>'size')::bigint), 'files', count(*)) x
      from (select split_part(name, '/', 1) f, metadata from storage.objects
            where bucket_id = 'canvas-assets' and name like '%/%' and not public.is_thumb_variant(name)) o
      group by f order by sum((metadata->>'size')::bigint) desc limit 20) q),
    'root_files', (select count(*) from storage.objects where bucket_id = 'canvas-assets' and name not like '%/%')
  );
end $function$;

-- Admin › Usuarios: "archivos" = only originals.
do $$
declare d text := pg_get_functiondef('public.admin_users_v2'::regproc);
begin
  if position('is_thumb_variant' in d) = 0 then
    execute replace(d, '(storage.foldername(o.name))[1] = u.id::text)', '(storage.foldername(o.name))[1] = u.id::text and not public.is_thumb_variant(o.name))');
  end if;
end $$;
