-- Avisos de mención (2026-12-26). Hoy, si alguien escribe «@fulano …» en un post que no es de fulano, fulano no se entera.
-- Tabla chica llenada al publicar (trigger) + una línea más en my_activity / my_unread_activity.
-- No se avisa dos veces: a quien es dueño del muro o del post que se responde ya le llega «muro» / «respuesta».
create table if not exists public.comment_mentions (
  user_id uuid not null,
  comment_id uuid not null references public.comments(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, comment_id)
);
create index if not exists comment_mentions_user on public.comment_mentions (user_id, created_at desc);
create index if not exists comment_mentions_comment on public.comment_mentions (comment_id);
alter table public.comment_mentions enable row level security;
revoke all on public.comment_mentions from public, anon, authenticated;

create or replace function public._comment_mentions_fill() returns trigger
language plpgsql security definer set search_path to 'public' as $$
begin
  if position('@' in new.body) = 0 then return null; end if;
  insert into public.comment_mentions (user_id, comment_id, created_at)
  select p.user_id, new.id, new.created_at
  from (
    -- Hasta 5 por post, en el orden en que aparecen (una cadena con 100 arrobas no avisa a 100 personas).
    select h from (
      select lower(m[2]) h, min(n) n
      from regexp_matches(new.body, '(^|[^A-Za-z0-9_@./-])@([A-Za-z0-9_-]{3,20})', 'g') with ordinality r(m, n)
      group by 1
    ) x order by n limit 5
  ) w
  join public.profiles p on p.handle = w.h
  where p.user_id is not null
    and p.user_id <> new.author_user_id
    and p.user_id <> new.profile_user_id
    and p.user_id is distinct from (select c.author_user_id from public.comments c where c.id = new.parent_id)
    and not exists (select 1 from public.wall_blocks b where b.owner_user_id = p.user_id and b.blocked_user_id = new.author_user_id)
  on conflict do nothing;
  return null;
exception when others then
  return null; -- un aviso nunca impide publicar
end $$;
revoke execute on function public._comment_mentions_fill() from public, anon, authenticated;

drop trigger if exists comments_mentions on public.comments;
create trigger comments_mentions after insert on public.comments for each row execute function public._comment_mentions_fill();

-- Las dos de abajo son las que están hoy en la base (leídas el 2026-12-26) más el renglón de menciones.
create or replace function public.my_activity(p_before timestamptz default null, p_limit int default 40)
returns table(kind text, actor uuid, post_id uuid, wall_owner uuid, body text, at timestamptz)
language sql stable security definer set search_path to 'public' as $$
  select * from (
    select 'wall'::text, c.author_user_id, c.id, c.profile_user_id, c.body, c.created_at from public.comments c
      where c.profile_user_id = auth.uid() and c.author_user_id <> auth.uid() and c.parent_id is null
    union all
    select 'reply', r.author_user_id, r.id, r.profile_user_id, r.body, r.created_at from public.comments r
      where r.profile_user_id = auth.uid() and r.parent_id is not null and r.author_user_id <> auth.uid()
    union all
    select 'reply', r.author_user_id, r.id, r.profile_user_id, r.body, r.created_at from public.comments r
      where r.parent_id in (select p.id from public.comments p where p.author_user_id = auth.uid() and p.parent_id is null)
        and r.profile_user_id <> auth.uid() and r.author_user_id <> auth.uid()
    union all
    select 'mention', c.author_user_id, c.id, c.profile_user_id, c.body, m.created_at from public.comment_mentions m
      join public.comments c on c.id = m.comment_id
      where m.user_id = auth.uid()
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

create or replace function public.my_unread_activity() returns bigint
language sql stable security definer set search_path to 'public' as $$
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
    select c.author_user_id from public.comment_mentions m join public.comments c on c.id = m.comment_id
      where m.user_id = (select u from me) and m.created_at > (select t from s)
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
