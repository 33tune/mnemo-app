-- Navidad 2026: Premium a 2,99 USD (hasta el 31/12) y regalar Premium. SIN APLICAR hasta el OK del usuario.
--  * _creem_initial_ok(): Premium se da desde 2,99 USD antes de impuestos (antes 4,99). Vale para Premium solo y para la prueba
--    paga de Premium + Pro. Queda así después de la promo: el precio lo pone el producto en Creem.
--  * Regalo: el MISMO producto Premium (pago único), con metadata.kind = 'gift'. Para un @ (lo ve al entrar) o un link que usa la
--    primera persona que lo abre. Es Premium de por vida.
--  * creem_gift_apply(): la llama el webhook ANTES de creem_apply() (que no se toca); lo que no es un regalo devuelve 'not_gift'.
begin;

create or replace function public._creem_initial_ok(t jsonb)
returns boolean language sql immutable as $$
  select coalesce(upper(t->>'currency') = 'USD' and public._creem_pre_tax(t) >= 299, false);
$$;

alter table public.creem_orders drop constraint if exists creem_orders_kind_check;
alter table public.creem_orders add constraint creem_orders_kind_check check (kind in ('premium', 'pro', 'bundle', 'gift'));

create table if not exists public.premium_gifts (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default ('pm' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 20)),
  ref uuid unique,
  buyer uuid not null references auth.users(id) on delete cascade,
  order_id text not null unique,
  transaction_id text,
  to_user uuid references auth.users(id) on delete set null,
  message text check (char_length(message) <= 140),
  created_at timestamptz not null default now(),
  redeemed_by uuid references auth.users(id) on delete set null,
  redeemed_at timestamptz,
  revoked_at timestamptz
);
create index if not exists premium_gifts_buyer_idx on public.premium_gifts (buyer, created_at desc);
create index if not exists premium_gifts_to_idx on public.premium_gifts (to_user) where redeemed_at is null and revoked_at is null;
create index if not exists premium_gifts_redeemed_idx on public.premium_gifts (redeemed_by) where redeemed_by is not null;
create index if not exists premium_gifts_txn_idx on public.premium_gifts (transaction_id);
alter table public.premium_gifts enable row level security;
drop policy if exists premium_gifts_mine on public.premium_gifts;
create policy premium_gifts_mine on public.premium_gifts for select to authenticated using (buyer = (select auth.uid()));
revoke all on public.premium_gifts from anon, authenticated;
grant select on public.premium_gifts to authenticated;

-- Un reembolso le saca el Premium a quien abrió ese regalo (y recorta lo publicado, como _creem_revoke_premium_keys).
create or replace function public._premium_gift_revoke(p_uid uuid, p_order text)
returns text language plpgsql security definer set search_path = public as $$
begin
  update public.premium_members set revoked_at = now()
  where user_id = p_uid and source = 'gift' and txn_id = p_order and revoked_at is null;
  if not found then return 'premium_not_from_gift'; end if;
  update public.canvases cv set data = jsonb_set(cv.data, '{published}',
      public._trim_room_to(cv.data->'published', public._room_limits(cv.user_id)))
  where cv.user_id = p_uid and cv.type = 'space' and jsonb_typeof(cv.data->'published') = 'object'
    and public._room_limits(cv.user_id) is not null
    and exists (select 1 from auth.users u where u.id = cv.user_id and u.created_at >= public._premium_from());
  return 'premium_revoked';
end $$;
revoke all on function public._premium_gift_revoke(uuid, text) from public, anon, authenticated;

-- El webhook la llama primero. 'not_gift' = no es de un regalo, sigue creem_apply().
create or replace function public.creem_gift_apply(p_n jsonb, p_payload jsonb)
returns text language plpgsql security definer set search_path = public as $$
declare
  o jsonb := p_n->'order'; rf jsonb := p_n->'refund'; gm jsonb := p_n->'gift';
  v_type text := p_n->>'type'; g public.premium_gifts; uid uuid; target uuid; v_ref uuid; v_total bigint; res text;
begin
  if p_n->>'mode' is distinct from 'prod' then return 'bad_mode'; end if;
  if v_type = 'checkout.completed' and p_n->>'kind' = 'gift' then null;
  elsif v_type in ('refund.created', 'dispute.created') then
    select * into g from public.premium_gifts where order_id = rf->>'order_id'
      or (rf->>'transaction_id' is not null and transaction_id = rf->>'transaction_id') limit 1 for update;
    if g.id is null then return 'not_gift'; end if;
  else return 'not_gift'; end if;

  insert into public.creem_events (id, type, mode, created_at, object_id, normalized, payload)
  values (p_n->>'id', v_type, 'prod', (p_n->>'created_at')::timestamptz, p_n->>'object_id', p_n, p_payload) on conflict (id) do nothing;
  if not found then return 'duplicate'; end if;

  if g.id is not null then
    uid := g.buyer;
    if v_type = 'refund.created' and coalesce(rf->>'status', '') <> 'succeeded' then res := 'refund_not_succeeded';
    else
      select coalesce(sum(amount), 0) into v_total from public.creem_refunds where order_id = g.order_id and kind = 'refund';
      v_total := greatest(v_total + coalesce((rf->>'amount')::bigint, 0), coalesce((rf->>'transaction_refunded')::bigint, 0));
      insert into public.creem_refunds (id, kind, user_id, transaction_id, order_id, subscription_id, amount, full_refund, event_id)
      values (rf->>'id', case when v_type = 'dispute.created' then 'dispute' else 'refund' end, uid, rf->>'transaction_id', g.order_id, null,
        (rf->>'amount')::int, false, p_n->>'id') on conflict (id) do nothing;
      if not found then res := 'duplicate_refund';
      elsif v_type = 'dispute.created' or v_total >= coalesce((rf->>'transaction_amount')::bigint,
          (select amount_paid from public.creem_orders where id = g.order_id), 1) then
        update public.creem_refunds set full_refund = true where id = rf->>'id';
        update public.premium_gifts set revoked_at = coalesce(revoked_at, now()) where id = g.id;
        update public.creem_orders set revoked_at = now() where id = g.order_id and revoked_at is null;
        res := 'gift_refunded' || coalesce(':' || case when g.redeemed_by is not null then public._premium_gift_revoke(g.redeemed_by, g.order_id) end, '');
      else res := 'partial_refund'; end if;
    end if;
  else
    begin uid := (p_n->>'user_id')::uuid; exception when others then uid := null; end;
    begin target := (gm->>'to')::uuid; exception when others then target := null; end;
    begin v_ref := (gm->>'ref')::uuid; exception when others then v_ref := null; end;
    if uid is null or not exists (select 1 from auth.users where id = uid) then res := 'no_user'; uid := null;
    elsif o is null or o->>'id' is null or coalesce(o->>'status', '') <> 'paid' then res := 'order_unpaid';
    elsif not public._creem_initial_ok(o) then
      perform public._creem_alert(p_n->>'id', uid, 'gift_underpaid', jsonb_build_object('order', o->>'id', 'amount_paid', o->'amount_paid', 'tax_amount', o->'tax_amount', 'currency', o->'currency'));
      res := 'gift_underpaid';
    else
      -- La cuenta de destino ya no está: queda como link para quien lo compró.
      if target is not null and not exists (select 1 from auth.users where id = target) then target := null; end if;
      if v_ref is not null and exists (select 1 from public.premium_gifts where ref = v_ref) then v_ref := null; end if;
      insert into public.creem_orders (id, user_id, kind, product_id, transaction_id, amount_paid, currency, status, event_id)
      values (o->>'id', uid, 'gift', o->>'product_id', o->>'transaction_id', (o->>'amount_paid')::int, o->>'currency', o->>'status', p_n->>'id')
      on conflict (id) do nothing;
      insert into public.premium_gifts (ref, buyer, order_id, transaction_id, to_user, message, revoked_at)
      values (v_ref, uid, o->>'id', o->>'transaction_id', target, nullif(left(btrim(coalesce(gm->>'message', '')), 140), ''),
        case when exists (select 1 from public.creem_refunds r where r.full_refund and (r.order_id = o->>'id' or r.transaction_id = o->>'transaction_id')) then now() end)
      on conflict (order_id) do nothing;
      res := case when found then 'gift_created' else 'duplicate_order' end;
    end if;
  end if;
  update public.creem_events set result = res, user_id = uid where id = p_n->>'id';
  return res;
end $$;
revoke all on function public.creem_gift_apply(jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.creem_gift_apply(jsonb, jsonb) to service_role;

-- ¿A quién va? (antes de pagar): la cuenta del @ y si puede recibirlo.
create or replace function public.premium_gift_to(p_handle text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare u uuid; h text;
begin
  if auth.uid() is null then return jsonb_build_object('error', 'login'); end if;
  select user_id, handle into u, h from public.profiles where handle = lower(btrim(ltrim(btrim(coalesce(p_handle, '')), '@')));
  if u is null or public.is_banned(u) then return jsonb_build_object('error', 'no_user'); end if;
  if u = auth.uid() then return jsonb_build_object('error', 'self'); end if;
  if exists (select 1 from public.premium_members m where m.user_id = u and m.revoked_at is null) then
    return jsonb_build_object('error', 'has_premium', 'handle', h);
  end if;
  return jsonb_build_object('user_id', u, 'handle', h);
end $$;
revoke all on function public.premium_gift_to(text) from public, anon;
grant execute on function public.premium_gift_to(text) to authenticated;

-- Lo que ve quien abre el link.
create or replace function public.premium_gift_info(p_code text)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('from', nullif(public._user_handle(g.buyer), ''), 'message', g.message, 'to', nullif(public._user_handle(g.to_user), ''),
    'status', case when g.revoked_at is not null then 'revoked' when g.redeemed_at is not null then 'used' else 'open' end)
  from public.premium_gifts g where g.code = p_code;
$$;
revoke all on function public.premium_gift_info(text) from public;
grant execute on function public.premium_gift_info(text) to anon, authenticated;

-- El regalo que me espera (uno, el más viejo).
create or replace function public.my_premium_gift()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('code', g.code, 'from', nullif(public._user_handle(g.buyer), ''), 'message', g.message)
  from public.premium_gifts g where g.to_user = auth.uid() and g.redeemed_at is null and g.revoked_at is null
    and not exists (select 1 from public.premium_members m where m.user_id = auth.uid() and m.revoked_at is null) order by g.created_at limit 1;
$$;
revoke all on function public.my_premium_gift() from public, anon;
grant execute on function public.my_premium_gift() to authenticated;

create or replace function public.redeem_premium_gift(p_code text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); g public.premium_gifts;
begin
  if me is null then raise exception 'login'; end if;
  if public.is_banned(me) then raise exception 'banned'; end if;
  select * into g from public.premium_gifts where code = p_code for update;
  if g.id is null or g.revoked_at is not null then raise exception 'bad_code'; end if;
  if g.redeemed_at is not null then raise exception 'used'; end if;
  if g.to_user is not null and g.to_user <> me then raise exception 'not_yours'; end if;
  if g.buyer = me then raise exception 'own_gift'; end if;
  -- Ya es Premium: el regalo no se gasta. (Quien solo tiene Pro sí lo abre: Premium le queda para siempre.)
  if exists (select 1 from public.premium_members m where m.user_id = me and m.revoked_at is null) then raise exception 'already_premium'; end if;
  insert into public.premium_members as m (user_id, source, txn_id, gifted_by) values (me, 'gift', g.order_id, g.buyer)
  on conflict (user_id) do update set source = 'gift', txn_id = excluded.txn_id, gifted_by = excluded.gifted_by, revoked_at = null, since = now();
  update public.premium_gifts set redeemed_by = me, redeemed_at = now() where id = g.id;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.redeem_premium_gift(text) from public, anon;
grant execute on function public.redeem_premium_gift(text) to authenticated;

commit;
