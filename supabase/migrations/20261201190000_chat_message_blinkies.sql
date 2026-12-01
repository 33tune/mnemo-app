-- Blinkies en los mensajes de las salas (2026-12-01, pedido del usuario): whoever made blinkies (Estudio Pro) can put up
-- to 3 of them under a message in a chat room. A message can be only blinkies (empty text).

alter table public.chat_messages add column if not exists deco jsonb;
alter table public.chat_messages drop constraint if exists chat_messages_body_check;
alter table public.chat_messages add constraint chat_messages_body_len check (char_length(body) <= 500);

create or replace function public.chat_send_v2(p_room uuid, p_body text, p_deco jsonb default null) returns bigint
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); body text := btrim(coalesce(p_body, '')); mid bigint; at timestamptz; m public.chat_members; deco jsonb;
begin
  if me is null then raise exception 'not_signed_in'; end if;
  -- Blinkies are made in Estudio Pro: only Pro / Founder send them; at most 3.
  deco := case when public.pro_tier(me) is not null and jsonb_typeof(p_deco) = 'array' and length(p_deco::text) <= 4500
    then nullif((select coalesce(jsonb_agg(e), '[]'::jsonb) from jsonb_array_elements(p_deco) with ordinality t(e, i) where jsonb_typeof(e) = 'object' and i <= 3), '[]'::jsonb) end;
  if char_length(body) < 1 and deco is null then raise exception 'empty'; end if;
  if char_length(body) > 500 then raise exception 'too_long'; end if;
  select * into m from public.chat_members where room_id = p_room and user_id = me;
  if not found or m.state <> 'in' then raise exception 'not_in_room'; end if;
  if m.muted then raise exception 'muted'; end if;
  if not exists (select 1 from public.chat_rooms where id = p_room and ended_at is null and ends_at > now()) then raise exception 'ended'; end if;
  if exists (select 1 from public.chat_messages where room_id = p_room and user_id = me and created_at > now() - interval '700 milliseconds') then raise exception 'slow_down'; end if;
  insert into public.chat_messages (room_id, user_id, body, deco) values (p_room, me, body, deco) returning id, created_at into mid, at;
  update public.chat_rooms set msg_count = msg_count + 1 where id = p_room;
  update public.chat_members set last_at = now() where room_id = p_room and user_id = me;
  perform public._chat_say(p_room, 'msg', jsonb_strip_nulls(jsonb_build_object('id', mid, 'user_id', me, 'handle', public._chat_handle(me), 'body', body, 'at', at, 'deco', deco)));
  return mid;
end $$;

create or replace function public.chat_room(p_room uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid(); rm public.chat_rooms; st text; mine boolean;
begin
  select * into rm from public.chat_rooms where id = p_room;
  if not found then return null; end if;
  select state into st from public.chat_members where room_id = p_room and user_id = me;
  mine := me = rm.owner;
  return jsonb_build_object(
    'id', rm.id, 'owner', rm.owner, 'handle', public._chat_handle(rm.owner), 'topic', rm.topic, 'private', rm.private, 'in_feed', rm.in_feed,
    'max_members', rm.max_members, 'created_at', rm.created_at, 'ends_at', rm.ends_at, 'ended_at', rm.ended_at,
    'msg_count', rm.msg_count, 'people', rm.people, 'seated', public._chat_seated(p_room), 'my_state', st, 'mine', mine,
    'invite', case when mine then rm.invite end, 'tier', public.pro_tier(rm.owner), 'style', rm.style, 'rules', rm.rules,
    'members', coalesce((select jsonb_agg(jsonb_build_object('user_id', m.user_id, 'handle', public._chat_handle(m.user_id), 'state', m.state, 'muted', m.muted,
        'online', m.last_at > now() - interval '2 minutes') order by m.joined_at)
      from public.chat_members m where m.room_id = p_room and (m.state = 'in' or (mine and m.state = 'requested'))), '[]'),
    'messages', case when st = 'in' and rm.ended_at is null then coalesce((select jsonb_agg(jsonb_strip_nulls(to_jsonb(x)) order by x.id) from (
        select c.id, c.user_id, public._chat_handle(c.user_id) handle, c.body, c.created_at at, c.deco from public.chat_messages c where c.room_id = p_room order by c.id desc limit 150) x), '[]') else '[]' end
  );
end $$;

revoke all on function public.chat_send_v2(uuid, text, jsonb) from public, anon;
grant execute on function public.chat_send_v2(uuid, text, jsonb) to authenticated;
