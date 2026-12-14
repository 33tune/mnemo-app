-- 2026-12-14 · Pocket OS: lo pago se valida en la base, no solo en la interfaz.
--
-- Qué hace: cada vez que una sala publica (`canvases.data.published` cambia, tipo 'space'), en cada card publicada:
--  · Sin Premium (premium_of: Premium, Pro o Fundador): saca de `pocket` el tema (t) y la personalización de íconos
--    (ic, ip). El fondo de pantalla (wp, dim) y lo demás quedan: son gratis.
--  · Sin Pro / Fundador (pro_tier): el reproductor queda apagado en lo publicado (proPlayer.on = false). Las canciones,
--    el aparato y sus opciones se conservan (no se borra nada; si paga, el próximo guardado lo prende).
--
-- Qué NO hace:
--  · No toca el borrador (`data` fuera de `published`, solo lo lee su dueña por RLS): nadie pierde lo que tenía; si una
--    cuenta Pro deja de pagar y vuelve, su tema y su reproductor siguen ahí.
--  · No reescribe salas ya publicadas: actúa solo cuando lo publicado cambia (como canvases_premium_guard).
--  · No reemplaza a canvases_premium_guard (que recorta stickers/imágenes de las cuentas del corte); son independientes.
--
-- Lo mismo en el cliente: src/lib/pocket.ts (POCKET_PREMIUM_KEYS, playerAllowed). Mantener los dos iguales.

create or replace function public._pocket_clean_card(p jsonb, p_premium boolean, p_pro boolean) returns jsonb
language plpgsql immutable set search_path = public as $$
declare q jsonb := p;
begin
  if jsonb_typeof(q) <> 'object' then return q; end if;
  if not p_premium and jsonb_typeof(q->'pocket') = 'object' and (q->'pocket') ?| array['t', 'ic', 'ip'] then
    q := jsonb_set(q, '{pocket}', (q->'pocket') - 't' - 'ic' - 'ip');
  end if;
  if not p_pro and jsonb_typeof(q->'proPlayer') = 'object' and coalesce(q->'proPlayer'->'on', 'false'::jsonb) <> 'false'::jsonb then
    q := jsonb_set(q, '{proPlayer,on}', 'false'::jsonb);
  end if;
  return q;
end $$;

-- Lo publicado entero: devuelve NULL si no hay nada que cambiar (para no reescribir `data` en vano).
create or replace function public._pocket_clean_published(pub jsonb, p_premium boolean, p_pro boolean) returns jsonb
language plpgsql immutable set search_path = public as $$
declare cleaned jsonb;
begin
  if jsonb_typeof(pub) <> 'object' or jsonb_typeof(pub->'profiles') <> 'array' then return null; end if;
  select coalesce(jsonb_agg(public._pocket_clean_card(x.p, p_premium, p_pro) order by x.i), '[]'::jsonb)
    into cleaned from jsonb_array_elements(pub->'profiles') with ordinality x(p, i);
  if cleaned = pub->'profiles' then return null; end if;
  return jsonb_set(pub, '{profiles}', cleaned);
end $$;

create or replace function public._canvas_pocket_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare pub jsonb; cleaned jsonb; prem boolean; pro boolean;
begin
  if new.type <> 'space' or new.data is null then return new; end if;
  pub := new.data->'published';
  if coalesce(jsonb_typeof(pub), '') <> 'object' or coalesce(jsonb_typeof(pub->'profiles'), '') <> 'array' then return new; end if;
  if tg_op = 'UPDATE' and old.data->'published' is not distinct from pub then return new; end if;
  -- Nada pago en lo publicado: no hace falta mirar el plan (lo común; evita las dos consultas).
  if not exists (
    select 1 from jsonb_array_elements(pub->'profiles') e(p)
    where (jsonb_typeof(e.p->'pocket') = 'object' and (e.p->'pocket') ?| array['t', 'ic', 'ip'])
       or (jsonb_typeof(e.p->'proPlayer') = 'object' and coalesce(e.p->'proPlayer'->'on', 'false'::jsonb) <> 'false'::jsonb)
  ) then return new; end if;
  pro := public.pro_tier(new.user_id) is not null;
  prem := pro or public.premium_of(new.user_id);
  if prem and pro then return new; end if;
  cleaned := public._pocket_clean_published(pub, prem, pro);
  if cleaned is not null then new.data := jsonb_set(new.data, '{published}', cleaned); end if;
  return new;
end $$;

revoke all on function public._canvas_pocket_guard() from public, anon, authenticated;
revoke all on function public._pocket_clean_published(jsonb, boolean, boolean) from public, anon, authenticated;
revoke all on function public._pocket_clean_card(jsonb, boolean, boolean) from public, anon, authenticated;

drop trigger if exists canvases_pocket_guard on public.canvases;
create trigger canvases_pocket_guard before insert or update of data on public.canvases
  for each row execute function public._canvas_pocket_guard();
