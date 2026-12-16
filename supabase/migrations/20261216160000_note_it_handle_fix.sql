-- 2026-12-16: Note it no mostraba ninguna notita desde el 15/12 18:50 UTC. note_it_list usaba _chat_handle, que se
-- borró con las salas de chat (20261215130000_chat_rooms_drop.sql), y fallaba en cada llamada. Las notitas no se
-- perdieron. Ahora usa _user_handle, que no depende de las salas. Solo agrega / reemplaza; no borra nada.

create or replace function public._user_handle(p_user uuid) returns text language sql stable security definer set search_path = public as $$
  select coalesce((select handle from public.profiles where user_id = p_user or id = p_user limit 1), '')
$$;
revoke all on function public._user_handle(uuid) from public, anon, authenticated;

create or replace function public.note_it_list(p_owner uuid) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $function$
declare me uuid := auth.uid(); mine boolean := me is not null and me = p_owner; pro boolean := public._note_it_pro(p_owner);
  mode text := public._note_it_mode(p_owner); shown boolean := public._note_it_shown(p_owner); locked boolean := public._note_it_locked(p_owner);
begin
  if not mine and (locked or not shown or mode = 'off') then
    return jsonb_build_object('mode', mode, 'shown', false, 'locked', locked, 'notes', '[]'::jsonb);
  end if;
  return jsonb_build_object(
    'mode', mode, 'shown', shown, 'pro', pro, 'locked', locked,
    'pos', coalesce((select b.pos from public.note_it_boards b where b.owner_user_id = p_owner), '{}'::jsonb),
    'trial_end', case when mine and not pro then public._note_it_trial_end(p_owner) end,
    'pending', case when mine then (select count(*) from public.note_its n where n.owner_user_id = p_owner and not n.approved) end,
    'notes', case when locked then '[]'::jsonb else coalesce((select jsonb_agg(x order by x->>'at' desc) from (
      select jsonb_build_object('id', n.id, 'author', n.author_user_id, 'handle', public._user_handle(n.author_user_id), 'paper', n.paper,
        'body', n.body, 'strokes', n.strokes, 'tilt', n.tilt, 'approved', n.approved, 'at', n.created_at) x
        from public.note_its n
       where n.owner_user_id = p_owner and not public.is_banned(n.author_user_id)
         and (n.approved or mine or n.author_user_id = me)
       order by n.created_at desc limit 60) s), '[]'::jsonb) end);
end $function$;
