# Quitar Alma (todo, sin dejar rastro)

Alma vive en una rama aparte (`claude/upbeat-euler-gervfz`) y detrás de un interruptor. Hay tres niveles para sacarlo.

## 1. Esconderlo (un segundo, reversible)
Mientras `alma_visible_all` esté apagado, solo lo ven los admins. Para que nadie lo vea:

```sql
update public.app_flags set enabled = false where key = 'alma_visible_all';
```

## 2. No mergear la rama
Si nunca se mergea a `main`, el código no llega a producción. Nada más que hacer en el código.

## 3. Borrar la base (si ya se aplicó la migración)
Pegar en el SQL Editor de Supabase:

```sql
-- funciones de Alma (todas empiezan con alma_, _alma_ o _alma4_)
do $$ declare r record; begin
  for r in select p.oid::regprocedure as f from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and (p.proname like 'alma\_%' or p.proname like '\_alma%')
  loop execute 'drop function if exists ' || r.f || ' cascade'; end loop;
end $$;
drop table if exists public.alma_state cascade;
drop table if exists public.alma_catalog cascade;
delete from public.app_flags where key = 'alma_visible_all';

-- ui_flags como estaba antes de Alma
create or replace function public.ui_flags() returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'admin', coalesce(public.is_admin(), false),
    'salas', coalesce(public.is_admin(), false) or coalesce((select enabled from public.app_flags where key = 'salas_visible_all'), false),
    'widgets', coalesce(public.is_admin(), false) or coalesce((select enabled from public.app_flags where key = 'widgets_visible_all'), false)
  )
$$;
grant execute on function public.ui_flags() to anon, authenticated;
```

Alma no toca ninguna tabla existente (solo lee likes, comentarios, favoritos, note its, reposts, visitas y la fecha de tu card): borrar esto no afecta nada más.

## 4. Si ya estaba mergeado: archivos
Borrar:
- `src/components/alma/`, `src/lib/alma.ts`, `src/lib/almaGame.ts`, `src/lib/almaGame.test.ts`, `src/styles/alma.css`
- `public/alma/`, `src/app/dev/alma/`, `docs/alma/`
- `supabase/migrations/20261211120000_alma.sql`, `supabase/migrations/20261211180000_alma_v2.sql`,
  `supabase/migrations/20261211200000_alma_stats.sql`

Deshacer los enganches chicos (buscar `alma` / `Alma` con grep):
- `src/app/layout.tsx` (import de `alma.css`)
- `src/components/canvas/CanvasBoard.tsx` (`AlmaHost`, `AlmaOrb`, `useAlmaDock`)
- `src/components/os/DeskDock.tsx`, `src/components/os/shellLogic.ts` (+ `shell.test.ts`): ítem Alma del Dock, ⌥A
- `src/components/wall/WallPanel.tsx` (pestaña «Alma» = Fragmentos con `AlmaBack` arriba)
- `src/components/wall/Resources.tsx` (prop `top`, se puede dejar: no hace nada sin Alma)
- `src/components/wall/WallParts.tsx` (`AlmaTitleChip` al lado del @)
- `src/lib/chatRooms.ts` (`UiFlags.alma`)
- `src/lib/i18n/en.ts` (bloque `// Alma v2`)
- `package.json` (`src/lib/almaGame.test.ts` en el script de tests)
- Sección «Alma» de `CLAUDE.md`
