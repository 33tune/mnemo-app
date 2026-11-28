-- Visibilidad máxima para @nico (tabla feed_boost) (2026-11-28, pedido del usuario: "@nico, lo que
-- postee le tiene que salir a todos en el Feed"). Los posts de su muro y sus reposts (de posts y de
-- imágenes) aparecen en el Feed de TODOS, lo tengan en favoritos o no, durante 3 días; solo lo hecho
-- desde este cambio (no lo anterior). Sin marca. También suman al número de novedades del Feed.
create or replace function public.admin_reach_ok(p_at timestamptz) returns boolean
language sql immutable as $$
  select p_at > timestamptz '2026-11-28 23:10:00+00';
$$;

create table if not exists public.feed_boost (user_id uuid primary key references auth.users(id) on delete cascade, created_at timestamptz not null default now());
alter table public.feed_boost enable row level security;
insert into public.feed_boost (user_id) select p.user_id from public.profiles p where p.handle = 'nico' on conflict do nothing;

create or replace function public.my_feed_v4(p_before timestamptz default null, p_limit int default 30)
returns table (kind text, actor uuid, at timestamptz, post_id uuid, owner_id uuid, rkey text, src text, ok boolean)
language sql stable security definer set search_path = public as $$
  with f as (
    select target_user_id u from public.favorites where user_id = auth.uid() and not coalesce(hidden, false)
    union select auth.uid() where auth.uid() is not null
  ),
  adm as (select user_id u from public.feed_boost)
  select * from (
    select 'post'::text, c.author_user_id, c.created_at, c.id, c.profile_user_id, null::text, null::text, true
      from public.comments c where c.parent_id is null and c.author_user_id = c.profile_user_id
        and (c.author_user_id in (select u from f)
             or (c.author_user_id in (select u from adm) and public.admin_reach_ok(c.created_at) and c.created_at > now() - interval '3 days'))
    union all
    select 'repost_post', r.user_id, r.created_at, r.post_id, r.owner_id, null, null, true
      from public.reposts r where r.kind = 'post'
        and (r.user_id in (select u from f)
             or (r.user_id in (select u from adm) and public.admin_reach_ok(r.created_at) and r.created_at > now() - interval '3 days'))
    union all
    select 'repost_resource', r.user_id, r.created_at, null, r.owner_id, r.rkey, r.src,
        (not coalesce((select removed from public.resource_meta m where m.owner_id = r.owner_id and m.rkey = r.rkey), false)
         and public.resource_src_ok(r.owner_id, r.src))
      from public.reposts r where r.kind = 'resource'
        and (r.user_id in (select u from f)
             or (r.user_id in (select u from adm) and public.admin_reach_ok(r.created_at) and r.created_at > now() - interval '3 days'))
    union all
    select 'new_resource', e.owner_id, e.created_at, null, e.owner_id, e.rkey, e.src, true
      from public.resource_events e where not e.backfill and e.owner_id in (select u from f)
        and not public.resource_blocked(e.owner_id, e.rkey) and public.resource_src_ok(e.owner_id, e.src)
  ) x (kind, actor, at, post_id, owner_id, rkey, src, ok)
  where not public.is_banned(x.actor)
    and (x.owner_id is null or not public.is_banned(x.owner_id))
    and (p_before is null or x.at < p_before)
  order by x.at desc limit least(coalesce(p_limit, 30), 50);
$$;

create or replace function public.feed_count_since(p_since timestamptz) returns bigint
language sql stable security definer set search_path = public as $$
  with f as (select target_user_id u from public.favorites where user_id = auth.uid() and not coalesce(hidden, false)),
  adm as (select user_id u from public.feed_boost where user_id <> coalesce(auth.uid(), '00000000-0000-0000-0000-000000000000'::uuid))
  select (select count(*) from public.comments c where c.parent_id is null and c.author_user_id = c.profile_user_id and c.created_at > p_since
            and (c.author_user_id in (select u from f)
                 or (c.author_user_id in (select u from adm) and public.admin_reach_ok(c.created_at))))
       + (select count(*) from public.reposts r where r.created_at > p_since
            and (r.user_id in (select u from f) or (r.user_id in (select u from adm) and public.admin_reach_ok(r.created_at))));
$$;
