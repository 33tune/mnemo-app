# Rediseño myLand v6 (handoff `design_handoff_myland_v6`)

Se hace en 3 fases en la rama `claude/busy-clarke-9gfynw` (deploy de prueba de Vercel). A `main` solo con OK.

## Fase 1 (2026-12-07): celular — navegación, editor y muro
- **Base**: `src/styles/v6.css` (tokens claro/oscuro, gel azul, barra, atrás, SÍ/NO, segmentado, listas agrupadas,
  hoja inferior, Dock), `src/components/v6/ui.tsx` (componentes), `src/components/v6/icons.tsx` (íconos SVG).
  Tema: `data-gf-theme` siempre puesto (oscuro por defecto), con "Auto" (`useThemePref`, `src/lib/gfThemeBoot.ts`).
- **Dock** (`src/components/nav/Dock.tsx`): Inicio · Descubrir · Editar · Feed · Tú. Reemplaza `PhoneTabs`.
  En el perfil público en celular, quien tiene sesión ve su Dock (links a `/dashboard?tab=…`); el AvatarDock ya no
  sale en celulares.
- **Inicio** (`nav/Home.tsx`): campana de Avisos arriba a la derecha, «Copiar link» y «Compartir» sobre el Dock.
- **Tú** (`nav/YouScreen.tsx`): reemplaza el menú «Más». Favoritos como lista propia.
- **Avisos** (`wall/Notices.tsx`): pantalla propia y pestaña del muro (filtros, Hoy / Esta semana / Antes, me gusta
  agrupados, puntos de nuevos, Agregar favorito).
- **Editor del celular**: barra (`PhoneEditorBar`: Inicio · @usuario + estado · Deshacer/Rehacer · Ver) y Estudio
  en 5 categorías (`PhoneStudio`: Card · Texto · Foto · Efectos · Agregar) + selector Card · Muro.
- **Muro 7a/7b**: giro único (640 ms, resorte), a pantalla completa en celular, encabezado «@x · su muro» + «Card»,
  pestañas con texto en el color de acento, escribir arriba, fijado destacado, «dueño», menú ⋯ como hoja, hilo como
  vista propia con respuestas rápidas. Botón de girar: nombre accesible, resorte y globito «su muro · N» (1.ª visita).

### Dónde quedó cada opción del «Más» viejo
| Antes (Más) | Ahora |
|---|---|
| Explorar | Dock › Descubrir |
| Fondo de la sala | Editar › Card › Sala |
| Ver mi perfil | Barra del editor › Ver / Tú › Ver card |
| Tu celular (muro, avisos) | Tú › Mi muro / Avisos, campana de Inicio |
| Compartir como historia | Tú › Compartir, Inicio › Compartir |
| Modo claro/oscuro | Tú › Tema (Claro / Oscuro / Auto) |
| Idioma | Tú › Idioma |
| Salir | Tú › Cerrar sesión |

### Dónde quedó cada herramienta del Estudio viejo
| Antes | Ahora |
|---|---|
| Fondo, Borde, Tamaño, Acomodar | Card › chips |
| Texto | Texto (los 6 textos como chips) |
| Foto | Foto |
| Efectos, Animar | Efectos › Brillos / Movimiento (+ Texto) |
| Stickers, Redes, Botones | Agregar › chips (+ Widgets si está prendido) |
| Todo | «Todos los ajustes» en cada categoría |

## Fase 2 (pendiente de OK)
Descubrir (deslizar vertical) y grilla de Explorar, Feed, Estudio Pro y diseños de post, Widgets (Notitas, Contador,
Escuchando), reproductores, redes (46 íconos), paywall (solo estilo), migraciones juntas para OK.

## Fase 3 (pendiente de OK)
Compu (barra de menú, Dock, ventanas, ⌘K, muro como ventana, avisos desplegables, atajos), pulido claro/oscuro,
rendimiento.
