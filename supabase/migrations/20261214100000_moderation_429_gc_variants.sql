-- 2026-12-14 (pedido del usuario: «arregla esos errores»).
--
-- 1) Moderación: cuando OpenAI responde 429 (límite), moderate-images dejaba las imágenes ya tomadas sin revisar,
--    pero moderation_take ya les había gastado un intento. Con 4 intentos gastados así quedaban 'pending' para
--    siempre (10.483 al 14/12: 6.602 subidas del 29/11 al 1/12 y 3.881 del backfill viejo). Ahora la función
--    devuelve esos intentos (moderation_release) y las trabadas vuelven a la cola UNA vez, marcadas como backfill:
--    si alguna resulta prohibida se borra, pero sin avisos ni baneos por algo de hace dos semanas.
--    Van detrás de las subidas nuevas (la cola ordena por uploaded_at desc): 24 cada 2 min, ~15 h en total.
--
-- 2) Limpieza global (storage-gc, cron diario 07:17): storage_gc_candidates juntaba TODAS las salas, ops y
--    perfiles en un solo texto gigante y fallaba (500). Las fotos sin uso ya las borra la limpieza de cada persona
--    (runStorageCleanup, con todos sus datos leídos completos). Acá queda solo lo que esa no puede ver: miniaturas
--    cuyo original ya no existe. Nada de buscar en un texto gigante.

create or replace function public.moderation_release(p_secret text, p_names text[])
returns integer language plpgsql security definer set search_path = 'public' as $$
declare n int;
begin
  perform public.moderation_check_secret(p_secret);
  update public.image_moderation m set tries = greatest(m.tries - 1, 0)
    where m.name = any(p_names) and m.status = 'pending';
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.moderation_release(text, text[]) from public, anon, authenticated;

update public.image_moderation
   set tries = 0, backfill = true
 where status = 'pending' and tries >= 4;

-- (Aplicada en dos pasos: moderation_429_gc_variants y storage_gc_cursor.) Buscar huérfanas en todo el bucket de
-- una vez tardaba ~16 s y la base corta a los 8 s: cada corrida revisa la tanda siguiente de 8.000 archivos en orden
-- de nombre (una miniatura queda justo después de su original) y guarda dónde quedó (storage_gc_cursor). ~2 s.
create table if not exists public.storage_gc_cursor (id int primary key default 1 check (id = 1), last_name text not null default '');
alter table public.storage_gc_cursor enable row level security;
revoke all on public.storage_gc_cursor from anon, authenticated;
insert into public.storage_gc_cursor (id, last_name) values (1, '') on conflict do nothing;

drop function if exists public.storage_gc_candidates(text, integer);
create function public.storage_gc_candidates(p_secret text, p_limit integer default 500)
 returns setof text
 language plpgsql volatile security definer set search_path to ''
as $function$
declare
  v_secret text;
  v_last text;
  v_next text;
  v_n int;
begin
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'storage_gc_secret';
  if v_secret is null or p_secret is distinct from v_secret then
    raise exception 'forbidden';
  end if;
  select last_name into v_last from public.storage_gc_cursor where id = 1 for update;
  v_last := coalesce(v_last, '');
  select count(*), max(s.name collate "C") into v_n, v_next from (
    select o.name from storage.objects o
    where o.bucket_id = 'canvas-assets' and o.name collate "C" > v_last collate "C"
    order by o.name collate "C" limit 8000) s;
  update public.storage_gc_cursor set last_name = case when v_n < 8000 then '' else v_next end where id = 1;
  return query
    select s.name from (
      select o.name, o.created_at from storage.objects o
      where o.bucket_id = 'canvas-assets' and o.name collate "C" > v_last collate "C"
      order by o.name collate "C" limit 8000) s
    where s.created_at < now() - interval '24 hours'
      and public.is_thumb_variant(s.name)
      and not exists (
        select 1 from storage.objects x
        where x.bucket_id = 'canvas-assets' and x.name collate "C" = public.thumb_variant_original(s.name) collate "C")
    limit greatest(1, least(p_limit, 1000));
end;
$function$;
revoke all on function public.storage_gc_candidates(text, integer) from public, anon, authenticated;
grant execute on function public.storage_gc_candidates(text, integer) to service_role;
