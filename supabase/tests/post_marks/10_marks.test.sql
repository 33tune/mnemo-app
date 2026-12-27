-- La de verdad (20261126000000_wall_v2.sql), en lugar de la del stub.
create or replace function public.clean_post_style(s jsonb) returns jsonb
language sql immutable as $$
  select nullif(jsonb_strip_nulls(jsonb_build_object(
    'font', case when s->>'font' ~ '^[A-Za-z0-9 ]{1,40}$' then s->>'font' end,
    'color', case when s->>'color' ~ '^#[0-9a-fA-F]{6}$' then s->>'color' end,
    'bg', case when s->>'bg' ~ '^#[0-9a-fA-F]{6}$' then s->>'bg' end,
    'size', case when s->>'size' in ('12', '15', '18') then (s->>'size')::int end,
    'fx', case when s->>'fx' in ('glow', 'shimmer', 'rainbow', 'bounce', 'wave', 'shake') then s->>'fx' end
  )), '{}'::jsonb);
$$;
create function pg_temp.ok(c boolean, what text) returns void language plpgsql as $$ begin if c is not true then raise exception 'FALLA: %', what; end if; raise notice 'ok  %', what; end $$;
create function pg_temp.u(n int) returns uuid language sql immutable as $$ select ('00000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.me(n int) returns void language sql as $$ select set_config('request.jwt.claim.sub', pg_temp.u(n)::text, true) $$;
create function pg_temp.fails(q text, code text) returns boolean language plpgsql as $$ begin execute q; return false; exception when others then return sqlerrm like '%' || code || '%'; end $$;
insert into auth.users (id, created_at) values (pg_temp.u(1), '2026-12-20'), (pg_temp.u(2), '2026-11-01');
insert into profiles (user_id, handle) select pg_temp.u(n), 'p' || n from generate_series(1, 2) n;
do $$
declare c public.comments; m jsonb := '[{"s":0,"e":4,"b":1,"c":"#F0D791"},{"s":5,"e":8,"c":"#ff00aa","h":"#E8CF86"}]';
begin
  -- 1 = cuenta nueva sin Premium; 2 = cuenta vieja (todo el estilo).
  perform pg_temp.me(1);
  c := post_wall_v2(pg_temp.u(1), 'hola que tal');
  perform pg_temp.ok(c.style is null, 'sin estilo ni marcas: como siempre');
  c := post_wall_v2(pg_temp.u(1), 'hola que tal', p_style => '{"bg":"#e8cf86","font":"Pacifico"}');
  perform pg_temp.ok(c.style = '{"bg":"#e8cf86"}', 'el estilo de siempre no cambia');
  c := post_wall_v2(pg_temp.u(1), 'hola que tal', p_style => jsonb_build_object('m', m));
  perform pg_temp.ok(c.style = '{"m":[{"s":0,"e":4,"b":1,"c":"#f0d791"},{"s":5,"e":8,"h":"#e8cf86"}]}', 'gratis: más grande y los colores de todos; otro color no');
  perform pg_temp.me(2);
  c := post_wall_v2(pg_temp.u(2), 'hola que tal', p_style => jsonb_build_object('fx', 'glow', 'm', m));
  perform pg_temp.ok(c.style = '{"fx":"glow","m":[{"s":0,"e":4,"b":1,"c":"#f0d791"},{"s":5,"e":8,"c":"#ff00aa","h":"#e8cf86"}]}', 'los demás: cualquier color');
  perform pg_temp.ok(bool_and(_clean_post_marks(x, false) is null), 'lo roto no entra: ' || count(*)) from (values
    ('"x"'::jsonb), ('{}'), ('[]'), ('[1,null,"a"]'), ('[{"s":4,"e":2,"b":1}]'), ('[{"s":-1,"e":2,"b":1}]'), ('[{"s":"a","e":2,"b":1}]'), ('[{"s":0,"e":99999,"b":1}]'), ('[{"s":0,"e":2}]'), ('[{"s":0,"e":2,"c":"red;x"}]'), ('[{"s":1.5,"e":2,"b":1}]'), ('[{"s":{},"e":[],"b":1}]')) v(x);
  perform pg_temp.ok(jsonb_array_length(_clean_post_marks((select jsonb_agg(jsonb_build_object('s', n, 'e', n + 1, 'b', 1, 'zzz', repeat('a', 900))) from generate_series(1, 400) n), false)) = 12
    and octet_length(_clean_post_marks((select jsonb_agg(jsonb_build_object('s', n, 'e', n + 1, 'b', 1, 'zzz', repeat('a', 900))) from generate_series(1, 400) n), false)::text) < 500, 'hasta 12, y nada más que lo suyo');
  perform pg_temp.ok(clean_post_style(jsonb_build_object('font', 'Arial', 'm', m)) = '{"font":"Arial"}', 'un estilo guardado no lleva marcas');
  perform pg_temp.ok(not has_function_privilege('anon', '_clean_post_marks(jsonb, boolean)', 'execute') and not has_function_privilege('authenticated', '_clean_post_marks(jsonb, boolean)', 'execute')
    and not has_function_privilege('authenticated', '_post_style_for(uuid, jsonb)', 'execute'), 'las internas no se pueden llamar desde afuera');
end $$;
