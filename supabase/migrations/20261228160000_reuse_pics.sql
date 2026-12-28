-- Reusar una foto guardada o reposteada en un post propio, con «Foto de @autor» (2026-12-28). Nada se copia: el post apunta a la de su dueña;
-- si ella la borra, se borra en todos lados. Solo cambia post_wall_v2 (la de 20261228140000_post_images_wait.sql). SIN APLICAR hasta el OK.

-- ¿La guardé en «Guardados», o reposteé un post que la lleva?
create or replace function public._pic_kept(p_me uuid, p_owner uuid, p_key text) returns boolean language sql stable security definer set search_path to 'public' as $$
  select exists (select 1 from public.canvases s where s.user_id = p_me and s.type = 'mysaved' and s.data->'imgs' @> jsonb_build_array(jsonb_build_object('o', p_owner::text, 'k', p_key)))
      or exists (select 1 from public.reposts r join public.comments c on c.id = r.post_id where r.user_id = p_me and r.kind = 'post' and c.attach->>'k' = p_key and c.attach->>'o' = p_owner::text);
$$;
revoke execute on function public._pic_kept(uuid, uuid, text) from public, anon, authenticated;

create or replace function public.post_wall_v2(p_owner uuid, p_body text, p_parent uuid default null, p_style jsonb default null, p_attach jsonb default null, p_title text default null)
returns public.comments language plpgsql security definer set search_path to 'public' as $function$
declare me uuid := auth.uid(); b text := btrim(coalesce(p_body, '')); c public.comments; par public.comments;
  ao uuid; ak text; asrc text; att jsonb := null;
  t text := btrim(regexp_replace(p_title, '\s+', ' ', 'g'));
  img uuid; hold boolean := false;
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
    if ak ~ '^pi:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      -- Subida para este post: mía, sin usar y no rechazada. La dirección la pone la base, no el navegador. Sin revisar todavía: el post espera.
      if ao <> me then
        -- De otra persona: la de un post suyo que se ve, y que no me haya bloqueado. No se gasta: queda atada al post de quien la subió.
        select i.src into asrc from public.post_images i join public.comments p on p.id = i.post_id
          where i.id = substr(ak, 4)::uuid and i.user_id = ao and i.status = 'ok' and not i.gone and i.src is not null and (p.review is null or p.review = 'kept')
            and not public.is_banned(ao) and not exists (select 1 from public.wall_blocks w where w.owner_user_id = ao and w.blocked_user_id = me);
        if not found then raise exception 'unavailable'; end if;
      else
      select i.id, i.src, i.status <> 'ok' into img, asrc, hold from public.post_images i
        where i.id = substr(ak, 4)::uuid and i.user_id = me and i.src is not null and not i.gone and i.used_at is null
          and ((i.status = 'ok' and i.created_at > now() - interval '23 hours') or (i.status in ('new', 'checking') and i.created_at > now() - interval '50 minutes'))
        for update;
      if img is null then raise exception 'unavailable'; end if;
      end if;
    elsif ak ~ '^bd:[a-z0-9]{6,24}-[a-z0-9]{6,24}$' then
      if ao <> me and not exists (select 1 from public.canvases s where s.user_id = me and s.type = 'myboard'
          and s.data->'subs' @> jsonb_build_array(jsonb_build_object('u', ao::text, 'b', split_part(substr(ak, 4), '-', 1)))) and not public._pic_kept(me, ao, ak) then
        raise exception 'bad_attach';
      end if;
      if public.is_banned(ao) or not public.board_src_ok(ao, ak, asrc) then raise exception 'unavailable'; end if;
    else
      if ak !~ '^(st|im):[A-Za-z0-9_-]{1,64}$' then raise exception 'bad_attach'; end if;
      if ao <> me and not exists (select 1 from public.reposts r where r.user_id = me and r.kind = 'resource' and r.owner_id = ao and r.rkey = ak) and not public._pic_kept(me, ao, ak) then raise exception 'bad_attach'; end if;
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
  insert into public.comments (profile_user_id, author_user_id, body, parent_id, style, attach, title, review)
  values (p_owner, me, b, p_parent, public._post_style_for(me, p_style), att, t, case when hold then 'wait' end) returning * into c;
  if img is not null then update public.post_images set post_id = c.id, used_at = now() where id = img; end if;
  return c;
end $function$;

notify pgrst, 'reload schema';
