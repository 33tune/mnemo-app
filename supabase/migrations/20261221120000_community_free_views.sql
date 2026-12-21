-- 2026-12-21 (pedido del usuario): dos reglas al publicar, para las cuentas del corte Premium (_premium_from()) sin
-- Premium ni Pro. Las cuentas viejas y las que pagan no cambian.
--  1) Contador de visitas = Premium: lo publicado sale con `showViews` apagado. Solo cuando la persona vuelve a
--     publicar (el guardia actúa cuando lo publicado cambia); nadie de antes del corte lo pierde.
--  2) Galería comunitaria (PREPARADA, APAGADA): 0 subidas propias, como hoy; con `_community_on()` = true, además
--     1 sticker y 1 imagen de sala de canvas-assets/community/ (la MISMA URL, sin copiar el archivo). Solo el servidor
--     escribe en community/: las políticas de Storage dejan escribir a cada cuenta solo en su carpeta.
-- El editor hace lo mismo antes (src/lib/premiumCore.ts › COMMUNITY_GALLERY_ON, isCommunityAsset, communityRoom):
-- prender la galería = las dos cosas a la vez.

create or replace function public._community_on() returns boolean
language sql immutable as $$ select false $$;

-- La carpeta de la galería, con el dominio del proyecto (igual que COMMUNITY_DIR en premiumCore.ts).
create or replace function public._is_community(src text) returns boolean
language sql immutable as $$
  select coalesce(
    left(src, length('https://xfefrruwyrhkiijrhxtp.supabase.co/storage/v1/object/public/canvas-assets/community/'))
      = 'https://xfefrruwyrhkiijrhxtp.supabase.co/storage/v1/object/public/canvas-assets/community/'
    and substr(src, length('https://xfefrruwyrhkiijrhxtp.supabase.co/storage/v1/object/public/canvas-assets/community/') + 1)
      ~ '^[A-Za-z0-9_-][A-Za-z0-9._-]*(/[A-Za-z0-9_-][A-Za-z0-9._-]*)*$'
    and position('/./' in src) = 0 and position('/../' in src) = 0 and right(src, 3) <> '/..' and right(src, 2) <> '/.',
  false)
$$;

-- Los primeros n propios y, aparte, los primeros c de la galería (c = 0: todo cuenta como propio, como _first_n).
create or replace function public._first_n_community(arr jsonb, n int, c int) returns jsonb
language sql immutable as $$
  select case when jsonb_typeof(arr) <> 'array' then arr
    when coalesce(c, 0) <= 0 then public._first_n(arr, n)
    else coalesce((
      select jsonb_agg(t.e order by t.i)
      from (
        select e, i, g, row_number() over (partition by g order by i) as k
        from (select e, i, (jsonb_typeof(e) = 'object' and public._is_community(e->>'src')) as g
              from jsonb_array_elements(arr) with ordinality x(e, i)) y
      ) t
      where (t.g and t.k <= c) or (not t.g and t.k <= n)), '[]'::jsonb)
  end
$$;

-- Igual que antes + 'views' (contador) y 'community' (cuántos de la galería entran).
create or replace function public._room_limits(p_uid uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select case
    when public.pro_tier(p_uid) is not null then null
    when u.created_at < '2026-11-30T17:00:00Z' then jsonb_build_object('images', 10, 'stickers', 10, 'music', true, 'fx', true, 'views', true)
    when u.created_at < public._premium_from() or public.premium_of(p_uid)
      then jsonb_build_object('images', 3, 'stickers', 3, 'music', false, 'fx', true, 'views', true)
    else jsonb_build_object('images', 0, 'stickers', 0, 'music', false, 'fx', false, 'views', false,
      'community', jsonb_build_object('images', case when public._community_on() then 1 else 0 end,
                                      'stickers', case when public._community_on() then 1 else 0 end))
  end
  from auth.users u where u.id = p_uid
$$;

-- Igual que antes, con la galería aparte y `showViews` apagado si lim->'views' es false (sin la clave: no se toca).
create or replace function public._trim_room_to(d jsonb, lim jsonb) returns jsonb
language sql immutable as $$
  select case when d is null or jsonb_typeof(d) <> 'object' or lim is null then d else (
    with a as (
      select case when jsonb_typeof(d->'images') = 'array'
        then jsonb_set(d, '{images}', public._first_n_community(d->'images', (lim->>'images')::int,
          coalesce((lim->'community'->>'images')::int, 0))) else d end as d),
    b as (
      select case when jsonb_typeof(a.d->'profiles') = 'array' then jsonb_set(a.d, '{profiles}', (
        select coalesce(jsonb_agg(
          (case when (lim->>'fx')::boolean then x.p else public._strip_card_fx(x.p) end
           || case when jsonb_typeof(x.p->'stickers') = 'array'
                then jsonb_build_object('stickers', public._first_n_community(x.p->'stickers', (lim->>'stickers')::int,
                  coalesce((lim->'community'->>'stickers')::int, 0)))
                else '{}'::jsonb end)
          - case when lim->>'views' = 'false' then 'showViews' else '' end
          order by x.i), '[]'::jsonb)
        from jsonb_array_elements(a.d->'profiles') with ordinality x(p, i)
        where jsonb_typeof(x.p) = 'object'))
      else a.d end as d from a)
    select case when (lim->>'music')::boolean then b.d else b.d - 'spaceMusic' end from b
  ) end
$$;
