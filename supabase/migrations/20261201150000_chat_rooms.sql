-- Salas de chat con tema (2026-12-01, pedido del usuario).
-- Someone opens a room with a topic (the title) for 30 min, 1 h or 3 h; up to 20 people (30 if the owner is Founder)
-- talk about it; when it ends every message is deleted. Pro: 1 open room at a time; Founder: 2; free verified accounts:
-- 2 trial rooms of 30 min. For now ONLY admins can open rooms (app_flags.chat_open_all = false): to open it to everyone,
--   update public.app_flags set enabled = true where key = 'chat_open_all';
-- Live messages go through Supabase Realtime (private broadcast channel "chatroom:<id>", sent from the database), so
-- nothing passes through Vercel. Seats: a member counts while their window pings (every 45 s); after 2 min without a ping
-- the seat is free again.

create table if not exists public.app_flags (key text primary key, enabled boolean not null default false);
alter table public.app_flags enable row level security;
drop policy if exists app_flags_read on public.app_flags;
create policy app_flags_read on public.app_flags for select using (true);
insert into public.app_flags (key, enabled) values ('chat_open_all', false) on conflict (key) do nothing;

create table if not exists public.chat_rooms (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references auth.users(id) on delete cascade,
  topic text not null check (char_length(topic) between 3 and 80),
  private boolean not null default false,
  in_feed boolean not null default true,
  max_members int not null check (max_members between 2 and 30),
  invite text not null default encode(extensions.gen_random_bytes(6), 'hex'),
  trial boolean not null default false,
  created_at timestamptz not null default now(),
  ends_at timestamptz not null,
  ended_at timestamptz,
  msg_count int not null default 0,
  people int not null default 0
);
create index if not exists chat_rooms_live on public.chat_rooms (ends_at) where ended_at is null;
create index if not exists chat_rooms_owner on public.chat_rooms (owner, created_at desc);

create table if not exists public.chat_members (
  room_id uuid not null references public.chat_rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  state text not null check (state in ('in', 'left', 'requested', 'kicked')),
  muted boolean not null default false,
  joined_at timestamptz not null default now(),
  last_at timestamptz not null default now(),
  primary key (room_id, user_id)
);
create index if not exists chat_members_user on public.chat_members (user_id);

create table if not exists public.chat_messages (
  id bigint generated always as identity primary key,
  room_id uuid not null references public.chat_rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);
create index if not exists chat_messages_room on public.chat_messages (room_id, id desc);

-- Owner's "block forever" list and the free trial counter.
create table if not exists public.chat_blocks (owner uuid not null references auth.users(id) on delete cascade, user_id uuid not null references auth.users(id) on delete cascade, primary key (owner, user_id));
create table if not exists public.chat_trials (user_id uuid primary key references auth.users(id) on delete cascade, used int not null default 0);

-- Everything goes through the functions below (security definer); the tables are closed to direct access.
alter table public.chat_rooms enable row level security;
alter table public.chat_members enable row level security;
alter table public.chat_messages enable row level security;
alter table public.chat_blocks enable row level security;
alter table public.chat_trials enable row level security;

-- A seat is taken while the member pinged in the last 2 minutes.
create or replace function public._chat_seated(p_room uuid) returns int language sql stable security definer set search_path = public as $$
  select count(*)::int from public.chat_members where room_id = p_room and state = 'in' and last_at > now() - interval '2 minutes'
$$;

create or replace function public._chat_handle(p_user uuid) returns text language sql stable security definer set search_path = public as $$
  select coalesce((select handle from public.profiles where user_id = p_user or id = p_user limit 1), '')
$$;

create or replace function public._chat_say(p_room uuid, p_event text, p_payload jsonb) returns void language plpgsql security definer set search_path = public as $$
begin
  perform realtime.send(p_payload, p_event, 'chatroom:' || p_room::text, true);
exception when others then null; -- a failed broadcast never blocks the action
end $$;

-- What this person may open now.
create or replace function public.chat_rules() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid(); tier text; live int; used int; allowed boolean; beta boolean;
begin
  if me is null then return jsonb_build_object('can_open', false, 'reason', 'not_signed_in'); end if;
  tier := public.pro_tier(me);
  select count(*) into live from public.chat_rooms where owner = me and ended_at is null;
  select coalesce((select c.used from public.chat_trials c where c.user_id = me), 0) into used;
  beta := coalesce((select f.enabled from public.app_flags f where f.key = 'chat_open_all'), false);
  allowed := (beta or public.is_admin()) and not public.is_banned(me) and public.is_verified(me);
  return jsonb_build_object(
    'tier', tier,
    'beta_closed', not beta and not public.is_admin(),
    'verified', public.is_verified(me),
    'live', live,
    'max_live', case tier when 'founder' then 2 when 'pro' then 1 else 1 end,
    'max_members', case tier when 'founder' then 30 else 20 end,
    'minutes', case when tier is null then '[30]'::jsonb else '[30, 60, 180]'::jsonb end,
    'trials_left', case when tier is null then greatest(0, 2 - used) else null end,
    'can_open', allowed and live < (case tier when 'founder' then 2 else 1 end) and (tier is not null or used < 2)
  );
end $$;

create or replace function public.chat_open(p_topic text, p_minutes int, p_private boolean, p_in_feed boolean) returns uuid
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); r jsonb; tier text; topic text; rid uuid;
begin
  if me is null then raise exception 'not_signed_in'; end if;
  if not public.is_verified(me) then raise exception 'verify_required'; end if;
  r := public.chat_rules();
  if (r->>'beta_closed')::boolean then raise exception 'chat_beta'; end if;
  if not (r->>'can_open')::boolean then
    if (r->>'trials_left') = '0' then raise exception 'chat_trials_used'; end if;
    raise exception 'chat_live_limit';
  end if;
  tier := r->>'tier';
  topic := btrim(regexp_replace(coalesce(p_topic, ''), '\s+', ' ', 'g'));
  if char_length(topic) < 3 or char_length(topic) > 80 then raise exception 'bad_topic'; end if;
  if p_minutes not in (30, 60, 180) or (tier is null and p_minutes <> 30) then raise exception 'bad_minutes'; end if;
  insert into public.chat_rooms (owner, topic, private, in_feed, max_members, trial, ends_at)
  values (me, topic, coalesce(p_private, false), coalesce(p_in_feed, true), (r->>'max_members')::int, tier is null, now() + make_interval(mins => p_minutes))
  returning id into rid;
  insert into public.chat_members (room_id, user_id, state) values (rid, me, 'in');
  update public.chat_rooms set people = 1 where id = rid;
  if tier is null then
    insert into public.chat_trials (user_id, used) values (me, 1) on conflict (user_id) do update set used = public.chat_trials.used + 1;
  end if;
  return rid;
end $$;

-- 'in' | 'requested' | 'full' | 'ended' | 'blocked'
create or replace function public.chat_join(p_room uuid, p_code text default null) returns text
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); rm public.chat_rooms; st text; h text;
begin
  if me is null then raise exception 'not_signed_in'; end if;
  select * into rm from public.chat_rooms where id = p_room;
  if not found or rm.ended_at is not null or rm.ends_at < now() then return 'ended'; end if;
  select state into st from public.chat_members where room_id = p_room and user_id = me;
  if me <> rm.owner then
    if not public.is_verified(me) then raise exception 'verify_required'; end if;
    if public.is_banned(me) or st = 'kicked' or exists (select 1 from public.chat_blocks b where b.owner = rm.owner and b.user_id = me) then return 'blocked'; end if;
    if rm.private and coalesce(st, '') not in ('in', 'left') and coalesce(p_code, '') <> rm.invite then
      insert into public.chat_members (room_id, user_id, state) values (p_room, me, 'requested')
      on conflict (room_id, user_id) do update set state = 'requested', last_at = now();
      if st is distinct from 'requested' then perform public._chat_say(p_room, 'request', jsonb_build_object('user_id', me, 'handle', public._chat_handle(me))); end if;
      return 'requested';
    end if;
    if coalesce(st, '') <> 'in' or not exists (select 1 from public.chat_members where room_id = p_room and user_id = me and last_at > now() - interval '2 minutes') then
      if public._chat_seated(p_room) >= rm.max_members then return 'full'; end if;
    end if;
  end if;
  insert into public.chat_members (room_id, user_id, state) values (p_room, me, 'in')
  on conflict (room_id, user_id) do update set state = 'in', last_at = now();
  if st is distinct from 'in' then
    h := public._chat_handle(me);
    update public.chat_rooms set people = (select count(*) from public.chat_members where room_id = p_room and state in ('in', 'left')) where id = p_room;
    perform public._chat_say(p_room, 'sys', jsonb_build_object('kind', 'join', 'user_id', me, 'handle', h, 'seated', public._chat_seated(p_room)));
  end if;
  return 'in';
end $$;

create or replace function public.chat_ping(p_room uuid) returns boolean language sql security definer set search_path = public as $$
  update public.chat_members m set last_at = now()
  from public.chat_rooms r
  where m.room_id = p_room and m.user_id = auth.uid() and m.state = 'in' and r.id = p_room and r.ended_at is null
  returning true
$$;

create or replace function public.chat_leave(p_room uuid) returns void language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  update public.chat_members set state = 'left' where room_id = p_room and user_id = me and state = 'in';
  if found then perform public._chat_say(p_room, 'sys', jsonb_build_object('kind', 'leave', 'user_id', me, 'handle', public._chat_handle(me), 'seated', public._chat_seated(p_room))); end if;
end $$;

create or replace function public.chat_send(p_room uuid, p_body text) returns bigint
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); body text := btrim(coalesce(p_body, '')); mid bigint; at timestamptz; m public.chat_members;
begin
  if me is null then raise exception 'not_signed_in'; end if;
  if char_length(body) < 1 then raise exception 'empty'; end if;
  if char_length(body) > 500 then raise exception 'too_long'; end if;
  select * into m from public.chat_members where room_id = p_room and user_id = me;
  if not found or m.state <> 'in' then raise exception 'not_in_room'; end if;
  if m.muted then raise exception 'muted'; end if;
  if not exists (select 1 from public.chat_rooms where id = p_room and ended_at is null and ends_at > now()) then raise exception 'ended'; end if;
  if exists (select 1 from public.chat_messages where room_id = p_room and user_id = me and created_at > now() - interval '700 milliseconds') then raise exception 'slow_down'; end if;
  insert into public.chat_messages (room_id, user_id, body) values (p_room, me, body) returning id, created_at into mid, at;
  update public.chat_rooms set msg_count = msg_count + 1 where id = p_room;
  update public.chat_members set last_at = now() where room_id = p_room and user_id = me;
  perform public._chat_say(p_room, 'msg', jsonb_build_object('id', mid, 'user_id', me, 'handle', public._chat_handle(me), 'body', body, 'at', at));
  return mid;
end $$;

-- The author or the room's owner.
create or replace function public.chat_delete(p_msg bigint) returns void language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); rid uuid;
begin
  delete from public.chat_messages m using public.chat_rooms r
  where m.id = p_msg and r.id = m.room_id and (m.user_id = me or r.owner = me)
  returning m.room_id into rid;
  if rid is not null then perform public._chat_say(rid, 'del', jsonb_build_object('id', p_msg)); end if;
end $$;

-- Owner's tools. p_action: 'kick' | 'block' | 'mute' | 'unmute' | 'accept' | 'reject'
create or replace function public.chat_moderate(p_room uuid, p_user uuid, p_action text) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if not exists (select 1 from public.chat_rooms where id = p_room and owner = me and ended_at is null) then raise exception 'not_owner'; end if;
  if p_user = me then raise exception 'self'; end if;
  if p_action in ('kick', 'block') then
    update public.chat_members set state = 'kicked' where room_id = p_room and user_id = p_user;
    if p_action = 'block' then insert into public.chat_blocks (owner, user_id) values (me, p_user) on conflict do nothing; end if;
    delete from public.chat_messages where room_id = p_room and user_id = p_user and p_action = 'block';
    perform public._chat_say(p_room, 'sys', jsonb_build_object('kind', 'kick', 'user_id', p_user, 'handle', public._chat_handle(p_user), 'seated', public._chat_seated(p_room), 'purge', p_action = 'block'));
  elsif p_action in ('mute', 'unmute') then
    update public.chat_members set muted = (p_action = 'mute') where room_id = p_room and user_id = p_user;
    perform public._chat_say(p_room, 'sys', jsonb_build_object('kind', p_action, 'user_id', p_user, 'handle', public._chat_handle(p_user)));
  elsif p_action = 'accept' then
    if public._chat_seated(p_room) >= (select max_members from public.chat_rooms where id = p_room) then raise exception 'full'; end if;
    update public.chat_members set state = 'left', last_at = now() - interval '1 hour' where room_id = p_room and user_id = p_user and state = 'requested';
    perform public._chat_say(p_room, 'accepted', jsonb_build_object('user_id', p_user));
  elsif p_action = 'reject' then
    delete from public.chat_members where room_id = p_room and user_id = p_user and state = 'requested';
  else
    raise exception 'bad_action';
  end if;
end $$;

-- Ending a room: stats stay one day for the "terminó" screen; the messages go right away.
create or replace function public._chat_finish(p_room uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  update public.chat_rooms set ended_at = now(),
    people = (select count(*) from public.chat_members where room_id = p_room and state in ('in', 'left', 'kicked'))
  where id = p_room and ended_at is null;
  if found then
    delete from public.chat_messages where room_id = p_room;
    perform public._chat_say(p_room, 'end', '{}'::jsonb);
  end if;
end $$;

create or replace function public.chat_end(p_room uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.chat_rooms where id = p_room and (owner = auth.uid() or public.is_admin())) then raise exception 'not_owner'; end if;
  perform public._chat_finish(p_room);
end $$;

-- Every minute (cron): end what is due, forget rooms ended more than a day ago.
create or replace function public.chat_tick() returns void language plpgsql security definer set search_path = public as $$
declare r uuid;
begin
  for r in select id from public.chat_rooms where ended_at is null and ends_at <= now() loop
    perform public._chat_finish(r);
  end loop;
  delete from public.chat_rooms where ended_at < now() - interval '1 day';
end $$;
revoke all on function public.chat_tick() from public, anon, authenticated;
select cron.schedule('chat-rooms-tick', '* * * * *', $$select public.chat_tick()$$);

-- Live rooms (Explorar › Salas, the Feed strip, a profile). p_owner: only that person's; p_feed: only shared to the Feed.
create or replace function public.chat_live(p_owner uuid default null, p_feed boolean default false, p_limit int default 40)
returns table (id uuid, owner uuid, handle text, topic text, private boolean, max_members int, seated int, created_at timestamptz,
  ends_at timestamptz, my_state text, faces uuid[], tier text)
language sql stable security definer set search_path = public as $$
  select r.id, r.owner, public._chat_handle(r.owner), r.topic, r.private, r.max_members, public._chat_seated(r.id), r.created_at, r.ends_at,
    (select m.state from public.chat_members m where m.room_id = r.id and m.user_id = auth.uid()),
    array(select m.user_id from public.chat_members m where m.room_id = r.id and m.state = 'in' and m.last_at > now() - interval '2 minutes' order by m.joined_at limit 3),
    public.pro_tier(r.owner)
  from public.chat_rooms r
  where r.ended_at is null and r.ends_at > now()
    and (p_owner is null or r.owner = p_owner)
    and (not p_feed or r.in_feed)
    and not public.is_banned(r.owner)
  order by r.created_at desc
  limit greatest(1, least(p_limit, 100))
$$;

-- One room: details, the people, and (members only) the last 150 messages.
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
    'invite', case when mine then rm.invite end, 'tier', public.pro_tier(rm.owner),
    'members', coalesce((select jsonb_agg(jsonb_build_object('user_id', m.user_id, 'handle', public._chat_handle(m.user_id), 'state', m.state, 'muted', m.muted,
        'online', m.last_at > now() - interval '2 minutes') order by m.joined_at)
      from public.chat_members m where m.room_id = p_room and (m.state = 'in' or (mine and m.state = 'requested'))), '[]'),
    'messages', case when st = 'in' and rm.ended_at is null then coalesce((select jsonb_agg(x order by x.id) from (
        select c.id, c.user_id, public._chat_handle(c.user_id) handle, c.body, c.created_at at from public.chat_messages c where c.room_id = p_room order by c.id desc limit 150) x), '[]') else '[]' end
  );
end $$;

-- Realtime: only members inside a live room hear its channel (and can share presence there).
create or replace function public.chat_can_listen(p_topic text) returns boolean language plpgsql stable security definer set search_path = public as $$
declare rid uuid;
begin
  if p_topic is null or p_topic not like 'chatroom:%' then return false; end if;
  begin rid := substr(p_topic, 10)::uuid; exception when others then return false; end;
  return exists (select 1 from public.chat_members m join public.chat_rooms r on r.id = m.room_id
    where m.room_id = rid and m.user_id = auth.uid() and m.state = 'in' and r.ended_at is null);
end $$;
drop policy if exists chat_room_listen on realtime.messages;
create policy chat_room_listen on realtime.messages for select to authenticated
  using (realtime.messages.extension in ('broadcast', 'presence') and public.chat_can_listen(realtime.topic()));
drop policy if exists chat_room_presence on realtime.messages;
create policy chat_room_presence on realtime.messages for insert to authenticated
  with check (realtime.messages.extension = 'presence' and public.chat_can_listen(realtime.topic()));

revoke all on function public._chat_seated(uuid), public._chat_handle(uuid), public._chat_say(uuid, text, jsonb), public._chat_finish(uuid) from public, anon, authenticated;
revoke all on function public.chat_rules(), public.chat_open(text, int, boolean, boolean), public.chat_join(uuid, text), public.chat_ping(uuid),
  public.chat_leave(uuid), public.chat_send(uuid, text), public.chat_delete(bigint), public.chat_moderate(uuid, uuid, text), public.chat_end(uuid),
  public.chat_room(uuid) from public, anon;
grant execute on function public.chat_rules(), public.chat_open(text, int, boolean, boolean), public.chat_join(uuid, text), public.chat_ping(uuid),
  public.chat_leave(uuid), public.chat_send(uuid, text), public.chat_delete(bigint), public.chat_moderate(uuid, uuid, text), public.chat_end(uuid),
  public.chat_room(uuid), public.chat_can_listen(text) to authenticated;
grant execute on function public.chat_live(uuid, boolean, int) to anon, authenticated;
