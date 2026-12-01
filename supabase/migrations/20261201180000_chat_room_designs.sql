-- Estilos de sala como las cajas (2026-12-01, pedido del usuario): more options (custom bar / background color, font,
-- bubbles, corners), the person's own blinkies in the room, and a library of saved room styles (chat_prefs.designs,
-- up to 8) next to ready-made templates.

alter table public.chat_prefs add column if not exists designs jsonb not null default '[]'::jsonb;

create or replace function public._chat_clean_blinkies(p jsonb) returns jsonb language sql immutable as $$
  select case
    when jsonb_typeof(p) <> 'array' then null
    when length(p::text) > 6000 then null
    else nullif((select coalesce(jsonb_agg(e), '[]'::jsonb) from (select e from jsonb_array_elements(p) with ordinality t(e, i)
      where jsonb_typeof(e) = 'object' and i <= 4) x), '[]'::jsonb)
  end
$$;

create or replace function public._chat_clean_style(p jsonb) returns jsonb language sql immutable as $$
  select jsonb_strip_nulls(jsonb_build_object(
    'theme', case when p->>'theme' in ('aero', 'aqua', 'rosa', 'noche', 'lima', 'grafito') then p->>'theme' end,
    'accent', case when p->>'accent' ~ '^#[0-9a-fA-F]{6}$' then p->>'accent' end,
    'bar', case when p->>'bar' ~ '^#[0-9a-fA-F]{6}$' then p->>'bar' end,
    'body', case when p->>'body' ~ '^#[0-9a-fA-F]{6}$' then p->>'body' end,
    'frame', case when p->>'frame' in ('vidrio', 'gel', 'fino', 'none') then p->>'frame' end,
    'bg', case when p->>'bg' in ('tema', 'cielo', 'nubes', 'blanco', 'noche', 'cuadros', 'puntos', 'rayas', 'color') then p->>'bg' end,
    'font', case when p->>'font' in ('sistema', 'tahoma', 'redonda', 'mono', 'serif') then p->>'font' end,
    'round', case when p->>'round' in ('rectas', 'suaves', 'redondas') then p->>'round' end,
    'bubbles', case when jsonb_typeof(p->'bubbles') = 'boolean' then p->'bubbles' end,
    'blinkies', public._chat_clean_blinkies(p->'blinkies')
  ))
$$;

-- A saved style = a clean style + id + name.
create or replace function public._chat_clean_designs(p jsonb) returns jsonb language sql immutable as $$
  select case when jsonb_typeof(p) <> 'array' then '[]'::jsonb else coalesce((select jsonb_agg(
      public._chat_clean_style(e) || jsonb_build_object('id', left(coalesce(e->>'id', md5(random()::text)), 40), 'name', coalesce(nullif(left(btrim(coalesce(e->>'name', '')), 30), ''), 'Mi estilo')))
    from jsonb_array_elements(p) with ordinality t(e, i) where jsonb_typeof(e) = 'object' and i <= 8), '[]'::jsonb) end
$$;

create or replace function public.chat_my_prefs() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce((select jsonb_build_object('style', style, 'rules', rules, 'designs', designs) from public.chat_prefs where user_id = auth.uid()),
    '{"style": {}, "rules": null, "designs": []}'::jsonb)
$$;

create or replace function public.chat_save_designs(p_designs jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); d jsonb := public._chat_clean_designs(p_designs);
begin
  if me is null then raise exception 'not_signed_in'; end if;
  if length(d::text) > 60000 then raise exception 'too_big'; end if;
  insert into public.chat_prefs (user_id, designs) values (me, d)
  on conflict (user_id) do update set designs = excluded.designs, updated_at = now();
  return d;
end $$;

revoke all on function public._chat_clean_blinkies(jsonb), public._chat_clean_designs(jsonb) from public, anon;
revoke all on function public.chat_save_designs(jsonb) from public, anon;
grant execute on function public.chat_save_designs(jsonb) to authenticated;
