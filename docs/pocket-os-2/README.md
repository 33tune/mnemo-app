# Handoff: Pocket OS 2 — rediseño del dorso de la card

Repo destino: `33tune/mnemo-app` (Next.js App Router + Supabase). Base: código actual del dorso en
`src/components/pocket/` (`PocketOS.tsx`, `PocketSettings.tsx`, `PocketMp3.tsx`, `pocketUi.tsx`), `src/lib/pocket.ts`,
`src/styles/pocket.css` y el giro/marco de `src/components/wall/WallPanel.tsx`. Banco de prueba: `/dev/pocket/live`.

## Overview
El dorso sigue midiendo 380 × 600 y sigue girando igual (el botón del muro de la card no cambia). Cambia lo de adentro:
1. **Temas de composición**: cada tema ordena el Inicio entero (dónde van los widgets, si hay dock, cómo son los íconos,
   cómo se abre y se cierra una app). 6 temas (ronda 5): **Dock** (gratis, predeterminado), **Mosaico**, **Kawaii** (claro u
   oscuro), **Grilla** (negra), **Fotoblog** y **Aero** (Premium). **Todos tienen las mismas funciones** (Muro, Amigos,
   MP3, MyBoard, Note it, Todas las apps, Favorito, lápiz y girar) **y las mismas opciones de Personalizar**. Borrados:
   Dark, Ejecutivo, Ritmo, Kawaii Noche (= Kawaii oscuro). Clásico descartado; Carrusel en pausa (página «Ronda 1»).
2. **MyBoard** reemplaza a **Fragmentos**: boards de imágenes con nombre e identidad, visita con «Suscribirme» y selector de
   imagen en el escritor del Feed.
3. **Personalizar** = un **lápiz arriba a la derecha, al lado de girar**, en todos los temas, solo la dueña. Abre una hoja
   sobre el dorso achicado y en vivo: Fondo · Colores · Íconos · Reproductor. Cada tema trae 3 de cada uno. El
   reproductor MP3 es aparte del tema (Pro). Nunca se acomoda nada a mano.
4. **Preparado para apps nuevas**: un manifiesto de apps + cada tema declara su «lugar para apps nuevas».

**Fuera de alcance (no tocar):** remix de imágenes, acomodar íconos, el frente de la card, el Feed (salvo el selector de
imagen), y Muro, Amigos y MP3 por dentro (siguen funcionando igual; el tema solo pone el marco).

## About the Design Files
Los `prototipos/*.dc.html` son **referencias de diseño en HTML**, no código de producción. Hay que recrearlos dentro de
`mnemo-app` con sus patrones (React/TSX, Supabase, i18n por diccionario). Copiar layout, valores, estados y
movimiento; no el HTML. Para abrirlos: `npx serve prototipos` y abrir cada `.dc.html` (necesitan `support.js` al lado).
Canvas navegable con todo: ver el link del mensaje de entrega.

## Fidelity
**Alta fidelidad** en color, tipografía, radios, tamaños, estados y movimiento. Las fotos, @ y textos son de ejemplo.
Tokens: los de MyLand OS (`--ml-*`, `myland-os.css`, Geist / Geist Mono). Se agrega Instrument Serif solo como letra
opcional de los boards.

## Archivos
| Archivo | Qué es |
|---|---|
| `Main.dc.html` | Sistema: principios, cómo se arma un Inicio (manifiesto → tema), tabla de los 6 temas, tamaños, movimiento. |
| `TemaDock / TemaMosaico / TemaKawaii / TemaGrilla / TemaFotoblog / TemaAero.dc.html` | Cada tema: Inicio de la dueña, Inicio de una visita, una app abierta (celular), la compu y 4 combinaciones de personalización. Interactivos. |
| `OsDock / OsMosaico / OsKawaii / OsGrilla / OsFotoblog / OsAero.dc.html` | El dorso de cada tema solo (380 × 600). Props comunes: `who`, `app` (incluye `notes`), `pal` (0–11), `custom` (#hex), `mode` (claro/oscuro), `wp` (0–2), `shape` (0–5), `fill` (0–5), `tint` (0–2), `notes` (on/off). |
| `NoteItPocket.dc.html` | Note it dentro del dorso: el widget en cada tema, la pila de la dueña y de la visita, el editor. |
| `PersonalizarTema.dc.html` | La hoja que abre el lápiz (props `theme`, `tab`, `plan`), con el dorso en vivo arriba. |
| `PersonalizarTemas.dc.html` | El lápiz en cada tema: 5 ejemplos + tabla Gratis / Premium / Pro. |
| `TemaClasico / TemaEscritorio / TemaCarrusel`, `OsClasico / OsEscritorio / OsCarrusel` | Ronda 1 (archivo): no implementar. |
| `AppBody.dc.html` | El interior común de las apps (Muro, Amigos, MP3, MyBoard, Apps, Personalizar) en claro u oscuro. |
| `MyBoard.dc.html` | MyBoard en el celular: Mis boards, board abierto, imagen a pantalla completa, visita con Suscribirme, gratis sin boards. |
| `BoardApp.dc.html` | La app MyBoard sola, navegable (prop `screen`). |
| `MyBoardCompu.dc.html` | MyBoard en la compu: ventana 760 × 600 (boards | board) + visor sobre la sala. |
| `SelectorFeed.dc.html` | Selector de imagen del escritor del Feed: hoja en el celular, ventana en la compu. |
| `Personalizar.dc.html` + `Ajustes.dc.html` | Ronda 1 del panel general (cambiar de tema y gratis/Premium/Pro). Sirve para la pestaña «Tema»; lo demás lo reemplaza `PersonalizarTema`. |
| `DECISIONES.md` | Decisiones cerradas y las 5 que necesitan tu OK. |

---

## Arquitectura propuesta (código)

### 1. Manifiesto de apps — `src/lib/pocketApps.ts` (nuevo; reemplaza `POCKET_APPS` de `pocket.ts`)
```ts
type PocketAppDef = {
  id: "wall" | "friends" | "mp3" | "board" | "settings" | string;
  label: string;            // por diccionario i18n
  icon: string;             // glifo 24×24, trazo 2–2,2 (de SHELL_ICON)
  gel: [string, string];    // degradé del ícono de gel
  prio: number;             // orden en que los temas llenan sus casilleros
  widget: ("S" | "M" | "L")[]; // tamaños de widget que sabe dibujar
  owner?: true;             // solo la dueña (Personalizar)
  plan?: "pro";             // MP3: visible solo si la dueña es Pro
  visibleToVisit(o): boolean; // p. ej. MyBoard se oculta a la visita si la dueña no tiene boards
};
```
| App | prio | widget | Notas |
|---|---|---|---|
| Muro | 1 | S M L | Siempre. Widget L = 2 posts + «Ver el muro (n)». |
| Amigos | 2 | S M | 9 mejores amigos (sin cambios por dentro). |
| MP3 | 3 | S M | Solo si la dueña es Pro (`appsFor` ya lo resuelve). |
| MyBoard | 4 | S M L | Reemplaza a `frags`. |
| Personalizar | 9 | — | Solo dueña. |

Se mantiene «ocultar una app» que ya existe (`hidden`): ocultar no es acomodar.

### 2. Temas — `src/lib/pocketThemes.ts` (nuevo) + `src/components/pocket/themes/*.tsx`
Cada tema exporta su plantilla y un componente de Inicio. La plantilla:
```ts
type ThemeTemplate = {
  id: "dock" | "mosaico" | "kawaii" | "grilla" | "fotoblog" | "aero";
  plan: "free" | "premium";
  hero: "L";                       // 1 widget principal (Muro por defecto; Premium elige)
  widgetSlots: ("M" | "S")[];      // se llenan por prio con las apps que tienen ese tamaño
  appSlots: number;                // cuántas apps entran a la vista
  overflow: "drawer" | "tilesEnd" | "bubbleMore" | "startMenu" | "moreLink" | "numberedRow" | "tableRow"; // lugar para apps nuevas
  nav: "dockZoom" | "slideRight" | "windowMax" | "pixelWindow" | "fade" | "slideUp" | "pageSwap";
  wallpapers: [string, string, string];  // 3 por tema (+ «Tu foto»)
  defaults: { pal: number; mode: "claro" | "oscuro"; shape: number; fill: number; tint: number }; // de fábrica
  // colores e íconos: los mismos 12 colores + «Tu color», 6 formas, 6 rellenos y 3 tintes en todos (ver §3)
};
```
Un componente compartido `PocketShell` mantiene el estado (app abierta, pila, Esc/Atrás, botón «volver al frente»,
`useWall` una sola vez) y le pasa al tema `{ apps, widgets, open(id), close() }`. **Las apps se renderizan una sola
vez** (`AppBody` del prototipo = los componentes de hoy: `WallFeed`, Amigos, `PocketMp3`, MyBoard, Note it) dentro del marco que
dibuja cada tema.

| Tema | Inicio | Widgets | Apps fijas | Lugar para nuevas | Abrir / cerrar |
|---|---|---|---|---|---|
| Dock | **el pocket de hoy**: barra de estado, @ y fecha, Muro con posts, fila MP3 · Amigos · Note it (cuadrado), 6 íconos, barra con perla | L, M, M, pila | 6 íconos | ícono «Apps» + botón de la barra | fundido 180 ms (como hoy) |
| Mosaico | «inicio» + grilla 4 col (84 px, separación elegible) con scroll, Note it en mosaico cuadrado 2×2 | 4×2, 2×2, 2×1 | todas como mosaico | mosaico punteado | translateX 48→0 + opacity, 300 ms |
| Kawaii | columna de 6 íconos + ventanas Muro y Amigos + polaroid MyBoard derecha + Note it en ventanita cuadrada + MP3 + barra | ventanas fijas | 6 íconos | ícono «apps» + «todas las apps» | ventana en 6 pasos (`steps(6)`), 260 ms |
| Grilla | grilla 3 col con bordes y filas cuadradas: MyBoard 2×2, MP3, Amigos, Muro 2×2, Note it en celda cuadrada, «app nueva»/Favorito, fila índice | celdas fijas | 6 numeradas | celda «06 todas» | se despliega en pasos (clip-path), 260 ms |
| Fotoblog | cabecera + MyBoard + MP3 + Note it + tabla de links + Amigos + comentarios, con scroll | cajas fijas | 6 links | link «Todas las apps» | reemplaza la página, 160 ms |
| Aero | 5 ventanas tipo Vista (Muro, MyBoard, MP3, Amigos, Note it) + barra de tareas | ventanas fijas | orbe + 5 accesos | orbe de inicio | ventana maximizada, scale .86→1, 260 ms |

Con Note it apagado, cada tema devuelve ese lugar a los demás (Dock: MP3 y Amigos a lo ancho; Kawaii: MP3 grande a la derecha; Grilla: la celda lateral crece; Aero: ventanas más altas).

**Note it en el Inicio** (ronda 5): va en un **cuadrado** con el marco del tema (celda en Grilla, mosaico 2×2 en Mosaico, ventanita en Kawaii, widget en Dock) y la **pila de notitas lo llena** (3 papeles girados, cinta, la cantidad). Es la misma pieza en todos los temas (en el prototipo la arma `gen/sticky.py`). Aero y Fotoblog siguen con su ventana y su caja.

**Estilo propio de cada tema** (ronda 5, pestaña «Estilo» de Personalizar). Además de lo común (fondo, colores, modo, íconos), cada tema trae lo suyo; en el prototipo son props del `Os*`:

| Tema | Props | Opciones |
|---|---|---|
| Dock | `widgets` 0–3 · `redondez` 0–28 · `barra` 0–2 · `efecto` 0–3 · `oscurecer` 0–60 · `vivos` · `letra` 0–2 · `wp` 0–10 | Widgets (vidrio, sólido, contorno, biselado = `tile` de hoy), Redondez (`radius`), Barra (perla, teclas, raya = `nav`), Efecto (brillitos, holo, líneas = `fx`), Widgets animados (`live`), Letra; los 11 fondos de hoy (0 = el de la card). **9 estilos rápidos** = los temas de hoy con nombres nuevos (myLand, Bloques, Acero, Cromo, Pastel, Papel, Nube, Pixel, Noche): ponen todo de una vez y después se toca cada cosa |
| Mosaico | `sep` 0–2 · `vivos` · `letra` 0–2 | separación entre mosaicos, mosaicos vivos, letra (Geist, Space Grotesk, Ubuntu) |
| Kawaii | `borde` 0–2 · `deco` · `letra` 0–2 | bordes (pixel, suaves, sin borde), stickers, letra (DotGothic16, Nunito, M PLUS Rounded) |
| Grilla | `linea` 0–2 · `numeros` · `letra` 0–2 | grosor de líneas, numeración, letra (Silkscreen, VT323, Space Mono) |
| Fotoblog | `borde` 0–2 · `letra` 0–2 · `marco` | bordes de las cajas (fino, doble, punteado), letra (Verdana, Georgia, Trebuchet), foto con marco |
| Aero | `vidrio` 0–2 · `brillo` · `letra` 0–2 | transparencia, reflejo en las ventanas, letra (Ubuntu, Calibri, Droid Sans) |

En la card: `look.byLayout[layout].own = { … }` con esas claves; sin el campo = valores de fábrica.

Letras nuevas: Ubuntu → Calibri → Droid Sans (Aero), Silkscreen + Verdana (Grilla), DotGothic16 (Kawaii), Verdana del
sistema (Fotoblog). Cargarlas solo cuando el tema está activo (ojo con el `@import` perdido de `globals.css`: ver pendientes de CLAUDE.md).

### 3. Datos de look — `src/lib/pocket.ts`
Se agrega `look.layout` (id del tema) y `look.byLayout[layout] = { pal, custom?, mode, wp, photo?, shape, fill, tint }`
(lo elegido se guarda por tema: si vuelves a Aero, vuelve tu Aero) y `look.player` (skin del MP3, aparte del tema).
**Un solo cálculo de colores para todos los temas** (en el prototipo: el bloque «Look compartido» de cada `Os*.dc.html`):
del color sale el tono (hsl) y cada tema arma sus tonos con él según claro/oscuro; `icon(id, tamaño)` devuelve forma,
fondo, glifo y sombra de un ícono a partir de `shape`, `fill` y `tint` (con `tint` 0, cada app tiene su tono fijo:
muro 335°, amigos 150°, mp3 30°, myboard 210°, note it 46°, apps 250°). Los 12 colores: Rosa #ff4f9a, Coral #ff6b4a,
Naranja #ff9a1f, Amarillo #f5c518, Lima #8bd317, Verde #22b573, Turquesa #12b5b0, Celeste #2f9bf6, Azul #3d5afe,
Violeta #8b5cf6, Rojo #e5383b, Grafito #7c8592. Note it: `look.notes` no hace falta, se usa `note_it_boards.shown`.
«Todo apagado si falta el campo»: sin `layout` = Dock con sus valores de fábrica.

---

## Pantallas

### Inicio (todos los temas)
- **Volver al frente**: mismo botón en todos los temas, arriba a la derecha, 44 × 44, glifo de giro. En la compu, Esc
  cierra la app abierta y un segundo Esc gira la card.
- **Lápiz (Personalizar)**: a la izquierda del giro, 44 × 44, solo la dueña. Cada tema lo dibuja a su manera, siempre ahí.
  Personalizar dejó de ser app y casillero (en Mosaico su 1×1 ahora muestra las visitas).
- **Visita**: ve el tema del plan de la dueña, con sus colores y fondo. No ve el lápiz. «Favorito» va donde cada tema lo
  pone (Dock: arriba; Mosaico: el 1×1; Kawaii: barra de abajo; Grilla: última fila; Fotoblog: tabla de links; Aero: barra de tareas).
- **Badge rojo** `#D9201F` solo para «n nuevos» del muro.

### Apps abiertas
Marco del tema + `AppBody`. Alto disponible del interior: Dock 540, Mosaico 472, Kawaii 440, Grilla 480, Fotoblog 470, Aero 480. Note it usa el mismo `AppBody` (`app: notes`).
El interior hace scroll propio (`overscroll-behavior: contain`): la rueda no mueve la sala.

### MyBoard
- **Mis boards**: pestañas «Mis boards · Suscripciones (n)». Grilla de 2 tapas: collage de 3 miniaturas s240 (una de
  2 × 2) + franja con nombre en la letra y patrón del board + «n imágenes». «Nuevo board» siempre al final («3 de 12»).
- **Identidad de un board**: nombre (40 car.), color (8), patrón (6: puntos, estrellas, rayas, diagonal, cuadrícula,
  liso), letra (Geist 700, Instrument Serif itálica, Geist Mono), composición (grilla / collage).
- **Board abierto**: cabecera con color + patrón + nombre grande; dueña: «Subir» y «Editar board»; visita:
  «Suscribirme». Grilla CSS de 3 columnas, filas de 116 px, gap 3. Collage = mismas celdas con 2 de cada 12 en 2 × 2
  (s400). `loading="lazy"`, de a 24.
- **Imagen**: celular = pantalla completa (sale del dorso). Copia s960 solo al abrir. Deslizar de costado = otra imagen,
  hacia abajo = cerrar. Acciones: «Usar en un post» (principal), compartir; ⋯: copiar link, reportar; dueña: mover a
  otro board, borrar (toast «Deshacer» 5 s, nunca confirma).
- **Visita**: «MyBoard de @luna», tapas con botón «Suscribirme» por board. Al tocar: saltito (scale 1→1.12→1, 260 ms) y
  pasa a «Suscripta». Suscribirse pide cuenta verificada (como favoritos); ver no.
- **Gratis sin boards**: abre en Suscripciones; en «Mis boards» invita a «Crear boards con Pro».
- **Compu**: ventana 760 × 600 que crece hacia los costados desde el dorso (scaleX .5→1, 340 ms): boards a la izquierda
  (248 px) | board a la derecha (grilla de 4). Visor sobre la sala con la s960 y «Usar en un post».
- **Carga**: nada de MyBoard se pide hasta abrir la app o hasta que su widget se dibuja en el Inicio (el widget pide solo
  la tapa del primer board: 3 miniaturas s240).

### Selector de imagen del Feed
- Botón de imagen del escritor → **hoja inferior** (celular, 640 px de alto) / **ventana 720 × 560** (compu).
- «Mis boards · Suscripciones», chips de boards con tapa (suscriptos con el @), grilla de 3 (celular) / 4 (compu).
- Un toque marca (anillo blanco 3 px + tilde, las demás al 55 %). «Usar imagen de «noche»» se habilita al elegir.
- Pro: primer casillero «Subir nueva» → pide board de destino.
- El post guarda `board_image_id` + ruta del original; **nunca copia el archivo**.

### Personalizar (solo dueña) — `PersonalizarTema`
Tocar el lápiz: el dorso se achica a scale .56 (320 ms) y sube una hoja de 400 px con pestañas **Fondo · Colores · Íconos
· Reproductor** (y **Tema** a la izquierda, con las minis de `Ajustes`). Cada opción se ve en vivo en el dorso de arriba.
Abajo «Deshacer» / «Listo». Lo que el plan no cubre lleva chip dorado y cambia la barra de abajo por el botón de pago
(«Este tema es Premium · 3,99 USD una vez» / «Hazte Pro para cambiar el reproductor»); no se guarda sin pagar.
Reproductor: iPod Classic, Windows Media Player, BlackBerry o Minimalista oscuro (`MP3_SKINS`), el mismo en cualquier tema.

## Planes (sin cambios)
| | Gratis | Premium | Pro |
|---|---|---|---|
| Tema | Dock | 6 temas | 6 temas |
| Fondo (3 + tu foto), color (12 + el tuyo), modo | sí, en Dock | sí, en cada tema | sí |
| Note it en el dorso | prueba de 3 días | prueba de 3 días | sí |
| Íconos: forma, relleno y color | — | sí | sí |
| Dock › Estilo (widgets, redondez, barra, efecto, letra: lo de hoy) | sí | sí | sí |
| Dock › estilos rápidos (los temas de hoy) | — | sí | sí |
| Estilo propio de los otros 5 temas | — | sí | sí |
| Reproductor MP3 (skin) | — | — | sí |
| MP3 | — | — | sí |
| MyBoard ver y suscribirse | sí | sí | sí |
| MyBoard crear | — | — | sí |
La visita ve el dorso según el plan de la dueña. Si la dueña pierde Premium, su dorso vuelve a Dock y su elección queda
guardada para cuando vuelva.

## Movimiento
| Token | Valor | Uso |
|---|---|---|
| press | scale .92–.95, 160 ms `cubic-bezier(.34,1.56,.64,1)` | íconos, mosaicos, tapas |
| open | 280–340 ms `cubic-bezier(.2,.8,.2,1)` | abrir app (según tema) |
| exit | 160 ms `cubic-bezier(.4,0,1,1)` | cerrar |
| live | 16 s, solo opacity | mosaicos vivos |
Solo `transform` y `opacity`. Con `prefers-reduced-motion`: todo pasa a fundido de 120 ms, vivos y carrusel quietos.
Sin `backdrop-filter` animado ni filtros: el vidrio es un degradé fijo (iOS 14).

## Accesibilidad
Botones reales con `aria-label` en los de solo ícono; pestañas `tablist`/`aria-selected`; elegido con `aria-pressed`;
modo con `radiogroup`. Mínimo táctil 44 px. Texto ≥ 11,5 px. Contraste medido sobre cada fondo del tema.

## Orden de implementación sugerido
1. `pocketApps.ts` (manifiesto) + `PocketShell` con el tema Dock, sin cambiar las apps por dentro.
2. MyBoard: base (DECISIONES §4), app, visita, suscripción; sacar Fragmentos (con OK, DECISIONES §3).
3. Selector de imagen del Feed.
4. Mosaico (el favorito), después Kawaii, Aero, Grilla y Fotoblog.
5. Note it dentro del dorso (DECISIONES §7) y el «Look compartido» (colores e íconos).
6. Lápiz + `PersonalizarTema` + migración de los 9 temas viejos (DECISIONES §2).
En cada paso: comparar contra el prototipo (captura lado a lado) antes de darlo por terminado.
