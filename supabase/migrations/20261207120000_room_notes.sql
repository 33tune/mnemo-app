-- Notitas (v6 · 5c/5d, 2026-12-07): a board of post-its in a room. Each visitor leaves ONE note (a drawing and/or a
-- short text on a paper colour); leaving another replaces theirs. The owner turns it on in Widgets › Notitas
-- (pro_members.prefs.widgets.notes: who = verified | favorites, approve, max) and can approve / remove any note.
-- The drawing is stored as small vector strokes (jsonb, ≤ 24 KB): no files in Storage.
-- Applied 2026-12-07 (user OK: "solucionalo").

create table if not exists public.room_notes (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  author_user_id uuid not null references auth.users(id) on delete cascade,
  paper text not null default 'yellow' check (paper in ('yellow', 'pink', 'blue', 'black')),
  body text not null default '' check (char_length(body) <= 120),
  strokes jsonb not null default '[]'::jsonb check (jsonb_typeof(strokes) = 'array' and octet_length(strokes::text) <= 24000),
  tilt smallint not null default 0 check (tilt between -4 and 4),
  approved boolean not null default true,
  created_at timestamptz not null default now(),
  unique (owner_user_id, author_user_id)
);
create index if not exists room_notes_owner on public.room_notes (owner_user_id, created_at desc);
alter table public.room_notes enable row level security;
-- No direct access: everything goes through the functions below.
revoke all on public.room_notes from anon, authenticated;

create or replace function public._notes_cfg(p_owner uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select m.prefs->'widgets'->'notes' from public.pro_members m
   where m.user_id = p_owner and (m.until is null or m.until > now()) and coalesce((m.prefs->'widgets'->'notes'->>'on')::boolean, false)
$$;

create or replace function public.room_notes_list(p_owner uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid(); cfg jsonb := public._notes_cfg(p_owner); lim int; mine boolean := me = p_owner;
begin
  if cfg is null then return jsonb_build_object('on', false); end if;
  lim := least(24, greatest(6, coalesce((cfg->>'max')::int, 12)));
  return jsonb_build_object(
    'on', true,
    'who', coalesce(cfg->>'who', 'verified'),
    'total', (select count(*) from public.room_notes n where n.owner_user_id = p_owner and n.approved),
    'pending', case when mine then (select count(*) from public.room_notes n where n.owner_user_id = p_owner and not n.approved) end,
    'notes', coalesce((select jsonb_agg(x order by x->>'at' desc) from (
      select jsonb_build_object('id', n.id, 'author', n.author_user_id, 'handle', public._chat_handle(n.author_user_id), 'paper', n.paper,
        'body', n.body, 'strokes', n.strokes, 'tilt', n.tilt, 'approved', n.approved, 'at', n.created_at) x
        from public.room_notes n
       where n.owner_user_id = p_owner and not public.is_banned(n.author_user_id)
         and (n.approved or mine or n.author_user_id = me)
       order by n.created_at desc limit lim + case when mine then 24 else 1 end) s), '[]'::jsonb));
end $$;

create or replace function public.room_note_put(p_owner uuid, p_paper text, p_body text, p_strokes jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); cfg jsonb := public._notes_cfg(p_owner); nid uuid; body text := btrim(coalesce(p_body, ''));
begin
  if me is null then raise exception 'not_signed_in'; end if;
  if cfg is null then raise exception 'notes_off'; end if;
  if public.is_banned(me) or not public.is_verified(me) then raise exception 'verify_required'; end if;
  if exists (select 1 from public.wall_blocks b where b.owner_user_id = p_owner and b.blocked_user_id = me) then raise exception 'blocked'; end if;
  if me <> p_owner and cfg->>'who' = 'favorites'
     and not exists (select 1 from public.favorites f where f.user_id = p_owner and f.target_user_id = me) then raise exception 'favorites_only'; end if;
  if char_length(body) > 120 then raise exception 'too_long'; end if;
  if jsonb_typeof(p_strokes) <> 'array' or octet_length(p_strokes::text) > 24000 then raise exception 'too_big'; end if;
  if char_length(body) = 0 and jsonb_array_length(p_strokes) = 0 then raise exception 'empty'; end if;
  if exists (select 1 from public.room_notes where author_user_id = me and created_at > now() - interval '5 seconds') then raise exception 'slow_down'; end if;
  insert into public.room_notes (owner_user_id, author_user_id, paper, body, strokes, tilt, approved)
  values (p_owner, me, coalesce(nullif(p_paper, ''), 'yellow'), body, p_strokes, (floor(random() * 9) - 4)::smallint,
          me = p_owner or not coalesce((cfg->>'approve')::boolean, false))
  on conflict (owner_user_id, author_user_id) do update
    set paper = excluded.paper, body = excluded.body, strokes = excluded.strokes, approved = excluded.approved, created_at = now()
  returning id into nid;
  return nid;
end $$;

create or replace function public.room_note_remove(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_signed_in'; end if;
  delete from public.room_notes where id = p_id and (owner_user_id = me or author_user_id = me or public.is_admin());
end $$;

create or replace function public.room_note_approve(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_signed_in'; end if;
  update public.room_notes set approved = true where id = p_id and owner_user_id = me;
end $$;

revoke all on function public._notes_cfg(uuid) from public, anon, authenticated;
revoke all on function public.room_notes_list(uuid) from public;
revoke all on function public.room_note_put(uuid, text, text, jsonb) from public, anon;
revoke all on function public.room_note_remove(uuid) from public, anon;
revoke all on function public.room_note_approve(uuid) from public, anon;
grant execute on function public.room_notes_list(uuid) to anon, authenticated;
grant execute on function public.room_note_put(uuid, text, text, jsonb) to authenticated;
grant execute on function public.room_note_remove(uuid) to authenticated;
grant execute on function public.room_note_approve(uuid) to authenticated;
