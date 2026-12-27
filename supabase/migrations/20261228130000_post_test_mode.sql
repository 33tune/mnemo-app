-- Modo prueba (2026-12-28, pedido del usuario; aplicada el 2026-12-27): la versión de prueba de la rama usa la base de verdad, así que lo que se publica desde ahí
-- entra ya escondido (review = 'test': solo lo ve quien lo escribió) y se borra solo a la hora, con su foto. Solo para admins.
-- Se puede quitar cuando no haga falta: post_wall_test, _post_tests_clean y el cron post-tests-clean. Lo de abajo («Lo escondido») se queda.
create or replace function public.post_wall_test(p_owner uuid, p_body text, p_parent uuid default null, p_style jsonb default null, p_attach jsonb default null, p_title text default null)
returns public.comments language plpgsql security definer set search_path to 'public' as $$
declare c public.comments;
begin
  perform public.admin_guard();
  -- En el muro propio, para que tampoco lo vea el dueño de otro.
  if p_owner is distinct from auth.uid() then raise exception 'forbidden'; end if;
  c := public.post_wall_v2(p_owner, p_body, p_parent, p_style, p_attach, p_title);
  update public.comments set review = 'test' where id = c.id returning * into c;
  delete from public.comment_mentions where comment_id = c.id; -- a nadie le llega el aviso
  return c;
end $$;
revoke execute on function public.post_wall_test(uuid, text, uuid, jsonb, jsonb, text) from public, anon;
grant execute on function public.post_wall_test(uuid, text, uuid, jsonb, jsonb, text) to authenticated;

-- Dos minutos antes de post-images-clean, que después borra sus fotos.
create or replace function public._post_tests_clean() returns void language sql security definer set search_path to 'public' as $$
  delete from public.comments where review = 'test' and created_at < now() - interval '1 hour';
$$;
revoke execute on function public._post_tests_clean() from public, anon, authenticated;
select cron.schedule('post-tests-clean', '21 * * * *', 'select public._post_tests_clean()');

-- ── Lo escondido ── Estas dos leen por encima de la regla de lectura: un post escondido (o de prueba) seguía contando en el puntito del
-- Feed y se veía en el muro de quien lo reposteó. Iguales a las de hoy (leídas de la base el 2026-12-27) más esa condición.
create or replace function public.feed_count_since(p_since timestamptz) returns bigint language sql stable security definer set search_path to 'public' as $function$
  with f as (select target_user_id u from public.favorites where user_id = auth.uid() and not coalesce(hidden, false)),
  adm as (select user_id u from public.feed_boost where user_id <> coalesce(auth.uid(), '00000000-0000-0000-0000-000000000000'::uuid))
  select (select count(*) from public.comments c where c.parent_id is null and c.author_user_id = c.profile_user_id and c.created_at > p_since
            and (c.review is null or c.review = 'kept')
            and (c.author_user_id in (select u from f)
                 or (c.author_user_id in (select u from adm) and public.admin_reach_ok(c.created_at))))
       + (select count(*) from public.reposts r where r.created_at > p_since
            and (r.user_id in (select u from f) or (r.user_id in (select u from adm) and public.admin_reach_ok(r.created_at))));
$function$;

create or replace function public.post_reposts_of(p_user uuid, p_before timestamptz default null, p_limit integer default 21)
returns table(repost_id uuid, repost_at timestamptz, id uuid, profile_user_id uuid, author_user_id uuid, parent_id uuid, body text, style jsonb, created_at timestamptz, pinned boolean, title text, read_min integer)
language sql stable security definer set search_path to 'public' as $function$
  select r.id, r.created_at, c.id, c.profile_user_id, c.author_user_id, c.parent_id, public.body_short(c), c.style, c.created_at, false, c.title, public.read_min(c)
  from public.reposts r join public.comments c on c.id = r.post_id
  where r.user_id = p_user and r.kind = 'post'
    and (c.review is null or c.review = 'kept')
    and not public.is_banned(c.author_user_id) and not public.is_banned(c.profile_user_id)
    and (p_before is null or r.created_at < p_before)
  order by r.created_at desc limit least(coalesce(p_limit, 21), 50);
$function$;
notify pgrst, 'reload schema';
