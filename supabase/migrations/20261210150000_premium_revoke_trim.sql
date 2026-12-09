-- myLand Premium (2026-12-10): al reembolsar o contracargar un Premium, lo publicado de esa cuenta se recorta en el
-- momento (antes esperaba a la próxima publicación). Mismo premium_apply, con ese paso de más.
create or replace function public.premium_apply(
  p_event_id text, p_type text, p_occurred timestamptz, p_payload jsonb,
  p_txn_id text, p_user uuid, p_kind text, p_gift_to uuid, p_message text, p_revoke boolean
) returns text
language plpgsql security definer set search_path = public as $$
declare res text; v_code text; msg text := nullif(left(btrim(regexp_replace(coalesce(p_message, ''), '[<>]', '', 'g')), 140), '');
begin
  insert into public.paddle_events (id, type, occurred_at, user_id, payload)
  values (p_event_id, p_type, p_occurred, p_user, p_payload)
  on conflict (id) do nothing;
  if not found then return 'duplicate'; end if;

  if p_txn_id is null then res := 'ignored';
  elsif p_revoke then
    update public.premium_members set revoked_at = now() where txn_id = p_txn_id and revoked_at is null and source in ('paddle', 'gift');
    update public.gift_codes set revoked_at = now() where txn_id = p_txn_id and revoked_at is null;
    -- Lo publicado de quien dejó de ser Premium se recorta ya (el editor queda como está).
    update public.canvases cv set data = jsonb_set(cv.data, '{published}',
        public._trim_room_to(cv.data->'published', public._room_limits(cv.user_id)))
    where cv.type = 'space' and jsonb_typeof(cv.data->'published') = 'object'
      and cv.user_id in (select pm.user_id from public.premium_members pm where pm.txn_id = p_txn_id and pm.revoked_at is not null)
      and public._room_limits(cv.user_id) is not null
      and exists (select 1 from auth.users u where u.id = cv.user_id and u.created_at >= public._premium_from());
    res := 'revoked';
  elsif p_user is null or not exists (select 1 from auth.users where id = p_user) then res := 'no_user';
  elsif p_kind = 'premium' then
    insert into public.premium_members as m (user_id, source, txn_id) values (p_user, 'paddle', p_txn_id)
    on conflict (user_id) do update set
      source = case when m.revoked_at is null and m.source = 'manual' then 'manual' else 'paddle' end,
      txn_id = excluded.txn_id, revoked_at = null, gifted_by = null;
    res := 'premium';
  elsif p_kind = 'gift' then
    if exists (select 1 from public.gift_codes where txn_id = p_txn_id) then res := 'gift_exists';
    else
      v_code := substr(replace(gen_random_uuid()::text, '-', ''), 1, 12);
      insert into public.gift_codes (code, buyer, txn_id, to_user, message) values (v_code, p_user, p_txn_id, p_gift_to, msg);
      if p_gift_to is not null and exists (select 1 from auth.users where id = p_gift_to) and not public.premium_of(p_gift_to) then
        insert into public.premium_members as m (user_id, source, txn_id, gifted_by) values (p_gift_to, 'gift', p_txn_id, p_user)
        on conflict (user_id) do update set source = 'gift', txn_id = excluded.txn_id, gifted_by = excluded.gifted_by, revoked_at = null;
        update public.gift_codes set redeemed_by = p_gift_to, redeemed_at = now() where gift_codes.code = v_code;
        res := 'gift_given';
      else
        res := 'gift_link';
      end if;
    end if;
  else res := 'ignored';
  end if;

  update public.paddle_events set result = res where id = p_event_id;
  return res;
end $$;
