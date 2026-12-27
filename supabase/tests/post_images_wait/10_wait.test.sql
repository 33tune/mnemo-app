create function pg_temp.ok(c boolean, what text) returns void language plpgsql as $$ begin if c is not true then raise exception 'FALLA: %', what; end if; raise notice 'ok  %', what; end $$;
create function pg_temp.u(n int) returns uuid language sql immutable as $$ select ('00000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.me(n int) returns void language sql as $$ select set_config('request.jwt.claim.sub', pg_temp.u(n)::text, true) $$;
create function pg_temp.fails(q text, code text) returns boolean language plpgsql as $$ begin execute q; return false; exception when others then return sqlerrm like '%' || code || '%'; end $$;
create function pg_temp.att(n int, i uuid, s text default 'mentira') returns jsonb language sql as $$ select jsonb_build_object('o', pg_temp.u(n), 'k', 'pi:' || i, 's', s) $$;
create function pg_temp.put(n int, i uuid) returns text language sql as $$ select format('select post_wall_v2(%L, %L, p_attach => %L)', pg_temp.u(n), 'x', pg_temp.att(n, i)) $$;
create function pg_temp.sees(who text, n int, p uuid) returns boolean language plpgsql as $$ declare r boolean; begin
  perform set_config('request.jwt.claim.sub', case when n = 0 then '' else pg_temp.u(n)::text end, true); execute 'set local role ' || who;
  r := exists (select 1 from comments where id = p); reset role; return r; end $$;
create function pg_temp.pub(n int, i uuid, b text) returns public.comments language plpgsql as $$ begin perform pg_temp.me(n); return post_wall_v2(pg_temp.u(n), b, p_attach => pg_temp.att(n, i)); end $$;
insert into auth.users (id, created_at) select pg_temp.u(n), '2026-12-20'::timestamptz from generate_series(1, 9) n;
insert into profiles (user_id, handle) select pg_temp.u(n), 'per' || n from generate_series(1, 9) n;
insert into verified_users select pg_temp.u(n) from generate_series(1, 9) n;
insert into admins values (pg_temp.u(9));
do $$
declare i uuid; j uuid; k uuid; m uuid; c public.comments; d public.comments; r record; site text := 'https://img.prueba'; begin
  i := post_image_start(pg_temp.u(1), 'webp', site);
  perform post_image_claim(pg_temp.u(1), i);
  c := pg_temp.pub(1, i, 'hola @per2');
  perform pg_temp.ok(c.review = 'wait' and c.attach->>'s' = site || '/p/' || i || '.webp', 'sale sin esperar, con su dirección');
  perform pg_temp.ok(pg_temp.sees('authenticated', 1, c.id) and not pg_temp.sees('authenticated', 2, c.id) and not pg_temp.sees('anon', 0, c.id), 'mientras, lo ve solo quien lo escribió');
  perform pg_temp.ok((select ok from attach_ok(array[pg_temp.u(1)], array['pi:' || i], array[c.attach->>'s'])), 'y ve su foto');
  perform pg_temp.ok((select count(*) = 0 from comment_mentions), 'todavía no avisa a quien menciona');
  perform pg_temp.me(1);
  perform pg_temp.ok(pg_temp.fails(pg_temp.put(1, i), 'unavailable'), 'una foto, un post');
  perform post_image_done(i, 'ok', 'ok', '{}', site || '/p/' || i || '.webp');
  perform pg_temp.ok(pg_temp.sees('anon', 0, c.id) and (select count(*) = 1 from comment_mentions), 'aprobada: lo ven todos y ahí avisa');

  j := post_image_start(pg_temp.u(1), 'jpg', site); perform post_image_claim(pg_temp.u(1), j);
  c := pg_temp.pub(1, j, 'mala'); perform post_image_done(j, 'no', 'nude');
  perform pg_temp.ok(not exists (select 1 from comments where id = c.id) and (select post_id is null and status = 'no' from post_images where id = j), 'rechazada: el post se borra solo');
  perform pg_temp.ok((select count(*) = 1 from comment_mentions), 'sin avisarle a nadie');
  k := post_image_start(pg_temp.u(1), 'jpg', site); perform post_image_claim(pg_temp.u(1), k); perform post_image_done(k, 'no', 'nude');
  perform pg_temp.me(1);
  perform pg_temp.ok(pg_temp.fails(pg_temp.put(1, k), 'unavailable'), 'ya rechazada: ni entra');
  k := post_image_start(pg_temp.u(1), 'jpg');
  perform pg_temp.me(1);
  perform pg_temp.ok(pg_temp.fails(pg_temp.put(1, k), 'unavailable'), 'sin dirección, no');

  -- OpenAI ocupado: queda esperando y se vuelve a pedir.
  truncate net.calls;
  perform post_images_wait_tick(); perform pg_temp.ok((select count(*) = 0 from net.calls), 'nada esperando: no llama a nadie');
  k := post_image_start(pg_temp.u(2), 'webp', site); perform post_image_claim(pg_temp.u(2), k); c := pg_temp.pub(2, k, 'espera'); perform post_image_done(k, 'new');
  perform pg_temp.ok((select review = 'wait' from comments where id = c.id), 'sin respuesta: sigue esperando');
  perform post_images_wait_tick(); perform pg_temp.ok((select count(*) = 0 from net.calls), 'recién intentada: le da 20 segundos');
  update post_images set checked_at = now() - interval '30 seconds' where id = k;
  perform post_images_wait_tick(); perform pg_temp.ok((select count(*) = 1 and max(body->>'action') = 'retry' from net.calls), 'después la vuelve a pedir');
  perform pg_temp.ok((select array_agg(x.id) = array[k] and bool_and(user_id = pg_temp.u(2)) from post_images_waiting('clave') x) and pg_temp.fails('select post_images_waiting(''otra'')', 'forbidden'), 'solo la que espera, y con la clave');
  update post_images set tries = 9, created_at = now() - interval '3 hours', checked_at = now() - interval '2 hours' where id = k;
  select * into r from post_image_claim(pg_temp.u(2), k);
  perform pg_temp.ok(r.status = 'mine', 'en un post se insiste aunque lleve muchos intentos');
  perform post_image_done(k, 'ok', 'ok'); perform pg_temp.ok(pg_temp.sees('anon', 0, c.id), 'y cuando pasa, se ve');
  m := post_image_start(pg_temp.u(2), 'webp', site); d := pg_temp.pub(2, m, 'nunca'); update post_images set used_at = now() - interval '25 hours' where id = m;
  perform post_images_wait_tick(); perform pg_temp.ok(not exists (select 1 from comments where id = d.id), 'un día sin respuesta: se borra, nunca sale sin revisar');

  -- Modo prueba y reportes.
  i := post_image_start(pg_temp.u(9), 'webp', site); perform post_image_claim(pg_temp.u(9), i); perform pg_temp.me(9);
  select * into c from post_wall_test(pg_temp.u(9), 'prueba @per2', p_attach => pg_temp.att(9, i));
  perform post_image_done(i, 'ok', 'ok');
  perform pg_temp.ok(c.review = 'test' and not pg_temp.sees('anon', 0, c.id) and (select count(*) = 1 from comment_mentions), 'uno de prueba sigue escondido al aprobarse');
  perform pg_temp.me(3);
  perform post_wall_v2(pg_temp.u(3), 'texto @per4'); perform pg_temp.ok((select count(*) = 2 from comment_mentions), 'un post de siempre avisa enseguida');
  perform pg_temp.ok((select bool_and(not has_function_privilege(x.w, p.oid, 'execute')) from pg_proc p cross join (values ('anon'), ('authenticated')) x(w) where p.proname like 'post_image%' or p.proname like '\_post\_image%')
    and has_function_privilege('service_role', 'post_image_start(uuid, text, text)', 'execute'), 'nada de esto se llama con la clave pública');
  perform pg_temp.ok((select count(*) = 1 from pg_proc where proname = 'post_wall_v2') and (select count(*) = 1 from pg_proc where proname = 'post_image_start') and not has_function_privilege('anon', 'post_wall_v2(uuid, text, uuid, jsonb, jsonb, text)', 'execute'), 'publicar conserva sus permisos');
end $$;
