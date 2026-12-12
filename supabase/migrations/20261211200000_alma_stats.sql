-- Alma v3 (2026-12-11): 5 stats para cuidar (HYPE, CHARM, BOND, CRAFT, VOID) en vez de «senda» y «señal del día».
-- Pedido del usuario: «tendría que haber estadísticas que cuidar». Sobre 20261211180000_alma_v2.sql.
--  - Cada stat (0–100) sale de los últimos 7 días de juego: puntos del día (tope 40) × 0,75^días (lo de hoy pesa más).
--    Si no las cuidas, bajan solas. Nada se guarda por evento: se cuenta al abrir Alma con índices que ya existen.
--  - Día cuidado = care.need (4) stats con care.min (20) o más → 1 fragmento.
--  - La stat más alta (columna `senda`) decide qué títulos y poderes llegan al subir. Ya no se elige al empezar.
-- Para borrar todo: docs/alma/QUITAR.md.

alter table public.alma_state add column if not exists stats jsonb;

create or replace function public._alma_cfg() returns jsonb language sql immutable as $cfg$
  select '{"need":[2,3,3,4,4,5,5,5,6,6,6,7],"care":{"min":20,"need":4},"trees":{"void":{"1":["lurker"],"3":["night-owl"],"6":["wifi-phantom","static-saint"],"9":["ghost-powerlines"],"11":["nobody-knows","airplane-mode-heart"],"13":["last-online"]},"bond":{"1":["mochi-heart"],"3":["bunny-byte"],"6":["heaven-sent","strawberry-milk"],"9":["cable-angel"],"11":["digital-saint","feather-light"],"13":["halo-chair"]},"hype":{"1":["party-starter"],"3":["hot-take"],"6":["fan-favorite","chaos-gremlin"],"9":["hype-machine"],"11":["agent-of-chaos","center-stage"],"13":["it-girl"]},"charm":{"1":["soft-glow"],"3":["bear-monitor"],"6":["pastel-menace","black-lace"],"9":["moon-poles"],"11":["glitter-gremlin","velvet-ruin"],"13":["fallen-halo"]},"craft":{"1":["sketchbook-ghost"],"3":["doodle-demon"],"6":["loose-line","color-thief"],"9":["ink-witch"],"11":["hand-screen","diary-leaker"],"13":["museum-ghost"]}},"powerAt":[1,2,4,5,7,8,10,12],"powers":{"void":["glitch-mask","circuit-omamori","cracked-mirror","static-hourglass","crt-lantern","shrine-rope-pole","static-tape","tied-floppy"],"bond":["red-string-cursor","usb-ribbon","heart-glasses","static-hourglass","dish-flower","circuit-omamori","static-lantern","shrine-rope-pole"],"hype":["static-lantern","flip-phone","cable-gate","static-hourglass","talisman-crt","glitch-mask","crt-lantern","tied-floppy"],"charm":["crt-lantern","heart-glasses","red-string-cursor","static-hourglass","talisman-crt","dish-flower","cracked-mirror","tied-floppy"],"craft":["static-tape","hair-plug","dish-flower","static-hourglass","talisman-crt","cable-gate","static-lantern","tied-floppy"]},"slots":{"base":2,"at":[5,10],"pro":1},"cards":{"hora-azul":10,"corazon":10,"nota":10,"brillo":10,"calma":10,"atajo":7,"senal-fuerte":7,"pista":7,"eco":7,"hallazgo":4,"doble":4,"aurora":4},"allPowers":["static-lantern","red-string-cursor","glitch-mask","cracked-mirror","talisman-crt","crt-lantern","static-tape","usb-ribbon","heart-glasses","dish-flower","cable-gate","flip-phone","hair-plug","static-hourglass","circuit-omamori","shrine-rope-pole","tied-floppy"],"secrets":["unknown-signal","error-404","last-train","insomnia","glitch-angel","afterglow"]}'::jsonb
$cfg$;

drop function if exists public._alma_bat(uuid, date, text, text[]);
drop function if exists public._alma_need(text, text[]);
drop function if exists public._alma_mood(uuid, public.alma_state, timestamptz, boolean, boolean);

-- Las 5 stats al final del día `dd`. pk = la carta de ESE día (sube el doble lo de ese día), eq = poderes equipados.
--   HYPE  = likes (3), reposts (6) y comentarios de otros en tu muro (4) que recibes
--   CHARM = favoritos (10) y visitas (1, hasta 15 por día) que recibes
--   BOND  = respuestas (6), posts en muros ajenos (8), note its (8) que das
--   CRAFT = posts propios (10, hasta 3), con diseño o imagen (+5), tocar tu card (10)
--   VOID  = likes que das (2) y conectarte de noche (12, entre las 0 y las 5)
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
    where c.author_user_id = u and c.created_at > w.a - interval '60 days' and l.user_id <> u and l.created_at >= w.a and l.created_at < w.b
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

-- Cuántas stats tienen que estar en care.min o más (Reloj de estática: una menos; carta Atajo: dos menos).
create or replace function public._alma_care_need(pk text, eq text[]) returns int language sql immutable as $$
  select greatest(1, (public._alma_cfg()->'care'->>'need')::int
    - case when 'static-hourglass' = any(eq) then 1 else 0 end - case when pk = 'atajo' then 2 else 0 end)
$$;
create or replace function public._alma_care_n(s jsonb) returns int language sql immutable as $$
  select count(*)::int from jsonb_each_text(coalesce(s, '{}')) e where e.value::int >= (public._alma_cfg()->'care'->>'min')::int
$$;
-- La stat más alta (empate: el orden de siempre). Todo en 0 → null.
create or replace function public._alma_top(s jsonb) returns text language sql immutable as $$
  select k from (values ('hype', 1), ('charm', 2), ('bond', 3), ('craft', 4), ('void', 5)) v(k, o)
  where coalesce((s->>k)::int, 0) > 0
  order by (s->>k)::int desc, o limit 1
$$;
create or replace function public._alma_low(s jsonb) returns text language sql immutable as $$
  select k from (values ('hype', 1), ('charm', 2), ('bond', 3), ('craft', 4), ('void', 5)) v(k, o)
  order by coalesce((s->>k)::int, 0), o limit 1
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
  st.stats := public._alma_stats(u, today, st.pick, st.equipped);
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
    rerolled = st.rerolled, hint = st.hint, nights = st.nights, stats = st.stats, senda = st.senda, last_open = now()
  where user_id = u;
  return st;
end $$;

-- La cara de la máscara según tus stats. Nunca se pierde nada: solo cambia la cara.
create or replace function public._alma_mood(st public.alma_state, prev_open timestamptz, careN int, careNeed int) returns text
language plpgsql stable as $$
declare
  lt timestamp := now() at time zone 'America/Argentina/Buenos_Aires';
  tot int := (select coalesce(sum(e.value::int), 0) from jsonb_each_text(coalesce(st.stats, '{}')) e);
  omamori boolean := 'circuit-omamori' = any(st.equipped);
begin
  if exists (select 1 from unnest(st.titles || st.powers || ('L' || st.layer)) x where not (x = any(st.seen))) or st.pending is not null then return 'surprised'; end if;
  if extract(hour from lt) = 3 then return 'secret'; end if;
  if careN >= careNeed then return 'happy'; end if;
  if st.card_day = public._alma_day(now()) and st.pick = 'calma' then return 'calm'; end if;
  if prev_open < now() - interval '14 days' and not ('shrine-rope-pole' = any(st.equipped)) then return 'fading'; end if;
  if careN >= careNeed - 1 then return 'determined'; end if;
  if tot < (case when omamori then 10 else 25 end) then return 'glitch'; end if;
  if careN <= (case when omamori then 0 else 1 end) then return 'sad'; end if;
  return 'worried';
end $$;

create or replace function public.alma_me() returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid(); st public.alma_state; prev timestamptz; today date := public._alma_day(now());
  pk text; pro boolean; vmax int; cfg jsonb := public._alma_cfg(); cn int; cneed int;
begin
  if me is null then return null; end if;
  select last_open into prev from public.alma_state where user_id = me;
  st := public._alma_tick(me);
  if st.user_id is null or st.senda is null then return jsonb_build_object('started', false); end if;
  pk := case when st.card_day = today then st.pick end;
  cn := public._alma_care_n(st.stats);
  cneed := public._alma_care_need(pk, st.equipped);
  pro := public.pro_tier(me) is not null;
  vmax := case when pro then 6 else 3 end + case when 'tied-floppy' = any(st.equipped) then 1 else 0 end;
  return jsonb_build_object(
    'started', true, 'top', st.senda, 'stats', st.stats, 'low', public._alma_low(st.stats),
    'care', cn, 'careNeed', cneed, 'careMin', (cfg->'care'->>'min')::int, 'cared', st.credited = today,
    'layer', st.layer, 'frags', st.frags,
    'fragNeed', case when st.layer < 13 then (cfg->'need'->>(st.layer - 1))::int end,
    'title', case when st.title = '-' then null else coalesce(st.title, st.titles[cardinality(st.titles)]) end, 'chosen', st.title,
    'titles', to_jsonb(st.titles), 'pending', to_jsonb(st.pending), 'powers', to_jsonb(st.powers), 'equipped', to_jsonb(st.equipped),
    'slots', public._alma_slots(st.layer, me), 'vitrina', to_jsonb(st.vitrina), 'vitMax', vmax,
    'hand', to_jsonb(st.hand), 'pick', pk,
    'canReroll', pro and not st.rerolled and pk is not null and pk not in ('pista', 'eco', 'hallazgo'),
    'pro', pro, 'hint', st.hint,
    'mood', public._alma_mood(st, coalesce(prev, now()), cn, cneed),
    'unseen', to_jsonb(array(select x from unnest(st.titles || st.powers || ('L' || st.layer)) x where not (x = any(st.seen)))),
    'day', today);
end $$;

-- Empezar: el primer título y el primer poder salen de tu stat más alta (si todavía no hay ninguna, de lo que hiciste
-- en los últimos 60 días). p_senda se ignora (queda por compatibilidad).
create or replace function public.alma_start(p_senda text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); cfg jsonb := public._alma_cfg(); t text[]; pw text; k text; s jsonb;
begin
  if me is null then raise exception 'not_signed_in'; end if;
  s := public._alma_stats(me, public._alma_day(now()), null, '{}');
  k := coalesce(public._alma_top(s), public._alma_recommend(me), 'bond');
  t := array(select jsonb_array_elements_text(cfg->'trees'->k->'1'));
  pw := cfg->'powers'->k->>0;
  insert into public.alma_state (user_id, senda, started_at, titles, powers, equipped, checked, seen, stats)
  values (me, k, now(), t, array[pw], array[pw], public._alma_day(now()) - 1, '{}', s)
  on conflict (user_id) do update set senda = excluded.senda, started_at = now(), titles = excluded.titles, powers = excluded.powers,
    equipped = excluded.equipped, checked = excluded.checked, layer = 1, frags = 0, credited = null, pending = null, title = null, seen = '{}',
    stats = excluded.stats
  where public.alma_state.senda is null;
  return public.alma_me();
end $$;

-- El dorso de la card (cualquiera lo ve): también las stats (las de la última vez que la dueña abrió Alma).
create or replace function public.alma_public(p_user uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare st public.alma_state;
begin
  if p_user is null or public.is_banned(p_user) then return null; end if;
  select * into st from public.alma_state where user_id = p_user;
  if not found or st.senda is null then return null; end if;
  return jsonb_build_object('top', st.senda, 'stats', st.stats, 'layer', st.layer,
    'title', case when st.title = '-' then null else coalesce(st.title, st.titles[cardinality(st.titles)]) end,
    'equipped', to_jsonb(st.equipped), 'vitrina', to_jsonb(st.vitrina), 'titles_n', cardinality(st.titles),
    'powers_n', cardinality(st.powers), 'fx', to_jsonb(public._alma_fx(st)));
end $$;

revoke all on function public._alma_stats(uuid, date, text, text[]) from public, anon, authenticated;
revoke all on function public._alma_tick(uuid) from public, anon, authenticated;
revoke all on function public._alma_mood(public.alma_state, timestamptz, int, int) from public, anon, authenticated;
revoke all on function public.alma_start(text) from public, anon;
grant execute on function public.alma_start(text) to authenticated;
grant execute on function public.alma_me() to authenticated;
grant execute on function public.alma_public(uuid) to anon, authenticated;
