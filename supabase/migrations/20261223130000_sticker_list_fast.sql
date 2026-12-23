-- Explorar › Stickers no carga (2026-12-23). PROPUESTA: SIN APLICAR.
-- sticker_list tardaba 4,3 s (563 mil lecturas) y la base corta a los 3 s: 162 errores en un día. Buscaba la imagen
-- dentro del JSON de la sala de TODOS los stickers (27.800) y contaba reposts / likes uno por uno, para mostrar 24.
-- Ahora: cuentas de una sola vez, se ordena, y la imagen se busca solo hasta juntar los que se muestran.
-- Mismas reglas y misma respuesta; sin tablas, índices ni tareas nuevas. El sorteo de «Para ti» sale de un hash de la
-- semilla (antes random()), así las páginas siguientes no repiten ni saltean.
create or replace function public.sticker_list(p_tab text default 'para', p_seed double precision default null, p_offset integer default 0, p_limit integer default 24)
returns table(owner_id uuid, rkey text, src text, reposts bigint, likes bigint, views integer, created_at timestamptz, fresh boolean)
language plpgsql security definer set search_path to 'public' as $$
declare lim int := least(greatest(coalesce(p_limit, 24), 1), 48); off int := greatest(coalesce(p_offset, 0), 0);
  seed bigint := (coalesce(p_seed, random()) * 1000000)::bigint; f record; img text; seen int := 0; sent int := 0;
begin
  -- Fila por fila y en orden: la imagen se busca en la sala solo hasta llenar la página. (Con un join el orden quedaba
  -- a criterio del plan que eligiera Postgres.)
  for f in
  with rp as materialized (select r.owner_id o, r.rkey k, count(*) n from public.reposts r where r.kind = 'resource' group by 1, 2),
  lk as materialized (select l.owner_id o, l.rkey k, count(*) n from public.resource_likes l group by 1, 2),
  base as materialized (
    select e.owner_id eo, e.rkey ek, e.views ev, e.created_at ec, coalesce(rp.n, 0) rn, coalesce(lk.n, 0) ln,
      (not e.backfill and e.created_at > now() - interval '3 days') fr
    from public.resource_events e
    join public.profiles p on p.user_id = e.owner_id
    join public.verified_users v on v.user_id = e.owner_id
    left join rp on rp.o = e.owner_id and rp.k = e.rkey
    left join lk on lk.o = e.owner_id and lk.k = e.rkey
    where e.rkey like 'st:%' and e.src is not null
      and p.handle not like 'temp\_%' and coalesce(p.onboarding_completed, false) and not coalesce(p.resources_hidden, false)
      and not exists (select 1 from public.banned_users b where b.user_id = e.owner_id)
      and not exists (select 1 from public.resource_meta m where m.owner_id = e.owner_id and m.rkey = e.rkey and (m.hidden or m.removed))
  )
  select q.* from (
    select b.*, (case p_tab
      when 'nuevos' then extract(epoch from b.ec)::double precision
      when 'reposteados' then (b.rn * 1000 + b.ln)::double precision
      when 'vistos' then b.ev::double precision
      else ln(greatest((hashtextextended(b.eo::text || b.ek, seed) & 1048575)::double precision / 1048576, 1e-9))
        / (1 + b.rn * 3 + b.ln + b.ev * 0.2 + case when b.fr then 6 else 0 end)::double precision
    end) sc
    from base b
  ) q order by q.sc desc, q.ec desc, q.eo, q.ek
  loop
    select x.src into img from public.resource_events x where x.owner_id = f.eo and x.rkey = f.ek;
    continue when not coalesce(public.resource_src_ok(f.eo, img), false);
    seen := seen + 1;
    continue when seen <= off;
    owner_id := f.eo; rkey := f.ek; src := img; reposts := f.rn; likes := f.ln; views := f.ev; created_at := f.ec; fresh := f.fr;
    return next;
    sent := sent + 1;
    exit when sent >= lim;
  end loop;
end $$;
