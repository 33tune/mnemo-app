create function pg_temp.ok(c boolean, what text) returns void language plpgsql as $$ begin if c is not true then raise exception 'FALLA: %', what; end if; raise notice 'ok  %', what; end $$;
create function pg_temp.u(n int) returns uuid language sql immutable as $$ select ('00000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.dev(n int) returns text language sql immutable as $$ select lpad(n::text, 24, 'd') $$;
create function pg_temp.be(n int, ip text default null) returns void language plpgsql as $$ begin
  perform set_config('request.jwt.claim.sub', pg_temp.u(n)::text, true);
  perform set_config('request.headers', case when ip is null then '' else json_build_object('cf-connecting-ip', ip, 'x-forwarded-for', '9.9.9.9')::text end, true); end $$;
-- Entra, dice quién lo invitó y termina la card.
create function pg_temp.join(n int, code text, ip text, d int, photo text default 'https://x/f.png') returns text language plpgsql as $$
declare r text; begin
  perform pg_temp.be(n, ip); r := invite_claim(code, pg_temp.dev(d), 'iPhone 390');
  insert into canvases (user_id, type, data) values (pg_temp.u(n), 'space', jsonb_build_object('published', jsonb_build_object('profiles', jsonb_build_array(jsonb_build_object('photo', photo)))));
  insert into explore_cards (user_id, finished) values (pg_temp.u(n), true);
  return r; end $$;
create function pg_temp.st(n int) returns text language sql as $$ select state || coalesce(':' || why, '') from invites where invited = pg_temp.u(n) $$;

insert into auth.users (id, created_at) select pg_temp.u(n), case when n <= 5 then now() - interval '40 days' else now() end from generate_series(1, 160) n;
insert into profiles (user_id, handle, created_at) select pg_temp.u(n), case n when 1 then 'luna' when 2 then 'nico' when 3 then 'temp_x' else 'p' || n end, case when n = 1 then '2026-11-20' else '2026-12-29' end::timestamptz from generate_series(1, 160) n;
insert into admins values (pg_temp.u(2));

do $$
declare j jsonb; a text[]; k int;
begin
  perform pg_temp.be(1, '1.1.1.1');
  j := my_invites(pg_temp.dev(1));
  perform pg_temp.ok(j->>'count' = '0' and j->'people' = '[]' and j->'look' = 'null', 'sin invitados');
  perform invite_look_set('ven <b>a mi' || chr(10) || 'rincón', 'night', 'fox-boba');
  j := invite_page('LUNA');
  perform pg_temp.ok(j->>'id' = pg_temp.u(1)::text and j->'look'->>'bg' = 'night' and position('<' in j->'look'->>'msg') = 0, 'la página de visita y su mensaje, sin etiquetas');
  perform pg_temp.ok(invite_page('nadie') is null and invite_page('temp_x') is null, 'un código que no existe');
  insert into handle_holds values ('luna-vieja', pg_temp.u(1), now() - interval '60 days');
  perform pg_temp.ok(invite_page('luna-vieja')->>'handle' = 'luna', 'el @ de antes sigue llevando a su cuenta');

  perform pg_temp.be(6, '2.2.2.2');
  perform pg_temp.ok(invite_claim('luna', pg_temp.dev(6), 'k') = 'ok' and pg_temp.st(6) = 'wait', 'se registra: espera a que arme la card');
  perform pg_temp.ok(invite_claim('nico', pg_temp.dev(6), 'k') = 'already', 'una sola vez');
  insert into canvases (user_id, type, data) values (pg_temp.u(6), 'space', '{"published":{"profiles":[{"photo":""}]}}');
  insert into explore_cards (user_id, finished) values (pg_temp.u(6), true);
  perform pg_temp.ok(pg_temp.st(6) = 'wait', 'card sin foto: todavía no');
  update canvases set data = '{"published":{"profiles":[{"photo":"https://x/f.png"}]}}' where user_id = pg_temp.u(6);
  update explore_cards set updated_at = now() where user_id = pg_temp.u(6);
  perform pg_temp.ok(pg_temp.st(6) = 'ok', 'card con foto: suma');
  perform pg_temp.ok((select 'flame-1' = any(arts) from badge_stats where user_id = pg_temp.u(1)), 'y sale la insignia de Invitados');

  perform pg_temp.join(7, 'luna', '3.3.3.3', 1);
  perform pg_temp.ok(pg_temp.st(7) = 'no:own', 'el dispositivo de quien invita no suma');
  perform pg_temp.join(8, 'luna', '3.3.3.4', 6);
  perform pg_temp.ok(pg_temp.st(8) = 'no:dev', 'el dispositivo de otro invitado no suma');
  perform pg_temp.join(9, 'luna', '2.2.2.2', 9);
  perform pg_temp.join(10, 'luna', '2.2.2.2', 10);
  perform pg_temp.ok(pg_temp.st(9) = 'ok' and pg_temp.st(10) = 'no:net', 'hasta 2 por conexión');
  perform pg_temp.join(11, 'luna', '2001:db8:1:2:aaaa::1', 11); perform pg_temp.join(12, 'luna', '2001:db8:1:2:bbbb::9', 12); perform pg_temp.join(13, 'luna', '2001:db8:1:2:cccc::3', 13);
  perform pg_temp.ok(pg_temp.st(12) = 'ok' and pg_temp.st(13) = 'no:net', 'IPv6: cuenta la casa, no cada aparato');
  perform pg_temp.join(14, 'luna', '4.4.4.4', 14); perform pg_temp.join(15, 'nico', '4.4.4.4', 15);
  perform pg_temp.ok(pg_temp.st(15) = 'ok', 'el límite es por persona que invita');
  insert into invites (invited, inviter) values (pg_temp.u(16), pg_temp.u(1)); insert into canvases (user_id, type, data) values (pg_temp.u(16), 'space', '{"profiles":[{"photo":"x"}]}');
  insert into explore_cards (user_id, finished) values (pg_temp.u(16), true);
  perform pg_temp.ok(pg_temp.st(16) = 'no:dev', 'sin dispositivo no suma');

  perform pg_temp.be(4, '5.5.5.5'); perform pg_temp.ok(invite_claim('luna', pg_temp.dev(4)) = 'late', 'una cuenta de antes no puede');
  perform pg_temp.be(17, '5.5.5.5'); perform pg_temp.ok(invite_claim('p17', pg_temp.dev(17)) = 'self' and invite_claim('nadie', pg_temp.dev(17)) = 'none', 'ni con su propio código, ni con uno que no existe');
  perform pg_temp.ok((select net <> '2.2.2.2' and length(net) = 32 and dev <> pg_temp.dev(6) from invites where invited = pg_temp.u(6)), 'conexión y dispositivo, cifrados');

  perform pg_temp.be(1);
  perform pg_temp.ok((my_invites()->>'count')::int = 5 and not (my_invites()->'people')::text like '%own%', 'quien invita ve la cuenta y no el motivo');
  perform pg_temp.ok((select count(*) from my_activity() where kind = 'invite') = 5 and my_unread_activity() = 5, 'sale en Avisos y en el puntito');

  -- 20, 50 y 100 esperan al admin
  for k in 20..45 loop perform pg_temp.join(k, 'luna', '10.0.' || k || '.1', k); end loop;
  perform pg_temp.be(1); j := my_badges(pg_temp.dev(1));
  perform pg_temp.ok((j->>'invites')::int = 31 and (j->>'invitesTop')::int = 19 and (select 'flame-3' = any(arts) from badge_stats where user_id = pg_temp.u(1)), '31 invitados: queda en el nivel de 10 hasta el OK');
  begin perform admin_invites(); perform pg_temp.ok(false, 'no debería poder'); exception when raise_exception then perform pg_temp.ok(sqlerrm = 'not allowed', 'solo un admin ve la lista'); end;
  perform pg_temp.be(2);
  j := admin_invites()->0;
  perform pg_temp.ok(j->>'handle' = 'luna' and (j->>'need')::int = 20 and (j->>'refused')::int = 5, 'admin: quién espera');
  j := admin_invited(pg_temp.u(1));
  perform pg_temp.ok(jsonb_array_length(j) = 36 and exists (select 1 from jsonb_array_elements(j) x where x->>'why' = 'own') and exists (select 1 from jsonb_array_elements(j) x where x->'flags' ? 'igual'), 'admin: la lista con motivos y señales');
  perform admin_invite_level(pg_temp.u(1), 20);
  perform pg_temp.ok((select 'flame-4' = any(arts) from badge_stats where user_id = pg_temp.u(1)), 'con el OK, sube');
  perform pg_temp.ok((select source = 'manual' and txn_id = 'invites' and revoked_at is null from premium_members where user_id = pg_temp.u(1)), 'con el OK, Premium');
  perform admin_invite_level(pg_temp.u(1), 0);
  perform pg_temp.ok((select revoked_at is not null from premium_members where user_id = pg_temp.u(1)), 'sin el nivel, se va el Premium por invitar');
  update premium_members set source = 'gift', txn_id = 'x1', revoked_at = null where user_id = pg_temp.u(1);
  perform admin_invite_level(pg_temp.u(1), 20); perform admin_invite_level(pg_temp.u(1), 0);
  perform pg_temp.ok((select source = 'gift' and txn_id = 'x1' and revoked_at is null from premium_members where user_id = pg_temp.u(1)), 'el Premium que ya tenía no se toca');
  perform admin_invite_level(pg_temp.u(1), 20);
  for k in 20..32 loop perform admin_invite_set(pg_temp.u(k), false); end loop;
  perform pg_temp.ok((select 'flame-3' = any(arts) from badge_stats where user_id = pg_temp.u(1)), 'si se quitan invitados, baja');

  a := admin_badge('@Luna', 'swords');
  perform pg_temp.ok(a = '{swords}' and (select 'swords' = any(arts) from badge_stats where user_id = pg_temp.u(1)), 'dar Staff a mano');
  perform pg_temp.ok(admin_badge('luna', 'swords', false) = '{}' and admin_badge('nadie', 'bug') is null and admin_badge('luna', 'flame-6') = '{}', 'quitarla, un @ que no existe y una que no se da a mano');

  perform pg_temp.be(1); insert into profile_views (profile_user_id) select pg_temp.u(1) from generate_series(1, 320); insert into favorites (user_id, target_user_id) select pg_temp.u(n), pg_temp.u(1) from generate_series(20, 30) n;
  insert into premium_gifts (buyer) values (pg_temp.u(1)); perform badge_discord(); j := my_badges();
  select arts into a from badge_stats where user_id = pg_temp.u(1);
  perform pg_temp.ok(a @> array['eye-2', 'heart-1', 'gift', 'card', 'pad'] and (j->>'og')::boolean, 'vistas, favoritos, regalo, OG y Discord');
  perform pg_temp.ok(not (select 'card' = any(arts) from badge_stats where user_id = pg_temp.u(2)), 'OG solo las primeras');
  perform pg_temp.ok((select badges from author_rooms(array[pg_temp.u(1)])) = a, 'el Feed las recibe con el autor');
  k := (select xmin::text::bigint from badge_stats where user_id = pg_temp.u(1)); perform my_badges();
  perform pg_temp.ok(k = (select xmin::text::bigint from badge_stats where user_id = pg_temp.u(1)), 'si nada cambió, no escribe');

  update invites set at = now() - interval '91 days' where invited = pg_temp.u(6); perform _invite_gc();
  perform pg_temp.ok((select net is null and dev is null and state = 'ok' from invites where invited = pg_temp.u(6)), 'a los 90 días se borra la conexión y la cuenta sigue');
  perform pg_temp.ok(not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where nspname = 'public' and proname ~ '^_(invite|badge)' and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute'))), 'lo interno no se puede llamar desde afuera');
  perform pg_temp.ok(not has_table_privilege('authenticated', 'invites', 'select') and not has_table_privilege('authenticated', 'invite_marks', 'select') and not has_table_privilege('anon', 'invite_salt', 'select')
    and not has_table_privilege('authenticated', 'badge_stats', 'update') and has_table_privilege('anon', 'badge_stats', 'select'), 'ni leer las tablas');
  perform pg_temp.ok(not has_function_privilege('anon', 'my_badges(text)', 'execute') and not has_function_privilege('anon', 'invite_claim(text,text,text)', 'execute') and has_function_privilege('anon', 'invite_page(text)', 'execute'), 'sin cuenta, solo la página de visita');
end $$;
