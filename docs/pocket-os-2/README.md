# Handoff: Pocket OS 2 — rediseño del dorso de la card

Repo destino: `33tune/mnemo-app` (Next.js App Router + Supabase). Base: código actual del dorso en
`src/components/pocket/` (`PocketOS.tsx`, `PocketSettings.tsx`, `PocketMp3.tsx`, `pocketUi.tsx`), `src/lib/pocket.ts`,
`src/styles/pocket.css` y el giro/marco de `src/components/wall/WallPanel.tsx`. Banco de prueba: `/dev/pocket/live`.

## Overview
El dorso sigue midiendo 380 × 600 y sigue girando igual (el botón del muro de la card no cambia). Cambia lo de adentro:
1. **Temas de composición**: cada tema ordena el Inicio entero (dónde van los widgets, si hay dock, cómo son los íconos,
   cómo se abre y se cierra una app). 5 temas: **Dock** (gratis, predeterminado), **Mosaico**, **Clásico**,
   **Escritorio** y **Carrusel** (Premium).
2. **MyBoard** reemplaza a **Fragmentos**: boards de imágenes con nombre e identidad, visita con «Suscribirme» y selector de
   imagen en el escritor del Feed.
3. **Personalizar**: se elige (tema, variante, widget principal, íconos, fondo, color, modo); nunca se acomoda a mano.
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
| `Main.dc.html` | Sistema: principios, cómo se arma un Inicio (manifiesto → tema), tabla de los 5 temas, tamaños, movimiento. |
| `TemaDock / TemaMosaico / TemaClasico / TemaEscritorio / TemaCarrusel.dc.html` | Cada tema: Inicio de la dueña, Inicio de una visita, una app abierta (celular) y la compu. Interactivos. |
| `OsDock / OsMosaico / OsClasico / OsEscritorio / OsCarrusel.dc.html` | El dorso de cada tema solo (380 × 600). Props `who` (owner/visitor) y `app`. |
| `AppBody.dc.html` | El interior común de las apps (Muro, Amigos, MP3, MyBoard, Apps, Personalizar) en claro u oscuro. |
| `MyBoard.dc.html` | MyBoard en el celular: Mis boards, board abierto, imagen a pantalla completa, visita con Suscribirme, gratis sin boards. |
| `BoardApp.dc.html` | La app MyBoard sola, navegable (prop `screen`). |
| `MyBoardCompu.dc.html` | MyBoard en la compu: ventana 760 × 600 (boards | board) + visor sobre la sala. |
| `SelectorFeed.dc.html` | Selector de imagen del escritor del Feed: hoja en el celular, ventana en la compu. |
| `Personalizar.dc.html` + `Ajustes.dc.html` | Panel de personalización en Gratis, Premium y Pro + tabla de qué da cada plan. |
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
  id: "dock" | "mosaico" | "clasico" | "escritorio" | "carrusel";
  plan: "free" | "premium";
  hero: "L";                       // 1 widget principal (Muro por defecto; Premium elige)
  widgetSlots: ("M" | "S")[];      // se llenan por prio con las apps que tienen ese tamaño
  appSlots: number;                // cuántas apps entran a la vista
  overflow: "drawer" | "tilesEnd" | "page2" | "startMenu" | "cardBeforeAll"; // lugar para apps nuevas
  nav: "dockZoom" | "slideRight" | "softkeys" | "window" | "cardExpand";
  variants: string[];              // 3 por tema
};
```
Un componente compartido `PocketShell` mantiene el estado (app abierta, pila, Esc/Atrás, botón «volver al frente»,
`useWall` una sola vez) y le pasa al tema `{ apps, widgets, open(id), close() }`. **Las apps se renderizan una sola
vez** (`AppBody` del prototipo = los componentes de hoy: `WallFeed`, Amigos, `PocketMp3`, MyBoard) dentro del marco que
dibuja cada tema.

| Tema | Inicio | Widgets | Apps fijas | Lugar para nuevas | Abrir / cerrar |
|---|---|---|---|---|---|
| Dock | hora + principal L + 2 M + dock | L, M, M | 4 + «Apps» | cajón «Apps» | crece desde el ícono, scale .6→1, 300 ms; cierra 160 ms |
| Mosaico | «inicio» + grilla 4 col (84 px, gap 6) con scroll | 4×2, 2×2, 2×1, 1×1 | todas como mosaico | 1×1 antes de «todas las apps» | translateX 48→0 + opacity, 300 ms |
| Clásico | reloj + línea de aviso + 3×2 burbujas + teclas | solo la línea del reloj | 5 + «Más apps» | página 2 de la grilla | desliza desde la derecha 280 ms |
| Escritorio | íconos a la izquierda + nota + portarretrato + barra MP3 + barra de tareas | objetos fijos | 5 en columna | «lugar libre» + menú Inicio | ventana scale .7→1, 340 ms resorte |
| Carrusel | título + tarjetas 250 × 360 + barra de puntos | cada tarjeta es el widget | todas | tarjeta antes de «Todas las apps» | tarjeta scale .68→1, 320 ms |

### 3. Datos de look — `src/lib/pocket.ts`
Se agrega `look.layout` (id del tema de composición), `look.variant` (0–2) y `look.hero` (wall/board/friends/mp3). Lo
demás (`wallpaper`, `accent`, `theme` claro/oscuro, `iconStyle`) ya existe y sigue igual. Los 9 temas de hoy pasan a ser
combinaciones de composición + fondo (ver DECISIONES §2). «Todo apagado si falta el campo»: sin `layout` = Dock.

---

## Pantallas

### Inicio (todos los temas)
- **Volver al frente**: mismo botón en todos los temas, arriba a la derecha, 44 × 44, glifo de giro. En la compu, Esc
  cierra la app abierta y un segundo Esc gira la card.
- **Visita**: ve el tema del plan de la dueña. Personalizar no aparece; su casillero lo toma «Favorito» (Mosaico,
  Clásico, Escritorio, Carrusel) o un botón «Favorito» junto al giro (Dock). Arriba dice «pocket de @luna».
- **Badge rojo** `#D9201F` solo para «n nuevos» del muro.

### Apps abiertas
Marco del tema + `AppBody`. Alto disponible del interior: Dock 540, Mosaico 472, Clásico 432, Escritorio 486, Carrusel 540.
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

### Personalizar (solo dueña)
Secciones en una sola columna con scroll: Tema (5 miniaturas) · Variante · Widget principal · Fondo (12) · Color (5) ·
Modo · Íconos. Lo Premium lleva candado dorado; tocarlo lo muestra en la miniatura y abre un aviso dentro de la misma
hoja («Hazte Premium · 3,99 USD una vez» / «Ahora no»). «Ahora no» devuelve todo como estaba: no se aplica nada.

## Planes (sin cambios)
| | Gratis | Premium | Pro |
|---|---|---|---|
| Tema | Dock | 5 temas | 5 temas |
| Variante / íconos / widget principal | primera / gel / Muro | todo | todo + MP3 de principal |
| Fondo, color, modo | sí | sí | sí |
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
4. Mosaico, Clásico, Escritorio, Carrusel.
5. Personalizar nuevo + migración de los 9 temas viejos.
En cada paso: comparar contra el prototipo (captura lado a lado) antes de darlo por terminado.
