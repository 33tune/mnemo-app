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
create function pg_temp.pic(n int) returns uuid language plpgsql as $$ declare i uuid; begin i := post_image_start(pg_temp.u(n), 'webp', 'https://img.prueba'); perform post_image_claim(pg_temp.u(n), i); perform pg_temp.pub(n, i, 'foto'); perform post_image_done(i, 'ok', 'ok'); return i; end $$;
create function pg_temp.use(n int, o int, k text, s text default 'https://x/y.webp') returns text language sql as $$ select format('select post_wall_v2(%L, %L, p_attach => %L)', pg_temp.u(n), '', jsonb_build_object('o', pg_temp.u(o), 'k', k, 's', s)) $$;
do $$
declare i uuid; p uuid; c public.comments; bd text := 'bd:abcdef-abcdefgh'; begin
  i := pg_temp.pic(1); select post_id into p from post_images where id = i;
  perform pg_temp.me(2);
  c := post_wall_v2(pg_temp.u(2), '', p_attach => pg_temp.att(1, i));
  perform pg_temp.ok(c.attach->>'o' = pg_temp.u(1)::text and c.attach->>'s' = 'https://img.prueba/p/' || i || '.webp' and c.review is null, 'la foto de otra persona sale enseguida, con su autora y la dirección de la base');
  perform pg_temp.ok((select post_id = p from post_images where id = i), 'y sigue atada al post de quien la subió');
  perform pg_temp.ok(pg_temp.fails(pg_temp.use(2, 3, 'pi:' || i), 'unavailable'), 'no se le puede poner otra autora');
  perform pg_temp.me(1); perform pg_temp.ok(pg_temp.fails(pg_temp.put(1, i), 'unavailable'), 'la propia sigue siendo de un solo post');
  update comments set review = 'held' where id = p; perform pg_temp.me(3);
  perform pg_temp.ok(pg_temp.fails(pg_temp.use(3, 1, 'pi:' || i), 'unavailable'), 'escondida por reportes: no');
  update comments set review = 'kept' where id = p; insert into wall_blocks values (pg_temp.u(1), pg_temp.u(3));
  perform pg_temp.ok(pg_temp.fails(pg_temp.use(3, 1, 'pi:' || i), 'unavailable'), 'si me bloqueó, no');
  update post_images set gone = true where id = i; perform pg_temp.me(4);
  perform pg_temp.ok(pg_temp.fails(pg_temp.use(4, 1, 'pi:' || i), 'unavailable') and not (select ok from attach_ok(array[pg_temp.u(1)], array['pi:' || i], array[c.attach->>'s'])), 'borrada: nadie la usa y las que ya estaban dejan de verse');

  perform pg_temp.ok(pg_temp.fails(pg_temp.use(4, 1, bd), 'bad_attach'), 'la de un board que no sigo ni guardé: no');
  insert into canvases (user_id, type, data) values (pg_temp.u(4), 'mysaved', jsonb_build_object('imgs', jsonb_build_array(jsonb_build_object('id', 'a', 'o', pg_temp.u(1), 'k', bd))));
  perform pg_temp.ok(_pic_kept(pg_temp.u(4), pg_temp.u(1), bd) and not _pic_kept(pg_temp.u(4), pg_temp.u(2), bd) and not _pic_kept(pg_temp.u(5), pg_temp.u(1), bd), 'guardada: solo esa, de esa persona, y solo yo');
  perform pg_temp.ok(not pg_temp.fails(pg_temp.use(4, 1, bd), 'bad_attach'), 'guardada: ya no la frena');
  update comments set attach = jsonb_build_object('o', pg_temp.u(1), 'k', 'im:q', 's', 'x') where id = p; insert into reposts (user_id, post_id, kind) values (pg_temp.u(5), p, 'post');
  perform pg_temp.ok(_pic_kept(pg_temp.u(5), pg_temp.u(1), 'im:q'), 'reposteé el post que la lleva: también');
  perform pg_temp.ok(not has_function_privilege('authenticated', '_pic_kept(uuid, uuid, text)', 'execute') and not has_function_privilege('anon', '_pic_kept(uuid, uuid, text)', 'execute'), 'la función interna no se llama con la clave pública');
end $$;
