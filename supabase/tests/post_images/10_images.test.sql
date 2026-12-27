create function pg_temp.ok(c boolean, what text) returns void language plpgsql as $$ begin if c is not true then raise exception 'FALLA: %', what; end if; raise notice 'ok  %', what; end $$;
create function pg_temp.u(n int) returns uuid language sql immutable as $$ select ('00000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.me(n int) returns void language sql as $$ select set_config('request.jwt.claim.sub', pg_temp.u(n)::text, true) $$;
create function pg_temp.fails(q text, code text) returns boolean language plpgsql as $$ begin execute q; return false; exception when others then return sqlerrm like '%' || code || '%'; end $$;
create function pg_temp.att(n int, i uuid, s text default 'mentira') returns jsonb language sql as $$ select jsonb_build_object('o', pg_temp.u(n), 'k', 'pi:' || i, 's', s) $$;
create function pg_temp.put(n int, i uuid) returns text language sql as $$ select format('select post_wall_v2(%L, %L, p_attach => %L)', pg_temp.u(n), 'x', pg_temp.att(n, i)) $$;
insert into auth.users (id, created_at) select pg_temp.u(n), '2026-12-20'::timestamptz from generate_series(1, 6) n;
insert into profiles (user_id, handle) select pg_temp.u(n), 'p' || n from generate_series(1, 6) n;
insert into verified_users select pg_temp.u(n) from generate_series(1, 5) n;
insert into banned values (pg_temp.u(5));
do $$
declare i uuid; j uuid; c public.comments; r record; url text := 'https://img.prueba/p/a.webp';
begin
  perform pg_temp.ok(pg_temp.fails(format('select post_image_start(%L, %L)', pg_temp.u(6), 'webp'), 'verify_required'), 'sin verificar no sube');
  perform pg_temp.ok(pg_temp.fails(format('select post_image_start(%L, %L)', pg_temp.u(5), 'webp'), 'unavailable'), 'una cuenta baneada no sube');
  perform pg_temp.ok(pg_temp.fails(format('select post_image_start(%L, %L)', pg_temp.u(1), 'gif'), 'ext_check'), 'solo webp, jpg y png');
  i := post_image_start(pg_temp.u(1), 'webp');
  perform pg_temp.me(1);
  perform pg_temp.ok(pg_temp.fails(pg_temp.put(1, i), 'unavailable'), 'sin revisar no se publica');
  perform pg_temp.ok((select count(*) = 0 from post_image_claim(pg_temp.u(2), i)), 'nadie revisa la de otra persona');
  select * into r from post_image_claim(pg_temp.u(1), i);
  perform pg_temp.ok(r.status = 'mine' and r.ext = 'webp', 'la toma para revisar');
  select * into r from post_image_claim(pg_temp.u(1), i);
  perform pg_temp.ok(r.status = 'checking', 'dos revisiones a la vez, no');
  perform post_image_done(i, 'new');
  select * into r from post_image_claim(pg_temp.u(1), i);
  perform pg_temp.ok(r.status = 'mine', 'si no se pudo revisar, se vuelve a intentar');
  perform post_image_done(i, 'ok', 'ok', '{}', url);
  perform post_image_done(i, 'no', 'nude');
  select * into r from post_image_claim(pg_temp.u(1), i);
  perform pg_temp.ok(r.status = 'ok' and r.src = url, 'aprobada: queda aprobada y devuelve su dirección');

  perform pg_temp.me(2);
  perform pg_temp.ok(pg_temp.fails(format('select post_wall_v2(%L, %L, p_attach => %L)', pg_temp.u(2), 'x', pg_temp.att(1, i)), 'bad_attach'), 'no se usa la foto de otra persona');
  perform pg_temp.ok(pg_temp.fails(pg_temp.put(2, i), 'unavailable'), 'ni diciendo que es mía');
  perform pg_temp.me(1);
  c := post_wall_v2(pg_temp.u(1), '', p_attach => pg_temp.att(1, i));
  perform pg_temp.ok(c.attach->>'s' = url, 'la dirección la pone la base, no el navegador');
  perform pg_temp.ok((select post_id = c.id and used_at is not null from post_images where id = i), 'la foto sabe en qué post está');
  perform pg_temp.ok(pg_temp.fails(pg_temp.put(1, i), 'unavailable'), 'una foto, un post');
  perform pg_temp.ok((select ok from attach_ok(array[pg_temp.u(1)], array['pi:' || i], array[url])), 'se ve');
  perform pg_temp.ok((select not ok from attach_ok(array[pg_temp.u(1)], array['pi:' || i], array['https://otra/cosa.webp'])), 'con otra dirección, no');
  perform pg_temp.ok((select count(*) = 3 and bool_and(ok is not null) from attach_ok(array[pg_temp.u(1), pg_temp.u(1), pg_temp.u(1)], array['pi:roto', 'st:1', 'bd:aaaaaa-bbbbbb'], array['x', 'x', 'x'])), 'claves rotas o de las otras: no se cae la lista');
  perform pg_temp.ok((select bool_and(attach_ok) from admin_wall_v2('', 'images')), 'el admin la ve bien');

  -- Limpieza.
  perform post_images_tick();
  perform pg_temp.ok((select count(*) = 0 from net.calls), 'nada que borrar: no llama a nadie');
  delete from comments where id = c.id;
  perform pg_temp.ok((select post_id is null and not gone from post_images where id = i), 'borrar el post no se traba y suelta la foto');
  j := post_image_start(pg_temp.u(1), 'jpg');
  perform pg_temp.ok((select array_agg(id) = array[i] from post_images_to_delete('clave')), 'se borra la del post borrado, no la recién subida');
  perform post_images_tick();
  perform pg_temp.ok((select count(*) = 1 from net.calls), 'hay algo: llama una vez');
  perform pg_temp.ok(pg_temp.fails('select post_images_to_delete(''otra'')', 'forbidden'), 'sin la clave, no');
  perform post_images_gone('clave', array[i]);
  update post_images set created_at = now() - interval '2 hours' where id = j;
  perform pg_temp.ok((select array_agg(id) = array[j] from post_images_to_delete('clave')), 'una sin aprobar se va a la hora');
  perform pg_temp.ok((select status is null from (select max(status) status from post_image_claim(pg_temp.u(1), i)) x), 'la borrada no vuelve');

  -- Frenos.
  for k in 1..3 loop i := post_image_start(pg_temp.u(3), 'webp'); perform post_image_claim(pg_temp.u(3), i); perform post_image_done(i, 'no', 'nude'); end loop;
  perform pg_temp.ok(pg_temp.fails(format('select post_image_start(%L, %L)', pg_temp.u(3), 'webp'), 'image_paused'), 'tres rechazadas: hasta mañana');
  for k in 1..20 loop i := post_image_start(pg_temp.u(4), 'webp'); end loop;
  perform pg_temp.ok(pg_temp.fails(format('select post_image_start(%L, %L)', pg_temp.u(4), 'webp'), 'image_limit'), 'veinte por día');
  update post_images set created_at = now() - interval '25 hours' where user_id = pg_temp.u(4);
  perform pg_temp.ok(post_image_start(pg_temp.u(4), 'webp') is not null, 'al otro día, de nuevo');

  perform pg_temp.ok((select bool_and(not has_function_privilege(x.w, p.oid, 'execute')) from pg_proc p cross join (values ('anon'), ('authenticated')) x(w) where p.proname like 'post_image%' or p.proname = '_post_images_loose')
    and not has_table_privilege('authenticated', 'post_images', 'select'), 'nada de esto se llama con la clave pública');
  perform pg_temp.ok((select count(*) = 1 from pg_proc where proname = 'post_wall_v2') and not has_function_privilege('anon', 'post_wall_v2(uuid, text, uuid, jsonb, jsonb, text)', 'execute')
    and has_function_privilege('authenticated', 'post_wall_v2(uuid, text, uuid, jsonb, jsonb, text)', 'execute'), 'publicar conserva sus permisos');
end $$;
