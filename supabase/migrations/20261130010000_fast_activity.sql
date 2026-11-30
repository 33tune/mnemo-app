-- Avisos rápidos (2026-11-30): my_unread_activity (el punto de Avisos, cada 90 s por persona) era el 41 % de todo el
-- tiempo de la base (228.560 llamadas, 526 ms cada una): armaba los 80 avisos más nuevos (con un OR que recorría todas las
-- respuestas) para después contar los nuevos. Ahora cuenta directo lo posterior a la última vez que abriste Avisos, con
-- índices (máx. 80, como antes). my_activity: la rama de respuestas sin OR. APLICADA.
create index if not exists favorites_target_at on public.favorites (target_user_id, created_at);
create index if not exists reposts_owner_at on public.reposts (owner_id, created_at);
create index if not exists resource_comments_owner_at on public.resource_comments (owner_id, created_at);
create index if not exists resource_likes_owner_at on public.resource_likes (owner_id, created_at);

create or replace function public.my_unread_activity() returns bigint
language sql stable security definer set search_path = public as $$
  with me as (select auth.uid() u),
  s as (select coalesce((select seen_at from public.comment_reads where user_id = auth.uid()), now() - interval '30 days') t),
  mine as (select c.id from public.comments c where c.author_user_id = (select u from me) and c.parent_id is null),
  ev as (
    select c.author_user_id a from public.comments c
      where c.profile_user_id = (select u from me) and c.created_at > (select t from s) and c.author_user_id <> (select u from me)
    union all
    select r.author_user_id from public.comments r
      where r.parent_id in (select id from mine) and r.created_at > (select t from s) and r.author_user_id <> (select u from me)
        and r.profile_user_id <> (select u from me)
    union all
    select l.user_id from public.comment_likes l
      where l.comment_id in (select c.id from public.comments c where c.author_user_id = (select u from me))
        and l.created_at > (select t from s) and l.user_id <> (select u from me)
    union all
    select f.user_id from public.favorites f
      where f.target_user_id = (select u from me) and f.created_at > (select t from s) and f.user_id <> (select u from me)
    union all
    select r.user_id from public.reposts r
      where r.owner_id = (select u from me) and r.created_at > (select t from s) and r.user_id <> (select u from me)
    union all
    select rc.author_id from public.resource_comments rc
      where rc.owner_id = (select u from me) and rc.created_at > (select t from s) and rc.author_id <> (select u from me)
    union all
    select rl.user_id from public.resource_likes rl
      where rl.owner_id = (select u from me) and rl.created_at > (select t from s) and rl.user_id <> (select u from me)
  )
  select least(count(*), 80) from (select a from ev limit 200) x where not public.is_banned(x.a);
$$;

create or replace function public.my_activity(p_before timestamptz default null, p_limit integer default 40)
returns table(kind text, actor uuid, post_id uuid, wall_owner uuid, body text, at timestamptz)
language sql stable security definer set search_path = public as $$
  select * from (
    select 'wall'::text, c.author_user_id, c.id, c.profile_user_id, c.body, c.created_at from public.comments c
      where c.profile_user_id = auth.uid() and c.author_user_id <> auth.uid() and c.parent_id is null
    union all
    -- replies on my wall (any post there) …
    select 'reply', r.author_user_id, r.id, r.profile_user_id, r.body, r.created_at from public.comments r
      where r.profile_user_id = auth.uid() and r.parent_id is not null and r.author_user_id <> auth.uid()
    union all
    -- … and replies to my posts on other walls.
    select 'reply', r.author_user_id, r.id, r.profile_user_id, r.body, r.created_at from public.comments r
      where r.parent_id in (select p.id from public.comments p where p.author_user_id = auth.uid() and p.parent_id is null)
        and r.profile_user_id <> auth.uid() and r.author_user_id <> auth.uid()
    union all
    select 'like', l.user_id, c.id, c.profile_user_id, c.body, l.created_at from public.comment_likes l
      join public.comments c on c.id = l.comment_id
      where c.author_user_id = auth.uid() and l.user_id <> auth.uid()
    union all
    select 'favorite', f.user_id, null::uuid, f.target_user_id, null::text, f.created_at from public.favorites f
      where f.target_user_id = auth.uid() and f.user_id <> auth.uid()
    union all
    select 'repost', r.user_id, r.post_id, r.owner_id, coalesce(c.body, r.rkey), r.created_at from public.reposts r
      left join public.comments c on c.id = r.post_id
      where r.owner_id = auth.uid() and r.user_id <> auth.uid()
    union all
    select 'rcomment', rc.author_id, null, rc.owner_id, rc.rkey || ' ' || rc.body, rc.created_at from public.resource_comments rc
      where rc.owner_id = auth.uid() and rc.author_id <> auth.uid()
    union all
    select 'rlike', rl.user_id, null, rl.owner_id, rl.rkey, rl.created_at from public.resource_likes rl
      where rl.owner_id = auth.uid() and rl.user_id <> auth.uid()
  ) a (kind, actor, post_id, wall_owner, body, at)
  where not public.is_banned(a.actor) and (p_before is null or a.at < p_before)
  order by a.at desc limit least(coalesce(p_limit, 40), 80);
$$;

-- Upload policy (also APLICADA, migración `fast_user_file_count`): the user's file count by an index range instead of
-- LIKE 'uid/%' (113k rows per upload → 2 ms).
create or replace function public.storage_user_file_count(uid uuid)
 returns integer
 language sql stable security definer set search_path to ''
as $function$
  select count(*)::int from storage.objects
  where bucket_id = 'canvas-assets'
    and name collate "C" >= uid::text || '/' and name collate "C" < uid::text || '0'
    and not public.is_thumb_variant(name);
$function$;
