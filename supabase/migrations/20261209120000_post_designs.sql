-- Diseños de posts para todos (2026-12-09, pedido del usuario: "pueden guardar diseños con lo gratis").
-- Las cuentas gratis guardan hasta 2 diseños con lo gratis (letra, color, globo, tamaño, animación) en
-- profiles.post_style.designs = [{ id, name, style }]. Los diseños Pro siguen en pro_members.prefs.presets.
-- Nada nuevo en tablas: post_style ya existe (jsonb).

-- set_post_style guardaba { last, recent } y pisaba todo lo demás: ahora conserva "designs".
create or replace function public.set_post_style(p_style jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare recent jsonb := '[]'::jsonb; s jsonb := public.clean_post_style(p_style);
begin
  if auth.uid() is null or s is null then return; end if;
  select coalesce(post_style->'recent', '[]'::jsonb) into recent from public.profiles where user_id = auth.uid();
  recent := (select coalesce(jsonb_agg(x), '[]'::jsonb) from (
    select s as x union all
    select e from jsonb_array_elements(coalesce(recent, '[]'::jsonb)) e where e <> s limit 4) z);
  update public.profiles set post_style = coalesce(post_style, '{}'::jsonb) || jsonb_build_object('last', s, 'recent', recent)
  where user_id = auth.uid();
end $$;
revoke all on function public.set_post_style(jsonb) from public, anon;
grant execute on function public.set_post_style(jsonb) to authenticated;

-- Guarda la lista entera de diseños gratis (máx. 2). Cada estilo pasa por clean_post_style; el nombre, hasta 24
-- caracteres y sin < >. Una lista vacía los borra.
create or replace function public.set_post_designs(p jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare out jsonb := '[]'::jsonb; e jsonb; s jsonb; n text; k text; i int := 0;
begin
  if auth.uid() is null then return; end if;
  if p is null or jsonb_typeof(p) <> 'array' then raise exception 'bad_designs'; end if;
  for e in select value from jsonb_array_elements(p) loop
    exit when i >= 2;
    if jsonb_typeof(e) <> 'object' then continue; end if;
    s := public.clean_post_style(e->'style');
    if s is null then continue; end if;
    n := left(btrim(regexp_replace(coalesce(e->>'name', ''), '[<>]', '', 'g')), 24);
    if n = '' then n := 'Diseño ' || (i + 1); end if;
    k := coalesce(nullif(left(regexp_replace(coalesce(e->>'id', ''), '[^A-Za-z0-9_-]', '', 'g'), 40), ''), gen_random_uuid()::text);
    out := out || jsonb_build_array(jsonb_build_object('id', k, 'name', n, 'style', s));
    i := i + 1;
  end loop;
  update public.profiles set post_style = coalesce(post_style, '{}'::jsonb) || jsonb_build_object('designs', out)
  where user_id = auth.uid();
end $$;
revoke all on function public.set_post_designs(jsonb) from public, anon;
grant execute on function public.set_post_designs(jsonb) to authenticated;
