-- Feed más rápido (2026-12-01): feed_discover_v6 scored every post of the last 72 h (~6.000) on each Feed open, ~2 s
-- even with the database quiet. The numbers that are the same for everyone (likes, replies, reposts, impressions, the
-- author's reach, Pro) are now computed once every 2 minutes into feed_post_stats; the function only adds what is
-- personal (favorites, circle, what I already saw). Same signature and same scoring as before.

create table if not exists public.feed_post_stats (
  id uuid primary key,
  a uuid not null,
  created_at timestamptz not null,
  likes int not null default 0,
  replies int not null default 0,
  reps int not null default 0,
  imp int not null default 0,
  recent int not null default 0,
  gan double precision not null default 0,
  pro boolean not null default false
);
alter table public.feed_post_stats enable row level security; -- no policies: only the security definer functions read it

create or replace function public.feed_post_stats_refresh()
returns void language plpgsql security definer set search_path = public as $$
begin
  create temp table if not exists _fps (like public.feed_post_stats) on commit drop;
  truncate _fps;
  insert into _fps (id, a, created_at, likes, replies, reps, imp, recent, gan, pro)
  with ids as (
    select c.id, c.author_user_id a, c.created_at from public.comments c
    where c.parent_id is null and c.author_user_id = c.profile_user_id
      and c.created_at > now() - interval '72 hours' and not public.is_banned(c.author_user_id)
  ),
  lk as (select l.comment_id id, count(*) filter (where l.user_id <> i.a) n,
           count(*) filter (where l.user_id <> i.a and l.created_at > now() - interval '6 hours') r6
         from public.comment_likes l join ids i on i.id = l.comment_id group by 1),
  rpl as (select r.parent_id id, count(*) filter (where r.author_user_id <> i.a) n,
            count(*) filter (where r.author_user_id <> i.a and r.created_at > now() - interval '6 hours') r6
          from public.comments r join ids i on i.id = r.parent_id group by 1),
  rps as (select rp.post_id id, count(*) n, count(*) filter (where rp.created_at > now() - interval '6 hours') r6
          from public.reposts rp join ids i on i.id = rp.post_id where rp.kind = 'post' group by 1),
  im as (select s.post_id id, count(*) n from public.feed_seen s join ids i on i.id = s.post_id group by 1),
  au as (select d.a, public.pro_tier(d.a) is not null pro from (select distinct ids.a from ids) d)
  select i.id, i.a, i.created_at, coalesce(lk.n, 0), coalesce(rpl.n, 0), coalesce(rps.n, 0), coalesce(im.n, 0),
    coalesce(lk.r6, 0) + coalesce(rpl.r6, 0) + coalesce(rps.r6, 0), coalesce(ga.n, 0), coalesce(au.pro, false)
  from ids i
  left join lk on lk.id = i.id left join rpl on rpl.id = i.id left join rps on rps.id = i.id left join im on im.id = i.id
  left join public.author_reach ga on ga.a = i.a left join au on au.a = i.a;
  delete from public.feed_post_stats s where not exists (select 1 from _fps f where f.id = s.id);
  insert into public.feed_post_stats select * from _fps
    on conflict (id) do update set likes = excluded.likes, replies = excluded.replies, reps = excluded.reps, imp = excluded.imp,
      recent = excluded.recent, gan = excluded.gan, pro = excluded.pro;
end $$;
revoke all on function public.feed_post_stats_refresh() from public, anon, authenticated;

select public.feed_post_stats_refresh();
select cron.schedule('feed-post-stats', '*/2 * * * *', 'select public.feed_post_stats_refresh()');

create or replace function public.feed_discover_v6(p_seed double precision default null, p_limit integer default 12, p_exclude uuid[] default null)
returns table(id uuid, kind text, liked_by_favs bigint, score double precision, back boolean)
language plpgsql security definer set search_path = public as $function$
declare
  me uuid := auth.uid();
  lim int := least(greatest(coalesce(p_limit, 12), 1), 30);
  ex uuid[] := coalesce((p_exclude)[1:300], '{}');
begin
  perform setseed(least(0.999, greatest(-0.999, coalesce(p_seed, random()) * 2 - 1)));
  return query
  with f as (select fv.target_user_id u from public.favorites fv where fv.user_id = me),
  circ as (select * from public.my_circle(me)),
  ids as (
    select s.* from public.feed_post_stats s
    where s.created_at > now() - interval '72 hours'
      and not (s.id = any (ex))
      and s.a <> coalesce(me, '00000000-0000-0000-0000-000000000000'::uuid)
      and not exists (select 1 from f where f.u = s.a)
  ),
  -- What my circle did on these posts (small: only my circle's own recent likes and replies).
  fl as (select l.comment_id id, count(*) n from public.comment_likes l
         where l.user_id in (select circ.u from circ) and l.created_at > now() - interval '72 hours' group by 1),
  fr as (select r.parent_id id, count(*) n from public.comments r
         where r.author_user_id in (select circ.u from circ) and r.parent_id is not null and r.created_at > now() - interval '72 hours' group by 1),
  mine as (
    select c.author_user_id a, count(*) n from public.feed_seen s join public.comments c on c.id = s.post_id
    where s.user_id = me and s.seen_at > now() - interval '3 days' group by c.author_user_id
  ),
  cand as (
    select i.id, i.a, i.created_at, i.likes, i.replies, i.reps, coalesce(fl.n, 0) + coalesce(fr.n, 0) favl, i.imp, i.recent,
      i.gan gan, coalesce(mine.n, 0) myn, coalesce(cw.w, 0) aff, v.k is not null back, i.pro
    from ids i
    left join fl on fl.id = i.id left join fr on fr.id = i.id
    left join mine on mine.a = i.a left join circ cw on cw.u = i.a
    left join public.feed_views v on v.user_id = me and v.k = 'p:' || i.id
    where v.k is null or public.post_heat_since(i.id, v.at) >= 3 + 2 * (v.n - 1)
  ),
  sc as (
    select cand.*, extract(epoch from now() - cand.created_at) / 3600.0 age_h,
      (cand.likes + 3 * cand.replies + 3 * cand.reps + 4 * cand.favl)::double precision eng,
      (cand.likes + cand.replies + cand.reps) acts
    from cand
  ),
  k as (
    select sc.id, sc.a, sc.favl, sc.back,
      case when sc.acts >= 2 and sc.imp >= 5 then 'rising'
           when sc.age_h < 48 and sc.imp < case when sc.pro then 30 else 20 end then 'fresh' end kind,
      (case when sc.acts >= 2 and sc.imp >= 5
             then ((sc.eng + 1.0) / (sc.imp + 5.0) * 10 + 1.5 * sc.recent) * power(0.5, sc.age_h / 12.0)
           else (1 + sc.eng) * power(0.5, sc.age_h / 6.0) * case when sc.acts = 0 and sc.imp >= 10 then 0.3 else 1 end end)
        * (1 + 0.5 * ln(1 + sc.aff))
        / (1 + sc.gan / 300.0)
        * power(0.6, least(sc.myn, 8)) * case when sc.pro then 1.5 else 1 end w
    from sc
  ),
  r as (select k.*, -ln(greatest(random(), 1e-9)) / greatest(k.w, 1e-9) rk from k where k.kind is not null),
  one as (select r.*, row_number() over (partition by r.a order by r.rk) rn from r),
  z as (select one.*, row_number() over (partition by one.kind order by one.rk) kr from one where one.rn = 1)
  select z.id, z.kind, z.favl::bigint, z.w::double precision, z.back from z where z.kr <= lim order by z.kind, z.rk;
end $function$;
