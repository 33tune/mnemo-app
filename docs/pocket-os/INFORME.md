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

---

# Ronda 2 (2026-12-14): ajustes pedidos

Prototipo actualizado en el mismo link. Arriba se agregó «Migración». `/dev/pocket` acepta `?theme=<id>`,
`?legacy=1`, `?migra=1`, `&hide=mp3` y `&tab=temas|fondo|mosaicos|iconos|interfaz|visitas`.

## 1. Toda la personalización en Personalizar
- **Se elimina el menú «Muro» del inspector** (`ProfileWallMenu.tsx`, grupos `wallMain/wallBg/wallFx/wallText/wallButton`
  de `ProfileConfigMenu.tsx`). Sus partes pasan a la app:
  | Hoy (inspector › Muro) | Pocket OS › Personalizar |
  |---|---|
  | Muro: mostrar, quién escribe, recursos, descargas | **Muro y visitas** (mismos campos y RPC) |
  | Fondo (como la card / propio) + Redondez | **Fondo** (wallpaper del celular) + Interfaz › Esquinas |
  | Efectos (card / ninguno / propios) | **Fondo › Efectos del fondo** |
  | Textos: fuente, texto, acento | **Interfaz** › Letra, Color del texto, Mi color |
  | Botón de la card (ícono, imagen, forma, tamaño, color) | **Se queda en Tarjeta**: es un bloque del frente de la card que se arrastra, no está dentro del celular |
- Sin duplicar: «Propio» del Fondo usa el mismo `ProfileBackgroundMenu`. «Propios» de Efectos usa el mismo
  `CardEffectsSection`. La Letra usa el mismo `FontField` con `CANVAS_FONTS`; los 4 chips del prototipo son solo de muestra.
- Pestañas: **Temas · Fondo · Mosaicos · Íconos · Interfaz · Muro y visitas**, con una vista previa en vivo arriba.
  - Fondo: 11 fondos de la casa + Color + Tu imagen; Oscurecer (0–60 %); Efectos.
  - Mosaicos: Sólido, Vidrio, Contorno o Biselado; colores Uno por app, Pastel, Mi color o Grafito; mosaicos vivos.
  - Íconos: Gel, Plano, Clásico, Línea o Pixel, con color aparte del de los mosaicos.
  - Interfaz: Claro u Oscuro, Mi color, Color del texto, Letra, Esquinas y Barra de abajo (Perla, Teclas o Mínima).
- Coherencia: todo sale de variables CSS en la raíz del celular. Cada app las toma, pero respeta lo suyo:
  - Los aparatos del MP3 conservan sus materiales.
  - Los globos de cada post conservan el estilo de su autor.
  - Las fotos de Mejores amigos toman la forma de los íconos.
- En la compu, el grupo «Muro» del inspector se cambia por un botón **«Personalizar celular»**. Da vuelta la card y
  abre la misma app. No hay un segundo menú.

## 2. Dueña y visita
- **Recomendación: se queda como app, solo para la dueña** (coincide con tu idea), en el último lugar de la grilla.
  - Es lo más fácil de encontrar y respeta la metáfora del celular.
  - Las alternativas (mantener apretado el fondo, un engranaje en la barra de estado) quedan escondidas para alguien nuevo.
  - Única entrada extra: el botón «Personalizar celular» del editor.
- La visita ve el celular con toda la personalización. Sin Personalizar, sin «Editar» en Amigos, sin selector de
  estilo en MP3. La grilla se reacomoda a las apps que quedan (4 o menos, repartidas a lo ancho).
- Nuevo: **«Apps que ven las visitas»** (Amigos, MP3, Fragmentos; el Muro no se puede ocultar).
  - La dueña ve las ocultas con una marca.
  - Si una app de mosaico se oculta, el mosaico desaparece y el otro ocupa toda la fila.
- Protección real, no solo visual:
  1. **Código**: Personalizar y los controles de edición se cargan con `next/dynamic` solo si `viewer.id === card.user_id`.
     El JS de la visita ni los incluye. Un link a Personalizar en manos de una visita abre el Inicio.
  2. **Datos de la card**: se guardan en `canvases`; RLS «Usuario gestiona sus canvases» = `auth.uid() = user_id`
     (verificado en producción). El perfil público solo lee `data.published`.
  3. **Quién escribe**: `profiles.comments_off`; RLS `profiles_update_own` = `auth.uid() = user_id` (verificado).
     El muro ya rechaza en la base a quien no puede escribir.
  4. **Recursos y descargas**: RPC `set_resource_settings` (toma `auth.uid()`).
  - Ojo, para ser claros: ocultar una app es **de presentación**. Su contenido (canciones, lista de amigos) va en la
    card publicada, como hoy las canciones del reproductor. Si se quisiera privado de verdad, habría que sacarlo de lo
    publicado y servirlo con permisos. Hoy no lo recomiendo: es más complejo y nadie lo pidió.

## 3. Temas
- 9 temas completos:
  - **myLand** (el de hoy).
  - **Mosaico** (inspirado en Windows Phone: negro, mosaicos planos de colores, esquinas rectas).
  - **Clásico** (inspirado en BlackBerry: acero, teclas oscuras con el ícono de color, mosaicos biselados, perla).
  - **Cyber Y2K** (cromo, vidrio, holo, letra redonda).
  - **Pastel** (puntitos, colores pastel, brillitos, barra mínima).
  - **Mínimo retro** (papel cuadriculado, contorno, íconos de línea, letra Terminal).
  - **Aero**, **Pixel** (VHS y líneas) y **Noche** (estrellas y lila).
- Cada tema toca juntos el fondo, los efectos, los mosaicos, los íconos, el modo, la letra, las esquinas y la barra.
  Después se puede cambiar cualquier detalle: queda «Tema + N cambios tuyos», con «Volver al tema» y «Deshacer».
- **Guardado compacto**: los temas viven en el código (`src/lib/pocketThemes.ts`), no en la base. La card guarda
  `pocket.t` (el id) y solo lo que la dueña cambió encima.
  - Un tema sin cambios: `{"pocket":{"t":"bb"}}` = 21 bytes.
  - Con varios cambios: ~100–200 bytes.
  - El prototipo muestra debajo del celular exactamente lo que se guardaría.
- Regla para el futuro: **un tema publicado no se edita**. Si se quiere otro, se crea uno nuevo; si no, a todas las
  cards con ese tema les cambiaría el aspecto sin que lo pidan.
- Un tema nuevo = unas líneas de código, sin migración ni tabla.

## 4. No perder lo que ya existe
Datos reales de producción (solo lectura, 2026-12-14). Las 18.411 cards se cuentan en lo publicado; si no hay
publicado, en el borrador:
| Campo | Cards |
|---|---|
| con `commentsBox` | 5.788 |
| fondo propio (`bgMode own` / `bg` / `bgImage`) | 3.329 |
| `wallEffects` | 4.854 |
| efectos propios o ninguno | 2.850 |
| fuente | 2.843 |
| color de texto | 1.692 |
| acento | 1.636 |
| redondez | 3.255 |
| botón personalizado | 3.259 |
| muro oculto | 51 |
| opacidad (vidrio) | 1 |

- **Estrategia: no se migra ni se reescribe nada.**
  - Los campos que ya existen siguen donde están (`commentsBox`, `wallEffects`, `profiles.comments_off`, recursos).
  - Solo lo nuevo va en `card.pocket`.
  - Una sola función, `resolvePocketLook(card)` = base ⊕ tema ⊕ campos de hoy ⊕ `pocket`. La lee todo el celular.
- **El tema por defecto (myLand) reproduce el dorso de hoy**: el fondo como la card, los efectos como la card, la
  letra, el color y la redondez de siempre. Al prender Pocket OS, nadie ve su muro cambiado.
- La vista «Migración» del prototipo lo muestra con una card de ejemplo: el muro de hoy al lado del mismo estilo en
  Pocket OS, campo por campo.
- Riesgo real: si alguien con el muro personalizado elige un tema, sus valores viejos se reemplazan. Hay dos redes:
  - **Deshacer** en el momento.
  - La primera vez que se elige un tema, se guarda **una sola copia** de los 6 campos viejos en `pocket.prev`
    (~100 bytes). Así queda «Volver a mi estilo de antes» en Temas para siempre.
- **Vuelta atrás**: como los campos de hoy no cambian de lugar, el dorso viejo (`WallPanel`) los sigue leyendo igual.
  Se puede apagar Pocket OS sin tocar datos.

---

## Ronda 3 · MP3 (2026-12-14)

Solo cambió la app MP3 del prototipo (`src/app/dev/pocket/Mp3Proto.tsx` + `mp3.css`). El resto queda como se aprobó.

### Qué se ve
- **Pantalla completa**: al abrir MP3 todo el reverso es el aparato (sin la barra de estado ni la de navegación de
  Pocket OS). Cada uno tiene su salida a Inicio: «‹ Inicio» arriba en los cuatro, y además MENU en la raíz del iPod, la
  X de la ventana del WMP, la tecla de colgar del BlackBerry.
- **4 estilos** que reemplazan a los anteriores: iPod Classic (rueda con MENU / ⏮ / ⏭ / ⏯ y botón central, pantalla
  con listas), Windows Media Player (ventana XP, pestañas, visualizador), BlackBerry (pantalla, LED, teclas
  verde/menú/trackball/atrás/rojo, teclado QWERTY) y Minimalista oscuro (portada grande, controles limpios, hoja inferior).
- **Menú propio de cada aparato** (solo la dueña ve las opciones; la visita solo navega y escucha):
  - iPod: MENU › Estilo del reproductor · Carcasa (blanca/negra/plateada) · Pantalla (clásica/color) · Repetir ·
    Aleatorio · En mi sala · Canciones.
  - WMP: pestaña Apariencia (estilo, color azul/plata/oliva, visualización barras/ondas/ambiente, reproducción) y
    Biblioteca (tabla con renombrar y sacar).
  - BlackBerry: tecla de menú → menú emergente; Opciones (Repetir, Aleatorio, Color del LED, Vista portada/lista, En
    mi sala, En el celular), Estilo, Canciones.
  - Minimalista: botón «···» → hoja con Canciones · Estilo (acento, fondo) · Reproducción.

### Carga y límites: los de hoy, sin cambios
Copiados de `PlayerSection` (`ProPanel.tsx`), `uploadSong` (`CanvasBoard`), `uploadToStorage` / `uploadRules.ts` y
`proCore.ts › LIMITS`, en el mismo orden:
- Pro y Fundador: **3 canciones**, **8 MB** cada una («Cada canción puede pesar hasta 8 MB.»). Gratis y Premium:
  sin reproductor (candado + Hazte Pro).
- Solo **MP3** (`accept="audio/mpeg,.mp3"`; otro tipo → el mensaje actual de `uploadRules`), título = nombre del
  archivo sin `.mp3`, hasta 60 caracteres; renombrar (60) y sacar.
- El botón «Agregar canción (MP3, hasta 8 MB)» solo aparece con menos de 3; con 3: «Saca una para agregar otra».
- En la implementación, **se llama a las mismas funciones** (`uploadToStorage`, cupo de espacio de la cuenta incluido),
  no a una copia. Sin bucket, tabla ni regla de almacenamiento nuevas.

### Arquitectura para la implementación
- **Un motor**: un solo `<audio>` (el de `RetroPlayer` hoy, como hook `useRetroAudio`) para la app MP3, el mosaico del
  Inicio y el reproductor minimizado de la sala. Cambiar de estilo o salir de MP3 solo cambia el dibujo; la canción,
  el tiempo y el play siguen. `PAUSE_ROOM_MUSIC` se mantiene.
- **Biblioteca** = `card.proPlayer.tracks`, que ya viene con la card: cero consultas nuevas, nada se recarga.
- **Datos** (dentro de `proPlayer`, sin migración de base): `skin` pasa a `ipod | wmp | bb | min`; nuevos opcionales
  `look: { [skin]: { c, v } }`, `loop`, `shuffle`. Ausentes = como hoy.
- **Cards con `cassette`** (6 en producción, 3 con canciones): se muestran como Minimalista sin reescribir el dato;
  la primera vez que la dueña guarde el reproductor queda el estilo nuevo. `ipod` y `wmp` siguen siendo los mismos ids.
- El reproductor minimizado de la sala necesita las variantes compactas de `bb` y `min` (ipod y wmp ya existen).

---

# Implementación + monetización (2026-12-14)

Base: el prototipo aprobado (sin cambios visuales). Rama `claude/pocket-os-prototype`.

## Permisos por plan (matriz existente, sin duplicar)

| Qué | Gratis | Premium (3,99) | Pro / Fundador |
|---|---|---|---|
| Fondo (casa, color, imagen, card), oscurecer, efectos, mosaicos, interfaz, ocultar apps, muro y visitas | Sí | Sí | Sí |
| Temas (`pocket.t`) | Probar, no guardar | Sí | Sí (Pro incluye Premium) |
| Íconos (`pocket.ic`, `pocket.ip`) | Probar, no guardar | Sí | Sí |
| Reproductor MP3 (activar, estilo, opciones, canciones) | Explorar, no guardar | Explorar, no guardar | Sí |
| Subir canciones | No (0) | No (0) | 3, solo MP3, 8 MB c/u (`LIMITS`, sin cambios) |

Chequeos: temas/íconos = `myPremiumNow()` (cliente) / `premium_of()` (base). Reproductor = `myProNow()` /
`pro_tier()`. Subida = `songLimits(tier)` sobre `LIMITS` de `proCore.ts`. Son chequeos separados.

**Discrepancia documentada**: el pedido llama "premium" al MP3, pero la matriz vigente da el reproductor solo a
Pro/Fundador (Premium dice "sin música"). Se respetó la matriz: paywall `music`. Si Premium debe incluirlo, se cambia
`playerAllowed` (cliente) y `pro` → `prem` en `_pocket_clean_card` (base).

## Dónde se valida

1. **UI**: modo "Probar" — lo pago se arma solo en la pantalla (barra Aplicar / Descartar); nunca se guarda.
2. **Cola de guardado** (`CanvasBoard.enqueueOp` → `pocketGate`): cualquier cambio a `pocket.t/ic/ip` sin Premium o
   del reproductor sin Pro (salvo apagarlo o quitar canciones) abre el paywall y no entra a la cola.
3. **Base** (`20261214150000_pocket_guard.sql`, trigger `canvases_pocket_guard`): sobre `data.published`, quita
   `t/ic/ip` si la dueña no es `premium_of` y fuerza `proPlayer.on = false` si no tiene `pro_tier`. El borrador no se
   toca (no se pierde nada si después paga). Sale temprano si lo publicado no usa nada pago (no consulta planes).
   Probado en Postgres 16 local: Pro conserva todo, Premium conserva tema y apaga el reproductor, gratis queda solo
   con lo gratis, un republish armado a mano por una cuenta gratis queda recortado. **No aplicada en producción.**
4. **Visita**: el tema/íconos se resuelven con el plan de la dueña (`useIsPremium`), y la app MP3 aparece solo si la
   dueña tiene Pro, el reproductor prendido y canciones.

## Paywall por caso

- Tema / íconos sin Premium: Aplicar → paywall Premium (`pocket`). Cierra sin comprar → vuelve el anterior. Compra →
  se aplica lo que estaba probando.
- Reproductor sin Pro: activar o cambiar estilo/opciones → queda en prueba; Activar/Aplicar → paywall `music`. Cierra
  → vuelve lo guardado (`on: false`).
- Subir canción sin Pro → paywall `music`. Con Pro: más de 8 MB o no-MP3 → error; con 3 no hay botón.

## Archivos

Nuevos: `src/lib/pocket.ts` (+ test), `src/lib/roomAudio.ts`, `src/components/pocket/{PocketOS,PocketMp3,PocketSettings,pocketUi}.tsx`,
`src/styles/pocket.css`, `src/styles/pocket-mp3.css`, `supabase/migrations/20261214150000_pocket_guard.sql`,
`src/app/dev/pocket/live/` (banco de pruebas, 404 en producción).
Modificados: `CanvasBoard.tsx`, `WallPanel.tsx`, `RetroPlayer.tsx` (usa `roomAudio`), `ProPanel.tsx`, `Paywall.tsx`
(`askPaywall`, razón `pocket`), `PremiumPaywall.tsx`, `editorCapabilities.ts`, `pro.ts` (`_devSetMyPlan`, solo banco),
`types/index.ts`, `package.json` (test nuevo).

## Rendimiento

- Un solo `<audio>` (`roomAudio`) para la sala y el MP3; `preload="none"`.
- Sin consultas nuevas para el plan: `roomPro` de CanvasBoard, `useMyPremium`, `premium_list` en caché.
- Amigos: 1 `author_rooms` (caché 3 min) y solo si hay mejores amigos; buscar amigos consulta solo al abrirse.
- Personalizar se carga con import dinámico (no pesa en la visita).
- Trigger: sale sin consultar planes cuando lo publicado no tiene nada pago.

## Verificación

- `npm test`: 910/910. `tsc`: limpio. `next build`: OK.
- Playwright sobre el banco (`?plan=free|premium|pro&visit=1`): 37/37 chequeos de los 7 casos, 0 errores de página.
  Capturas en `capturas-impl/`.

# Cierre (2026-12-14): matriz final, Avisos, Muro y revisión de la migración

## Matriz final (sin tocar suscripciones)
| | Gratis | Premium | Pro / Fundador (o Premium con su Pro de prueba vigente) |
|---|---|---|---|
| Fondo de pantalla | sí | sí | sí |
| Temas, íconos y personalización avanzada | prueba → paywall Premium | sí | sí |
| Reproductor MP3 (activar, estilo, canciones) | prueba → paywall Pro | prueba → paywall Pro | sí; máx. 3 canciones, solo MP3, 8 MB c/u |

- **Pro temporal**: no hay lógica nueva. El checkout de Premium agrega la suscripción Pro con 30 días de prueba; el webhook
  escribe `pro_members` con `until`. Todo lo que decide el reproductor ya mira ese `until`: `pro_tier()` en la base,
  `loadMyPro`/`myProNow` (dueña), `useProOf` y `pro_list()` (visitas), `author_rooms.pro`. Cuando vence, el mismo
  `until` hace que el reproductor se bloquee; la configuración queda guardada.
- Sin cambios en duración, precios, renovación, Paddle ni permisos de los planes.

## Avisos dentro de Social
- La campanita de la barra de Social abre Avisos en el lugar (celular y compu). Mismo `useActivity` (marca vistos), mismo
  sondeo de 5 min (`useUnreadActivity`), mismos links (`?muro=1&tab=news` ahora abre Social › Avisos). Filtros y
  «Marcar como vistos». Ya no hay pestaña de avisos en el dorso. Solo consulta mientras está abierto.

## Muro → Pocket OS › Personalizar
- Todo lo del menú Muro viejo (fondo propio con colores/degradado/imagen, efectos propios, letra completa, color de
  texto, acento, esquinas 0–32, ocultar el muro) está en Personalizar y escribe los mismos campos
  (`commentsBox`, `wallEffects`). Se quitaron wallMain/wallBg/wallFx/wallText del inspector; «Botón del muro» quedó en
  Tarjeta (es parte del frente). En el Estudio, «Muro» abre Personalizar. Las cards guardadas no cambian.
- `pocketMove.test.ts` verifica control por control que cada opción vieja existe con la misma escritura.

## Migración `20261214150000_pocket_guard.sql` (NO aplicada)
- Solo toca `data.published` de filas `space` y, dentro de cada card, **solo** `pocket.t`, `pocket.ic`, `pocket.ip` (sin
  Premium) y `proPlayer.on → false` (sin Pro). Todo lo demás del JSON queda igual (probado con claves ajenas).
- El borrador (`data.profiles`) nunca se toca: un vencimiento no borra nada. Al volver el acceso, el próximo guardado
  publica desde el borrador y vuelve todo (probado: vence → revoca → renueva).
- Corre también contra pedidos directos a Supabase (trigger `BEFORE INSERT OR UPDATE OF data`, security definer, sin
  permiso de ejecución para anon/authenticated).
- Riesgo conocido: tras renovar, lo publicado queda sin tema/reproductor hasta que la dueña guarde de nuevo. Las visitas
  igual ven lo correcto porque el render también filtra por el plan real de la dueña.
- Rollback (sin pérdida de datos):
  ```sql
  drop trigger canvases_pocket_guard on public.canvases;
  drop function public._canvas_pocket_guard(),
    public._pocket_clean_published(jsonb, boolean, boolean),
    public._pocket_clean_card(jsonb, boolean, boolean);
  ```

## Verificación
- `npm test` 915/915, `tsc` limpio, `next build` OK.
- Playwright sobre `/dev/pocket/live` (`docs/pocket-os/pruebas/`): `cases.js` 37/37, `expiry.js` 12/12 (Premium + Pro
  temporal usa el reproductor; al vencer conserva todo, publicado apagado, visita sin MP3; al volver, vuelve).
- Postgres 16 local con la migración (`guardia-vencimiento.sql`): vencimiento, revocación, recuperación, permisos y rollback OK.
