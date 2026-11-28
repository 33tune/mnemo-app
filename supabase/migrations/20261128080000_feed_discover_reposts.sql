-- Feed: los reposts de la comunidad también salen (2026-11-28, pedido del usuario: "no salen las imágenes que
-- repostean los demás; cuando reposteas también tiene que salir al feed"). Hasta acá un repost (de imagen o de
-- post) solo llegaba a quien tenía al que reposteó en favoritos. feed_discover_reposts suma, con la primera página,
-- reposts de las últimas 48 h de gente que NO tengo en favoritos: sorteo nuevo en cada visita (seed), lo más nuevo
-- pesa más (la mitad cada 6 h), una persona = un lugar (sus reposts de imágenes se agrupan en la app).
create or replace function public.feed_discover_reposts(p_seed double precision default null, p_limit int default 8)
returns table (kind text, actor uuid, at timestamptz, post_id uuid, owner_id uuid, rkey text, src text, ok boolean)
language plpgsql volatile security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  lim int := least(greatest(coalesce(p_limit, 8), 1), 20);
begin
  perform setseed(least(0.999, greatest(-0.999, coalesce(p_seed, random()) * 2 - 1)));
  return query
  with f as (
    select fv.target_user_id u from public.favorites fv where fv.user_id = me and not coalesce(fv.hidden, false)
    union select me where me is not null
    union select b.user_id from public.feed_boost b
  ),
  cand as (
    select r.user_id a, r.created_at, r.kind k, r.post_id, r.owner_id, r.rkey, r.src
    from public.reposts r
    where r.created_at > now() - interval '48 hours'
      and r.user_id not in (select u from f)
      and not public.is_banned(r.user_id) and not public.is_banned(r.owner_id)
      and (r.kind = 'post' or (r.kind = 'resource'
        and not coalesce((select m.removed from public.resource_meta m where m.owner_id = r.owner_id and m.rkey = r.rkey), false)
        and public.resource_src_ok(r.owner_id, r.src)))
      and (r.kind <> 'post' or exists (select 1 from public.comments c where c.id = r.post_id))
  ),
  pick as (
    -- one place per person: their most recent repost picks the person, the person's weight = freshness.
    select distinct on (cand.a) cand.a, cand.created_at last_at,
      -ln(greatest(random(), 1e-9)) / greatest(power(0.5, extract(epoch from now() - cand.created_at) / 3600.0 / 6.0), 1e-9) rk
    from cand order by cand.a, cand.created_at desc
  ),
  chosen as (select pick.a from pick order by pick.rk limit lim)
  -- every repost of a chosen person within 30 min of their latest one (the app groups picture reposts).
  select case when c.k = 'post' then 'repost_post' else 'repost_resource' end, c.a, c.created_at, c.post_id, c.owner_id,
    case when c.k = 'post' then null else c.rkey end, case when c.k = 'post' then null else c.src end, true
  from cand c join pick p on p.a = c.a
  where c.a in (select a from chosen) and c.created_at > p.last_at - interval '30 minutes'
  order by c.created_at desc
  limit lim * 8;
end $$;
revoke execute on function public.feed_discover_reposts(double precision, int) from anon;
grant execute on function public.feed_discover_reposts(double precision, int) to authenticated;
