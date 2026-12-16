-- 2026-12-16: /admin › Pagos. Embudo por día (paywall → /pro → checkout → pago), pagos y cancelaciones de Creem, y la
-- lista de quienes tienen Premium o Pro ahora (handle y correo, solo para admins). Solo lectura; solo agrega.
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
          count(distinct coalesce(user_id::text, actor)) filter (where path like '/pro%') pro_page,
          count(distinct coalesce(user_id::text, actor)) filter (where name = 'checkout_open') checkout,
          count(distinct coalesce(user_id::text, actor)) filter (where name = 'checkout_done') done
        from public.events ev where ev.at >= d0 and (name in ('paywall_open', 'checkout_open', 'checkout_done') or path like '/pro%')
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
        'creem', cs.status, 'creem_canceled', cs.canceled_at, 'creem_until', coalesce(cs.access_until, cs.paid_until, cs.period_end),
        'bridge', case when b.closed_at is null then b.kind end, 'bridge_until', case when b.closed_at is null then b.until end,
        'since', greatest(pm.since, pr.since, cs.period_start)) x
      from (select user_id from public.premium_members where revoked_at is null
            union select user_id from public.pro_members where until is null or until > now()
            union select user_id from public.creem_subscriptions where status in ('active', 'trialing', 'past_due')) ids
      join auth.users u on u.id = ids.user_id
      left join lateral (select handle from public.profiles where user_id = u.id limit 1) p on true
      left join public.premium_members pm on pm.user_id = u.id and pm.revoked_at is null
      left join public.pro_members pr on pr.user_id = u.id and (pr.until is null or pr.until > now())
      left join lateral (select * from public.creem_subscriptions s where s.user_id = u.id order by s.updated_at desc limit 1) cs on true
      left join public.pro_bridge b on b.user_id = u.id) s));
end $$;
revoke all on function public.admin_payments(int) from public, anon;
grant execute on function public.admin_payments(int) to authenticated;
