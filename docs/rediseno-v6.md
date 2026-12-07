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

## Fase 2 (2026-12-07, en la rama de prueba)
- **Descubrir**: `DiscoverSwipe.tsx` (deslizar vertical); la pestaña alterna con la grilla de Explorar (`ExplorePanel`
  restyle; `/api/explore` suma `favs` y `createdAt`).
- **Feed**: barra v6, fila de favoritos (con cuántos nuevos y filtro «Ver solo a @x»), fila «¿Qué estás pensando?» con
  botón de diseño, pantalla «Nuevo post» (`Composer formId`, vista previa, `DesignStrip`, adjuntar Mi card / Mi sala /
  Reposteados).
- **Diseños de post**: `POST_DESIGNS` en `Look.tsx` (8: MySpace 2006, Neón, Conversación, Polaroid, Cuaderno, Glitter,
  Terminal, Cromo) = marco (ids `d0`–`d7`) + burbuja. Valores nuevos de caja: fondo `ruled`, bordes `chrome`/`photo`,
  barras `blurbs`/`chat`/`term`. Estudio Pro: Cancelar (deshace) / Usar, pestañas Marco · Burbuja · Blinkies · Mascota.
- **Reproductores**: 12 skins (`PlayerSkins.tsx`): wmp, ipod, cassette + minidisc, aero, status, alien, classic, chrome,
  neon, viz (AnalyserNode si el audio permite CORS), mini.
- **Widgets** (`WidgetsPanel.tsx`, registro `WIDGETS`, sigue solo para admins por `widgets_visible_all`): reproductor,
  mascotas, **Notitas** (dibujos que dejan las visitas; `Notitas.tsx`, `roomNotes.ts`), **Contador** de visitas,
  **Escuchando**. Config en `prefs.widgets` (`cleanWidgets`). Compu: Escuchando arriba de la card, contador abajo,
  notitas a la izquierda. Celular: píldora «Notitas» que abre una hoja.
- **Redes**: `src/lib/networks.ts` (46, simple-icons CC0), `NetworkPicker.tsx` (grilla + pegar link). La red se detecta
  por la URL: no cambia ningún dato guardado.
- **Paywall**: solo estilo; textos, precios y lógica iguales a antes.
- **Migración SIN aplicar (pide OK)**: `supabase/migrations/20261207120000_room_notes.sql` (tabla `room_notes` + RPCs
  `room_notes_list`, `room_note_put`, `room_note_remove`, `room_note_approve`). Sin ella, Notitas muestra «Las notitas todavía no están
  activadas» y nada se rompe.
- No hecho: modos de link «Botón»/«Estado», «Sonar al entrar» (los navegadores bloquean el autoplay), widgets
  arrastrables (van en lugares fijos alrededor de la card); Contador y Escuchando solo en compu.

## Fase 3 (pendiente de OK)
Compu (barra de menú, Dock, ventanas, ⌘K, muro como ventana, avisos desplegables, atajos), pulido claro/oscuro,
rendimiento.
