-- Feed v3 (2026-11-28, pedido del usuario: "que lo que postee la gente tenga más
-- visibilidad, que salgan posts random, que los que interactúan lleguen a más
-- personas, con prioridad a tus favoritos pero rotando").
--
--   feed_seen       quién vio qué post (una fila por persona y post; 7 días).
--                   Sirve para medir el alcance de cada post y para no repetir.
--   feed_mark_seen  el Feed avisa qué posts se vieron en pantalla.
--   feed_discover   los posts de descubrimiento (gente que NO está en tus favoritos):
--     · 'fresh'  — vuelta de prueba: todo post de las últimas 48 h que vieron menos
--                  de 20 personas, aunque no tenga ni un like;
--     · 'rising' — en subida: interacción POR VISTA (likes + 2·respuestas +
--                  3·reposts + 4·likes de tus favoritos, sobre las vistas), que
--                  se reduce a la mitad cada 24 h. Una cuenta chica con buena
--                  respuesta le gana a una grande con mucha vista y poco like.
--   Sorteo ponderado nuevo en cada visita (p_seed), un solo post por persona,
--   nunca lo que viste en los últimos 3 días.

create table if not exists public.feed_seen (
  user_id uuid not null references auth.users(id) on delete cascade,
  post_id uuid not null references public.comments(id) on delete cascade,
  seen_at timestamptz not null default now(),
  primary key (user_id, post_id)
);
create index if not exists feed_seen_post on public.feed_seen (post_id);
create index if not exists feed_seen_at on public.feed_seen (seen_at);
alter table public.feed_seen enable row level security;
-- Sin policies: solo se toca por las funciones de abajo.

create or replace function public.feed_mark_seen(p_ids uuid[]) returns void
language sql volatile security definer set search_path = public as $$
  insert into public.feed_seen (user_id, post_id)
  select auth.uid(), x from unnest((p_ids)[1:60]) x
  where auth.uid() is not null
    and exists (select 1 from public.comments c where c.id = x and c.parent_id is null and c.author_user_id <> auth.uid())
  on conflict (user_id, post_id) do update set seen_at = now();
$$;
grant execute on function public.feed_mark_seen(uuid[]) to authenticated;

create or replace function public.feed_discover(p_seed double precision default null, p_limit int default 12)
returns table (id uuid, kind text, liked_by_favs bigint, score double precision)
language plpgsql volatile security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  lim int := least(greatest(coalesce(p_limit, 12), 1), 30);
begin
  perform setseed(least(0.999, greatest(-0.999, coalesce(p_seed, random()) * 2 - 1)));
  return query
  with f as (select fv.target_user_id u from public.favorites fv where fv.user_id = me),
  cand as (
    select c.id, c.author_user_id a, c.created_at,
      (select count(*) from public.comment_likes l where l.comment_id = c.id) likes,
      (select count(*) from public.comments r where r.parent_id = c.id) replies,
      (select count(*) from public.reposts rp where rp.kind = 'post' and rp.post_id = c.id) reps,
      (select count(*) from public.comment_likes l where l.comment_id = c.id and l.user_id in (select u from f)) favl,
      (select count(*) from public.feed_seen s where s.post_id = c.id) imp
    from public.comments c
    where c.parent_id is null and c.author_user_id = c.profile_user_id
      and c.created_at > now() - interval '7 days'
      and c.author_user_id <> coalesce(me, '00000000-0000-0000-0000-000000000000'::uuid)
      and c.author_user_id not in (select u from f)
      and not public.is_banned(c.author_user_id)
      and not exists (select 1 from public.feed_seen s where s.user_id = me and s.post_id = c.id and s.seen_at > now() - interval '3 days')
  ),
  sc as (
    select cand.*, extract(epoch from now() - cand.created_at) / 3600.0 age_h,
      (cand.likes + 2 * cand.replies + 3 * cand.reps + 4 * cand.favl)::double precision eng
    from cand
  ),
  k as (
    select sc.id, sc.a, sc.favl,
      case when sc.age_h <= 48 and sc.imp < 20 then 'fresh' when sc.eng >= 1 then 'rising' end kind,
      case when sc.age_h <= 48 and sc.imp < 20 then (1 + 2 * exp(-sc.age_h / 12.0)) * (1 + sc.eng)
           else (sc.eng + 1.0) / (sc.imp + 5.0) * power(0.5, sc.age_h / 24.0) * 10 end w
    from sc
  ),
  r as (select k.*, -ln(greatest(random(), 1e-9)) / greatest(k.w, 1e-6) rk from k where k.kind is not null),
  one as (select r.*, row_number() over (partition by r.a order by r.rk) rn from r),
  z as (select one.*, row_number() over (partition by one.kind order by one.rk) kr from one where one.rn = 1)
  select z.id, z.kind, z.favl, z.w::double precision from z where z.kr <= lim order by z.kind, z.rk;
end $$;
grant execute on function public.feed_discover(double precision, int) to authenticated;

-- Alcance de los posts (panel de admin › Comunidad).
create or replace function public.admin_feed_reach() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r jsonb;
begin
  perform public.admin_guard();
  with p as (
    select c.id, (select count(*) from public.feed_seen s where s.post_id = c.id) imp
    from public.comments c
    where c.parent_id is null and c.author_user_id = c.profile_user_id and c.created_at > now() - interval '7 days'
  )
  select jsonb_build_object(
    'posts_7d', (select count(*) from p),
    'reached', (select count(*) from p where imp > 0),
    'trial_done', (select count(*) from p where imp >= 20),
    'avg_views', (select round(avg(imp), 1) from p),
    'median_views', (select percentile_cont(0.5) within group (order by imp) from p),
    'views_7d', (select count(*) from public.feed_seen where seen_at > now() - interval '7 days'),
    'viewers_7d', (select count(distinct user_id) from public.feed_seen where seen_at > now() - interval '7 days')
  ) into r;
  return r;
end $$;
grant execute on function public.admin_feed_reach() to authenticated;

do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'feed-seen-gc';
    perform cron.schedule('feed-seen-gc', '23 8 * * *', $c$delete from public.feed_seen where seen_at < now() - interval '7 days'$c$);
  end if;
end $$;

-- ════════════════════════════════════════════════════════════════════════════
-- Posts con fragmento + "agregó un sticker" + Explorar › Stickers (2026-11-28,
-- aprobado por el usuario con la maqueta). Nada se sube: un post guarda la
-- referencia a un recurso que ya existe (dueño + clave + archivo).
-- ════════════════════════════════════════════════════════════════════════════

alter table public.comments add column if not exists attach jsonb;
alter table public.comments drop constraint if exists comments_body_len;
alter table public.comments add constraint comments_body_len
  check (char_length(btrim(body)) <= 280 and (char_length(btrim(body)) >= 1 or attach is not null));

-- A post with a fragment: mine, or one I reposted, still on its owner's card.
create or replace function public.post_wall_v2(p_owner uuid, p_body text, p_parent uuid default null, p_style jsonb default null, p_attach jsonb default null)
returns public.comments language plpgsql security definer set search_path = public as $$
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
  if char_length(b) > 280 or (char_length(b) < 1 and att is null) then raise exception 'bad_length'; end if;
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
  values (p_owner, me, b, p_parent, public.clean_post_style(p_style), att) returning * into c;
  return c;
end $$;
revoke all on function public.post_wall_v2(uuid, text, uuid, jsonb, jsonb) from public, anon;
grant execute on function public.post_wall_v2(uuid, text, uuid, jsonb, jsonb) to authenticated;

-- Which attachments can still be shown (the owner did not take them out / hide them).
create or replace function public.attach_ok(p_owners uuid[], p_keys text[], p_srcs text[])
returns table (i int, ok boolean) language sql stable security definer set search_path = public as $$
  select x.i::int, (not public.is_banned(x.o) and not public.resource_blocked(x.o, x.k) and public.resource_src_ok(x.o, x.s))
  from unnest(p_owners, p_keys, p_srcs) with ordinality x(o, k, s, i);
$$;
grant execute on function public.attach_ok(uuid[], text[], text[]) to anon, authenticated;

-- ── New stickers / images on a card ─────────────────────────────────────────
create table if not exists public.resource_events (
  owner_id uuid not null references auth.users(id) on delete cascade,
  rkey text not null check (rkey ~ '^(st|im):[A-Za-z0-9_-]{1,64}$'),
  src text not null check (char_length(src) <= 600),
  created_at timestamptz not null default now(),
  backfill boolean not null default false,  -- existed before this feature: never announced
  views integer not null default 0,
  primary key (owner_id, rkey)
);
create index if not exists resource_events_new on public.resource_events (created_at desc) where not backfill;
alter table public.resource_events enable row level security;

-- Everything already published counts as "old".
insert into public.resource_events (owner_id, rkey, src, created_at, backfill)
select c.user_id, 'st:' || (s->>'id'), s->>'src', now() - interval '30 days', true
from public.canvases c
cross join lateral jsonb_array_elements(case when jsonb_typeof(coalesce(c.data->'published', c.data)->'profiles'->0->'stickers') = 'array'
  then coalesce(c.data->'published', c.data)->'profiles'->0->'stickers' else '[]'::jsonb end) s
where c.type = 'space' and coalesce(s->>'id', '') ~ '^[A-Za-z0-9_-]{1,64}$' and coalesce(s->>'src', '') ~ '^https?://' and char_length(s->>'src') <= 600
on conflict do nothing;
insert into public.resource_events (owner_id, rkey, src, created_at, backfill)
select c.user_id, 'im:' || (i->>'id'), i->>'src', now() - interval '30 days', true
from public.canvases c
cross join lateral jsonb_array_elements(case when jsonb_typeof(coalesce(c.data->'published', c.data)->'images') = 'array'
  then coalesce(c.data->'published', c.data)->'images' else '[]'::jsonb end) i
where c.type = 'space' and coalesce(i->>'isPublic', 'true') <> 'false'
  and coalesce(i->>'id', '') ~ '^[A-Za-z0-9_-]{1,64}$' and coalesce(i->>'src', '') ~ '^https?://' and char_length(i->>'src') <= 600
on conflict do nothing;

-- The editor, after publishing, names the resources its card shows; new ones are announced.
create or replace function public.note_resources(p_items jsonb) returns int
language plpgsql volatile security definer set search_path = public as $$
declare me uuid := auth.uid(); n int := 0; it jsonb;
begin
  if me is null or jsonb_typeof(p_items) <> 'array' then return 0; end if;
  for it in select * from jsonb_array_elements(p_items) limit 40 loop
    if coalesce(it->>'k', '') ~ '^(st|im):[A-Za-z0-9_-]{1,64}$' and coalesce(it->>'s', '') ~ '^https?://' and char_length(it->>'s') <= 600
       and public.resource_src_ok(me, it->>'s') then
      insert into public.resource_events (owner_id, rkey, src) values (me, it->>'k', it->>'s') on conflict do nothing;
      if found then n := n + 1; end if;
    end if;
  end loop;
  return n;
end $$;
revoke all on function public.note_resources(jsonb) from public, anon;
grant execute on function public.note_resources(jsonb) to authenticated;

create or replace function public.resource_viewed(p_owner uuid, p_rkey text) returns void
language sql volatile security definer set search_path = public as $$
  update public.resource_events set views = views + 1 where owner_id = p_owner and rkey = p_rkey;
$$;
grant execute on function public.resource_viewed(uuid, text) to anon, authenticated;

-- Feed: + 'new_resource' (a favorite added a sticker / image to their card).
create or replace function public.my_feed_v3(p_before timestamptz default null, p_limit int default 30)
returns table (kind text, actor uuid, at timestamptz, post_id uuid, owner_id uuid, rkey text, src text, target uuid)
language sql stable security definer set search_path = public as $$
  with f as (select target_user_id u from public.favorites where user_id = auth.uid() and not coalesce(hidden, false))
  select * from (
    select 'post'::text, c.author_user_id, c.created_at, c.id, c.profile_user_id, null::text, null::text, null::uuid
      from public.comments c where c.parent_id is null and c.author_user_id = c.profile_user_id and c.author_user_id in (select u from f)
    union all
    select 'repost_post', r.user_id, r.created_at, r.post_id, r.owner_id, null, null, null
      from public.reposts r where r.kind = 'post' and r.user_id in (select u from f)
    union all
    select 'repost_resource', r.user_id, r.created_at, null, r.owner_id, r.rkey, r.src, null
      from public.reposts r where r.kind = 'resource' and r.user_id in (select u from f)
        and not coalesce((select removed from public.resource_meta m where m.owner_id = r.owner_id and m.rkey = r.rkey), false)
        and public.resource_src_ok(r.owner_id, r.src)
    union all
    select 'new_resource', e.owner_id, e.created_at, null, e.owner_id, e.rkey, e.src, null
      from public.resource_events e where not e.backfill and e.owner_id in (select u from f)
        and not public.resource_blocked(e.owner_id, e.rkey) and public.resource_src_ok(e.owner_id, e.src)
  ) x (kind, actor, at, post_id, owner_id, rkey, src, target)
  where not public.is_banned(x.actor)
    and (x.owner_id is null or not public.is_banned(x.owner_id))
    and (p_before is null or x.at < p_before)
  order by x.at desc limit least(coalesce(p_limit, 30), 50);
$$;
grant execute on function public.my_feed_v3(timestamptz, int) to authenticated;

-- Explorar › Stickers. p_tab: para | nuevos | reposteados | vistos.
create or replace function public.sticker_list(p_tab text default 'para', p_seed double precision default null, p_offset int default 0, p_limit int default 24)
returns table (owner_id uuid, rkey text, src text, reposts bigint, likes bigint, views int, created_at timestamptz, fresh boolean)
language plpgsql volatile security definer set search_path = public as $$
declare lim int := least(greatest(coalesce(p_limit, 24), 1), 48); off int := greatest(coalesce(p_offset, 0), 0);
begin
  perform setseed(least(0.999, greatest(-0.999, coalesce(p_seed, random()) * 2 - 1)));
  return query
  with base as (
    select e.owner_id eo, e.rkey ek, e.src es, e.views ev, e.created_at ec, e.backfill eb,
      (select count(*) from public.reposts r where r.kind = 'resource' and r.owner_id = e.owner_id and r.rkey = e.rkey) rp,
      (select count(*) from public.resource_likes l where l.owner_id = e.owner_id and l.rkey = e.rkey) lk
    from public.resource_events e
    join public.profiles p on p.user_id = e.owner_id
    where e.rkey like 'st:%'
      and p.handle not like 'temp\_%' and coalesce(p.onboarding_completed, false)
      and public.is_verified(e.owner_id) and not public.is_banned(e.owner_id)
      and not public.resource_blocked(e.owner_id, e.rkey) and public.resource_src_ok(e.owner_id, e.src)
  ),
  ranked as (
    select b.*, (case p_tab
      when 'nuevos' then extract(epoch from b.ec)::double precision
      when 'reposteados' then (b.rp * 1000 + b.lk)::double precision
      when 'vistos' then b.ev::double precision
      else -1 * (-ln(greatest(random(), 1e-9)) / (1 + b.rp * 3 + b.lk + b.ev * 0.2 + case when not b.eb and b.ec > now() - interval '3 days' then 6 else 0 end))
    end) sc
    from base b
  )
  select r.eo, r.ek, r.es, r.rp, r.lk, r.ev, r.ec, (not r.eb and r.ec > now() - interval '3 days')
  from ranked r order by r.sc desc, r.ec desc offset off limit lim;
end $$;
grant execute on function public.sticker_list(text, double precision, int, int) to anon, authenticated;

-- Track: the Stickers tab events.
do $$
declare def text := pg_get_functiondef('public.track(text,text,text,jsonb)'::regprocedure);
begin
  if position('''sticker_tab''' in def) = 0 then
    execute replace(def, '''live_open''', '''live_open'', ''sticker_tab'', ''sticker_repost''');
  end if;
end $$;
