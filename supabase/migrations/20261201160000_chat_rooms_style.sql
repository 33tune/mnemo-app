-- Salas de chat v2 (2026-12-01, pedido del usuario):
--  * each room has a look (theme, accent, frame, background) and pinned rules/description (like WhatsApp's pinned
--    message). "Personalizar mis salas" saves the person's default look + rules (chat_prefs) and applies them to their
--    open rooms; a room can also be changed from inside.
--  * for now only admins SEE the rooms and the Widgets menu (ui_flags). To show them to everyone:
--      update public.app_flags set enabled = true where key in ('salas_visible_all', 'widgets_visible_all');

insert into public.app_flags (key, enabled) values ('salas_visible_all', false), ('widgets_visible_all', false) on conflict (key) do nothing;

alter table public.chat_rooms add column if not exists style jsonb not null default '{}'::jsonb;
alter table public.chat_rooms add column if not exists rules text check (rules is null or char_length(rules) <= 300);

create table if not exists public.chat_prefs (
  user_id uuid primary key references auth.users(id) on delete cascade,
  style jsonb not null default '{}'::jsonb,
  rules text check (rules is null or char_length(rules) <= 300),
  updated_at timestamptz not null default now()
);
alter table public.chat_prefs enable row level security;

-- Only known keys and values survive.
create or replace function public._chat_clean_style(p jsonb) returns jsonb language sql immutable as $$
  select jsonb_strip_nulls(jsonb_build_object(
    'theme', case when p->>'theme' in ('aero', 'aqua', 'rosa', 'noche', 'lima', 'grafito') then p->>'theme' end,
    'accent', case when p->>'accent' ~ '^#[0-9a-fA-F]{6}$' then p->>'accent' end,
    'frame', case when p->>'frame' in ('vidrio', 'gel', 'fino', 'none') then p->>'frame' end,
    'bg', case when p->>'bg' in ('tema', 'cielo', 'nubes', 'blanco', 'noche', 'cuadros', 'puntos', 'rayas') then p->>'bg' end
  ))
$$;

create or replace function public._chat_clean_rules(p text) returns text language sql immutable as $$
  select nullif(left(btrim(regexp_replace(coalesce(p, ''), '\n{3,}', E'\n\n', 'g')), 300), '')
$$;

create or replace function public.ui_flags() returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'admin', coalesce(public.is_admin(), false),
    'salas', coalesce(public.is_admin(), false) or coalesce((select enabled from public.app_flags where key = 'salas_visible_all'), false),
    'widgets', coalesce(public.is_admin(), false) or coalesce((select enabled from public.app_flags where key = 'widgets_visible_all'), false)
  )
$$;

create or replace function public.chat_my_prefs() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce((select jsonb_build_object('style', style, 'rules', rules) from public.chat_prefs where user_id = auth.uid()), '{"style": {}, "rules": null}'::jsonb)
$$;

-- p_room null: my default + all my open rooms. p_room set: that room (mine) + my default.
create or replace function public.chat_save_look(p_room uuid, p_style jsonb, p_rules text) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); st jsonb := public._chat_clean_style(coalesce(p_style, '{}')); ru text := public._chat_clean_rules(p_rules); r uuid;
begin
  if me is null then raise exception 'not_signed_in'; end if;
  if p_room is not null and not exists (select 1 from public.chat_rooms where id = p_room and owner = me) then raise exception 'not_owner'; end if;
  insert into public.chat_prefs (user_id, style, rules) values (me, st, ru)
  on conflict (user_id) do update set style = excluded.style, rules = excluded.rules, updated_at = now();
  for r in select id from public.chat_rooms where owner = me and ended_at is null and (p_room is null or id = p_room) loop
    update public.chat_rooms set style = st, rules = ru where id = r;
    perform public._chat_say(r, 'look', jsonb_build_object('style', st, 'rules', ru));
  end loop;
end $$;

create or replace function public.chat_open_v2(p_topic text, p_minutes int, p_private boolean, p_in_feed boolean, p_rules text default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare rid uuid; pr public.chat_prefs;
begin
  rid := public.chat_open(p_topic, p_minutes, p_private, p_in_feed);
  select * into pr from public.chat_prefs where user_id = auth.uid();
  update public.chat_rooms set style = coalesce(pr.style, '{}'::jsonb), rules = coalesce(public._chat_clean_rules(p_rules), pr.rules) where id = rid;
  return rid;
end $$;

create or replace function public.chat_live_v2(p_owner uuid default null, p_feed boolean default false, p_limit int default 40)
returns table (id uuid, owner uuid, handle text, topic text, private boolean, max_members int, seated int, created_at timestamptz,
  ends_at timestamptz, my_state text, faces uuid[], tier text, style jsonb, rules text)
language sql stable security definer set search_path = public as $$
  select l.*, r.style, r.rules from public.chat_live(p_owner, p_feed, p_limit) l join public.chat_rooms r on r.id = l.id
$$;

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
    'messages', case when st = 'in' and rm.ended_at is null then coalesce((select jsonb_agg(x order by x.id) from (
        select c.id, c.user_id, public._chat_handle(c.user_id) handle, c.body, c.created_at at from public.chat_messages c where c.room_id = p_room order by c.id desc limit 150) x), '[]') else '[]' end
  );
end $$;

revoke all on function public._chat_clean_style(jsonb), public._chat_clean_rules(text) from public, anon;
revoke all on function public.chat_my_prefs(), public.chat_save_look(uuid, jsonb, text), public.chat_open_v2(text, int, boolean, boolean, text) from public, anon;
grant execute on function public.chat_my_prefs(), public.chat_save_look(uuid, jsonb, text), public.chat_open_v2(text, int, boolean, boolean, text) to authenticated;
grant execute on function public.ui_flags(), public.chat_live_v2(uuid, boolean, int) to anon, authenticated;
