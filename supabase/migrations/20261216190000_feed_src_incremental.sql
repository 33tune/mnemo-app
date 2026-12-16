-- Feed fase 1 · src_ok incremental (2026-12-16)
--
-- Antes: feed_src_ok_refresh leía enteras canvases, reposts y resource_events en cada corrida y reescribía 300 filas
-- (casi siempre con el mismo valor). Además detectaba ediciones por canvases.updated_at, que NO es confiable: hay
-- guardados que a propósito no lo tocan (CanvasBoard), funciones de la base que cambian data sin tocarlo (recortes de
-- Premium, lapse ticks, admin_rename) y el valor lo pone el reloj del navegador.
--
-- Ahora la señal de cambio es xmin de la fila de la sala: Postgres lo cambia en CADA update, venga de donde venga.
--   · feed_src_canvas guarda, por dueño, el xmin con el que se revisaron sus filas.
--   · Cada corrida: dueños cuyo xmin actual es distinto del anotado (o sala nueva / borrada) → se revisan sus filas
--     (índices reposts_owner_idx y resource_events_pkey) → recién al final se anota el xmin VISTO AL EMPEZAR.
--     Si la sala cambia durante la corrida, su xmin nuevo es distinto del anotado y la próxima la revisa.
--   · Filas nuevas (src_ok null) de las últimas 72 h: índices reposts_created_at_idx y resource_events_new.
--   · Repaso de seguridad: 20 filas por corrida (5 reposts + 15 resource_events) recorriendo por clave primaria con un
--     cursor (feed_src_cursor); al llegar al final vuelve a empezar.
--   · Solo se hace UPDATE si el valor cambió.
--   · Todo va en un único bloque: si algo falla, se deshacen juntos los updates, lo anotado y el cursor (no avanza nada).
--   · Un candado (advisory lock) impide dos corridas a la vez: la segunda sale sin hacer nada.
-- La fila del cron feed-post-stats no cambia: sigue llamando a public.feed_src_ok_refresh().

-- ── Parte A: estado (inerte hasta la parte B) ──
create table if not exists public.feed_src_canvas (
  user_id uuid primary key,
  cx xid not null,
  checked_at timestamptz not null default now()
);
create table if not exists public.feed_src_cursor (
  id int primary key default 1 check (id = 1),
  rep_after uuid,
  ev_owner uuid,
  ev_rkey text,
  updated_at timestamptz not null default now()
);
insert into public.feed_src_cursor (id) values (1) on conflict (id) do nothing;
alter table public.feed_src_canvas enable row level security;
alter table public.feed_src_cursor enable row level security;
revoke all on public.feed_src_canvas from public, anon, authenticated;
revoke all on public.feed_src_cursor from public, anon, authenticated;

-- Siembra: primero se anota el xmin de cada sala y DESPUÉS se revisan todas las filas contra la sala actual.
-- (Si una sala cambia entre los dos pasos, su xmin ya no coincide con el anotado y la primera corrida la revisa.)
insert into public.feed_src_canvas (user_id, cx)
select c.user_id, c.xmin from public.canvases c where c.type = 'space'
on conflict (user_id) do nothing;

update public.reposts r set src_ok = v.ok, src_checked_at = now()
from (select id, public.resource_src_ok(owner_id, src) ok from public.reposts where kind = 'resource') v
where r.id = v.id and r.src_ok is distinct from v.ok;

update public.resource_events e set src_ok = v.ok, src_checked_at = now()
from (select owner_id, rkey, public.resource_src_ok(owner_id, src) ok from public.resource_events where not backfill) v
where e.owner_id = v.owner_id and e.rkey = v.rkey and e.src_ok is distinct from v.ok;

-- ── Parte B: la función incremental (mismo nombre y firma que antes) ──
-- enable_mergejoin = off solo dentro de esta función: con LIMIT el planificador elegía un merge join por índices
-- (≈39 mil páginas); con hash join son ≈3 mil (una lectura secuencial de canvases, sin abrir el JSON).
create or replace function public.feed_src_ok_refresh(p_max int default 300) returns int
language plpgsql security definer set search_path = public set enable_mergejoin = off as $$
declare
  lim int := greatest(1, least(coalesce(p_max, 300), 2000));
  own uuid[]; cxs xid[];
  cur record;
  rep_ids uuid[]; ev_o uuid[]; ev_k text[];
  n int := 0; k int;
begin
  -- Una sola corrida a la vez (se suelta sola al terminar la transacción).
  if not pg_try_advisory_xact_lock(hashtext('feed_src_ok_refresh')) then return 0; end if;
  begin
    -- 1) Salas que cambiaron desde lo anotado (xmin distinto), salas nuevas y salas borradas.
    select coalesce(array_agg(q.u), '{}'), coalesce(array_agg(q.x), '{}') into own, cxs from (
      select coalesce(c.user_id, s.user_id) u, c.xmin x
      from (select user_id, xmin from public.canvases where type = 'space') c
      full join public.feed_src_canvas s on s.user_id = c.user_id
      where s.user_id is null or c.user_id is null or s.cx <> c.xmin
      limit lim) q;

    -- 2) Sus filas, contra la sala de ahora. Solo se escribe si el valor cambió.
    if cardinality(own) > 0 then
      update public.reposts r set src_ok = v.ok, src_checked_at = now()
      from (select id, public.resource_src_ok(owner_id, src) ok from public.reposts
            where kind = 'resource' and owner_id = any (own)) v
      where r.id = v.id and r.src_ok is distinct from v.ok;
      get diagnostics k = row_count; n := n + k;

      update public.resource_events e set src_ok = v.ok, src_checked_at = now()
      from (select owner_id, rkey, public.resource_src_ok(owner_id, src) ok from public.resource_events
            where not backfill and owner_id = any (own)) v
      where e.owner_id = v.owner_id and e.rkey = v.rkey and e.src_ok is distinct from v.ok;
      get diagnostics k = row_count; n := n + k;

      -- 3) Recién ahora se anota el xmin visto en el paso 1 (no el de ahora).
      delete from public.feed_src_canvas s using unnest(own, cxs) t(u, x) where s.user_id = t.u and t.x is null;
      insert into public.feed_src_canvas (user_id, cx, checked_at)
      select t.u, t.x, now() from unnest(own, cxs) t(u, x) where t.x is not null
      on conflict (user_id) do update set cx = excluded.cx, checked_at = excluded.checked_at;
    end if;

    -- 4) Filas nuevas todavía sin calcular.
    update public.reposts r set src_ok = public.resource_src_ok(r.owner_id, r.src), src_checked_at = now()
    where r.kind = 'resource' and r.created_at > now() - interval '72 hours' and r.src_ok is null;
    get diagnostics k = row_count; n := n + k;

    update public.resource_events e set src_ok = public.resource_src_ok(e.owner_id, e.src), src_checked_at = now()
    where not e.backfill and e.created_at > now() - interval '72 hours' and e.src_ok is null;
    get diagnostics k = row_count; n := n + k;

    -- 5) Repaso de seguridad: 5 reposts + 15 resource_events por clave primaria, desde el cursor.
    select c.rep_after, c.ev_owner, c.ev_rkey into cur from public.feed_src_cursor c where c.id = 1 for update;

    select array_agg(q.id order by q.id) into rep_ids from (
      select r.id from public.reposts r
      where r.kind = 'resource' and (cur.rep_after is null or r.id > cur.rep_after)
      order by r.id limit 5) q;
    if rep_ids is not null then
      update public.reposts r set src_ok = v.ok, src_checked_at = now()
      from (select id, public.resource_src_ok(owner_id, src) ok from public.reposts where id = any (rep_ids)) v
      where r.id = v.id and r.src_ok is distinct from v.ok;
      get diagnostics k = row_count; n := n + k;
    end if;

    select array_agg(q.owner_id order by q.owner_id, q.rkey), array_agg(q.rkey order by q.owner_id, q.rkey)
      into ev_o, ev_k from (
      select e.owner_id, e.rkey from public.resource_events e
      where not e.backfill and (cur.ev_owner is null or (e.owner_id, e.rkey) > (cur.ev_owner, cur.ev_rkey))
      order by e.owner_id, e.rkey limit 15) q;
    if ev_o is not null then
      update public.resource_events e set src_ok = v.ok, src_checked_at = now()
      from (select x.owner_id, x.rkey, public.resource_src_ok(x.owner_id, x.src) ok
            from public.resource_events x join unnest(ev_o, ev_k) t(o, r) on x.owner_id = t.o and x.rkey = t.r) v
      where e.owner_id = v.owner_id and e.rkey = v.rkey and e.src_ok is distinct from v.ok;
      get diagnostics k = row_count; n := n + k;
    end if;

    -- El cursor avanza en la misma transacción; si llegó al final (menos filas que el lote), vuelve a empezar.
    update public.feed_src_cursor set
      rep_after = case when coalesce(cardinality(rep_ids), 0) < 5 then null else rep_ids[5] end,
      ev_owner  = case when coalesce(cardinality(ev_o), 0) < 15 then null else ev_o[15] end,
      ev_rkey   = case when coalesce(cardinality(ev_o), 0) < 15 then null else ev_k[15] end,
      updated_at = now()
    where id = 1;
  exception when others then
    -- Se deshace TODO lo de este bloque (updates, xmin anotados y cursor); el cron de estadísticas sigue.
    raise warning 'feed_src_ok_refresh: % (%)', sqlerrm, sqlstate;
    return -1;
  end;
  return n;
end $$;
revoke all on function public.feed_src_ok_refresh(int) from public, anon, authenticated;
