-- 2026-12-10, arreglo urgente: el guardia de Premium rompía la creación de la sala de toda cuenta nueva del corte.
-- La sala se crea vacía (data = {}): data->'published' es NULL, jsonb_typeof(NULL) <> 'object' da NULL (no true), el
-- guardia seguía y jsonb_set(data, '{published}', NULL) dejaba data en NULL → el insert fallaba (data not null).
create or replace function public._canvas_premium_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare lim jsonb; trimmed jsonb;
begin
  if new.type <> 'space' or new.data is null or coalesce(jsonb_typeof(new.data->'published'), '') <> 'object' then return new; end if;
  if tg_op = 'UPDATE' and old.data->'published' is not distinct from new.data->'published' then return new; end if;
  if not exists (select 1 from auth.users u where u.id = new.user_id and u.created_at >= public._premium_from()) then
    return new;
  end if;
  lim := public._room_limits(new.user_id);
  if lim is null then return new; end if;
  trimmed := public._trim_room_to(new.data->'published', lim);
  if trimmed is not null then new.data := jsonb_set(new.data, '{published}', trimmed); end if;
  return new;
end $$;
