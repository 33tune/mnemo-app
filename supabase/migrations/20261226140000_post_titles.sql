-- Post con portada (2026-12-26). Un post propio puede salir en las listas solo con su título (hasta 90), con su imagen (título vacío) o con
-- los dos, y llevar un texto largo adentro (hasta 3.000). title null = un post de siempre, que se ve entero.
-- El Feed y los muros piden solo el título y cómo empieza el texto (body_short); el texto entero se lee al abrir el post.
-- Va DESPUÉS de 20261226120000_mentions.sql (my_activity ya con las menciones).
-- Todo lo que hay queda igual: la columna nace vacía y no se reescribe ninguna fila.
alter table public.comments add column if not exists title text;

alter table public.comments drop constraint if exists comments_body_len;
alter table public.comments add constraint comments_body_len check (
  char_length(btrim(body)) <= case when title is null then 650 else 3000 end
  and (char_length(btrim(body)) >= 1 or attach is not null));
alter table public.comments drop constraint if exists comments_title_ok;
alter table public.comments add constraint comments_title_ok check (
  title is null or (char_length(title) <= 90 and (title <> '' or attach is not null) and parent_id is null and author_user_id = profile_user_id));

-- Columnas calculadas (PostgREST las lee como si fueran de la tabla). Un post sin título las paga cero: devuelve su texto tal cual.
create or replace function public.body_short(c public.comments) returns text
language sql immutable set search_path to 'public' as $$
  select case when c.title is null then c.body else left(c.body, 240) end
$$;
create or replace function public.read_min(c public.comments) returns int
language sql immutable set search_path to 'public' as $$
  select case when c.title is not null and c.body <> '' then greatest(1, round(char_length(c.body) / 1100.0))::int end
$$;
revoke execute on function public.body_short(public.comments), public.read_min(public.comments) from public;
grant execute on function public.body_short(public.comments), public.read_min(public.comments) to anon, authenticated, service_role;

-- Publicar: la misma función de hoy (leída de la base el 2026-12-26) con p_title. Cambia de firma, así que se reemplaza; quien la llama
-- sin p_title (la versión publicada de la app) sigue andando igual.
drop function if exists public.post_wall_v2(uuid, text, uuid, jsonb, jsonb);
create or replace function public.post_wall_v2(p_owner uuid, p_body text, p_parent uuid default null, p_style jsonb default null, p_attach jsonb default null, p_title text default null)
returns public.comments language plpgsql security definer set search_path to 'public' as $function$
declare me uuid := auth.uid(); b text := btrim(coalesce(p_body, '')); c public.comments; par public.comments;
  ao uuid; ak text; asrc text; att jsonb := null;
  t text := btrim(regexp_replace(p_title, '\s+', ' ', 'g'));
begin
  if me is null then raise exception 'not_signed_in'; end if;
  if me <> p_owner and not public.is_verified(me) then raise exception 'verify_required'; end if;
  -- Sin título ni imagen no hay portada: sale entero.
  if t = '' and p_attach is null then t := null; end if;
  if t is not null and (p_parent is not null or me <> p_owner or char_length(t) > 90) then raise exception 'bad_title'; end if;
  if p_attach is not null then
    if p_parent is not null then raise exception 'bad_attach'; end if;
    begin ao := (p_attach->>'o')::uuid; exception when others then raise exception 'bad_attach'; end;
    ak := p_attach->>'k'; asrc := p_attach->>'s';
    if ak is null or asrc is null or char_length(asrc) > 600 then raise exception 'bad_attach'; end if;
    if ak ~ '^bd:[a-z0-9]{6,24}-[a-z0-9]{6,24}$' then
      if ao <> me and not exists (select 1 from public.canvases s where s.user_id = me and s.type = 'myboard'
          and s.data->'subs' @> jsonb_build_array(jsonb_build_object('u', ao::text, 'b', split_part(substr(ak, 4), '-', 1)))) then
        raise exception 'bad_attach';
      end if;
      if public.is_banned(ao) or not public.board_src_ok(ao, ak, asrc) then raise exception 'unavailable'; end if;
    else
      if ak !~ '^(st|im):[A-Za-z0-9_-]{1,64}$' then raise exception 'bad_attach'; end if;
      if ao <> me and not exists (select 1 from public.reposts r where r.user_id = me and r.kind = 'resource' and r.owner_id = ao and r.rkey = ak) then raise exception 'bad_attach'; end if;
      if public.is_banned(ao) or public.resource_blocked(ao, ak) or not public.resource_src_ok(ao, asrc) then raise exception 'unavailable'; end if;
    end if;
    att := jsonb_build_object('o', ao, 'k', ak, 's', asrc);
  end if;
  if char_length(b) > (case when t is null then public.post_max(me) else 3000 end) or (char_length(b) < 1 and att is null) then raise exception 'bad_length'; end if;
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
  insert into public.comments (profile_user_id, author_user_id, body, parent_id, style, attach, title)
  values (p_owner, me, b, p_parent, public._post_style_for(me, p_style), att, t) returning * into c;
  return c;
end $function$;
revoke execute on function public.post_wall_v2(uuid, text, uuid, jsonb, jsonb, text) from public, anon;
grant execute on function public.post_wall_v2(uuid, text, uuid, jsonb, jsonb, text) to authenticated, service_role;

-- Los reposts de un muro: el título y el texto recortado, como las demás listas.
drop function if exists public.post_reposts_of(uuid, timestamptz, int);
create or replace function public.post_reposts_of(p_user uuid, p_before timestamptz default null, p_limit int default 21)
returns table(repost_id uuid, repost_at timestamptz, id uuid, profile_user_id uuid, author_user_id uuid, parent_id uuid, body text, style jsonb, created_at timestamptz, pinned boolean, title text, read_min int)
language sql stable security definer set search_path to 'public' as $$
  select r.id, r.created_at, c.id, c.profile_user_id, c.author_user_id, c.parent_id, public.body_short(c), c.style, c.created_at, false, c.title, public.read_min(c)
  from public.reposts r join public.comments c on c.id = r.post_id
  where r.user_id = p_user and r.kind = 'post'
    and not public.is_banned(c.author_user_id) and not public.is_banned(c.profile_user_id)
    and (p_before is null or r.created_at < p_before)
  order by r.created_at desc limit least(coalesce(p_limit, 21), 50);
$$;
grant execute on function public.post_reposts_of(uuid, timestamptz, int) to anon, authenticated, service_role;

-- Avisos: de un post con título, el título (no 3.000 letras por renglón).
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
    select 'mention', c.author_user_id, c.id, c.profile_user_id, coalesce(nullif(c.title, ''), left(c.body, 650)), m.created_at from public.comment_mentions m
      join public.comments c on c.id = m.comment_id
      where m.user_id = auth.uid()
    union all
    select 'like', l.user_id, c.id, c.profile_user_id, coalesce(nullif(c.title, ''), left(c.body, 650)), l.created_at from public.comment_likes l
      join public.comments c on c.id = l.comment_id
      where c.author_user_id = auth.uid() and l.user_id <> auth.uid()
    union all
    select 'favorite', f.user_id, null::uuid, f.target_user_id, null::text, f.created_at from public.favorites f
      where f.target_user_id = auth.uid() and f.user_id <> auth.uid()
    union all
    select 'repost', r.user_id, r.post_id, r.owner_id, coalesce(nullif(c.title, ''), left(c.body, 650), r.rkey), r.created_at from public.reposts r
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

-- Moderación: un reporte y el muro del admin muestran también el título (y se puede buscar por él).
create or replace function public.report_post(p_id uuid) returns void
language plpgsql security definer set search_path to 'public' as $$
declare c public.comments;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  select * into c from public.comments where id = p_id; if c.id is null then return; end if;
  insert into public.comment_reports (comment_id, reporter_user_id, body, author_user_id, profile_user_id)
  values (c.id, auth.uid(), concat_ws(E'\n', nullif(c.title, ''), c.body), c.author_user_id, c.profile_user_id) on conflict do nothing;
end $$;

create or replace function public.admin_wall_v2(p_q text default '', p_filter text default 'all', p_limit integer default 60, p_before timestamptz default null)
returns table(id uuid, created_at timestamptz, body text, parent_id uuid, pinned boolean, author_id uuid, author_handle text, author_verified boolean, owner_id uuid, owner_handle text, likes bigint, reports bigint, replies bigint, attach jsonb, attach_owner text, attach_ok boolean)
language plpgsql stable security definer set search_path to 'public' as $function$
declare q text := '%' || replace(replace(lower(coalesce(p_q, '')), '%', '\%'), '_', '\_') || '%';
begin
  perform public.admin_guard();
  return query
  select c.id, c.created_at, concat_ws(E'\n', nullif(c.title, ''), c.body), c.parent_id, coalesce(c.pinned, false),
    c.author_user_id, pa.handle, exists (select 1 from public.verified_users v where v.user_id = c.author_user_id),
    c.profile_user_id, po.handle,
    (select count(*) from public.comment_likes l where l.comment_id = c.id),
    (select count(*) from public.comment_reports r where r.comment_id = c.id),
    (select count(*) from public.comments x where x.parent_id = c.id),
    c.attach,
    case when c.attach is not null then public.admin_handle((c.attach->>'o')::uuid) end,
    case when c.attach is not null then
      (not coalesce((select m.removed from public.resource_meta m where m.owner_id = (c.attach->>'o')::uuid and m.rkey = c.attach->>'k'), false)
       and public.resource_src_ok((c.attach->>'o')::uuid, c.attach->>'s')) end
  from public.comments c
  left join public.profiles pa on pa.user_id = c.author_user_id
  left join public.profiles po on po.user_id = c.profile_user_id
  where (p_before is null or c.created_at < p_before)
    and (coalesce(p_q, '') = '' or lower(concat_ws(' ', c.title, c.body)) like q or lower(coalesce(pa.handle, '')) like q or lower(coalesce(po.handle, '')) like q)
    and (coalesce(p_filter, 'all') = 'all'
      or (p_filter = 'others' and c.author_user_id <> c.profile_user_id)
      or (p_filter = 'images' and c.attach is not null)
      or (p_filter = 'reported' and exists (select 1 from public.comment_reports r where r.comment_id = c.id))
      or (p_filter = 'unverified' and not exists (select 1 from public.verified_users v where v.user_id = c.author_user_id)))
  order by c.created_at desc
  limit greatest(1, least(p_limit, 200));
end $function$;

-- La API vuelve a leer las firmas ya mismo.
notify pgrst, 'reload schema';
