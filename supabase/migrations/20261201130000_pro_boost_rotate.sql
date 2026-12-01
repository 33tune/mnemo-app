-- Visibilidad Pro v2 (2026-12-01, pedido del usuario: "siempre salen las mismas personas arriba, la gente se va a dar
-- cuenta"). With few Pro members the same faces came back on every reload. Now, for the Pro part:
--   * only each Pro author's NEWEST post of the last 24 h (an older one never comes back once the new one was seen);
--   * the same author at most once a day per person (skipped if I saw any post of theirs in the last 24 h);
--   * one per load (the client places it 3rd, not on top). @nico's posts (feed_boost) stay on top, as before.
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
  newest as (
    select distinct on (c.author_user_id) c.id, c.author_user_id, m.tier
    from comments c
    join pro_members m on m.user_id = c.author_user_id and (m.until is null or m.until > now())
    where (select u from me) is not null
      and c.author_user_id <> (select u from me)
      and c.parent_id is null and c.profile_user_id = c.author_user_id
      and c.created_at > now() - interval '24 hours'
      and not exists (select 1 from feed_boost b where b.user_id = c.author_user_id)
    order by c.author_user_id, c.created_at desc
  ),
  pick as (
    select n.id from newest n
    where not public.is_banned(n.author_user_id)
      and not exists (select 1 from feed_seen s where s.user_id = (select u from me) and s.post_id = n.id)
      and not exists (select 1 from feed_views v where v.user_id = (select u from me) and v.k = 'p:' || n.id::text)
      and not exists (select 1 from feed_seen s join comments c2 on c2.id = s.post_id
                      where s.user_id = (select u from me) and s.seen_at > now() - interval '24 hours' and c2.author_user_id = n.author_user_id)
      and (select count(*) from feed_seen s where s.post_id = n.id) < case when n.tier = 'founder' then 400 else 250 end
    order by (select count(*) from feed_seen s where s.post_id = n.id), random()
    limit 1
  )
  select id from own
  union all
  select id from pick;
$function$;
