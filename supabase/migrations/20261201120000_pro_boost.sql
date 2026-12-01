-- Visibilidad Pro (2026-12-01, pedido del usuario: "@toto pagó Pro y su post tuvo 0 likes"; 5 personas lo vieron).
-- boost_unseen = what goes on top of the Feed, only posts this person has not seen yet:
--   * feed_boost (@nico): his posts of the last 3 days, up to 8 (was 5: he posts a lot and the older ones got lost);
--   * Pro / Fundador: each author's newest post of the last 36 h, up to 2 per load (fewest views first), until it was
--     seen by 250 people (Pro) or 400 (Fundador). Enough to be seen, not enough to be annoying.
create or replace function public.boost_unseen()
returns table(post_id uuid)
language sql stable security definer set search_path = public as $function$
  with me as (select auth.uid() u),
  own as (
    select c.id, c.created_at from comments c
    join feed_boost b on b.user_id = c.author_user_id
    where (select u from me) is not null
      and c.author_user_id <> (select u from me)
      and c.parent_id is null and c.profile_user_id = c.author_user_id
      and c.created_at > now() - interval '3 days' and c.created_at >= b.created_at
      and not exists (select 1 from feed_seen s where s.user_id = (select u from me) and s.post_id = c.id)
      and not exists (select 1 from feed_views v where v.user_id = (select u from me) and v.k = 'p:' || c.id::text)
    order by c.created_at desc
    limit 8
  ),
  pro as (
    select distinct on (c.author_user_id) c.id, c.author_user_id, m.tier
    from comments c
    join pro_members m on m.user_id = c.author_user_id and (m.until is null or m.until > now())
    where (select u from me) is not null
      and c.author_user_id <> (select u from me)
      and c.parent_id is null and c.profile_user_id = c.author_user_id
      and c.created_at > now() - interval '36 hours'
      and not exists (select 1 from feed_boost b where b.user_id = c.author_user_id)
      and not public.is_banned(c.author_user_id)
      and not exists (select 1 from feed_seen s where s.user_id = (select u from me) and s.post_id = c.id)
      and not exists (select 1 from feed_views v where v.user_id = (select u from me) and v.k = 'p:' || c.id::text)
    order by c.author_user_id, c.created_at desc
  ),
  pick as (
    select p.id from pro p
    where (select count(*) from feed_seen s where s.post_id = p.id) < case when p.tier = 'founder' then 400 else 250 end
    order by (select count(*) from feed_seen s where s.post_id = p.id), random()
    limit 2
  )
  select id from own
  union all
  select id from pick;
$function$;
