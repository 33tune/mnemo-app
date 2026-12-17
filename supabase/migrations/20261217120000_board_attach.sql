-- MyBoard en los posts (2026-12-17, pedido del usuario): una imagen de un board propio o de uno al que me suscribí
-- se adjunta a un post como los Fragmentos: SOLO una referencia (dueño, board, imagen, URL), nunca una copia del
-- archivo. Clave del adjunto: 'bd:<board>-<imagen>' (ids de src/lib/myBoard.ts: [a-z0-9]{6,24}).
--   · board_src_ok(): la imagen sigue en ese board del dueño (fila canvases type 'myboard', índice user_id + type).
--     Si el dueño la saca del board, el post muestra «Imagen borrada» (como un Fragmento) y la limpieza diaria
--     borra el archivo como siempre.
--   · attach_ok(): 'bd:' usa board_src_ok; lo demás, igual que antes (resource_src_ok no se toca: el Feed lo usa).
--   · post_wall_v2(): acepta 'bd:'; de otra persona, solo si me suscribí a ese board (mi fila 'myboard', subs).
-- Para volver atrás: las definiciones anteriores están en 20261128040000_feed_v3_fragments.sql (attach_ok) y
-- 20261210120000_premium.sql (post_wall_v2).

create or replace function public.board_src_ok(p_owner uuid, p_key text, p_src text) returns boolean
language sql stable security definer set search_path = public as $$
  select p_key ~ '^bd:[a-z0-9]{6,24}-[a-z0-9]{6,24}$' and p_src is not null and char_length(p_src) between 8 and 600
    and exists (
      select 1 from public.canvases c
      cross join lateral jsonb_array_elements(case when jsonb_typeof(c.data->'boards') = 'array' then c.data->'boards' else '[]'::jsonb end) b
      cross join lateral jsonb_array_elements(case when jsonb_typeof(b->'imgs') = 'array' then b->'imgs' else '[]'::jsonb end) i
      where c.user_id = p_owner and c.type = 'myboard'
        and b->>'id' = split_part(substr(p_key, 4), '-', 1)
        and i->>'id' = split_part(substr(p_key, 4), '-', 2)
        and i->>'src' = p_src);
$$;
revoke all on function public.board_src_ok(uuid, text, text) from public, anon, authenticated;

create or replace function public.attach_ok(p_owners uuid[], p_keys text[], p_srcs text[])
returns table (i int, ok boolean) language sql stable security definer set search_path = public as $$
  select x.i::int, case when x.k like 'bd:%'
    then not public.is_banned(x.o) and public.board_src_ok(x.o, x.k, x.s)
    else (not public.is_banned(x.o) and not public.resource_blocked(x.o, x.k) and public.resource_src_ok(x.o, x.s)) end
  from unnest(p_owners, p_keys, p_srcs) with ordinality x(o, k, s, i);
$$;
grant execute on function public.attach_ok(uuid[], text[], text[]) to anon, authenticated;

CREATE OR REPLACE FUNCTION public.post_wall_v2(p_owner uuid, p_body text, p_parent uuid DEFAULT NULL::uuid, p_style jsonb DEFAULT NULL::jsonb, p_attach jsonb DEFAULT NULL::jsonb)
 RETURNS comments
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare me uuid := auth.uid(); b text := btrim(coalesce(p_body, '')); c public.comments; par public.comments;
  ao uuid; ak text; asrc text; att jsonb := null;
begin
  if me is null then raise exception 'not_signed_in'; end if;
  if me <> p_owner and not public.is_verified(me) then raise exception 'verify_required'; end if;
  if p_attach is not null then
    if p_parent is not null then raise exception 'bad_attach'; end if;
    begin ao := (p_attach->>'o')::uuid; exception when others then raise exception 'bad_attach'; end;
    ak := p_attach->>'k'; asrc := p_attach->>'s';
    if ak is null or asrc is null or char_length(asrc) > 600 then raise exception 'bad_attach'; end if;
    if ak ~ '^bd:[a-z0-9]{6,24}-[a-z0-9]{6,24}$' then
      -- A board's image: mine, or of a board I subscribed to.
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
  if char_length(b) > public.post_max(me) or (char_length(b) < 1 and att is null) then raise exception 'bad_length'; end if;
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
  values (p_owner, me, b, p_parent, public._post_style_for(me, p_style), att) returning * into c;
  return c;
end $function$;
