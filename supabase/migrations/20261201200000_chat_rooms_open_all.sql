-- Salas abiertas a todos (2026-12-01, pedido del usuario):
--  * free verified accounts: 3 rooms of 30 min (then the paywall); Pro / Founder: as many as they want (up to 5 open at
--    the same time, only as a safety cap). Anyone can open rooms now (chat_open_all = true).
--  * the Feed shows a room like a post: to people who have the owner in favorites, to everyone else only while it is
--    active (3+ people inside). Seen once, it does not come back (the browser remembers it). Explorar › Salas lists all.

update public.app_flags set enabled = true where key = 'chat_open_all';

create or replace function public.chat_rules() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid(); tier text; live int; used int; allowed boolean; beta boolean; max_live int;
begin
  if me is null then return jsonb_build_object('can_open', false, 'reason', 'not_signed_in'); end if;
  tier := public.pro_tier(me);
  select count(*) into live from public.chat_rooms where owner = me and ended_at is null;
  select coalesce((select c.used from public.chat_trials c where c.user_id = me), 0) into used;
  beta := coalesce((select f.enabled from public.app_flags f where f.key = 'chat_open_all'), false);
  allowed := (beta or public.is_admin()) and not public.is_banned(me) and public.is_verified(me);
  max_live := case when tier is null then 1 else 5 end;
  return jsonb_build_object(
    'tier', tier,
    'beta_closed', not beta and not public.is_admin(),
    'verified', public.is_verified(me),
    'live', live,
    'max_live', max_live,
    'max_members', case tier when 'founder' then 30 else 20 end,
    'minutes', case when tier is null then '[30]'::jsonb else '[30, 60, 180]'::jsonb end,
    'trials_left', case when tier is null then greatest(0, 3 - used) else null end,
    'can_open', allowed and live < max_live and (tier is not null or used < 3)
  );
end $$;

-- The Feed's rooms (like posts).
create or replace function public.chat_live_feed()
returns table (id uuid, owner uuid, handle text, topic text, private boolean, max_members int, seated int, created_at timestamptz,
  ends_at timestamptz, my_state text, faces uuid[], tier text, style jsonb, rules text)
language sql stable security definer set search_path = public as $$
  select l.* from public.chat_live_v2(null, true, 60) l
  where not l.private
    and (l.owner = auth.uid()
      or l.seated >= 3
      or exists (select 1 from public.favorites f where f.user_id = auth.uid() and f.target_user_id = l.owner))
$$;
grant execute on function public.chat_live_feed() to anon, authenticated;
