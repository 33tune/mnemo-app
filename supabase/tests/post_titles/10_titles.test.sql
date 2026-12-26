create function pg_temp.ok(c boolean, what text) returns void language plpgsql as $$ begin if c is not true then raise exception 'FALLA: %', what; end if; raise notice 'ok  %', what; end $$;
create function pg_temp.u(n int) returns uuid language sql immutable as $$ select ('00000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.me(n int) returns void language sql as $$ select set_config('request.jwt.claim.sub', pg_temp.u(n)::text, true) $$;
create function pg_temp.fails(q text, code text) returns boolean language plpgsql as $$ begin execute q; return false; exception when others then return sqlerrm like '%' || code || '%'; end $$;
insert into auth.users (id, created_at) select pg_temp.u(n), '2026-12-20'::timestamptz from generate_series(1, 4) n;
insert into profiles (user_id, handle) select pg_temp.u(n), 'p' || n from generate_series(1, 4) n;
insert into verified_users select pg_temp.u(n) from generate_series(1, 4) n;
do $$
declare c public.comments; d public.comments; long text := rpad('Palabra ', 3000, 'larga y tendida ');
begin
  perform pg_temp.me(1);
  -- La versión publicada de la app no manda p_title.
  c := post_wall_v2(p_owner => pg_temp.u(1), p_body => 'hola', p_parent => null, p_style => null, p_attach => null);
  perform pg_temp.ok(c.title is null and c.body = 'hola', 'sin título: como siempre');
  perform pg_temp.ok(body_short(c) = 'hola' and read_min(c) is null, 'sin título: el texto va entero');
  perform pg_temp.ok(pg_temp.fails(format('select post_wall_v2(%L, %L)', pg_temp.u(1), repeat('a', 281)), 'bad_length'), 'sin título: sigue el límite de 280');
  c := post_wall_v2(p_owner => pg_temp.u(1), p_body => long, p_title => E'  Mi   primer\npost  ');
  perform pg_temp.ok(c.title = 'Mi primer post', 'el título queda en una línea y sin espacios de más');
  perform pg_temp.ok(char_length(body_short(c)) = 240 and read_min(c) = 3, 'las listas reciben 240 letras y los minutos');
  perform pg_temp.ok(pg_temp.fails(format('select post_wall_v2(%L, %L, p_title => %L)', pg_temp.u(1), repeat('a', 3001), 'x'), 'bad_length'), 'hasta 3.000 letras');
  perform pg_temp.ok(pg_temp.fails(format('select post_wall_v2(%L, %L, p_title => %L)', pg_temp.u(1), 'a', repeat('x', 91)), 'bad_title'), 'título de hasta 90');
  perform pg_temp.ok(pg_temp.fails(format('select post_wall_v2(%L, %L, p_title => %L)', pg_temp.u(1), '', 'x'), 'bad_length'), 'un título solo, sin texto ni imagen, no');
  perform pg_temp.ok(pg_temp.fails(format('select post_wall_v2(%L, %L, p_title => %L)', pg_temp.u(2), 'a', 'x'), 'bad_title'), 'en un muro ajeno no hay título');
  perform pg_temp.ok(pg_temp.fails(format('select post_wall_v2(%L, %L, %L, p_title => %L)', pg_temp.u(1), 'a', c.id, 'x'), 'bad_title'), 'una respuesta no lleva título');
  perform pg_temp.ok(pg_temp.fails(format('insert into comments (profile_user_id, author_user_id, body, title) values (%L, %L, %L, %L)', pg_temp.u(2), pg_temp.u(1), 'a', 'x'), 'comments_title_ok'), 'la tabla también lo controla');
  d := post_wall_v2(pg_temp.u(1), 'a', p_title => '   ');
  perform pg_temp.ok(d.title is null, 'un título vacío no cuenta');
  d := post_wall_v2(pg_temp.u(1), 'adentro', p_attach => jsonb_build_object('o', pg_temp.u(1), 'k', 'im:1', 's', 'x'), p_title => '');
  perform pg_temp.ok(d.title = '' and read_min(d) = 1 and body_short(d) = 'adentro', 'portada de solo imagen');
  d := post_wall_v2(pg_temp.u(1), '', p_attach => jsonb_build_object('o', pg_temp.u(1), 'k', 'im:1', 's', 'x'), p_title => 'Foto');
  perform pg_temp.ok(d.title = 'Foto' and read_min(d) is null, 'título e imagen, sin texto');

  perform pg_temp.me(2);
  insert into reposts (user_id, post_id, owner_id) values (pg_temp.u(2), c.id, pg_temp.u(1));
  perform pg_temp.ok((select title = 'Mi primer post' and char_length(body) = 240 and read_min = 3 from post_reposts_of(pg_temp.u(2))), 'un repost trae título y adelanto');
  insert into comment_likes values (c.id, pg_temp.u(2));
  perform report_post(c.id);
  perform pg_temp.ok((select body like E'Mi primer post\nPalabra%' from comment_reports), 'el reporte guarda título y texto');
  perform pg_temp.me(1);
  perform pg_temp.ok((select bool_and(body = 'Mi primer post') and count(*) = 2 from my_activity() where kind in ('like', 'repost')), 'los avisos muestran el título');
  perform pg_temp.ok((select count(*) = 1 from admin_wall_v2('primer post')), 'el admin lo encuentra por el título');
  perform pg_temp.ok(not has_function_privilege('anon', 'post_wall_v2(uuid, text, uuid, jsonb, jsonb, text)', 'execute') and has_function_privilege('authenticated', 'post_wall_v2(uuid, text, uuid, jsonb, jsonb, text)', 'execute')
    and has_function_privilege('anon', 'body_short(comments)', 'execute'), 'permisos iguales a los de hoy');
  perform pg_temp.ok((select count(*) = 1 from pg_proc where proname = 'post_wall_v2'), 'una sola post_wall_v2 (la API no duda)');
end $$;
