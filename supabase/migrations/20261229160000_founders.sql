-- Fundador aparte de Pro (2026-12-29, pedido del usuario): 10 USD una sola vez, solo la insignia con su número. Sin tope de cantidad.
--  * founders: un número por persona, nunca se repite (ni si la cuenta se borra ni si se devuelve el pago).
--  * Los 5 Fundadores de antes (pro_members, tier 'founder') no se tocan: siguen con su número y su plan. El próximo número sale después del más alto.
--  * creem_founder_apply(): la llama el webhook ANTES de creem_apply() (que no se toca); lo que no es de un Fundador devuelve 'not_founder'.
begin;

alter table public.creem_orders drop constraint if exists creem_orders_kind_check;
alter table public.creem_orders add constraint creem_orders_kind_check check (kind in ('premium', 'pro', 'bundle', 'gift', 'founder'));

create table if not exists public.founders (
  serial int primary key check (serial > 0),
  user_id uuid unique references auth.users(id) on delete set null,
  since timestamptz not null default now(),
  order_id text unique,
  transaction_id text,
  revoked_at timestamptz
);
alter table public.founders enable row level security;
drop policy if exists founders_public on public.founders;
create policy founders_public on public.founders for select to anon, authenticated using (revoked_at is null and user_id is not null);
revoke all on public.founders from anon, authenticated;
-- Quién es Fundador es público (se ve al lado de su @); con qué pago, no.
grant select (serial, user_id, since, revoked_at) on public.founders to anon, authenticated;

-- El próximo número libre: después del más alto entre los de antes y los nuevos.
create or replace function public._founder_next()
returns int language sql stable security definer set search_path = public as $$
  select greatest(coalesce((select max(serial) from public.founders), 0), coalesce((select max(serial) from public.pro_members), 0)) + 1;
$$;
revoke all on function public._founder_next() from public, anon, authenticated;

-- Lo que muestra la Store: mi número (comprado, o el del plan de antes mientras dure) y el próximo.
create or replace function public.founder_status()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'mine', coalesce((select serial from public.founders where user_id = auth.uid() and revoked_at is null),
      (select serial from public.pro_members where user_id = auth.uid() and tier = 'founder' and (until is null or until > now()))),
    'next', coalesce((select serial from public.founders where user_id = auth.uid()), (select serial from public.pro_members where user_id = auth.uid()), public._founder_next()));
$$;
revoke all on function public.founder_status() from public;
grant execute on function public.founder_status() to anon, authenticated;

create or replace function public.creem_founder_apply(p_n jsonb, p_payload jsonb)
returns text language plpgsql security definer set search_path = public as $$
declare
  o jsonb := p_n->'order'; rf jsonb := p_n->'refund'; v_type text := p_n->>'type';
  ord public.creem_orders; f public.founders; uid uuid; v_total bigint; v_no int; res text;
begin
  if p_n->>'mode' is distinct from 'prod' then return 'bad_mode'; end if;
  if v_type = 'checkout.completed' and p_n->>'kind' = 'founder' then null;
  elsif v_type in ('refund.created', 'dispute.created') then
    select * into ord from public.creem_orders where kind = 'founder' and (id = rf->>'order_id'
      or (rf->>'transaction_id' is not null and transaction_id = rf->>'transaction_id')) limit 1 for update;
    if ord.id is null then return 'not_founder'; end if;
  else return 'not_founder'; end if;

  insert into public.creem_events (id, type, mode, created_at, object_id, normalized, payload)
  values (p_n->>'id', v_type, 'prod', (p_n->>'created_at')::timestamptz, p_n->>'object_id', p_n, p_payload) on conflict (id) do nothing;
  if not found then return 'duplicate'; end if;

  if ord.id is not null then
    uid := ord.user_id;
    if v_type = 'refund.created' and coalesce(rf->>'status', '') <> 'succeeded' then res := 'refund_not_succeeded';
    else
      select coalesce(sum(amount), 0) into v_total from public.creem_refunds where order_id = ord.id and kind = 'refund';
      v_total := greatest(v_total + coalesce((rf->>'amount')::bigint, 0), coalesce((rf->>'transaction_refunded')::bigint, 0));
      insert into public.creem_refunds (id, kind, user_id, transaction_id, order_id, subscription_id, amount, full_refund, event_id)
      values (rf->>'id', case when v_type = 'dispute.created' then 'dispute' else 'refund' end, uid, rf->>'transaction_id', ord.id, null,
        (rf->>'amount')::int, false, p_n->>'id') on conflict (id) do nothing;
      if not found then res := 'duplicate_refund';
      elsif v_type = 'dispute.created' or v_total >= coalesce((rf->>'transaction_amount')::bigint, ord.amount_paid, 1) then
        update public.creem_refunds set full_refund = true where id = rf->>'id';
        update public.creem_orders set revoked_at = now() where id = ord.id and revoked_at is null;
        -- Solo si ese pago es el que le dio el número (no el de una segunda compra por error).
        update public.founders set revoked_at = now() where order_id = ord.id and revoked_at is null;
        res := case when found then 'founder_refunded' else 'founder_refunded_other' end;
      else res := 'partial_refund'; end if;
    end if;
  else
    begin uid := (p_n->>'user_id')::uuid; exception when others then uid := null; end;
    if uid is null or not exists (select 1 from auth.users where id = uid) then res := 'no_user'; uid := null;
    elsif o is null or o->>'id' is null or coalesce(o->>'status', '') <> 'paid' then res := 'order_unpaid';
    elsif upper(coalesce(o->>'currency', '')) <> 'USD' or coalesce((o->>'amount_paid')::numeric, 0) < 1000 then
      perform public._creem_alert(p_n->>'id', uid, 'founder_underpaid', jsonb_build_object('order', o->>'id', 'amount_paid', o->'amount_paid', 'tax_amount', o->'tax_amount', 'currency', o->'currency'));
      res := 'founder_underpaid';
    else
      insert into public.creem_orders (id, user_id, kind, product_id, transaction_id, amount_paid, currency, status, event_id)
      values (o->>'id', uid, 'founder', o->>'product_id', o->>'transaction_id', (o->>'amount_paid')::int, o->>'currency', o->>'status', p_n->>'id')
      on conflict (id) do nothing;
      if not found then res := 'duplicate_order';
      elsif exists (select 1 from public.creem_refunds r where r.full_refund and (r.order_id = o->>'id' or r.transaction_id = o->>'transaction_id')) then
        update public.creem_orders set revoked_at = now() where id = o->>'id';
        res := 'founder_refunded_before';
      else
        -- De a una compra: dos personas a la vez nunca reciben el mismo número.
        perform pg_advisory_xact_lock(hashtext('pro_founder_serial'));
        select * into f from public.founders where user_id = uid;
        if f.serial is not null and f.revoked_at is null then
          perform public._creem_alert(p_n->>'id', uid, 'founder_twice', jsonb_build_object('order', o->>'id', 'serial', f.serial));
          res := 'already_founder:' || f.serial;
        elsif f.serial is not null then
          -- Volvió a comprarlo después de una devolución: su mismo número.
          update public.founders set revoked_at = null, order_id = o->>'id', transaction_id = o->>'transaction_id', since = now() where serial = f.serial;
          res := 'founder:' || f.serial;
        else
          -- Quien tuvo el plan Fundador de antes conserva su número.
          v_no := coalesce((select serial from public.pro_members where user_id = uid), public._founder_next());
          insert into public.founders (serial, user_id, order_id, transaction_id) values (v_no, uid, o->>'id', o->>'transaction_id');
          res := 'founder:' || v_no;
        end if;
      end if;
    end if;
  end if;
  update public.creem_events set result = res, user_id = uid where id = p_n->>'id';
  return res;
end $$;
revoke all on function public.creem_founder_apply(jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.creem_founder_apply(jsonb, jsonb) to service_role;

-- ── Lo que ya existía, con un agregado ──
-- author_rooms: igual, y entre los dibujos va «fd:7» si compró Fundador (Feed, muros y perfil ya leen esa lista).
create or replace function public.author_rooms(p_ids uuid[])
returns table(user_id uuid, handle text, display_name text, room jsonb, pro jsonb, premium boolean, badges text[])
language sql stable set search_path to 'public' as $$
  select p.user_id, p.handle, p.display_name,
    (select jsonb_build_object('profiles', coalesce(x.s->'profiles', '[]'::jsonb), 'bgColor', x.s->'bgColor', 'wallpaper', x.s->'wallpaper')
       from (select case when jsonb_typeof(c.data->'published') = 'object' then c.data->'published' else c.data end as s
               from canvases c where c.user_id = p.user_id and c.type = 'space' order by c.created_at asc limit 1) x),
    (select jsonb_build_object('tier', m.tier, 'serial', m.serial, 'prefs', m.prefs) from public.pro_members m
      where m.user_id = p.user_id and (m.until is null or m.until > now())),
    public.premium_of(p.user_id),
    (select b.arts from public.badge_stats b where b.user_id = p.user_id)
      || (select array['fd:' || f.serial] from public.founders f where f.user_id = p.user_id and f.revoked_at is null)
  from profiles p
  where p.user_id = any(p_ids[1:300]);
$$;

-- my_badges: igual, y mi número.
create or replace function public.my_badges(p_dev text default null) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare u uuid := auth.uid();
begin
  if u is null then return null; end if;
  if now() >= '2026-12-24' and now() < '2027-01-07' then
    insert into public.badge_grants (user_id, badge) values (u, 'flake') on conflict do nothing;
  end if;
  perform public._invite_mark(u, p_dev, exists (select 1 from public.invites where inviter = u));
  return public._badge_refresh(u) || jsonb_build_object('founder', (select serial from public.founders where user_id = u and revoked_at is null));
end $$;

-- admin_payments: igual, con los Fundadores y las visitas a /store (antes /pro).
create or replace function public.admin_payments(p_days int default 14) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare tz text := 'America/Argentina/Buenos_Aires'; d0 timestamptz;
begin
  perform public.admin_guard();
  d0 := (date_trunc('day', now() at time zone tz) - make_interval(days => greatest(1, least(p_days, 90)) - 1)) at time zone tz;
  return jsonb_build_object(
    'creem_from', (select min(created_at) from public.creem_orders),
    'days', (select coalesce(jsonb_agg(x order by x->>'day' desc), '[]') from (
      select jsonb_build_object('day', d.dia,
        'paywall', coalesce(e.paywall, 0), 'pro_page', coalesce(e.pro_page, 0), 'checkout', coalesce(e.checkout, 0),
        'done', coalesce(e.done, 0), 'paid', coalesce(o.paid, 0), 'usd', coalesce(o.cents, 0), 'cancels', coalesce(c.cancels, 0)) x
      from (select generate_series(d0 at time zone tz, now() at time zone tz, interval '1 day')::date as dia) d
      left join (
        select (ev.at at time zone tz)::date dia,
          count(distinct coalesce(user_id::text, actor)) filter (where name = 'paywall_open') paywall,
          count(distinct coalesce(user_id::text, actor)) filter (where (path like '/pro%' or path like '/store%')) pro_page,
          count(distinct coalesce(user_id::text, actor)) filter (where name = 'checkout_open') checkout,
          count(distinct coalesce(user_id::text, actor)) filter (where name = 'checkout_done') done
        from public.events ev where ev.at >= d0 and (name in ('paywall_open', 'checkout_open', 'checkout_done') or (path like '/pro%' or path like '/store%'))
        group by 1) e on e.dia = d.dia
      left join (
        select (created_at at time zone tz)::date dia, count(distinct user_id) paid, sum(amount_paid) cents
        from public.creem_orders where created_at >= d0 and revoked_at is null group by 1) o on o.dia = d.dia
      left join (
        select (canceled_at at time zone tz)::date dia, count(*) cancels
        from public.creem_subscriptions where canceled_at >= d0 group by 1) c on c.dia = d.dia) s),
    'members', (select coalesce(jsonb_agg(x order by x->>'since' desc nulls last), '[]') from (
      select jsonb_build_object(
        'user_id', u.id, 'handle', p.handle, 'email', u.email,
        'premium', pm.source, 'premium_since', pm.since,
        'pro', pr.tier, 'pro_source', pr.source, 'pro_until', pr.until, 'serial', pr.serial,
        'founder', fd.serial, 'founder_since', fd.since,
        'creem', cs.status, 'creem_canceled', cs.canceled_at, 'creem_until', coalesce(cs.access_until, cs.paid_until, cs.period_end),
        'bridge', case when b.closed_at is null then b.kind end, 'bridge_until', case when b.closed_at is null then b.until end,
        'since', greatest(pm.since, pr.since, cs.period_start, fd.since)) x
      from (select user_id from public.premium_members where revoked_at is null
            union select user_id from public.pro_members where until is null or until > now()
            union select user_id from public.founders where revoked_at is null and user_id is not null
            union select user_id from public.creem_subscriptions where status in ('active', 'trialing', 'past_due')) ids
      join auth.users u on u.id = ids.user_id
      left join lateral (select handle from public.profiles where user_id = u.id limit 1) p on true
      left join public.premium_members pm on pm.user_id = u.id and pm.revoked_at is null
      left join public.pro_members pr on pr.user_id = u.id and (pr.until is null or pr.until > now())
      left join lateral (select * from public.creem_subscriptions s where s.user_id = u.id order by s.updated_at desc limit 1) cs on true
      left join public.founders fd on fd.user_id = u.id and fd.revoked_at is null
      left join public.pro_bridge b on b.user_id = u.id) s));
end $$;

commit;
