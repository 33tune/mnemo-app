create function pg_temp.ok(c boolean, what text) returns void language plpgsql as $$ begin if c is not true then raise exception 'FALLA: %', what; end if; raise notice 'ok  %', what; end $$;
create function pg_temp.u(n int) returns uuid language sql immutable as $$ select ('00000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.rep(n int, p uuid) returns text language plpgsql as $$ begin perform set_config('request.jwt.claim.sub', pg_temp.u(n)::text, true); perform report_post(p); return (select review from comments where id = p); end $$;
create function pg_temp.sees(who text, n int, p uuid) returns boolean language plpgsql as $$ declare r boolean; begin
  perform set_config('request.jwt.claim.sub', case when n = 0 then '' else pg_temp.u(n)::text end, true); execute 'set local role ' || who;
  r := exists (select 1 from comments where id = p); reset role; return r; end $$;
insert into auth.users (id, created_at) select pg_temp.u(n), case when n = 8 then now() else '2026-12-20'::timestamptz end from generate_series(1, 9) n;
insert into profiles (user_id, handle) select pg_temp.u(n), 'p' || n from generate_series(1, 9) n;
insert into verified_users select pg_temp.u(n) from generate_series(1, 9) n where n <> 7;
insert into admins values (pg_temp.u(9));
do $$ declare a uuid; b uuid; c uuid; begin
  insert into comments (profile_user_id, author_user_id, body) values (pg_temp.u(1), pg_temp.u(1), 'uno') returning id into a;
  insert into comments (profile_user_id, author_user_id, body) values (pg_temp.u(1), pg_temp.u(1), 'dos') returning id into b;
  insert into comments (profile_user_id, author_user_id, body) values (pg_temp.u(9), pg_temp.u(9), 'admin') returning id into c;
  perform pg_temp.ok(pg_temp.rep(1, a) is null and (select count(*) = 0 from comment_reports), 'nadie se reporta solo');
  perform pg_temp.ok(pg_temp.rep(2, a) is null and pg_temp.rep(2, a) is null and pg_temp.rep(3, a) is null, 'dos personas, aunque insistan, no alcanzan');
  perform pg_temp.ok(pg_temp.rep(7, a) is null and pg_temp.rep(8, a) is null, 'sin verificar o recién creadas no cuentan');
  perform pg_temp.ok(pg_temp.sees('authenticated', 5, a), 'todavía se ve');
  perform pg_temp.ok(pg_temp.rep(4, a) = 'held', 'a la tercera se esconde');
  perform pg_temp.ok(not pg_temp.sees('authenticated', 5, a) and not pg_temp.sees('anon', 0, a), 'nadie más lo ve');
  perform pg_temp.ok(pg_temp.sees('authenticated', 1, a), 'quien lo escribió lo sigue viendo');
  perform pg_temp.ok(pg_temp.sees('anon', 0, b), 'los demás posts, igual');
  perform set_config('request.jwt.claim.sub', pg_temp.u(9)::text, true);
  perform pg_temp.ok((select count(*) = 1 and max(body) = 'uno' from admin_wall_v2('', 'held')), 'el admin lo tiene en la cola');
  perform admin_keep_post(a);
  perform pg_temp.ok(pg_temp.sees('anon', 0, a) and pg_temp.rep(5, a) = 'kept' and pg_temp.rep(6, a) = 'kept', 'si el admin lo deja, no se vuelve a esconder');
  perform pg_temp.rep(n, c) from generate_series(2, 6) n;
  perform pg_temp.ok((select review is null from comments where id = c), 'el de un admin no se esconde solo');
  insert into comment_reports (reporter_user_id) select pg_temp.u(2) from generate_series(1, 20);
  perform pg_temp.rep(2, b);
  perform pg_temp.ok((select count(*) = 0 from comment_reports where comment_id = b), 'más de 20 por día de una persona no se anotan');
  perform pg_temp.ok(not has_function_privilege('anon', 'report_post(uuid)', 'execute') and not has_function_privilege('anon', 'admin_keep_post(uuid)', 'execute'), 'permisos');

  -- Modo prueba.
  perform set_config('request.jwt.claim.sub', pg_temp.u(9)::text, true);
  insert into feed_boost values (pg_temp.u(9)); -- como @nico: sale en el Feed de todos
  perform set_config('request.jwt.claim.sub', pg_temp.u(5)::text, true);
  perform pg_temp.ok(feed_count_since(now() - interval '1 hour') = 1, 'un post de verdad prende el puntito');
  begin perform post_wall_test(pg_temp.u(5), 'x'); raise exception 'FALLA: otro pudo'; exception when others then perform pg_temp.ok(sqlerrm not like 'FALLA%', 'solo un admin publica de prueba'); end;
  perform set_config('request.jwt.claim.sub', pg_temp.u(9)::text, true);
  select id into a from post_wall_test(pg_temp.u(9), 'prueba @p5');
  perform pg_temp.ok((select count(*) = 0 from comment_mentions where comment_id = a), 'a nadie le avisa');
  perform set_config('request.jwt.claim.sub', pg_temp.u(5)::text, true);
  perform pg_temp.ok(feed_count_since(now() - interval '1 hour') = 1, 'ni prende el puntito del Feed');
  insert into reposts (user_id, kind, post_id) values (pg_temp.u(5), 'post', a), (pg_temp.u(5), 'post', c);
  perform pg_temp.ok((select count(*) = 1 and max(body) = 'admin' from post_reposts_of(pg_temp.u(5))), 'ni se ve reposteado');
  perform set_config('request.jwt.claim.sub', pg_temp.u(9)::text, true);
  perform pg_temp.ok(pg_temp.sees('authenticated', 9, a) and not pg_temp.sees('authenticated', 5, a) and not pg_temp.sees('anon', 0, a), 'uno de prueba lo ve solo quien lo escribió');
  perform set_config('request.jwt.claim.sub', pg_temp.u(9)::text, true);
  perform pg_temp.ok((select count(*) = 0 from admin_wall_v2('', 'held')), 'y no va a la cola');
  perform _post_tests_clean();
  perform pg_temp.ok(exists (select 1 from comments where id = a), 'dura una hora');
  update comments set created_at = now() - interval '61 minutes' where id in (a, b);
  perform _post_tests_clean();
  perform pg_temp.ok(not exists (select 1 from comments where id = a) and exists (select 1 from comments where id = b), 'y se borra solo; los de verdad, no');
end $$;
