# Pocket OS — Fase 1: investigación, diseño y prototipo (2026-12-14)

Estado: **propuesta para revisar. No hay nada implementado en producción.** No se tocó la base, ni componentes,
ni configuración. Lo único nuevo es una ruta de prototipo aislada (`/dev/pocket`, 404 en producción) con datos ficticios.

- Prototipo navegable: https://claude.ai/artifact/KsdkchvwgP8VRXTtExg449 (y en local / Preview: `/dev/pocket`).
- Código del prototipo: `src/app/dev/pocket/` (`page.tsx`, `PocketProto.tsx`, `pocket.css`, `data.ts`).
- Atajos del prototipo (solo en `/dev/pocket`): `?s=front|home|wall|friends|friendsEdit|friendsAdd|mp3|frags|settings`,
  `&skin=ipod|stick|cassette|disc`, `&look=aero|lumia|pixel`, `&visit=1`, `?social=1`.

---

## A. Diseño

### Idea
El dorso deja de ser «un panel con pestañas» y pasa a ser **el celular de la persona**: el mismo rectángulo de
380 × 600 (`WALL_W × WALL_H`), el mismo giro de 230 ms, pero adentro hay un sistema operativo propio de myLand.
Toma de BlackBerry la fila de íconos de gel con etiqueta y la «perla» central; de Windows Phone, los mosaicos vivos
(que muestran contenido real y se dan vuelta solos). Nada se copia: íconos SVG propios (los de `SHELL_ICON`), colores
y tipografía de myLand (Geist, gel blanco, rojo `#D9201F` para badges).

### Pantallas
1. **Frente → giro**: el botón del muro de la card sigue igual; al girar aparece el Inicio (no el muro directo).
2. **Inicio**: barra de estado (myLand · hora · señal · batería), @ y fecha, **mosaico Muro** grande (posts recientes
   con su propio scroll), fila con **mosaico MP3** (tema, play, ecualizador) y **mosaico Amigos** (las 9 caras ↔
   «9 mejores amigos», gira cada 8 s), y la fila de apps: Muro, Amigos, MP3, Fragmentos, Personalizar (solo dueña).
   Abajo: Atrás · perla Inicio · Volver al frente.
3. **Widget del muro**: scroll vertical propio (`overscroll-behavior: contain`, `touch-action: pan-y`, la rueda no
   llega a la sala). Tocar un post o «Ver todo» abre la app Muro. Verificado: la página no se mueve al scrollear.
4. **App Muro**: el muro de hoy completo (fijado, globos con su estilo, likes, respuestas, reposts, escribir).
5. **Mejores amigos**: grilla 3 × 3 tipo «favoritos» de un celular viejo; tocar abre el perfil. Dueña: «Editar»
   (los íconos tiemblan, X roja para quitar, casillero «Agregar») y «Agregar» con buscador + «De tus favoritos».
   Con menos de 9 se ven casilleros vacíos para la dueña; la visita solo ve los que hay.
6. **MP3**: el reproductor grande vive acá. Estilos: **iPod** (rueda), **MP3 stick** (LCD celeste con marquesina),
   **Walkman** (cassette con carretes) y **Discman** (CD girando). Lista de temas abajo. El reproductor compacto de
   la sala queda como está.
7. **Personalizar**: vista previa en vivo del inicio + pestañas Fondo · Mosaicos · Íconos · Interfaz y 3 presets
   (Aero claro, Lumia plano, Pixel).
8. **Avisos en Social**: la campanita de Social abre Avisos ahí mismo (chips Todo / Muro y respuestas / Likes /
   Favoritos, «Marcar como vistos»), con el badge en la campana y en el dock. Sale del dorso.

### Decisiones
- **El Inicio es lo primero al girar** (no el muro): el muro sigue a un toque, y el mosaico ya muestra 5–6 posts.
- **Fragmentos queda como app** (no estaba en el pedido, pero hoy es una pestaña del dorso: no se pierde nada).
- **La visita ve lo mismo sin Personalizar ni edición**; los mosaicos funcionan igual.
- **Movimiento**: solo los mosaicos «vivos» (se pueden apagar) y el aparato que suena; con
  `prefers-reduced-motion` todo queda quieto. Nada anima si el dorso no está abierto.
- **Accesibilidad**: botones reales con `aria-label`, radiogrupos para estilos, foco visible, objetivos ≥ 44 px en la
  barra de navegación; textos sobre el fondo con sombra o con mosaico detrás para el contraste.

### Global vs. por app
| Ajuste | Alcance | Motivo |
|---|---|---|
| Fondo de pantalla (el del muro / la card / propio) | Global | Es «el celular» |
| Acento, tema claro/oscuro, redondez, fuente | Global | Coherencia entre apps |
| Estilo de mosaicos (sólido / vidrio / contorno), paleta (multicolor / acento / mono), mosaicos vivos | Global | Un solo lenguaje en el Inicio |
| Estilo de íconos (gel / plano / pixel) | Global | Igual en Inicio, barras de app y avatares de amigos |
| Estilo de globo de cada post | Por post (ya existe) | No cambia |
| Estilo del reproductor (iPod/stick/Walkman/Discman), color | App MP3 | Ya es `proPlayer.skin` |
| Orden de los 9 amigos | App Amigos | Datos de la app |

---

## B. Arquitectura

### Qué se reutiliza (sin duplicar)
| Hoy | En Pocket OS |
|---|---|
| `useWall(owner, open)` + canal `wall-<owner>` | **Una sola instancia** en el shell del dorso; el mosaico lee los primeros N y la app Muro la lista completa. |
| Render de posts de `WallPanel` (globos, likes, respuestas, escribir) | App Muro = ese mismo bloque, extraído a un componente (`WallFeed`) sin cambiar su lógica. |
| Fragmentos de `WallPanel` | App Fragmentos = el mismo bloque. |
| `useActivity` / `useUnreadActivity` / `markActivitySeen` | Vista Avisos de Social (compu y celular). |
| `resolveWallLook(card)` / `wallBackEffects` | Fondo de pantalla del celular (= «Fondo del muro»). |
| `RetroPlayer.tsx` (audio, 3 temas, `PAUSE_ROOM_MUSIC`) | Se separa el audio en un hook `useRetroAudio`; el compacto de la sala y la app MP3 usan el mismo. Los aparatos son vistas. |
| `card.proPlayer` + `uploadSong` + panel de Widgets | Mismos datos; la gestión de temas se abre también desde la app MP3 (dueña). |
| `wallAuthors()` (caché 3 min) | Nombre y foto de los 9 amigos. |
| `SHELL_ICON`, tokens `--ml-*`, `src/ui/os` | Íconos y controles de Pocket OS. |

### Componentes nuevos
- `PocketShell` (marco, barra de estado, navegación, pila de pantallas), `PocketHome`, `Tile` + `WallTile` /
  `Mp3Tile` / `FriendsTile` (livianos: leen datos ya cargados, nunca montan una app), `FriendsApp`, `Mp3App`
  (+ vistas `IpodView`, `StickView`, `WalkmanView`, `DiscmanView`), `PocketSettings`, `pocketLook.ts`
  (función pura: look → variables CSS), `pocket.css`.
- `SocialNotices` (vista Avisos en `DeskSocial` / `PhoneSocial`).

### Navegación
Estado local del dorso: `screen` + historial corto (Atrás). Al cerrar el dorso vuelve a Inicio. Sin rutas nuevas;
`?muro=1` sigue abriendo el dorso; un parámetro opcional `?app=muro|amigos|mp3` abre directo una app.
Avisos: `openNotices` y `?tab=news` pasan a abrir Social › Avisos; el ítem «avisos» del menú del shell apunta ahí.

### Datos compartidos widget ↔ app
`PocketShell` llama `useWall` **una vez** y pasa `{ posts, loadMore, ... }` por props (o un contexto chico). El mosaico
muestra `posts.slice(0, 6)`; la app usa todo y pide más con el mismo `loadMore`. Entrar o salir de una app no
desmonta los datos (solo cambia la vista), así que no hay refetch.

---

## C. Rendimiento y escalabilidad

| Tema | Hoy | Con Pocket OS |
|---|---|---|
| Al girar la card | 1 página del muro (20) + Realtime | **Igual**: 1 página + Realtime. El Inicio no agrega consultas. |
| Mosaico Muro | — | 0 consultas (usa la misma página). |
| Mosaico MP3 | — | 0 consultas (datos en la card). Audio: solo al tocar play (como hoy). |
| Mosaico / app Amigos | — | 1 llamada a `wallAuthors` (9 ids, en lote, caché 3 min), **solo si el mosaico está visible**. |
| Entrar/salir de apps | — | 0 (estado en memoria). |
| Volver a girar en la misma visita | recarga | Se puede mantener la página en memoria 2–3 min (como `wallAuthors`): 0 consultas. |
| Avisos | se cargan al abrir la pestaña del dorso | se cargan al abrir Social › Avisos (misma consulta, mismo sondeo de 5 min). |

### Base de datos
- **Ninguna tabla nueva.** Todo va en el JSON de la card (`canvases.data`, como `commentsBox` y `proPlayer`):
  - `card.pocket = { wp, tile, pal, icon, acc, theme, live, r, font }` (~150 bytes).
  - `card.bestFriends = ["<user_id>", …]` (máx. 9).
- Se guarda con el autoguardado que ya existe (~2,5 s, una escritura al terminar de tocar) y se publica con la sala.
  Personalizar no escribe en cada clic. La visita no escribe nada.
- Riesgo: si una persona agregada se borra o se banea, `wallAuthors` no la devuelve → se oculta sola, sin limpieza.

### Frontend
- Apps con `next/dynamic` (MP3 con sus aparatos, Personalizar, Amigos): el dorso inicial solo carga Inicio.
- Mosaicos memoizados; el scroll del widget es CSS (sin JS por evento, sin estado en scroll).
- Animaciones solo con `transform`/`opacity`; pausadas con el dorso cerrado, con `.pk-live` apagado o con
  `prefers-reduced-motion`; en celular, «lite» como hoy (sin vidrio con blur si el equipo es lento).
- Riesgos: el blur del estilo «vidrio» en celulares viejos (se baja a color sólido en lite); el `rotateX` del mosaico
  de amigos en Safari viejo (iOS 14 por `browserslist`; fallback: fundido).

### Control de costos
Sin endpoints nuevos ni funciones de Vercel nuevas, sin tablas, sin crons, sin Realtime extra. El único pedido nuevo
(amigos) va directo a Supabase, en lote y con caché.

---

## D. Implementación futura (después de tu OK)

### Orden propuesto
1. **Extraer sin cambiar comportamiento**: `WallFeed` y `Fragments` de `WallPanel.tsx`; `useRetroAudio` de
   `RetroPlayer.tsx`. Tests y build iguales. (Paso seguro, sin cambios visibles.)
2. **`PocketShell` + Inicio + app Muro + Fragmentos** detrás de un interruptor (`ui_flags` o `localStorage` para
   probar con @nico). El dorso viejo queda como respaldo.
3. **Avisos a Social** (`DeskSocial`, `PhoneSocial`, `openNotices`, `?tab=news`, menú del shell) y quitar la pestaña
   del dorso en el mismo paso, para no tener dos accesos.
4. **App MP3**: el reproductor grande pasa a la app; sumar los estilos stick y Discman; el compacto sigue en la sala.
   Gating Pro igual que hoy (sin Pro: la app muestra el candado de Widgets).
5. **Mejores amigos**: `card.bestFriends`, editor, mosaico.
6. **Personalizar**: `card.pocket` + reorganizar `ProfileWallMenu.tsx` (compu) en las mismas secciones.
7. QA en iPhone real, prender para todos.

### Archivos que se tocarían
`src/components/canvas/WallPanel.tsx`, `src/hooks/useWall.ts` (solo si hace falta exponer `loadMore`),
`src/components/pro/RetroPlayer.tsx`, `src/components/canvas/ProfileWallMenu.tsx`, `src/components/canvas/CanvasBoard.tsx`
(`openNotices`, `?tab=news`, menú «avisos»), `src/components/os/DeskSocial.tsx`, `src/components/os/PhoneSocial.tsx`,
`src/types/index.ts` (`pocket`, `bestFriends`), `src/lib/i18n/en.ts` (textos nuevos), nuevos en
`src/components/pocket/`.

### Backend
Nada obligatorio. Opcional: que `wallAuthors` acepte ids sin verificar (ya lo hace). Si algún día se quiere avisar
«te agregó a mejores amigos», sería un aviso nuevo en `my_activity` (eso sí toca la base; queda para después).

### Riesgos de compatibilidad
- Cards sin `pocket`: look por defecto = el fondo del muro actual → nadie ve un cambio feo al prender.
- Los estilos de muro ya guardados (`commentsBox`) se siguen respetando en la app Muro.
- Accesos viejos a Avisos (links con `?tab=news`, notificaciones) se redirigen a Social › Avisos.
- El reproductor grande en la sala desaparece para quien lo tenía grande: se ofrece la versión compacta en la sala y
  el grande en el dorso (avisarlo en el anuncio de novedades).
