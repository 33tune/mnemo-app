-- 2026-12-10: track() descartaba en silencio los eventos de pagos y de salas de chat (no estaban en la lista):
-- paywall_open, checkout_open, checkout_done, premium_strip, gift_redeem, chatroom_*, explore_salas.
create or replace function public.track(p_name text, p_actor text, p_path text default null, p_props jsonb default null)
returns void language plpgsql security definer set search_path to 'public' as $function$
declare d date := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
begin
  if p_name is null or p_name not in (
    'visit', 'landing_view', 'claim_click', 'login_view', 'signup_submit', 'signup_google', 'login_done',
    'setup_view', 'setup_done', 'editor_open', 'tour_done', 'tour_skip', 'publish',
    'note_post', 'favorite_add', 'favorite_remove', 'share_open', 'share_save', 'share_copy_link',
    'search', 'profile_view', 'bug_report', 'crash',
    'arrive', 'explore_open', 'explore_tab', 'explore_card', 'wall_flip', 'wall_post', 'wall_like', 'visit_end', 'repost', 'resource_open', 'resource_download', 'resource_like', 'resource_comment', 'feed_open', 'feed_post', 'feed_refresh', 'feed_reply', 'live_open', 'sticker_tab', 'sticker_repost',
    'paywall_open', 'checkout_open', 'checkout_done', 'premium_strip', 'gift_redeem',
    'chatroom_open', 'chatroom_join', 'chatroom_share', 'chatroom_paywall', 'explore_salas'
  ) then return; end if;
  if p_actor is null or length(p_actor) < 8 or length(p_actor) > 64 then return; end if;
  if p_props is not null and length(p_props::text) > 900 then p_props := null; end if;
  if p_path is not null then p_path := left(p_path, 120); end if;
  if p_name = 'visit' then
    insert into public.activity_days (actor, day, user_id) values (p_actor, d, auth.uid())
      on conflict (actor, day) do update set user_id = coalesce(public.activity_days.user_id, excluded.user_id);
    return;
  end if;
  insert into public.events (name, actor, user_id, path, props) values (p_name, p_actor, auth.uid(), p_path, p_props);
end $function$;
