\set ON_ERROR_STOP on
set client_min_messages = notice;
create or replace function pg_temp.eq(label text, got anyelement, want anyelement) returns void language plpgsql as $$
begin
  if got is distinct from want then raise exception 'FALLA %: % (se esperaba %)', label, got, want; end if;
  raise notice 'ok  %', label;
end $$;
create or replace function pg_temp.u(n int) returns uuid language sql as $$ select ('00000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid $$;
create or replace function pg_temp.buy(ev text, n int, ord text, paid int default 1000, extra jsonb default '{}') returns text language sql as $$
  select public.creem_founder_apply(jsonb_build_object('id', ev, 'type', 'checkout.completed', 'mode', 'prod', 'created_at', now(), 'kind', 'founder', 'user_id', pg_temp.u(n),
    'order', jsonb_build_object('id', ord, 'type', 'onetime', 'status', 'paid', 'product_id', 'prod_f', 'transaction_id', 't_' || ord, 'amount_paid', paid, 'tax_amount', 0, 'currency', 'USD')) || extra, '{}') $$;
create or replace function pg_temp.back(ev text, ord text, amount int, type text default 'refund.created') returns text language sql as $$
  select public.creem_founder_apply(jsonb_build_object('id', ev, 'type', type, 'mode', 'prod', 'created_at', now(),
    'refund', jsonb_build_object('id', 'rf_' || ev, 'status', 'succeeded', 'amount', amount, 'transaction_id', 't_' || ord, 'transaction_amount', 1000, 'order_id', ord)), '{}') $$;
create or replace function pg_temp.no(n int) returns int language sql as $$ select serial from public.founders where user_id = pg_temp.u(n) and revoked_at is null $$;
create or replace function pg_temp.st(n int, k text) returns int language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', coalesce(pg_temp.u(n)::text, ''), true); return (public.founder_status()->>k)::int; end $$;

insert into auth.users (id) select pg_temp.u(n) from generate_series(1, 20) n;
insert into public.profiles (user_id, handle) select pg_temp.u(n), 'u' || n from generate_series(1, 20) n on conflict do nothing;
-- Los de antes: 1 a mano, 5 con el plan mensual que termina, 6 ya terminado.
insert into public.pro_members (user_id, tier, serial, until, source) values (pg_temp.u(1), 'founder', 1, null, 'manual'), (pg_temp.u(5), 'founder', 5, now() + interval '3 days', 'paddle'), (pg_temp.u(6), 'founder', 4, now() - interval '1 day', 'paddle');

select pg_temp.eq('el de antes ya es Fundador', pg_temp.st(1, 'mine'), 1);
select pg_temp.eq('el próximo sale después del más alto', pg_temp.st(10, 'next'), 6);
select pg_temp.eq('quien no es, no tiene número', pg_temp.st(10, 'mine'), null::int);
select pg_temp.eq('sin cuenta también se ve el próximo', pg_temp.st(null, 'next'), 6);

select pg_temp.eq('compra', pg_temp.buy('e1', 10, 'o10'), 'founder:6');
select pg_temp.eq('el mismo aviso dos veces', pg_temp.buy('e1', 10, 'o10'), 'duplicate');
select pg_temp.eq('la misma orden con otro aviso', pg_temp.buy('e1b', 10, 'o10'), 'duplicate_order');
select pg_temp.eq('el siguiente', pg_temp.buy('e2', 11, 'o11'), 'founder:7');
select pg_temp.eq('no da Premium', public.premium_of(pg_temp.u(10)), false);
select pg_temp.eq('no da Pro', public.pro_tier(pg_temp.u(10)), null::text);
select pg_temp.eq('la Store lo sabe', pg_temp.st(10, 'mine'), 6);

select pg_temp.eq('paga menos: nada', pg_temp.buy('e3', 12, 'o12', 999), 'founder_underpaid');
select pg_temp.eq('paga menos: alerta', (select count(*)::int from public.creem_alerts where kind = 'founder_underpaid'), 1);
select pg_temp.eq('sin pagar', pg_temp.buy('e4', 12, 'o12b', 1000, '{"order": {"id": "o12b", "status": "pending"}}'), 'order_unpaid');
select pg_temp.eq('en modo de prueba', pg_temp.buy('e5', 12, 'o12c', 1000, '{"mode": "test"}'), 'bad_mode');
select pg_temp.eq('otro producto sigue de largo', pg_temp.buy('e6', 12, 'o12d', 1000, '{"kind": "premium"}'), 'not_founder');
select pg_temp.eq('sigue sin número', pg_temp.no(12), null::int);

select pg_temp.eq('compra dos veces por error', pg_temp.buy('e7', 10, 'o10x'), 'already_founder:6');
select pg_temp.eq('devolver la segunda no le quita el número', pg_temp.back('r1', 'o10x', 1000), 'founder_refunded_other');
select pg_temp.eq('sigue con su número', pg_temp.no(10), 6);
select pg_temp.eq('devolución parcial', pg_temp.back('r2', 'o11', 400), 'partial_refund');
select pg_temp.eq('y el resto', pg_temp.back('r3', 'o11', 600), 'founder_refunded');
select pg_temp.eq('sin número', pg_temp.no(11), null::int);
select pg_temp.eq('ese número no es de nadie más', pg_temp.buy('e8', 13, 'o13'), 'founder:8');
select pg_temp.eq('si vuelve, recupera el suyo', pg_temp.st(11, 'next'), 7);
select pg_temp.eq('y se lo lleva', pg_temp.buy('e9', 11, 'o11b'), 'founder:7');
select pg_temp.eq('reclamo al banco', pg_temp.back('r4', 'o13', 1000, 'dispute.created'), 'founder_refunded');
select pg_temp.eq('una devolución de otra cosa sigue de largo', pg_temp.back('r5', 'o_premium', 499), 'not_founder');
select pg_temp.eq('el del plan terminado conserva su número', pg_temp.buy('e10', 6, 'o6'), 'founder:4');

delete from auth.users where id = pg_temp.u(11);
insert into auth.users (id) values (pg_temp.u(21)); insert into public.profiles (user_id, handle) values (pg_temp.u(21), 'u21') on conflict do nothing;
select pg_temp.eq('el número de una cuenta borrada no vuelve', pg_temp.buy('e11', 21, 'o21'), 'founder:9');

-- Lo que ve cualquiera (con los permisos de una visita).
grant usage on schema public to anon, authenticated;
set role anon;
select pg_temp.eq('Feed: la placa', (select badges from public.author_rooms(array[pg_temp.u(10)])), array['fd:6']);
select pg_temp.eq('Feed: quien lo devolvió, no', (select badges from public.author_rooms(array[pg_temp.u(13)])), null::text[]);
select pg_temp.eq('su número es público', (select serial from public.founders where user_id = pg_temp.u(10)), 6);
select pg_temp.eq('los devueltos no se ven', (select count(*)::int from public.founders where user_id = pg_temp.u(13)), 0);
do $$ begin perform order_id from public.founders limit 1; raise exception 'FALLA el pago se ve'; exception when insufficient_privilege then raise notice 'ok  el pago no se ve'; end $$;
do $$ begin insert into public.founders (serial, user_id) values (1000, null); raise exception 'FALLA se puede escribir'; exception when insufficient_privilege then raise notice 'ok  nadie se anota solo'; end $$;
do $$ begin perform public.creem_founder_apply('{}', '{}'); raise exception 'FALLA se puede llamar'; exception when insufficient_privilege then raise notice 'ok  solo la llama el webhook'; end $$;
reset role;
select set_config('request.jwt.claim.sub', pg_temp.u(10)::text, false);
select pg_temp.eq('mis insignias traen el número', (public.my_badges()->>'founder')::int, 6);
select pg_temp.eq('el admin lo ve', (select (x->>'founder')::int from jsonb_array_elements(public.admin_payments()->'members') x where x->>'handle' = 'u10'), 6);
