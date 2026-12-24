-- Regalar Pro (Navidad 2026, 2026-12-24). SIN APLICAR hasta el OK del usuario.
-- Un pago único en Creem («Regalo Pro», 3,49 USD) crea un regalo: para un @ (lo ve al entrar a su myLand) o un link que usa
-- la primera persona que lo abre. Los 30 días de Pro empiezan cuando lo abre. No es una suscripción y no se renueva.
--  * creem_gift_apply(): la llama el webhook ANTES de creem_apply(); lo que no es un regalo devuelve 'not_gift' y sigue igual.
--  * creem_apply() no se toca. _creem_sync_pro() solo suma lo que dan los regalos a lo que ya calculaba.
begin;

alter table public.creem_orders drop constraint if exists creem_orders_kind_check;
alter table public.creem_orders add constraint creem_orders_kind_check check (kind in ('premium', 'pro', 'bundle', 'gift'));

create table if not exists public.pro_gifts (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default ('pro' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 20)),
  ref uuid unique,
  buyer uuid not null references auth.users(id) on delete cascade,
  order_id text not null unique,
  transaction_id text,
  to_user uuid references auth.users(id) on delete set null,
  message text check (char_length(message) <= 140),
  days integer not null default 30,
  created_at timestamptz not null default now(),
  redeemed_by uuid references auth.users(id) on delete set null,
  redeemed_at timestamptz,
  pro_until timestamptz,
  revoked_at timestamptz
);
create index if not exists pro_gifts_buyer_idx on public.pro_gifts (buyer, created_at desc);
create index if not exists pro_gifts_to_idx on public.pro_gifts (to_user) where redeemed_at is null and revoked_at is null;
create index if not exists pro_gifts_redeemed_idx on public.pro_gifts (redeemed_by) where redeemed_by is not null;
create index if not exists pro_gifts_txn_idx on public.pro_gifts (transaction_id);
alter table public.pro_gifts enable row level security;
drop policy if exists pro_gifts_mine on public.pro_gifts;
create policy pro_gifts_mine on public.pro_gifts for select to authenticated using (buyer = (select auth.uid()));
revoke all on public.pro_gifts from anon, authenticated;
grant select on public.pro_gifts to authenticated;

-- Igual que la vigente (20261216140000), más los regalos abiertos.
create or replace function public._creem_sync_pro(p_uid uuid)
returns text language plpgsql security definer set search_path = public as $$
declare best timestamptz; m public.pro_members;
begin
  select greatest(
    (select max(coalesce(s.access_until, '-infinity'::timestamptz)) from public.creem_subscriptions s where s.user_id = p_uid),
    (select max(g.pro_until) from public.pro_gifts g where g.redeemed_by = p_uid and g.revoked_at is null)) into best;
  select * into m from public.pro_members where user_id = p_uid for update;
  if m.user_id is not null and m.source = 'manual' then return 'pro_manual'; end if;
  if m.user_id is not null and m.tier = 'founder' and m.source <> 'creem' then return 'pro_founder'; end if;
  if m.user_id is not null and m.source = 'paddle' and (m.until is null or m.until > now()) then return 'pro_paddle'; end if;
  -- El puente de Paddle (pro_bridge) abierto también manda: eso se resuelve con pro_migration.
  if exists (select 1 from public.pro_bridge b where b.user_id = p_uid and b.closed_at is null and b.until > now()) then return 'pro_bridge'; end if;
  if best is null or best = '-infinity'::timestamptz then best := now(); end if;
  if m.user_id is null and best <= now() then return 'pro_none'; end if;
  insert into public.pro_members as t (user_id, tier, until, source)
  values (p_uid, 'pro', least(best, now() + interval '400 days'), 'creem')
  on conflict (user_id) do update set tier = 'pro', until = excluded.until, source = 'creem';
  return case when best > now() then 'pro_on' else 'pro_off' end;
end $$;
revoke all on function public._creem_sync_pro(uuid) from public, anon, authenticated;
grant execute on function public._creem_sync_pro(uuid) to service_role;

-- El webhook la llama primero. 'not_gift' = no es de un regalo, sigue creem_apply().
create or replace function public.creem_gift_apply(p_n jsonb, p_payload jsonb)
returns text language plpgsql security definer set search_path = public as $$
declare
  o jsonb := p_n->'order'; rf jsonb := p_n->'refund'; gm jsonb := p_n->'gift';
  v_type text := p_n->>'type'; g public.pro_gifts; uid uuid; target uuid; v_ref uuid; v_total bigint; res text;
begin
  if p_n->>'mode' is distinct from 'prod' then return 'bad_mode'; end if;
  if v_type = 'checkout.completed' and p_n->>'kind' = 'gift' then null;
  elsif v_type in ('refund.created', 'dispute.created') then
    select * into g from public.pro_gifts where order_id = rf->>'order_id'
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
        update public.pro_gifts set revoked_at = coalesce(revoked_at, now()) where id = g.id;
        update public.creem_orders set revoked_at = now() where id = g.order_id and revoked_at is null;
        res := 'gift_refunded' || coalesce(':' || case when g.redeemed_by is not null then public._creem_sync_pro(g.redeemed_by) end, '');
      else res := 'partial_refund'; end if;
    end if;
  else
    begin uid := (p_n->>'user_id')::uuid; exception when others then uid := null; end;
    begin target := (gm->>'to')::uuid; exception when others then target := null; end;
    begin v_ref := (gm->>'ref')::uuid; exception when others then v_ref := null; end;
    if uid is null or not exists (select 1 from auth.users where id = uid) then res := 'no_user'; uid := null;
    elsif o is null or o->>'id' is null or coalesce(o->>'status', '') <> 'paid' then res := 'order_unpaid';
    elsif upper(coalesce(o->>'currency', '')) <> 'USD' or coalesce(public._creem_pre_tax(o), 0) < 349 then
      perform public._creem_alert(p_n->>'id', uid, 'gift_underpaid', jsonb_build_object('order', o->>'id', 'amount_paid', o->'amount_paid', 'tax_amount', o->'tax_amount', 'currency', o->'currency'));
      res := 'gift_underpaid';
    else
      -- La cuenta de destino ya no está: queda como link para quien lo compró.
      if target is not null and not exists (select 1 from auth.users where id = target) then target := null; end if;
      if v_ref is not null and exists (select 1 from public.pro_gifts where ref = v_ref) then v_ref := null; end if;
      insert into public.creem_orders (id, user_id, kind, product_id, transaction_id, amount_paid, currency, status, event_id)
      values (o->>'id', uid, 'gift', o->>'product_id', o->>'transaction_id', (o->>'amount_paid')::int, o->>'currency', o->>'status', p_n->>'id')
      on conflict (id) do nothing;
      insert into public.pro_gifts (ref, buyer, order_id, transaction_id, to_user, message, revoked_at)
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
create or replace function public.pro_gift_to(p_handle text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare u uuid; h text;
begin
  if auth.uid() is null then return jsonb_build_object('error', 'login'); end if;
  select user_id, handle into u, h from public.profiles where handle = lower(btrim(ltrim(btrim(coalesce(p_handle, '')), '@')));
  if u is null or public.is_banned(u) then return jsonb_build_object('error', 'no_user'); end if;
  if u = auth.uid() then return jsonb_build_object('error', 'self'); end if;
  if public.pro_tier(u) is not null then return jsonb_build_object('error', 'has_pro', 'handle', h); end if;
  return jsonb_build_object('user_id', u, 'handle', h);
end $$;
revoke all on function public.pro_gift_to(text) from public, anon;
grant execute on function public.pro_gift_to(text) to authenticated;

-- Lo que ve quien abre el link.
create or replace function public.pro_gift_info(p_code text)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('from', nullif(public._user_handle(g.buyer), ''), 'message', g.message, 'to', nullif(public._user_handle(g.to_user), ''),
    'status', case when g.revoked_at is not null then 'revoked' when g.redeemed_at is not null then 'used' else 'open' end)
  from public.pro_gifts g where g.code = p_code;
$$;
revoke all on function public.pro_gift_info(text) from public;
grant execute on function public.pro_gift_info(text) to anon, authenticated;

-- El regalo que me espera (uno, el más viejo).
create or replace function public.my_pro_gift()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('code', g.code, 'from', nullif(public._user_handle(g.buyer), ''), 'message', g.message)
  from public.pro_gifts g where g.to_user = auth.uid() and g.redeemed_at is null and g.revoked_at is null
    and public.pro_tier(auth.uid()) is null order by g.created_at limit 1;
$$;
revoke all on function public.my_pro_gift() from public, anon;
grant execute on function public.my_pro_gift() to authenticated;

create or replace function public.redeem_pro_gift(p_code text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); g public.pro_gifts; r text;
begin
  if me is null then raise exception 'login'; end if;
  if public.is_banned(me) then raise exception 'banned'; end if;
  select * into g from public.pro_gifts where code = p_code for update;
  if g.id is null or g.revoked_at is not null then raise exception 'bad_code'; end if;
  if g.redeemed_at is not null then raise exception 'used'; end if;
  if g.to_user is not null and g.to_user <> me then raise exception 'not_yours'; end if;
  if g.buyer = me then raise exception 'own_gift'; end if;
  -- Con Pro vigente (pago, Fundador o a mano) no se gasta: queda guardado para después.
  if public.pro_tier(me) is not null then raise exception 'already_pro'; end if;
  -- Un Pro a mano o de Paddle YA vencido no puede frenar el regalo.
  update public.pro_members set source = 'creem' where user_id = me and until < now() and source <> 'creem';
  update public.pro_gifts set redeemed_by = me, redeemed_at = now(), pro_until = now() + make_interval(days => days) where id = g.id returning * into g;
  r := public._creem_sync_pro(me);
  if r <> 'pro_on' then raise exception 'already_pro'; end if;
  return jsonb_build_object('until', g.pro_until);
end $$;
revoke all on function public.redeem_pro_gift(text) from public, anon;
grant execute on function public.redeem_pro_gift(text) to authenticated;

commit;
