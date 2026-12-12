-- Alma: stats más rápidas (2026-12-12). En @nico alma_me tardaba ~2 s por vuelta.
--  - Las stats de hoy se guardan 10 min (stats_at); no se recalculan en cada apertura.
--  - Likes recibidos: solo de posts de los últimos 14 días (antes 60).
--  - Índice profile_views (profile_user_id, viewed_at): creado aparte con CONCURRENTLY (ver abajo, comentado).
-- create index concurrently if not exists profile_views_profile_at on public.profile_views (profile_user_id, viewed_at);

alter table public.alma_state add column if not exists stats_at timestamptz;

create or replace function public._alma_stats(u uuid, dd date, pk text, eq text[]) returns jsonb
language sql stable security definer set search_path = public as $$
  with w as (select public._alma_from(dd - 6) a, public._alma_from(dd + 1) b),
  ev as (
    select public._alma_day(x.created_at) d, k
    from public.comments x cross join w
    cross join lateral unnest(array[
      case when x.parent_id is not null then 'rg' when x.profile_user_id <> u then 'wg' else 'pg' end,
      case when x.parent_id is null and x.profile_user_id = u and (x.style is not null or x.attach is not null) then 'sg' end,
      case when extract(hour from x.created_at at time zone 'America/Argentina/Buenos_Aires') < 5 then 'nt' end]) k
    where x.author_user_id = u and x.created_at >= w.a and x.created_at < w.b and k is not null
    union all
    select public._alma_day(l.created_at), k
    from public.comment_likes l cross join w
    cross join lateral unnest(array['lg', case when extract(hour from l.created_at at time zone 'America/Argentina/Buenos_Aires') < 5 then 'nt' end]) k
    where l.user_id = u and l.created_at >= w.a and l.created_at < w.b and k is not null
    union all
    select public._alma_day(n.created_at), 'ng' from public.note_its n, w
    where n.author_user_id = u and n.owner_user_id <> u and n.created_at >= w.a and n.created_at < w.b
    union all
    select public._alma_day(l.created_at), 'lr' from public.comment_likes l join public.comments c on c.id = l.comment_id, w
    where c.author_user_id = u and c.created_at > w.a - interval '14 days' and l.user_id <> u and l.created_at >= w.a and l.created_at < w.b
    union all
    select public._alma_day(r.created_at), 'rr' from public.reposts r, w
    where r.owner_id = u and r.user_id <> u and r.created_at >= w.a and r.created_at < w.b
    union all
    select public._alma_day(x.created_at), 'cr' from public.comments x, w
    where x.profile_user_id = u and x.author_user_id <> u and x.created_at >= w.a and x.created_at < w.b
    union all
    select public._alma_day(f.created_at), 'fr' from public.favorites f, w
    where f.target_user_id = u and f.user_id <> u and f.created_at >= w.a and f.created_at < w.b
    union all
    select public._alma_day(v.viewed_at), 'vr' from (
      select viewed_at from public.profile_views, w
      where profile_user_id = u and viewer_user_id is distinct from u and viewed_at >= w.a and viewed_at < w.b limit 2000) v
    union all
    select public._alma_day(c.updated_at), 'cd' from public.canvases c, w
    where c.user_id = u and c.updated_at >= w.a and c.updated_at < w.b
  ),
  n as (
    select d,
      count(*) filter (where k = 'lr') lr, count(*) filter (where k = 'rr') rr, count(*) filter (where k = 'cr') cr,
      count(*) filter (where k = 'fr') fr, count(*) filter (where k = 'vr') vr,
      count(*) filter (where k = 'rg') rg, count(*) filter (where k = 'wg') wg, count(*) filter (where k = 'ng') ng,
      count(*) filter (where k = 'pg') pg, count(*) filter (where k = 'sg') sg, count(*) filter (where k = 'cd') cd,
      count(*) filter (where k = 'lg') lg, count(*) filter (where k = 'nt') nt
    from ev group by d
  ),
  p as (
    select dd - d as g,
      least(40, 3 * lr + 6 * rr + 4 * cr)
        * (case when 'cable-gate' = any(eq) then 1.25 else 1 end) * (case when d = dd and pk = 'senal-fuerte' then 2 else 1 end) as hype,
      least(40, 10 * fr + least(vr, 15))
        * (case when 'heart-glasses' = any(eq) then 1.25 else 1 end) * (case when d = dd and pk = 'senal-fuerte' then 2 else 1 end) as charm,
      least(40, 6 * rg + 8 * wg + 8 * ng)
        * (case when 'usb-ribbon' = any(eq) then 1.25 else 1 end) * (case when d = dd and pk = 'hora-azul' then 2 else 1 end) as bond,
      least(40, 10 * least(pg, 3) + 5 * least(sg, 3) + 10 * least(cd, 1))
        * (case when 'dish-flower' = any(eq) then 1.25 else 1 end) * (case when d = dd and pk = 'nota' then 2 else 1 end) as craft,
      least(40, 2 * lg + case when nt > 0 then 12 else 0 end)
        * (case when 'flip-phone' = any(eq) and extract(isodow from d) in (6, 7) then 2 else 1 end) * (case when d = dd and pk = 'corazon' then 2 else 1 end) as void
    from n where d between dd - 6 and dd
  ),
  z as (select case when 'hair-plug' = any(eq) then 0.85 else 0.75 end dec)
  select jsonb_build_object(
    'hype', least(100, round(coalesce(sum(hype * power(dec, g)), 0)))::int,
    'charm', least(100, round(coalesce(sum(charm * power(dec, g)), 0)))::int,
    'bond', least(100, round(coalesce(sum(bond * power(dec, g)), 0)))::int,
    'craft', least(100, round(coalesce(sum(craft * power(dec, g)), 0)))::int,
    'void', least(100, round(coalesce(sum(void * power(dec, g)), 0)))::int)
  from z left join p on true
$$;

create or replace function public._alma_tick(u uuid) returns public.alma_state
language plpgsql security definer set search_path = public as $$
declare
  st public.alma_state; cfg jsonb := public._alma_cfg();
  today date := public._alma_day(now()); d date; pk text; s jsonb;
  lt timestamp := now() at time zone 'America/Argentina/Buenos_Aires';
  opts text[]; pw text; i int; ws text[] := '{}'; ats int[];
begin
  select * into st from public.alma_state where user_id = u for update;
  if not found or st.senda is null then return st; end if;

  -- 1) Días cuidados que faltaba contar (desde que empezó; como mucho los últimos 3 días) y hoy.
  d := greatest(coalesce(st.checked, today - 1) + 1, today - 3, public._alma_day(st.started_at));
  while d < today loop
    if st.credited is distinct from d then
      pk := case when st.card_day = d then st.pick end;
      s := public._alma_stats(u, d, pk, st.equipped);
      if public._alma_care_n(s) >= public._alma_care_need(pk, st.equipped) then
        st.frags := st.frags + case when pk = 'doble' then 2 else 1 end; st.credited := d;
      end if;
    end if;
    d := d + 1;
  end loop;
  st.checked := today - 1;
  if st.card_day is distinct from today then
    st.card_day := today; st.pick := null; st.rerolled := false; st.hand := public._alma_draw();
  end if;
  -- Hoy: se recalcula como mucho cada 10 min (o si cambió el día).
  if st.stats is null or st.stats_at is null or st.stats_at < now() - interval '10 minutes' or public._alma_day(st.stats_at) <> today then
    st.stats := public._alma_stats(u, today, st.pick, st.equipped); st.stats_at := now();
  end if;
  if st.credited is distinct from today and public._alma_care_n(st.stats) >= public._alma_care_need(st.pick, st.equipped) then
    st.frags := st.frags + case when st.pick = 'doble' then 2 else 1 end; st.credited := today;
  end if;
  st.senda := coalesce(public._alma_top(st.stats), st.senda);

  -- 2) Subir de lugar (se frena si hay una bifurcación sin elegir). Títulos y poderes del árbol de tu stat más alta.
  ats := array(select x::int from jsonb_array_elements_text(cfg->'powerAt') x);
  while st.layer < 13 and st.pending is null and st.frags >= (cfg->'need'->>(st.layer - 1))::int loop
    st.frags := st.frags - (cfg->'need'->>(st.layer - 1))::int;
    st.layer := st.layer + 1;
    opts := array(select jsonb_array_elements_text(cfg->'trees'->st.senda->(st.layer::text)));
    if cardinality(opts) = 1 then
      if opts[1] = any(st.titles) then  -- ya lo tenía (cambió su stat más alta): uno del mismo Layer de otro árbol
        opts := array(select t from jsonb_each(cfg->'trees') e, jsonb_array_elements_text(e.value->(st.layer::text)) t
                      where not (t = any(st.titles)) order by random() limit 1);
      end if;
      st.titles := st.titles || opts;
    elsif cardinality(opts) = 2 then
      st.pending := opts;
    end if;
    i := array_position(ats, st.layer::int);
    if i is not null then
      pw := cfg->'powers'->st.senda->>(i - 1);
      if pw is null or pw = any(st.powers) then
        pw := (select x from jsonb_array_elements_text(cfg->'allPowers') x where not (x = any(st.powers)) order by random() limit 1);
      end if;
      if pw is not null then
        st.powers := st.powers || pw;
        if cardinality(st.equipped) < public._alma_slots(st.layer, u) then st.equipped := st.equipped || pw; end if;
      end if;
    end if;
  end loop;

  -- 3) Secretos.
  if not ('unknown-signal' = any(st.titles)) and exists (select 1 from public.comments where author_user_id = u and created_at >= st.started_at
      and to_char(created_at at time zone 'America/Argentina/Buenos_Aires', 'HH24:MI') = '03:33') then ws := ws || 'unknown-signal'::text; end if;
  if not ('last-train' = any(st.titles)) and exists (select 1 from public.comments where author_user_id = u and created_at >= st.started_at
      and to_char(created_at at time zone 'America/Argentina/Buenos_Aires', 'HH24:MI') = '23:59') then ws := ws || 'last-train'::text; end if;
  if not ('glitch-angel' = any(st.titles)) and exists (select 1 from public.comments c where c.author_user_id = u and c.created_at >= st.started_at
      and c.parent_id is null and (select count(*) from public.comment_likes l where l.comment_id = c.id) >= 30) then ws := ws || 'glitch-angel'::text; end if;
  if not ('error-404' = any(st.titles)) and to_char(lt, 'HH24:MI') = '04:04' then ws := ws || 'error-404'::text; end if;
  if extract(hour from lt) = 3 and not (lt::date = any(st.nights)) then st.nights := (st.nights || lt::date)[1:10]; end if;
  if not ('insomnia' = any(st.titles)) and cardinality(st.nights) >= 3 then ws := ws || 'insomnia'::text; end if;
  if not ('afterglow' = any(st.titles)) and st.layer >= 13 then ws := ws || 'afterglow'::text; end if;
  if cardinality(ws) > 0 then
    st.titles := st.titles || ws;
    if st.hint = any(ws) then st.hint := null; end if;
    if not ('cursed-tape' = any(st.powers))
       and (select count(*) from unnest(st.titles) t where t = any(array(select jsonb_array_elements_text(cfg->'secrets')))) >= 3 then
      st.powers := st.powers || 'cursed-tape'::text;
    end if;
  end if;

  update public.alma_state set frags = st.frags, credited = st.credited, checked = st.checked, layer = st.layer, titles = st.titles,
    pending = st.pending, powers = st.powers, equipped = st.equipped, card_day = st.card_day, hand = st.hand, pick = st.pick,
    rerolled = st.rerolled, hint = st.hint, nights = st.nights, stats = st.stats, stats_at = st.stats_at, senda = st.senda, last_open = now()
  where user_id = u;
  return st;
end $$;

create or replace function public.alma_start(p_senda text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); cfg jsonb := public._alma_cfg(); t text[]; pw text; k text; s jsonb;
begin
  if me is null then raise exception 'not_signed_in'; end if;
  s := public._alma_stats(me, public._alma_day(now()), null, '{}');
  k := coalesce(public._alma_top(s), public._alma_recommend(me), 'bond');
  t := array(select jsonb_array_elements_text(cfg->'trees'->k->'1'));
  pw := cfg->'powers'->k->>0;
  insert into public.alma_state (user_id, senda, started_at, titles, powers, equipped, checked, seen, stats, stats_at)
  values (me, k, now(), t, array[pw], array[pw], public._alma_day(now()) - 1, '{}', s, now())
  on conflict (user_id) do update set senda = excluded.senda, started_at = now(), titles = excluded.titles, powers = excluded.powers,
    equipped = excluded.equipped, checked = excluded.checked, layer = 1, frags = 0, credited = null, pending = null, title = null, seen = '{}',
    stats = excluded.stats, stats_at = now()
  where public.alma_state.senda is null;
  return public.alma_me();
end $$;

-- Al elegir carta, equipar o empezar algo que cambia las stats de hoy: que se recalculen en la próxima apertura.
create or replace function public._alma_stats_stale() returns trigger language plpgsql as $$
begin
  if new.pick is distinct from old.pick or new.equipped is distinct from old.equipped then new.stats_at := null; end if;
  return new;
end $$;
drop trigger if exists alma_state_stats_stale on public.alma_state;
create trigger alma_state_stats_stale before update on public.alma_state for each row execute function public._alma_stats_stale();

revoke all on function public._alma_stats(uuid, date, text, text[]) from public, anon, authenticated;
revoke all on function public._alma_tick(uuid) from public, anon, authenticated;
revoke all on function public.alma_start(text) from public, anon;
grant execute on function public.alma_start(text) to authenticated;
