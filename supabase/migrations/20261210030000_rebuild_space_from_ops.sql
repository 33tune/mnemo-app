-- 2026-12-10: rearma la sala de quien no tiene fila `canvases` (space) a partir de sus cambios guardados en canvas_ops,
-- igual que reduceOp() del editor (CanvasBoard.tsx). Para las cuentas que el guardia de Premium dejó sin sala
-- (2026-12-09 22:40 → 2026-12-10 01:51 UTC). Solo crea filas que faltan: no toca ninguna sala existente ni borra nada.
create or replace function public._rebuild_space_from_ops(p_uid uuid) returns boolean
language plpgsql security definer set search_path = public as $$
declare
  r record; op jsonb; t text; kind text; arr text; el jsonb;
  st jsonb := jsonb_build_object('cards','[]'::jsonb,'images','[]'::jsonb,'texts','[]'::jsonb,'galleries','[]'::jsonb,
    'profiles','[]'::jsonb,'medias','[]'::jsonb,'guestbooks','[]'::jsonb,'socialCards','[]'::jsonb,'musicCards','[]'::jsonb,
    'linksCards','[]'::jsonb,'statsCards','[]'::jsonb);
  last_at timestamptz; n int := 0;
  keys constant jsonb := '{"card":["cards","card"],"image":["images","image"],"text":["texts","text"],"gallery":["galleries","gallery"],
    "profile":["profiles","profile"],"media":["medias","media"],"guestbook":["guestbooks","guestbook"],"social":["socialCards","social"],
    "music":["musicCards","music"],"links":["linksCards","links"],"stats":["statsCards","stats"]}';
  sets constant jsonb := '{"set_bg":"bgColor","set_wallpaper":"wallpaper","set_wallpaper_blur":"wallpaperBlur",
    "set_wallpaper_brightness":"wallpaperBrightness","set_wallpaper_vignette":"wallpaperVignette","set_space_music":"spaceMusic",
    "set_space_font":"spaceFont","set_space_cursor":"spaceCursor"}';
begin
  if exists (select 1 from canvases where user_id = p_uid and type = 'space') then return false; end if;
  for r in select o.op, o.created_at from canvas_ops o where o.user_id = p_uid and o.canvas_type = 'space'
           order by o.created_at, o.id loop
    op := r.op; t := op->>'type'; last_at := r.created_at; n := n + 1;
    if sets ? t then
      if op ? 'value' and op->'value' <> 'null'::jsonb then st := st || jsonb_build_object(sets->>t, op->'value');
      else st := st - (sets->>t); end if;
      continue;
    end if;
    kind := split_part(t, '_', 2);
    if not keys ? kind then continue; end if;
    arr := keys->kind->>0;
    if t like 'add\_%' then
      el := op->(keys->kind->>1);
      if el is null or (kind in ('guestbook','social','music','links','stats')
          and exists (select 1 from jsonb_array_elements(st->arr) x where x->>'id' = el->>'id')) then continue; end if;
      st := jsonb_set(st, array[arr], (st->arr) || jsonb_build_array(el || jsonb_build_object('elementType', kind)));
    elsif t like 'update\_%' then
      st := jsonb_set(st, array[arr], coalesce((select jsonb_agg(case when x->>'id' = op->>'id' then x || coalesce(op->'patch','{}') else x end order by i)
        from jsonb_array_elements(st->arr) with ordinality q(x, i)), '[]'));
    elsif t like 'delete\_%' then
      st := jsonb_set(st, array[arr], coalesce((select jsonb_agg(x order by i)
        from jsonb_array_elements(st->arr) with ordinality q(x, i) where x->>'id' is distinct from op->>'id'), '[]'));
    end if;
  end loop;
  if n = 0 or jsonb_array_length(st->'profiles') = 0 then return false; end if;
  insert into canvases (user_id, type, data, updated_at) values (p_uid, 'space', st || jsonb_build_object('published', st), last_at);
  return true;
end $$;
revoke all on function public._rebuild_space_from_ops(uuid) from public, anon, authenticated;

-- Las cuentas afectadas.
select count(*) filter (where public._rebuild_space_from_ops(p.user_id)) as rearmadas
from profiles p
where p.created_at >= '2026-12-09 22:40+00' and p.created_at < '2026-12-10 02:00+00'
  and not exists (select 1 from canvases c where c.user_id = p.user_id and c.type = 'space');
