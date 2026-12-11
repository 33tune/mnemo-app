-- myLand Premium (pago único de por vida, 3,99 USD) — 2026-12-10, plan en docs/premium/PLAN.md.
--
-- Premium = insignia verificada + efectos de card + 3 stickers + 3 imágenes + diseño de posts (2 diseños guardados).
-- Pro / Fundador incluyen Premium, y la primera vez que alguien paga Pro queda Premium para siempre (source 'pro').
-- Las cuentas que ya existen no cambian: los límites nuevos (0 stickers, 0 imágenes, sin efectos ni diseño de posts
-- sin Premium) rigen para cuentas creadas desde public._premium_from().
--
-- Lo escribe SOLO el webhook (paddle-webhook → premium_apply) o un regalo canjeado (redeem_gift).

-- ── Corte: cuentas creadas desde este momento entran con los límites nuevos ──────────────────────────────────────
-- (cambiarlo con un create or replace el día del lanzamiento; el mismo valor está en src/lib/proCore.ts › PREMIUM_FROM)
create or replace function public._premium_from() returns timestamptz language sql immutable as $$
  select '2026-12-11T03:00:00Z'::timestamptz
$$;

-- ── Tablas ───────────────────────────────────────────────────────────────────────────────────────────────────────
create table if not exists public.premium_members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  source text not null check (source in ('paddle', 'gift', 'pro', 'manual')),
  txn_id text,                         -- transacción de Paddle (txn_…) que lo pagó (compra o regalo)
  gifted_by uuid references auth.users(id) on delete set null,
  since timestamptz not null default now(),
  revoked_at timestamptz               -- reembolso o contracargo
);
create index if not exists premium_members_txn on public.premium_members (txn_id) where txn_id is not null;
alter table public.premium_members enable row level security;
-- Cada persona ve su fila; la lista pública (solo user_id) sale de premium_list(). Sin insert/update desde la app.
drop policy if exists premium_read_own on public.premium_members;
create policy premium_read_own on public.premium_members for select to authenticated using (user_id = auth.uid());

create table if not exists public.gift_codes (
  code text primary key,
  buyer uuid references auth.users(id) on delete set null,
  txn_id text not null,
  to_user uuid references auth.users(id) on delete set null,   -- regalo a un @ (null = link de regalo)
  message text check (char_length(message) <= 140),
  redeemed_by uuid references auth.users(id) on delete set null,
  redeemed_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists gift_codes_buyer on public.gift_codes (buyer);
create index if not exists gift_codes_txn on public.gift_codes (txn_id);
alter table public.gift_codes enable row level security;
drop policy if exists gift_codes_read_own on public.gift_codes;
create policy gift_codes_read_own on public.gift_codes for select to authenticated using (buyer = auth.uid());

-- Hasta dónde ya se procesó el fin de un Pro (para guardar lo que sobra una sola vez por cada vez que termina).
alter table public.pro_members add column if not exists lapse_done timestamptz;

-- ── Quién es Premium ─────────────────────────────────────────────────────────────────────────────────────────────
create or replace function public.premium_of(p_uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select p_uid is not null and (
    exists (select 1 from public.premium_members m where m.user_id = p_uid and m.revoked_at is null)
    or public.pro_tier(p_uid) is not null)
$$;

-- Para la insignia en Feed, Explorar, salas y perfiles: solo los ids (Pro y Fundador salen además en pro_list()).
create or replace function public.premium_list() returns table (user_id uuid)
language sql stable security definer set search_path = public as $$
  select m.user_id from public.premium_members m where m.revoked_at is null
$$;
grant execute on function public.premium_list() to anon, authenticated;

-- Límites de la sala/card de una persona (null = Pro: no se recorta nada).
-- Cuentas viejas (antes de 2026-11-30 17:00) 10/10 con música; las del paywall de cuentas nuevas 3/3 sin música;
-- desde el corte Premium: Premium 3/3, sin Premium 0/0 y sin efectos.
create or replace function public._room_limits(p_uid uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select case
    when public.pro_tier(p_uid) is not null then null
    when u.created_at < '2026-11-30T17:00:00Z' then jsonb_build_object('images', 10, 'stickers', 10, 'music', true, 'fx', true)
    when u.created_at < public._premium_from() or public.premium_of(p_uid)
      then jsonb_build_object('images', 3, 'stickers', 3, 'music', false, 'fx', true)
    else jsonb_build_object('images', 0, 'stickers', 0, 'music', false, 'fx', false)
  end
  from auth.users u where u.id = p_uid
$$;

-- ── Recortar una sala a sus límites (la card y su copia publicada) ──────────────────────────────────────────────
-- Efectos de Tarjeta › Efectos (holo, reflejo, canto, glitter, strass, polvo, aura, animaciones, al tocar,
-- profundidad, entrada, retro). Fondo, borde, sombra, brillo y textos quedan: son gratis.
create or replace function public._strip_card_fx(p jsonb) returns jsonb language sql immutable as $$
  select case when jsonb_typeof(p) = 'object' and jsonb_typeof(p->'effects') = 'object'
    then jsonb_set(p, '{effects}', (p->'effects') - array['holo', 'glare', 'edge', 'glitter', 'strass', 'dust', 'aura',
      'motion', 'animations', 'interactions', 'depth', 'entrance', 'retro', 'paused'])
    else p end
$$;

create or replace function public._trim_room_to(d jsonb, lim jsonb) returns jsonb
language sql immutable as $$
  select case when d is null or jsonb_typeof(d) <> 'object' or lim is null then d else (
    with a as (
      select case when jsonb_typeof(d->'images') = 'array'
        then jsonb_set(d, '{images}', public._first_n(d->'images', (lim->>'images')::int)) else d end as d),
    b as (
      select case when jsonb_typeof(a.d->'profiles') = 'array' then jsonb_set(a.d, '{profiles}', (
        select coalesce(jsonb_agg(
          case when (lim->>'fx')::boolean then x.p else public._strip_card_fx(x.p) end
          || case when jsonb_typeof(x.p->'stickers') = 'array'
               then jsonb_build_object('stickers', public._first_n(x.p->'stickers', (lim->>'stickers')::int))
               else '{}'::jsonb end
          order by x.i), '[]'::jsonb)
        from jsonb_array_elements(a.d->'profiles') with ordinality x(p, i)
        where jsonb_typeof(x.p) = 'object'))
      else a.d end as d from a)
    select case when (lim->>'music')::boolean then b.d else b.d - 'spaceMusic' end from b
  ) end
$$;

-- Lo que una sala tiene de más (para guardarlo 3 días en pro_locked).
create or replace function public._room_extras(d jsonb, lim jsonb, out images jsonb, out stickers jsonb, out music jsonb)
language sql immutable as $$
  select
    coalesce((select jsonb_agg(e order by i) from jsonb_array_elements(case when jsonb_typeof(d->'images') = 'array'
      then d->'images' else '[]' end) with ordinality t(e, i) where i > (lim->>'images')::int), '[]'),
    coalesce((select jsonb_agg(e order by i) from jsonb_array_elements(case when jsonb_typeof(d->'profiles'->0->'stickers') = 'array'
      then d->'profiles'->0->'stickers' else '[]' end) with ordinality t(e, i) where i > (lim->>'stickers')::int), '[]'),
    case when not (lim->>'music')::boolean and d->'spaceMusic' ? 'url' then d->'spaceMusic' end
$$;

-- ── Probar antes de pagar: lo publicado de una cuenta nueva no puede pasar sus límites ───────────────────────────
-- El borrador (la fila sin 'published') queda como está: ahí se prueban efectos, stickers e imágenes. Solo se recorta
-- la copia publicada, y solo en cuentas creadas desde el corte Premium.
create or replace function public._canvas_premium_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare lim jsonb;
begin
  if new.type <> 'space' or jsonb_typeof(new.data->'published') <> 'object' then return new; end if;
  if tg_op = 'UPDATE' and old.data->'published' is not distinct from new.data->'published' then return new; end if;
  if not exists (select 1 from auth.users u where u.id = new.user_id and u.created_at >= public._premium_from()) then
    return new;
  end if;
  lim := public._room_limits(new.user_id);
  if lim is null then return new; end if;
  new.data := jsonb_set(new.data, '{published}', public._trim_room_to(new.data->'published', lim));
  return new;
end $$;
drop trigger if exists canvases_premium_guard on public.canvases;
create trigger canvases_premium_guard before insert or update of data on public.canvases
  for each row execute function public._canvas_premium_guard();

-- ── Fin de un Pro: sigue Premium; lo que pasa del límite se guarda 3 días (pro_locked) y se recorta ─────────────
-- Corre cada 10 minutos. Antes, alguien que pagó y canceló quedaba como "gratis nueva" (bug conocido).
create or replace function public.premium_lapse_tick() returns int
language plpgsql security definer set search_path = public as $$
declare r record; c record; lim jsonb; xd record; xp record; n int := 0;
begin
  for r in
    select m.user_id, m.until from public.pro_members m
    where m.source = 'paddle' and m.until is not null and m.until < now() and m.until > now() - interval '30 days'
      and m.lapse_done is distinct from m.until
    limit 200
  loop
    lim := public._room_limits(r.user_id);
    if lim is not null then
      select cv.id, cv.data into c from public.canvases cv
      where cv.user_id = r.user_id and cv.type = 'space' order by cv.created_at limit 1;
      if c.id is not null then
        select * into xd from public._room_extras(c.data, lim);
        select * into xp from public._room_extras(c.data->'published', lim);
        if jsonb_array_length(xd.images) + jsonb_array_length(xp.images) + jsonb_array_length(xd.stickers)
           + jsonb_array_length(xp.stickers) > 0 or xd.music is not null or xp.music is not null then
          insert into public.pro_locked as l (user_id, images, stickers, music, until)
          values (r.user_id,
            (select coalesce(jsonb_agg(distinct e), '[]') from jsonb_array_elements(xd.images || xp.images) e),
            (select coalesce(jsonb_agg(distinct e), '[]') from jsonb_array_elements(xd.stickers || xp.stickers) e),
            coalesce(xd.music, xp.music), now() + interval '3 days')
          on conflict (user_id) do update set
            images = l.images || (select coalesce(jsonb_agg(x), '[]') from jsonb_array_elements(excluded.images) x
              where not exists (select 1 from jsonb_array_elements(l.images) y where y->>'id' = x->>'id')),
            stickers = l.stickers || (select coalesce(jsonb_agg(x), '[]') from jsonb_array_elements(excluded.stickers) x
              where not exists (select 1 from jsonb_array_elements(l.stickers) y where y->>'id' = x->>'id')),
            music = coalesce(excluded.music, l.music),
            until = greatest(l.until, excluded.until);
          update public.canvases set data = case when jsonb_typeof(public._trim_room_to(data, lim)->'published') = 'object'
              then jsonb_set(public._trim_room_to(data, lim), '{published}', public._trim_room_to(data->'published', lim))
              else public._trim_room_to(data, lim) end
          where id = c.id;
          n := n + 1;
        end if;
      end if;
    end if;
    update public.pro_members set lapse_done = r.until where user_id = r.user_id;
  end loop;
  return n;
end $$;
revoke all on function public.premium_lapse_tick() from public, anon, authenticated;
select cron.schedule('premium-lapse', '*/10 * * * *', $$select public.premium_lapse_tick()$$);

-- ── Pagos: compra, regalo y reembolso ────────────────────────────────────────────────────────────────────────────
-- p_kind: 'premium' (para quien paga) | 'gift' (crea un link; si viene p_gift_to y no es Premium, se lo da directo).
-- p_revoke: reembolso o contracargo aprobado de esa transacción.
create or replace function public.premium_apply(
  p_event_id text, p_type text, p_occurred timestamptz, p_payload jsonb,
  p_txn_id text, p_user uuid, p_kind text, p_gift_to uuid, p_message text, p_revoke boolean
) returns text
language plpgsql security definer set search_path = public as $$
declare res text; v_code text; msg text := nullif(left(btrim(regexp_replace(coalesce(p_message, ''), '[<>]', '', 'g')), 140), '');
begin
  insert into public.paddle_events (id, type, occurred_at, user_id, payload)
  values (p_event_id, p_type, p_occurred, p_user, p_payload)
  on conflict (id) do nothing;
  if not found then return 'duplicate'; end if;

  if p_txn_id is null then res := 'ignored';
  elsif p_revoke then
    update public.premium_members set revoked_at = now() where txn_id = p_txn_id and revoked_at is null and source in ('paddle', 'gift');
    update public.gift_codes set revoked_at = now() where txn_id = p_txn_id and revoked_at is null;
    res := 'revoked';
  elsif p_user is null or not exists (select 1 from auth.users where id = p_user) then res := 'no_user';
  elsif p_kind = 'premium' then
    insert into public.premium_members as m (user_id, source, txn_id) values (p_user, 'paddle', p_txn_id)
    on conflict (user_id) do update set
      source = case when m.revoked_at is null and m.source = 'manual' then 'manual' else 'paddle' end,
      txn_id = excluded.txn_id, revoked_at = null, gifted_by = null;
    res := 'premium';
  elsif p_kind = 'gift' then
    if exists (select 1 from public.gift_codes where txn_id = p_txn_id) then res := 'gift_exists';
    else
      v_code := substr(replace(gen_random_uuid()::text, '-', ''), 1, 12);
      insert into public.gift_codes (code, buyer, txn_id, to_user, message) values (v_code, p_user, p_txn_id, p_gift_to, msg);
      if p_gift_to is not null and exists (select 1 from auth.users where id = p_gift_to) and not public.premium_of(p_gift_to) then
        insert into public.premium_members as m (user_id, source, txn_id, gifted_by) values (p_gift_to, 'gift', p_txn_id, p_user)
        on conflict (user_id) do update set source = 'gift', txn_id = excluded.txn_id, gifted_by = excluded.gifted_by, revoked_at = null;
        update public.gift_codes set redeemed_by = p_gift_to, redeemed_at = now() where gift_codes.code = v_code;
        res := 'gift_given';
      else
        res := 'gift_link';
      end if;
    end if;
  else res := 'ignored';
  end if;

  update public.paddle_events set result = res where id = p_event_id;
  return res;
end $$;
revoke all on function public.premium_apply(text, text, timestamptz, jsonb, text, uuid, text, uuid, text, boolean)
  from public, anon, authenticated;
grant execute on function public.premium_apply(text, text, timestamptz, jsonb, text, uuid, text, uuid, text, boolean)
  to service_role;

-- Canjear un link de regalo: cuenta verificada, que todavía no sea Premium, un solo uso.
create or replace function public.redeem_gift(p_code text) returns text
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); g public.gift_codes;
begin
  if me is null then raise exception 'not_signed_in'; end if;
  if not public.is_verified(me) then raise exception 'verify_required'; end if;
  if public.premium_of(me) then raise exception 'already_premium'; end if;
  select * into g from public.gift_codes where code = p_code for update;
  if g.code is null or g.revoked_at is not null then raise exception 'bad_code'; end if;
  if g.redeemed_by is not null then raise exception 'used'; end if;
  insert into public.premium_members as m (user_id, source, txn_id, gifted_by) values (me, 'gift', g.txn_id, g.buyer)
  on conflict (user_id) do update set source = 'gift', txn_id = excluded.txn_id, gifted_by = excluded.gifted_by, revoked_at = null;
  update public.gift_codes set redeemed_by = me, redeemed_at = now() where code = g.code;
  return 'ok';
end $$;
revoke all on function public.redeem_gift(text) from public, anon;
grant execute on function public.redeem_gift(text) to authenticated;

-- Lo que ve quien abre un link de regalo (sin datos de pago).
create or replace function public.gift_info(p_code text)
returns table (from_handle text, from_name text, message text, status text)
language sql stable security definer set search_path = public as $$
  select p.handle, p.display_name, g.message,
    case when g.revoked_at is not null then 'revoked' when g.redeemed_by is not null then 'used' else 'open' end
  from public.gift_codes g left join public.profiles p on p.user_id = g.buyer
  where g.code = p_code
$$;
grant execute on function public.gift_info(text) to anon, authenticated;

-- ── Pagar Pro da Premium para siempre ────────────────────────────────────────────────────────────────────────────
-- Se suma a paddle_apply sin cambiar nada más: después de aplicar una suscripción vigente.
create or replace function public._pro_gives_premium() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.source = 'paddle' and (new.until is null or new.until > now()) then
    insert into public.premium_members (user_id, source) values (new.user_id, 'pro') on conflict (user_id) do nothing;
  end if;
  return new;
end $$;
drop trigger if exists pro_members_gives_premium on public.pro_members;
create trigger pro_members_gives_premium after insert or update of until, source on public.pro_members
  for each row execute function public._pro_gives_premium();

-- Quienes ya pagaron Pro alguna vez.
insert into public.premium_members (user_id, source)
select distinct s.user_id, 'pro' from public.paddle_subscriptions s
where exists (select 1 from auth.users u where u.id = s.user_id)
on conflict (user_id) do nothing;

-- ── Lo que hoy solo controlaba la app ────────────────────────────────────────────────────────────────────────────
-- Posts: una cuenta nueva sin Premium publica sin diseño (letra, color, globo, tamaño, animación).
create or replace function public._post_style_for(p_uid uuid, p_style jsonb) returns jsonb
language sql stable security definer set search_path = public as $$
  select case when exists (select 1 from auth.users u where u.id = p_uid and u.created_at >= public._premium_from())
              and not public.premium_of(p_uid)
    then null else public.clean_post_style(p_style) end
$$;

CREATE OR REPLACE FUNCTION public.post_wall_v2(p_owner uuid, p_body text, p_parent uuid DEFAULT NULL::uuid, p_style jsonb DEFAULT NULL::jsonb, p_attach jsonb DEFAULT NULL::jsonb)
 RETURNS comments
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare me uuid := auth.uid(); b text := btrim(coalesce(p_body, '')); c public.comments; par public.comments;
  ao uuid; ak text; asrc text; att jsonb := null;
begin
  if me is null then raise exception 'not_signed_in'; end if;
  if me <> p_owner and not public.is_verified(me) then raise exception 'verify_required'; end if;
  if p_attach is not null then
    if p_parent is not null then raise exception 'bad_attach'; end if;
    begin ao := (p_attach->>'o')::uuid; exception when others then raise exception 'bad_attach'; end;
    ak := p_attach->>'k'; asrc := p_attach->>'s';
    if ak is null or ak !~ '^(st|im):[A-Za-z0-9_-]{1,64}$' or asrc is null or char_length(asrc) > 600 then raise exception 'bad_attach'; end if;
    if ao <> me and not exists (select 1 from public.reposts r where r.user_id = me and r.kind = 'resource' and r.owner_id = ao and r.rkey = ak) then raise exception 'bad_attach'; end if;
    if public.is_banned(ao) or public.resource_blocked(ao, ak) or not public.resource_src_ok(ao, asrc) then raise exception 'unavailable'; end if;
    att := jsonb_build_object('o', ao, 'k', ak, 's', asrc);
  end if;
  if char_length(b) > public.post_max(me) or (char_length(b) < 1 and att is null) then raise exception 'bad_length'; end if;
  if public.is_banned(me) or public.is_banned(p_owner) then raise exception 'unavailable'; end if;
  if not exists (select 1 from public.profiles where user_id = p_owner) then raise exception 'no_profile'; end if;
  if me <> p_owner then
    if exists (select 1 from public.profiles where user_id = p_owner and comments_off) then raise exception 'comments_off'; end if;
    if exists (select 1 from public.wall_blocks where owner_user_id = p_owner and blocked_user_id = me) then raise exception 'blocked'; end if;
  end if;
  if p_parent is not null then
    select * into par from public.comments where id = p_parent;
    if par.id is null or par.profile_user_id <> p_owner then raise exception 'bad_parent'; end if;
    if par.parent_id is not null then p_parent := par.parent_id; end if;
  end if;
  if (select count(*) from public.comments where author_user_id = me and created_at > now() - interval '30 seconds') >= 5
     or (select count(*) from public.comments where author_user_id = me and created_at > now() - interval '1 hour') >= 60 then
    raise exception 'too_fast';
  end if;
  insert into public.comments (profile_user_id, author_user_id, body, parent_id, style, attach)
  values (p_owner, me, b, p_parent, public._post_style_for(me, p_style), att) returning * into c;
  return c;
end $function$;

-- Diseños de post guardados: cuentas nuevas solo con Premium (las de antes siguen con sus 2).
CREATE OR REPLACE FUNCTION public.set_post_designs(p jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare out jsonb := '[]'::jsonb; e jsonb; s jsonb; n text; k text; i int := 0;
begin
  if auth.uid() is null then return; end if;
  if p is null or jsonb_typeof(p) <> 'array' then raise exception 'bad_designs'; end if;
  if jsonb_array_length(p) > 0 and public._post_style_for(auth.uid(), '{"size":"15"}'::jsonb) is null then
    raise exception 'premium_required';
  end if;
  for e in select value from jsonb_array_elements(p) loop
    exit when i >= 2;
    if jsonb_typeof(e) <> 'object' then continue; end if;
    s := public.clean_post_style(e->'style');
    if s is null then continue; end if;
    n := left(btrim(regexp_replace(coalesce(e->>'name', ''), '[<>]', '', 'g')), 24);
    if n = '' then n := 'Diseño ' || (i + 1); end if;
    k := coalesce(nullif(left(regexp_replace(coalesce(e->>'id', ''), '[^A-Za-z0-9_-]', '', 'g'), 40), ''), gen_random_uuid()::text);
    out := out || jsonb_build_array(jsonb_build_object('id', k, 'name', n, 'style', s));
    i := i + 1;
  end loop;
  update public.profiles set post_style = coalesce(post_style, '{}'::jsonb) || jsonb_build_object('designs', out)
  where user_id = auth.uid();
end $function$;

-- ── La insignia en los posts (Feed, muros, salas) ────────────────────────────────────────────────────────────────
drop function if exists public.author_rooms(uuid[]);
create function public.author_rooms(p_ids uuid[])
 returns table(user_id uuid, handle text, display_name text, room jsonb, pro jsonb, premium boolean)
 language sql stable set search_path to 'public'
as $function$
  select p.user_id, p.handle, p.display_name,
    (select jsonb_build_object('profiles', coalesce(x.s->'profiles', '[]'::jsonb), 'bgColor', x.s->'bgColor', 'wallpaper', x.s->'wallpaper')
       from (select case when jsonb_typeof(c.data->'published') = 'object' then c.data->'published' else c.data end as s
               from canvases c where c.user_id = p.user_id and c.type = 'space' order by c.created_at asc limit 1) x),
    (select jsonb_build_object('tier', m.tier, 'serial', m.serial, 'prefs', m.prefs) from public.pro_members m
      where m.user_id = p.user_id and (m.until is null or m.until > now())),
    public.premium_of(p.user_id)
  from profiles p
  where p.user_id = any(p_ids[1:300]);
$function$;
grant execute on function public.author_rooms(uuid[]) to anon, authenticated;
