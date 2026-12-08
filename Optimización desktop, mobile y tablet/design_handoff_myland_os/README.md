# Handoff: MyLand OS — rediseño completo (mobile, tablet, desktop)

Repo destino: `33tune/mnemo-app` (Next.js App Router + Supabase), rama `main`, base auditada `4b33cf6`.

## Overview
Rediseño integral de la interfaz de myLand como un **sistema operativo retro modernizado**: misma lógica, mismos datos, mismas funciones; cambia **dónde vive cada herramienta y cómo se ve**. Cubre: editor de card/muro/sala (mobile y desktop), navegación (Dock + barra de menú), Inicio, Vos/Ajustes, Social unificado (Feed · Explorar · Salas), perfil ajeno, Pro/Estudio Pro, widgets y admin.

**Fuera de alcance (no tocar):** landing, login, registro, reset de contraseña y setup — ya funcionan.

**Regla de oro: no se elimina ninguna capacidad.** Si algo existe hoy en el repo y no aparece en este README, es un error de este documento — conservarlo en el lugar más cercano a su contexto.

## About the Design Files
Los archivos de `prototipos/` son **referencias de diseño hechas en HTML** (prototipos interactivos), no código de producción. La tarea es **recrearlos dentro de `mnemo-app`** con sus patrones existentes (React/TSX, componentes en `src/components/**`, Supabase, i18n actual). No copiar el HTML: copiar layout, valores, estados y comportamiento.

Para abrirlos: servir la carpeta `prototipos/` (p. ej. `npx serve prototipos`) y abrir cada `.dc.html`. Necesitan `support.js` al lado.

## Fidelity
**Alta fidelidad (hifi)** en color, tipografía, radios, espaciado, estados y movimiento. Las imágenes de muestra (avatares, stickers, fondos) son contenido de ejemplo.

**Excepción crítica — motor de la card:** en los prototipos los elementos de la card se arrastran con posición libre (x/y). **Eso es una simulación.** El motor real ya está en producción: al arrastrar cualquier elemento, los demás se reordenan solos para no quedar pisados. **No tocar la lógica de acomodo.** El rediseño solo cambia la UI alrededor: selección, pastilla contextual, handles, panel de propiedades, lista de elementos/capas.

---

## Decisiones de arquitectura (cerradas)
Ver `DECISIONES.md` (completo). Resumen:

1. **Reglas de ubicación**
   - Se edita desde el objeto (tocarlo) **o** desde la lista centralizada del editor (EDITAR). Ambos métodos conviven.
   - Un lugar completo por función + atajos que llevan a ese lugar (nunca copias).
   - Pro es una **marca PRO inline**, no un lugar. Todo lo PRO se previsualiza; la hoja de planes aparece al guardar/usar.
   - Vos = cuenta y app (no contenido).
2. **Social unificado**: un destino con tres vistas — Feed (predeterminada) · Explorar · Salas. Rutas `/social`, `/social/explorar?tab=…`, `/social/salas/:id`. Las tres vistas quedan montadas (conservan scroll y filtros). Accesos contextuales a Explorar = deep links.
3. **Avisos**: campana en la barra de Social (las 3 vistas) + número en el ícono Social del Dock + lista completa en Vos › Avisos (+ en desktop, acceso directo del Dock y campana de la barra de menú). Sin ítem fijo en el Dock mobile.
4. **Muro**: la card se da vuelta con **su botón de muro** (FlipControl). Ese botón se configura y **se puede mover** como hoy; debe seguir funcionando igual.
5. **Diseño de posts** (caja, globo, blinkies, mascota, presets): vive en el **escritor de posts** (Diseño ▾ + estilo rápido) y en el **Estudio Pro**.
6. **Widgets** (reproductor, mascotas de sala): Editar › Sala, acceso directo «Widgets» del Dock desktop, y tocar el widget en la sala.

---

## Navegación

### Mobile (< 600 px) — Dock de 4
`Inicio · Social · Editar · Vos`
- Áreas táctiles 64×64, etiqueta siempre visible, punto de luz bajo el activo. Ícono Editar 52 px, resto 46 px, radio 14.
- Dock con estante en perspectiva (`rotateX(46deg)`) + degradé de fondo `rgba(6,5,9,.8)`.
- **Inicio**: tu sala tal cual la ven los demás; abajo 3 acciones en vidrio: Copiar link · Compartir (link / historia / perfil público) · Nota (escribir en tu muro).
- **Social**: número rojo de avisos en el ícono. Mantener apretado → Feed / Explorar / Salas / Avisos.
- **Editar**: abre el Estudio a pantalla completa (sin Dock). «‹» vuelve con todo guardado.
- **Vos**: tu foto como ícono. Mantener apretado → Escribir en mi muro / Copiar link / Ver mi perfil público.
- El Dock se oculta en el editor y dentro del chat de una sala.

### Tablet (600–1279 px)
- Retrato: Dock mobile con etiquetas; hojas con máx. 640 px centradas; opciones en 2 columnas.
- Apaisada (≥ 900): base desktop con toque (barra de menú + Dock + ventanas ancladas; inspector a la derecha).

### Desktop (≥ 1280 px) — barra de menú + Dock
- **Barra de menú** (28 px, vidrio grafito): `myLand` (Acerca, Novedades, myLand Pro…, Salir ⇧⌘Q) · `Archivo` (Copiar mi link ⇧⌘C, Compartir como historia, Ver mi perfil público) · `Editar` (Abrir el editor ⌘E, Escribir en mi muro ⌘N) · `Ver` (Social ⌘1, Avisos ⌘2, Modo oscuro/claro, Español/English) · `Ventana` (Social, Avisos, Favoritos, Mi muro, Vos, Cerrar todas ⌥⌘W) · `Ayuda` (Guía, Reportar un error, Términos y privacidad). Derecha: «En vivo», campana con número, tu foto (abre Vos).
- **Dock**: izquierda los 3 principales `Inicio · Social · Editar` | separador | accesos directos `Feed · Explorar · Salas · Mi muro · Favoritos · Avisos · Widgets`. Hover: `translateY(-8px) scale(1.16)` spring 180 ms; tooltip con atajo; punto bajo lo abierto.
- **Ventanas**: salen del Dock (scale .7→1 + translateY 40, spring 340 ms), un clic las trae al frente, ✕ roja cierra, Esc cierra la de arriba. Varias a la vez.
- **Mi muro** (Dock): da vuelta tu card y abre el escritor al lado.

---

## Pantallas

### 1. Editor mobile — `Etapa 3c - Editor Mobile Studio.dc.html`
Canvas protagonista; la card ocupa el máximo alto disponible y se re-escala cuando se abre un panel.
- **Barra superior** (56 px, vidrio): ‹ salir · deshacer · rehacer · Card/Muro/Sala · vista previa · Publicar (punto ámbar = cambios sin publicar, verde = en vivo).
- **Edición directa**: tocar un elemento lo selecciona (recuadro blanco 1.5 px + etiqueta con su nombre). Aparece una **pastilla contextual** con sus acciones más usadas; segundo toque abre su panel. Doble toque en texto = editar texto. **Mantener apretado** sobre elementos superpuestos → menú «¿Cuál de estos?» con todos los que están debajo del dedo (miniatura + nombre + capa).
- **Handles**: girar (abajo, área 44) y tamaño (esquina, área 44). Bloqueado = sin handles + candado.
- **EDITAR (editor manual centralizado)**: lista de **todos** los elementos con buscador, agrupados (Identidad, Textos, Fotos, Stickers, Links, Deco), en orden de capas, con ↑↓, ojo (ocultar) y candado por fila. Tocar una fila selecciona el elemento aunque esté tapado u oculto.
- **Panel de propiedades** (ventana inferior con 2 alturas + «Listo»): pestañas por tipo de elemento:
  - Texto: Texto · Fuente · Color · Tamaño · Efectos · Animar · Alinear · Bloque · Posición
  - Foto: Cambiar · Forma · Efectos · Animar · Posición
  - Sticker: Cambiar · Opacidad · Animar · Posición
  - Imagen/Logo: Cambiar · Esquinas · Link · Opacidad · Posición
  - Redes: Redes (46 plataformas, usuario/link por red) · Íconos (colores originales o un color, tamaño, separación) · Animar · Posición
  - Botones: Botones (varios, texto+link) · Estilo (forma, relleno, color, letra) · Distribución · Al tocar · Posición
  - Contador de vistas: mostrar/ocultar
  - Posición (común): rotación, ancho, capa (al frente/subir/bajar/al fondo), bloquear, ocultar, duplicar, borrar.
- **Selector de fuentes**: buscador + categorías (Sans, Serif, Mono, Manuscrita, Impacto, Góticas) + cada nombre escrito en su fuente. Lista completa de `src/lib/fontList.ts` + `gothicFonts.ts`.
- **Card**: Fondo (color+opacidad / imagen o GIF / gradiente A-B-ángulo / blur) · Efectos (Brillos y reflejos: Holo, Reflejo, Canto metálico, Glitter, Strass, Polvo, Aura, Brillo · Borde y sombra · Retro: Scanlines, Ruido, Parpadeo, Aberración cromática — cada uno con sus parámetros reales) · Animar (Flotar, Respirar, Balanceo, Latido, Gelatina, Barrido de luz, Borde que corre, Entrada, Inclinación 3D, Profundidad, Agrandar, Spotlight) · Forma (esquinas, ancho, alto).
- **Muro** (editor propio): quién publica · reacciones · fondo (como la card / propio) · redondez · efectos (como la card / ninguno / propios) · fuente y color del texto · **botón del muro (forma, tamaño y posición; se arrastra)**.
- **Sala**: fondo (6) · reproductor · mascotas (hasta 3) · versiones (Mis salas).
- Borrar nunca confirma: toast «Deshacer» 5 s.

### 2. Editor desktop — `Etapa 4 - Editor Desktop.dc.html`
Tres zonas: **Mi card** (lista/capas, 280 px, izquierda) · canvas · **Inspector** (360 px, derecha, mismas pestañas que mobile). Barra de menú con Editar/Ver/Organizar y atajos (⌘Z, ⇧⌘Z, ⌘D, ⌫, ⌘]/⌘[, ⌘L, H, ⌘F, flechas = mover 1 px / ⇧ 10 px). Clic derecho sobre un elemento = menú contextual. Mínimo 900 px de ancho.

### 3. App shell — `Etapa 5 - App Shell.dc.html`
Inicio, Dock, Vos (lista agrupada: Actividad [Avisos, Escribir en mi muro] · myLand Pro · Ajustes [Apariencia, Idioma, Cuenta] · Ayuda [Guía, Novedades, Reportar un error, Términos y privacidad] · Salir en rojo), barra de menú y ventanas desktop. **Escritor de posts** con vista previa en vivo, Diseño ▾ (Mis diseños / Plantillas / Sin diseño / Crear — PRO) y estilo rápido (Fuente, Color, Globo, Animación: brillo, destello, arcoíris, rebote, ola, temblor). Tabla «Qué pasó con cada cosa de hoy» = mapa de reubicación de «Más», «Tu celular», AvatarDock y botones sueltos.

### 4. Social — `Etapa 6 - Social.dc.html`
- Barra: segmentado Feed/Explorar/Salas (mismo ancho) + campana.
- **Feed**: tira **Descubrir** grande al comienzo que **se desplaza con el contenido (no sticky)** · «¿Qué contás?» (escritor + «+ Fragmento»: Mi card / Mi sala / Reposteados; nada se sube) · posts con su diseño · ♡, responder inline (en el muro real del post), ⋯ (reportar/bloquear; propio: fijar/borrar) · bloques de reposts agrupados · sugeridos con etiqueta · salas en vivo con «Entrar» · pastilla «↑ N posts nuevos».
- **Explorar**: **grilla primero** (2 col mobile / 5 desktop), buscador, Tus favoritos, orden Para ti · Nuevas · Más visitadas · En vivo · Con holo (`src/lib/explore.ts`); pestaña Stickers (tocar = visor; mantener/clic derecho = repostear). DiscoverSwipe = botón secundario «experimental».
- **Salas**: «+ Abrir una sala» (tema, reglas, 30 min / 1 h / 3 h PRO, Todos / Con permiso, Mostrar en el Feed) · filtros Todas / Con lugar / Por terminar · chat con fijado, blinkies, tiempo restante, pedido de acceso · dueño: silenciar, sacar. Mobile: pantalla completa; desktop: lista | chat | personas.
- **Puentes**: cualquier avatar/card/participante abre una **vista previa** (hoja/ventana) sin perder el lugar: Favorito, Ver su sala, Escribir en su muro, «Está en la sala X › Entrar». Si un puente cambia de vista, aparece chip «‹ Feed».
- Salas claras: tinta `#5a1030`, fijado sobre `rgba(255,255,255,.6)`.

### 5. Perfiles, Pro y widgets — `Etapa 7 - Perfiles y Pro.dc.html`
- **Perfil ajeno**: barra flotante (‹ Explorar · @usuario + insignia · ♥ · ⋯ [copiar link, historia, escribir en su muro, ver Fragmentos, reportar, bloquear]) · su card con botón de muro · «Está en «Sala» · Entrar» · «Siguiente card» · tu Dock (Inicio vuelve a tu sala). Sin sesión: CTA «Hacé tu myLand gratis · Crear el mío · Entrar».
- **Planes**: Gratis · Pro US$3,49/mes · Fundador US$7,49/mes, límites de `src/lib/proCore.ts` (posts 280/450/650 car., imágenes 10/15/25, stickers 10/15/20, 100/150/250 MB, canciones 3, salas guardadas 3/5). Paddle; 14 días de garantía.
- **Paywall** contextual (música, diseño, mascotas, anillo) — aparece al guardar/usar, nunca al probar.
- **Estudio Pro** (una ventana, vista previa fija arriba): Caja (9 temas + Mi caja) · Globo · Blinkies (creador: texto, forma 150×20 / 88×31 / banner, fondo, letra, borde, movimiento, símbolos, al azar) · Mascota · Presets · Mis salas · Insignia (anillo y @ con estilo: solo Fundador).
- **Reproductor** (WMP 2003 / iPod / Cassette, color, tamaño, posición en celular, 3 canciones MP3 ≤ 8 MB) · **Mascotas de sala** (hasta 3) · **Personalizar mis salas** (estilos, tema, barra, globos, esquinas, marco, reglas fijadas).

### 6. Admin — `Etapa 8 - Acceso y Admin.dc.html`
**Fuera de alcance — NO rediseñar:** landing (`/`), login/registro (`/login`), reset de contraseña y setup (`/setup`). Ya funcionan y se mantienen tal cual.

- **Admin** (`/admin`, 404 para no-admins, cada acción revalidada con `admin_guard`): 11 secciones (Resumen, Retención, Comunidad, En vivo, Actividad, Usuarios, Muros, Favoritos y visitas, Espacio, Reportes, Historial). Desktop: barra lateral 220 px; mobile: chips. Banear pide motivo; Eliminar pide escribir el @; Renombrar valida; todo va a Historial. Reportes borrosos hasta «Ver»; Dejar / Borrar / Banear.

---

## Interacciones y movimiento
| Token | Duración / curva | Uso |
|---|---|---|
| fast | 120 ms ease | hover, color, opacidad |
| base | 200 ms `cubic-bezier(.2,.8,.2,1)` | contenido que entra (fade + 6–8 px) |
| press | 160 ms `cubic-bezier(.34,1.56,.64,1)` | scale .96 al apretar |
| sheet | 320 ms `cubic-bezier(.2,.8,.2,1)` | hojas; siguen al dedo 1:1 |
| window | 340–380 ms spring | ventana desde el Dock |
| exit | 160 ms `cubic-bezier(.4,0,1,1)` | todo lo que cierra |

`prefers-reduced-motion`: todo pasa a fundido de 120 ms; se pausan efectos de card y mascotas.

**Toasts**: mobile arriba (bajo la barra), desktop abajo sobre el Dock; 2,4 s (6 s si tienen acción). **Borrar nunca confirma** (Deshacer); se confirma solo lo irreversible (eliminar cuenta, terminar sala propia, acciones admin).

## Accesibilidad
Contraste texto ≥ 4,5:1 (tokens medidos sobre `--ml-panel`). Foco: anillo 2 px `#F5F5F7` + offset 2. Mínimo táctil 44 px (48 mobile). Campos en mobile a 16 px. Segmentados = `tablist`, interruptores = `role=switch`, elegido = `aria-pressed/selected`, toasts = `role=status`, botones de ícono con `aria-label`. Elegido = anillo + tilde (no solo color).

## Design Tokens
Archivo: **`myland-os.css`** (prefijo `--ml-`, oscuro por defecto, claro con `html[data-editor-theme]` — el mismo interruptor de `useEditorTheme`). Reemplaza `.gf-*`, `.mn-*` y `v6.css`.

- **Superficies**: bg `#121015` · panel `#1A191E` · panel-2 `#232228` · well `#0B0A0E` · línea `rgba(255,255,255,.08)` · vidrio `rgba(110,140,180,.22)` + `blur(24px) saturate(140%)`.
- **Texto**: `#F5F5F7` · 72 % · 58 %.
- **Controles (monocromo)**: primario `linear-gradient(180deg,#FFFFFF,#E9E9EE)` con texto `#121015`; secundario vidrio `rgba(255,255,255,.07)` + `inset 0 0 0 1px rgba(255,255,255,.14)`; todo control es píldora.
- **Estados**: rojo `#D9201F` (solo números de avisos) / texto destructivo `#FF7B7B`; verde `#8DD66F` (en vivo, guardado); ámbar `#FFB43B` (sin publicar); rosa marca `#FF5C9A`/`#E2367F` (nunca en controles); oro PRO `#FFE7A0→#E8B43A`, texto `#1B1206`.
- **Íconos del Dock**: gradientes por app (Inicio `#E3D2FF→#8A6BE8`, Social `#FF8FC4→#E2367F→#9B3FD6`, Editar `#FFE7A0→#E8963A`, Feed `#FFB3D3→#E2367F`, Explorar `#8FD3FF→#2A7FD1`, Salas `#9EE6C0→#2E9A63`, Mi muro `#C9C2B3→#7C7462`, Avisos `#FF8A8A→#D9201F`, Widgets `#B5C3D6→#56677E`) + `inset 0 1px 0 rgba(255,255,255,.45)`.
- **Ventana**: marco vidrio, título 13,5–15 px 700 con glow blanco, cierre rojo gel 40×22, interior opaco `#1A191E` radio 6.
- **Tipografía**: Geist (UI) / Geist Mono (atajos, datos). display 34/700 · title-1 24/700 · title-2 19/650 · title-3 16/650 · body 15/450 · callout 14/550 · footnote 13/500 · label 12/650 +6 % mayúsculas. Mínimo 12 px.
- **Espaciado** base 4: 2 · 4 · 6 · 8 · 12 · 16 · 20 · 24 · 32 · 48.
- **Radios**: 4 · 6 · 9 · 12 · 18 (hojas) · 13–14 (íconos) · píldora.
- **Elevación**: e1 grupos · e2 menús/toasts `0 18px 40px rgba(0,0,0,.55)` · e3 ventanas/hojas `0 28px 64px -16px rgba(0,0,0,.8)`.

## Breakpoints
`<360` compacto · `360–599` mobile · `600–899` tablet retrato · `900–1279` tablet apaisada / laptop chica · `1280–1679` desktop · `≥1680` desktop ancho (2 ventanas lado a lado).

## Estado (nuevo o a revisar)
- `social.view` (feed|explore|rooms) + scroll/filtros por vista (montadas), `social.back` (vista de origen del puente).
- `editor.selection`, `editor.panel {kind, tab}`, `editor.listQuery`; deshacer/rehacer ya existente.
- `dock.longPress` (mobile), `windows[] {kind, z}` (desktop).
- `composer {text, design, font, color, bubble, anim, attach}`.
- Evento opcional `bridge_open {from, to, kind}` para medir puentes (mejora futura).

## Assets
`prototipos/assets/`: logo, insignia Pro, stickers, mascotas (sprites 6–8 frames), avatares y fondo de ejemplo — todos copiados de `mnemo-app/public`. Íconos de redes: 18 vienen de `src/components/canvas/SocialIcons.tsx`; los otros 28 son glifos de línea simplificados (24×24, trazo 2,2) dibujados para el prototipo — al implementar, reemplazarlos por los logos oficiales de cada marca (p. ej. Simple Icons, CC0) en `SocialIcons.tsx`. Insignia Fundador: traer la del repo (el prototipo reutiliza la Pro).

## Files
- `README.md` — este documento.
- `DECISIONES.md` — decisiones cerradas.
- `myland-os.css` — tokens listos para importar.
- `prototipos/Etapa 1 - Arquitectura.dc.html` — auditoría y mapa de reubicación.
- `prototipos/Evaluación Social.dc.html` — comparación A/B de Social (decidido: B).
- `prototipos/Etapa 2 - Design System.dc.html` — tokens, controles y estados.
- `prototipos/Etapa 3c - Editor Mobile Studio.dc.html` — editor mobile + inventario de funciones.
- `prototipos/Etapa 4 - Editor Desktop.dc.html`
- `prototipos/Etapa 5 - App Shell.dc.html`
- `prototipos/Etapa 6 - Social.dc.html`
- `prototipos/Etapa 7 - Perfiles y Pro.dc.html`
- `prototipos/Etapa 8 - Acceso y Admin.dc.html` — solo Admin

## Orden de implementación sugerido
1. Tokens (`myland-os.css`) + componentes base (botón, segmentado, chip, interruptor, hoja, ventana, toast).
2. Shell: Dock mobile/desktop, barra de menú, Vos/Ajustes, Inicio (sin tocar el motor de la card).
3. Editor mobile (selección, pastilla, lista EDITAR, panel por tipo) → desktop (mismas piezas).
4. Social unificado + puentes + rutas.
5. Perfil ajeno, Pro/Estudio Pro, widgets.
6. Admin.
En cada paso: verificar contra el inventario de `Etapa 3c` que no se perdió ninguna función.
