# Historial de myLand (lo que antes estaba en CLAUDE.md)

> Movido el 2026-11-30 para achicar CLAUDE.md. Es el registro completo de decisiones y fases hasta esa fecha.
> Lo vigente está resumido en `CLAUDE.md`; si algo de acá lo contradice, manda CLAUDE.md.

# MNEMO — Contexto de proyecto para Claude Code

Este archivo documenta decisiones de producto y arquitectura ya tomadas. Toda
sesión nueva debe leerlo y verificar el estado real del repo (git log, código)
antes de escribir código — no asumir que lo implementado coincide con lo
planeado acá hasta confirmarlo.

## MNEMO — CURRENT PROJECT CHECKPOINT

> **CHECKPOINT VIGENTE (2026-10-07): implementación del diseño "MYLAND Editor v3" de
> Claude Design.**
>
> **Leer primero `docs/ux/menu-redesign/myland-editor-v3-plan.md`.** Ese documento
> es la fuente de verdad del trabajo en curso:
> - checkpoint (§ 1) y siguiente acción exacta;
> - Design System de MYLAND y relación con Claude Design;
> - fases `0 → A → B → C → D → F → E → G → H` (después `I`);
> - sistemas protegidos;
> - decisiones de Undo/Redo, temas, Layers y Grid;
> - riesgos y lo que queda fuera de alcance.
>
> **Estado:**
> - `main` = `origin/main` = el commit de la Fase I del plan v3 (incluye las Fases 1 y 2 del rediseño y las Fases 0
>   y A–I del plan v3). Antes del merge del 2026-10-12, `main` era `44f4acc`.
> - Branch de trabajo: **`feature/myland-editor-v3`**. Se mergea a `main` por fase y
>   solo con OK explícito del usuario.
> - Fase 0 (docs) hecha con el commit del checkpoint (`b5d40e2`).
> - **Fase A (temas Light/Dark/OG del editor, tipografía y controles) TERMINADA (2026-10-07)**,
>   commiteada y pusheada en `feature/myland-editor-v3`. **No mergeada a `main`.** Detalle y
>   pendientes en el plan (§ 1 y § 6, Fase A). Sin QA en navegador todavía.
>
> - **Fase B (selección única del editor, `EditorHost` fuera de ProfileCard, bottom sheet en
>   angosto) TERMINADA (2026-10-08)**, commiteada y pusheada en `feature/myland-editor-v3`. **No
>   mergeada a `main`.** Detalle y pendientes en el plan (§ 1 y § 6, Fase B).
>
> - **Fase C (controladores por objeto + deshacer/rehacer global) TERMINADA (2026-10-08)**,
>   commiteada y pusheada en `feature/myland-editor-v3`. **No mergeada a `main`.** Detalle en el
>   plan (§ 1 y § 6, Fase C).
>
> - **Fase D (shell del editor: rail, topbar de editor, dock flotante de 360px, "Tu sala" a
>   pedido, cuadrícula) TERMINADA (2026-10-08)**, commiteada y pusheada en
>   `feature/myland-editor-v3` (`64c863b`). **No mergeada a `main`.** Revisión de cierre (2026-10-12):
>   Regresiones y Visual/UX/A11y APPROVE WITH NOTES tras una ronda de correcciones (commit siguiente).
>   Detalle en el plan (§ 1 y § 6, Fase D).
>
>
> - **Fase F (inspector de la ProfileCard con el diseño nuevo: header, fila de chips con punto de modificado, secciones
>   numeradas, campo de fuente, Peso con pesos cargados, filas de efecto) TERMINADA (2026-10-12)**, commiteada y
>   pusheada en `feature/myland-editor-v3`. **No mergeada a `main`.** Revisión de cierre: Regresiones y
>   Visual/UX/A11y APPROVE. Sin QA en navegador real. Detalle en el plan (§ 1 y § 6, Fase F).
>
>
> - **Fase E (Layers: panel Capas en el dock desde el rail, orden real por capa, reordenar dentro de la capa, selector
>   Fondo/Medio/Frente, un paso de deshacer por cambio, doble click "traer al frente" persistido) TERMINADA
>   (2026-10-12)**, commiteada y pusheada en `feature/myland-editor-v3`. **No mergeada a `main`.** Revisión de cierre:
>   Regresiones y Visual/UX/A11y. Sin QA en navegador real. Detalle en el plan (§ 1 y § 6, Fase E).
>
>
> - **Fase G (Texto, Imagen y Music en el dock: "Editar" en texto e imagen, Music sin su panel flotante, Medidas para
>   imagen y texto, toolbars del lienzo movidas al inspector; sin opacidad de imagen por falta del campo) TERMINADA
>   (2026-10-12)**, commiteada y pusheada en `feature/myland-editor-v3`. **No mergeada a `main`.** Revisión de cierre:
>   Regresiones y Visual/UX/A11y APPROVE. Sin QA en navegador real. **Ojo (previo, no tocado):** el contenido del texto
>   libre se renderiza con `dangerouslySetInnerHTML` (XSS almacenado); tratarlo aparte. Detalle en el plan (§ 1 y § 6, Fase G).
>
>
> - **Fase H (navegación por partes: click 2 en una parte de la card abre ese objeto, contorno punteado y pastilla
>   "Editando X · esc volver" solo en el editor) TERMINADA (2026-10-12).** Revisión de cierre: Regresiones y
>   Visual/UX/A11y APPROVE. Sin QA en navegador real. Detalle en el plan (§ 1 y § 6, Fase H).
> - **Merge a `main` (OK del usuario, 2026-10-12):** las Fases 0 y A–H están en `main` (fast-forward desde
>   `feature/myland-editor-v3`). Las líneas de arriba que dicen "No mergeada a `main`" describen el estado al cerrar cada
>   fase.
>
> - **Fase I (ajuste a la cuadrícula: interruptor en Tu sala › Lienzo, drag / resize / flechas a la cuadrícula, Mayús
>   mientras se arrastra = libre, la tarjeta excluida) TERMINADA (2026-10-13)** e integrada a `main` con el OK del usuario.
>   Revisión de cierre: Regresiones y Visual/UX/A11y APPROVE. Sin QA en navegador real. Detalle en el plan (§ 6, Fase I).
>
> - **Menús "Liquid glass" (diseño "Menús de personalización mejorados" de Claude Design): Fases L0–L6
>   IMPLEMENTADAS (2026-10-14)** en `feature/myland-menus-v4` (desde `main`), commiteadas y pusheadas. **No
>   mergeadas a `main`.** Plan, adaptaciones (A1–A17), bitácora y QA pendiente en
>   `docs/ux/menu-redesign/liquid-glass-plan.md` (§ 4 y § 5). Sin QA en navegador real con login.
>   Selector de partes de la tarjeta por grupos Tarjeta / Perfil / Contenido, y efectos de texto (Sombra, Brillo,
>   Pulso, Contorno, Desenfoque) por cada texto con `card.effects.text` como dato heredado (decisiones del usuario,
>   2026-10-14). Temas nuevos del editor: Lima oscuro y Lima claro.
>   Botones con link estilo Linktree (`card.linkButtons` + `card.linkButtonStyle`, parte "Botones" en Contenido):
>   7.º bloque del motor, no estructural; render en `LinkButtonsBlock.tsx` + `src/lib/linkButtons.ts`, listos para
>   montarse en mobile (hoy `space_mobile` no los muestra; no se tocó).
>   **Motor de la tarjeta reescrito (2026-10-15, pedido del usuario):** dos formas elegidas por la posición de la foto
>   (nunca por la altura), grupo anclado, espacios fijos, íconos y botones debajo del texto, sin filas comprimidas,
>   medición real del texto y **tope de achique por contenido** (`profileCardLayout.ts`, usado por render, resize,
>   Ctrl/⌘+flechas y Medidas). Supera lo que dice "Arquitectura" sobre las 5 topologías, la PFP autoritativa sola,
>   Links "no estructural" y el growth con `extraBlocks`. Detalle en `liquid-glass-plan.md` § 4.
>   **Ese motor fue reemplazado el mismo día por el MOTOR LIBRE** (`cardSolver.ts` + `profileCardLayout.ts`;
>   `cardComposition.ts` se borró): posiciones libres, resolución de choques solo cuando existen (la foto nunca la
>   mueve otro bloque, cadena, elásticos con más líneas), guardado al soltar (`blockLayout: 2`) y tope = bloques
>   pegados en su orden. Detalle en `liquid-glass-plan.md` § 4.
>   **Merge a `main` (OK del usuario, 2026-10-15):** las Fases L0–L6, botones con link, temas Lima y el motor libre
>   están en `main` (fast-forward desde `feature/myland-menus-v4`). Sigue pendiente la QA con login en navegador real.
>   **La card siempre existe (decisión del usuario, 2026-10-21):** Supr/Backspace nunca la borra (ni sola ni en
>   multiselección); un MyLand editable que termina de cargar sin card recibe una en blanco (no es paso de deshacer);
>   "Card de presentación" salió del menú Agregar. Los botones con link suman "Peso" (pesos cargados) junto a la fuente.
>   Íconos de Links (Contenido › Íconos): Color (`linksIconColor`; un color viejo en `blockStyle.links.iconColor` se
>   mueve ahí al elegir otro), Opacidad (`linksIconOpacity`, 10–100 %, al pasar el mouse siempre 100 %) y Tamaño hasta 48 px.
>   **"Sobre mí" (2026-10-21, pedido del usuario):** texto libre de hasta 240 caracteres (`aboutText`, saltos de línea
>   respetados, texto plano) como 7.º texto (`TextRole` "about") y bloque propio del motor libre (`aboutAnchorX/Y`,
>   entre Visitas e Íconos), con fuente/tamaño/peso/interlineado/color (`about*`), efectos de texto, Estilo del bloque y
>   la alineación general de los textos (sin alineación propia). Parte "Sobre mí" en Perfil (7 partes: el selector pasó
>   a 7 columnas y los chips a 40 px). En un layout ya guardado aparece debajo de todo sin mover nada.
>   **Landing + Auth de Claude Design (2026-10-22, pedido del usuario):** `/` = "Landing v9" y `/login` = "Auth v4"
>   (proyecto https://claude.ai/design/p/d3083c63-8eb8-4522-8b29-097c7c97649b), convertidos 1:1 desde los `.dc.html`
>   (clase de lógica + template → TSX) a `src/components/site/` con `design-import/landing-auth/tools/regen.sh`
>   (reproduce los archivos byte a byte; para re-sincronizar, reemplazar los `.dc.html` y correrlo). CSS del DS scopeado
>   en `.ml-site`. Funcional: nombre real contra `profiles` (`siteAuth.ts`), Reclamar → `/login?mode=register&handle=`,
>   email+contraseña, Google, "¿Te la olvidaste?" (`/reset-password`), reenviar, logueado → `/dashboard`; el nombre
>   reclamado viaja en la metadata del usuario y `/auth/callback` crea el perfil con él al confirmar el email. Sin
>   Privacidad/Términos (decisión del usuario). Assets en `public/landing/`; `three` (objetos 3D) como dependencia.
>
>   **Social, chat y notificaciones ELIMINADOS (2026-10-26, pedido del usuario):** sin pestaña SOCIAL, chats flotantes,
>   SocialDock, seguidores/seguidos, Señales, `/browse`, mensajes anónimos (`/api/anonymous-message`) ni `PublicCanvas.tsx`
>   (solo lo usaba `/browse`). `CanvasBoard` ya no tiene `view` (siempre el lienzo); `?view=chats` cae en el lienzo. Se
>   conservan `SocialIcons.tsx` (íconos de Links), el tipo legacy `"social"`/`SocialCardWidget` (datos guardados, P4B),
>   Guestbook, Visitas y `link_clicks`. **Las tablas de Supabase NO se borraron** (`chats`, `chat_participants`,
>   `chat_windows`, `messages`, `followers`, `favorites`, `element_pins`, `anonymous_messages`): el código ya no las lee;
>   borrarlas es un SQL aparte, con OK del usuario.
>
>   **Mobile = solo vista (2026-10-26, decisión del usuario):** en un celular (User-Agent, `src/lib/deviceGate.ts`)
>   `/login`, `/dashboard` y `/setup` muestran `DesktopOnly` ("Abrí myLand en una compu"; con sesión, "Ver mi perfil").
>   El perfil público usa el MISMO `CanvasBoard` de escritorio (misma `ProfileCard`, efectos e imágenes) con
>   `mobileFit` (`src/lib/mobileFit.ts`): recorte = la card + un halo (`24 + 0.2·ancho`) con lo que lo toca (marcos),
>   alcance máximo de 0,6× la card por lado, Music lejano acomodado debajo de la card; escala que entra el recorte pero
>   nunca achica la card por debajo del ancho de la pantalla (tope 1,3); scroll vertical y pinch zoom; sin topbar. La
>   card usa su posición guardada (no se recentra). Medido después del montaje (el servidor no sabe el ancho).
>   **Supera la regla "no tocar mobile legacy":** `MobilePublicCanvas.tsx` se borró; el modo `space_mobile` y
>   `mobileMerge.ts` quedan en `CanvasBoard` sin entrada en la UI (limpieza pendiente, con OK del usuario).
>
>   **Seguridad, storage y Publicar (2026-10-26, pedido del usuario):** texto libre siempre como texto (`safeText.ts`,
>   XSS); `/auth/callback` solo redirige a rutas propias y valida el nombre reclamado (`src/lib/handles.ts`); headers de
>   seguridad en `next.config.ts`; `/api/canvas` (sin uso) borrada. **Storage:** borrar no elimina archivos al instante
>   (deshacer los recupera); uploads validados (`uploadRules.ts`: imágenes 15 MB, MP3 20 MB, fuentes 5 MB) y en la carpeta
>   `<uid>/` (si el bucket la rechaza, a la raíz); limpieza diaria `POST /api/storage/cleanup` desde el editor
>   (`runStorageCleanup.ts` + `cleanupPlan.ts`): borra solo archivos sin uso en NINGÚN dato del usuario (salas, ops
>   pendientes, perfil; `extractAssetPaths.ts` escanea todo campo) y con más de 24 h. **Publicar de verdad**
>   (`publishedState.ts`): la fila `space` guarda `published` (lo que se publicó); el perfil público muestra eso; la
>   compactación lo conserva; una fila sin `published` se ve como antes. El SQL de seguridad ya se aplicó
>   (2026-10-27, ver abajo).
>
> **Ideas del usuario para trabajar después (2026-10-26, no implementar sin OK):**
> - ~~**Bug:** borrar una imagen y deshacer la dejaba invisible~~ ARREGLADO (2026-10-26): el editor borraba el archivo del
>   storage al instante; ya no (los huérfanos van a `queueOrphanedAssets`).
> - ~~**Marcos de la card**~~ HECHO como **Stickers** (2026-10-27, ver abajo).
>
>   **Stickers (2026-10-27, decisión del usuario):** Tarjeta › Stickers (`card.stickers`, máx. 8). Imágenes/GIFs pegados
>   a la card, dibujados dentro de las capas de flotación / agrandar / inclinación de `CardLayers` (`back` / `front`),
>   así se mueven con ella; NO heredan borde/sombra/brillo/retro. Siempre fantasmas (`pointerEvents: none`). Geometría
>   relativa a la card (`stickerGeometry.ts`: x/y fracción de ancho/alto, w fracción del ancho, `aspect`), pueden salir
>   hasta 25 % por lado. Menú (`ProfileStickersMenu.tsx`): Agregar sticker, **Editar / Aplicar** (store
>   `stickerEditing.ts`; salir de la sección aplica) y lista por capas con la fila "Tarjeta": arriba = delante, abajo =
>   detrás (arrastrar o Alt+flechas), ocultar y borrar. Edición en la card (`CardStickers.tsx` › `StickerEditor`): área
>   punteada, elegir (Mayús suma), mover juntos, escalar desde una esquina, rotar (Mayús = 15°), Supr borra, flechas
>   mueven, Enter/Esc aplican; la card queda quieta y no responde; cada gesto = un paso de deshacer. El recorte mobile
>   incluye siempre los stickers (`mobileFit.ts`).
>
>   **Sin scroll (2026-10-27, decisión del usuario):** la sala es UNA pantalla. Su área = 2560×1440 centrada en la card
>   (`src/lib/roomBounds.ts`); lo que queda entero afuera son restos del scroll viejo (lienzo de 3000 px): el perfil
>   público no lo dibuja (`dropOutsideRoom`) y el editor lo saca al cargar (`dropOutsideRoomElements`, se guarda sin eso
>   en el próximo guardado). Vista pública de escritorio: la card centrada bajo la barra, tamaño real salvo que no entre
>   (`desktopViewFit`), la sala alrededor como la armó el dueño, cortada por la pantalla; la card NO se recentra según
>   la pantalla de quien mira (su posición guardada). Celular: `mobileView` muestra todo el recorte si la card queda
>   ≥ 80 % del tamaño que tendría llenando la pantalla; si no, la card (con sus stickers) llena la pantalla; centrado,
>   sin scroll.
>   **Celular = solo la card (2026-10-27, decisión del usuario):** reemplaza el recorte con halo y la regla del 80 %: el
>   celular muestra SOLO la card y sus stickers (sin imágenes, textos sueltos, Music ni widgets viejos), lo más grande
>   que entre (margen 16 px, tope 1,6×), centrada, sin `clip-path`. El alto es el que la card dibuja de verdad en el
>   teléfono (`data-profile-card`, medido con ResizeObserver; puede superar `card.h`), así nada se corta
>   (`mobileFit.ts` › `cardViewRect` + `mobileView`).
>   **Music fuera de la app (2026-10-27, decisión del usuario):** la única música es la de la sala (Tu sala › Ambiente,
>   `spaceMusic`). "Music" salió de Agregar; el editor saca los reproductores al cargar (se guarda sin ellos; sus MP3
>   los limpia la limpieza diaria) y el perfil público no los dibuja. El código del widget queda sin entrada. **Stickers:** guardan `refW/refH` (tamaño de la card al acomodarlos); al cambiar la card, el centro
>   conserva su lugar y el tamaño escala por el MENOR de los dos cambios, siempre dentro del área (antes crecían con el
>   ancho y podían volverse gigantes).
>
> **TRASPASO (2026-10-27) — leer primero en una sesión nueva.** La sesión anterior terminó acá para abrir una con
> acceso a Supabase (conector o `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` en el entorno). Último commit de esa sesión:
> `0220958` (celular = solo la card; Music fuera de la app). Lo conversado y pendiente:
> - **Storage con basura:** el bucket `canvas-assets` ocupa ~500 MB de 1 GB con 2–3 perfiles. Probable basura: archivos
>   de antes de los arreglos de storage (reemplazos, borrados, pruebas), archivos en la RAÍZ del bucket que la limpieza
>   diaria no alcanza (solo borra raíz anotada en `storage_cleanup_queue`), fotos/MP3 subidos sin achicar, MP3 de los
>   Music sacados. **Plan:** 1) solo LEER: peso por carpeta (`storage.objects`, `metadata->>'size'`), archivos sin uso
>   en NINGÚN dato (`canvases.data` incluido `published`, `canvas_ops`, `profiles`; misma regla que
>   `extractAssetPaths.ts`) y con más de 24 h; 2) mostrarle al usuario el resumen; 3) borrar SOLO con su OK.
> - **Revisar con acceso:** que `docs/security/supabase-hardening.sql` esté corrido (RLS de tablas y bucket);
>   índices de `canvas_ops (user_id, canvas_type)`, `canvases (user_id, type)`, `profiles (handle)`, `profile_views`.
>   Nada se cambia sin OK del usuario.
> - **Escalar (decidido conversando, NO implementado todavía; arrancar con OK):** 1) achicar imágenes al subirlas
>   (lado máx. ~2000 px, WebP; GIFs intactos) — es lo que más baja tráfico y storage; 2) cache largo en las imágenes;
>   3) avisos de errores (Sentry o similar); 4) 404 propia y vista previa al compartir el link (OG); 5) límite de
>   registros/intentos de login. Más adelante, si el tráfico de imágenes crece: solo los ARCHIVOS a Cloudflare R2
>   (base y login quedan en Supabase). No migrar de Supabase: el costo es el tráfico de archivos, no la base.
> - **Pendiente del usuario:** correr el SQL de seguridad; SMTP propio en Supabase (el de fábrica manda muy pocos
>   mails por hora: los registros fallan); pasar a Supabase Pro (y Vercel Pro, Hobby es no comercial) antes de un canje
>   grande; elegir cómo cobrar (Stripe no abre cuentas argentinas directo; anual baja mucho la comisión fija).
> - **Cuentas que se le dieron (estimadas):** con imágenes achicadas, 1000 usuarios ≈ 40–80 USD/mes de Supabase
>   (100–150 con todo); 10.000 ≈ 450–550 (100–150 con R2). Pro ≈ 8 GB base, 100 GB archivos, 250 GB tráfico/mes.
>   Comisión de cobro a 3 USD/mes ≈ 13 %; anual ≈ 3–4 %.
>
> **Storage, imágenes y seguridad (2026-10-27, con acceso a Supabase por el conector):**
> - Basura borrada: 508 archivos sin uso en NINGUNA tabla (y con +24 h), 552 MB → 89 MB, con una función temporal
>   `storage-gc-once` (ya reemplazada por una que responde 410). `pg_net` quedó activado.
> - **Imágenes achicadas al subir** (`src/lib/storage/shrinkImage.ts`): lado máx. 2560 px (`IMAGE_MAX_SIDE`), WebP
>   (JPEG si el navegador no escribe WebP y la foto no tiene alfa); GIF/SVG intactos; si no achica, va el original.
>   Subidas con `cacheControl` de 1 año (nombres UUID, inmutables) y `contentTypeFor` (el bucket filtra tipos).
> - **Máx. 10 imágenes por sala** (`src/lib/canvasLimits.ts`): subir/arrastrar/pegar archivos, pegar/duplicar y la
>   galería vieja respetan el tope y avisan; una sala que ya tenía más las conserva. Stickers no cuentan.
> - **Seguridad: `supabase/migrations/20261027000000_security_hardening.sql` APLICADA (2026-10-27, la pegó el usuario en
>   el SQL Editor: el conector pide una confirmación que no le llega) y verificada. Cierra la policy `Service role bypass` de `profiles`
>   (cualquiera podía crear/editar/borrar cualquier perfil), quita las policies de las tablas de features borradas,
>   crea `storage_cleanup_queue` (no existía: la cola de limpieza no andaba) y limita el bucket (20 MB, tipos,
>   escritura solo en la carpeta propia). Quedan avisos menores del linter: `pg_net` en `public` (se puede borrar,
>   ya no se usa), "leaked password protection" apagado (switch en Auth del panel) y tablas viejas sin policies (a
>   propósito).
>
> **Mails (2026-10-27):** Resend configurado con `myland.lol` (DNS en Hostinger: DKIM `resend._domainkey`, CNAME `rsend`
>   y `send`, DMARC `p=none`), dominio verificado, región São Paulo. Supabase Auth usa SMTP propio (`smtp.resend.com:465`,
>   usuario `resend`, remitente `myLand <hola@myland.lol>`). `RESEND_API_KEY` (solo envío) está en el entorno de Claude.
>   Límite de Auth: 30 mails/hora (subirlo en Authentication › Rate Limits si hace falta).
>   **Mail de bienvenida** (`supabase/migrations/20261027010000_welcome_email.sql`, aplicada): trigger en `profiles`
>   cuando el perfil queda real (`onboarding_completed` y handle no `temp_`), Google o mail. Una vez por usuario
>   (`welcome_emails` + `Idempotency-Key`), por `pg_net` a la API de Resend con la clave en Vault (`resend_api_key`), sin
>   frenar nunca el registro. Los usuarios previos quedaron marcados (no lo reciben). Probado con `abutiyt`.
>
> **Para los primeros usuarios (2026-10-27, pedido del usuario):**
> - **`/setup` nuevo** (`src/components/site/SetupScreen.tsx`, mismo vidrio que Auth v4): tras Google se elige
>   `myland.lol/<nombre>`; el `SetupFlow` viejo de 3 pasos se borró.
> - **Celular puede crear cuenta y reclamar nombre** (`/login` y `/setup` sin bloqueo); `/dashboard` en el celular
>   muestra `MobileClaimed` ("¡Es tuyo! … entrá desde una compu"). El editor sigue siendo solo de compu.
>   `DesktopOnly.tsx` pasó a `MobileClaimed.tsx`.
> - **Sin marco blanco**: el anillo de foco del lienzo solo con Tab (`[data-kbd-nav]` en `<html>`, CanvasBoard).
> - **Tutorial de primera vez** (`EditorTour.tsx`, clave `mnemo_tour_v2`): oscurece todo salvo lo que hay que tocar;
>   card → "Tocá cualquier ELEMENTO dentro de la TARJETA…" → Agregar → Publicar; avanza con lo que hace el usuario;
>   "Saltar tutorial". Reemplaza el overlay viejo en inglés (`OnboardingOverlay`/`useOnboarding` borrados).
> - **Banner BETA + "Reportar un error"** (`src/components/beta/BetaBits.tsx`): banner cerrable en landing, login y
>   editor (pastilla abajo en celular); el botón del editor guarda en `bug_reports` y la base manda mail a
>   `bautistagutierrezdead@gmail.com` (`supabase/migrations/20261027020000_bug_reports.sql`, aplicada).
> - **Vista previa al compartir** (`src/app/[handle]/opengraph-image.tsx` + `src/lib/ogCard.ts` +
>   `src/server/ogImages.ts`): la card publicada simplificada (foto, nombre, @, frase, colores) sobre el color de la
>   sala; las fotos pasan por `sharp` a PNG (next/og no lee WebP). `metadataBase` = https://myland.lol.
>
> **Bug de `/setup` en bucle (2026-10-27, arreglado):** quien confirmaba el mail en OTRO dispositivo (o desde un
>   mail reenviado) nunca pasaba por `/auth/callback` con código → quedaba logueado SIN fila en `profiles`; la landing
>   lo mandaba a `/dashboard` → `/setup`, y el update de `SetupScreen` no tocaba ninguna fila (sin error) → otra vez
>   `/setup`. Ahora `src/server/ensureProfile.ts` crea la fila que falte (nombre reclamado de la metadata, si no un
>   `temp_`) en callback, `/dashboard` y `/setup`, y `SetupScreen` verifica que el update tocó una fila. También se
>   cortó `markActive` (escribía columnas que no existen: un 400 por edición).
>
> **Celular y vista previa (2026-10-28, pedido del usuario):**
> - **Transparencia en el celular:** la card transparente/vidrio no dejaba ver nada porque el celular solo dibujaba la
>   card. Ahora `fitRoomToCard` conserva las imágenes y textos libres que están DETRÁS de la card (z menor) y la tocan,
>   dibujados recortados a su forma (`cardClipPath` + `BehindCardClip` en CanvasBoard). Además, en la vista pública el
>   **wallpaper sigue a la sala** (posición/escala del `viewFit`), no a la esquina de la pantalla: detrás de la card se ve
>   la misma parte del fondo que en el editor, en cualquier pantalla.
>   **Reemplazado el mismo día (decisión del usuario):** el celular dibuja TODA imagen o texto libre público que toque
>   la card (delante o detrás, cualquier tamaño, sin mínimo), ENTERO y como en la compu (sin recorte a la card; se
>   borraron `cardClipPath` y `BehindCardClip`). El zoom y el recorte siguen calculándose SOLO con la card y sus
>   stickers: lo que no entra se corta en el borde de la pantalla. Las imágenes no usan nada de los stickers.
> - **Sin saltito de scroll:** la vista pública usa `100dvh` también como mínimo, y `html, body` sin overflow ni rebote.
> - **Inclinar en el celular:** si la card tiene Inclinación / Agrandar / Brillo / Foco, el dedo hace lo que el cursor
>   (`useCardInteractions` › `onTouch*`, `touch-action: none` sobre la card) y el giroscopio inclina la card
>   (`useGyroTilt`; en iPhone el primer toque pide el permiso de movimiento). Se ignoran los eventos de mouse que el
>   celular dispara tras un toque.
> - **Stickers:** máximo 10. Los de "delante" quedan encima de TODO (antes los bloques con z-index propio —logo,
>   botones— los tapaban): la capa de contenido de `CardLayers` lleva `isolation: isolate` (también arregla los retro).
> - **Vista previa al compartir:** la imagen salía en PNG de ~1,1 MB (WhatsApp descarta las de más de ~300 KB) y el
>   link pasaba por la redirección `myland.lol` → `www`. Ahora JPEG (`ogJpeg`, 50–200 KB) con cache, `metadataBase`
>   = https://www.myland.lol, y título/descripción por perfil (la consulta pedía una columna `photo` inexistente y
>   siempre caía en "myLand").
>
> **iPhone, GIFs y storage (2026-10-28, segunda tanda):**
> - **Transparencia en iPhone:** en Safari la card transparente se veía bien durante la animación de entrada y
>   "se volvía opaca" al terminar. La capa de inclinación tenía SIEMPRE un `perspective()/rotateX()` (capa 3D
>   permanente, aun con la inclinación apagada). Ahora `CardLayers` usa `transform: var(--tilt-tf, none)` y
>   `useCardInteractions` pone la transformación 3D solo mientras la card está inclinada; quieta = plana. Pendiente:
>   confirmarlo en un iPhone real.
> - **GIFs:** máximo 8 MB (`GIF_LIMIT_MB`). Después de subirlo, `POST /api/media/optimize` lo convierte en el
>   servidor (`sharp`) a WebP animado de lado máx. 800 px, calidad 60 (un GIF real de 6,7 MB → 2,4 MB, sin diferencia
>   visible, transparencia intacta), sube `<uid>/<uuid>-gif.webp`, borra el original y devuelve la URL nueva; ante
>   cualquier falla queda el original. `isGifSrc()` mantiene la etiqueta "GIF" en el editor.
> - **Tope por usuario:** la policy `ml_assets_insert_own` del bucket rechaza subir si la carpeta del usuario ya tiene
>   100 archivos (`storage_user_file_count`); el editor avisa.
> - **Limpieza diaria de TODOS los usuarios** (`supabase/migrations/20261028000000_storage_quota_and_daily_gc.sql`,
>   aplicada): `pg_cron` `storage-gc-daily` (07:17 UTC) → edge function `storage-gc` (`supabase/functions/`,
>   `verify_jwt` apagado: valida el secreto `storage_gc_secret` de Vault vía `storage_gc_candidates`) → borra por la API
>   los archivos que no menciona ninguna sala / op / perfil y tienen +24 h (hasta 500 por día). Primera pasada:
>   54 archivos, 34,6 MB (167 → 133 MB).
>
> **Correcciones (2026-10-28, tercera tanda):**
> - **Stickers en 3 niveles** (`stickerLevel` en `CardStickers.tsx`): detrás (`!front`) · delante (`front`: sobre el fondo
>   de la card y DEBAJO de los bloques con z-index propio — foto, textos, botones, logo; así los diseñaron los dueños) ·
>   **encima de todo** (`front` + `over`, slot `over` de `CardLayers` con z-index 50: un marco). Se sacó el
>   `isolation: isolate` de la capa de contenido (hacía que "delante" tapara todo en cards ya armadas, p. ej. `drakovin`,
>   `zaid`). Menú: botón "encima de todo" por sticker; pasar un sticker detrás le saca `over`.
> - **Vidrio implícito:** `getProfileCardEffects` ponía `glass` por defecto a toda card sin `bgColor/bgImage` legacy,
>   aunque el dueño hubiera elegido su color en `effects.bg` (p. ej. `sorceror`): en iPhone se veía el desenfoque de 20 px
>   y la card "dejaba de ser transparente". Ahora con `effects.bg.color/image` propio no hay vidrio implícito.
> - **Animaciones de entrada** del perfil público con relleno `backwards` (antes `both`): el `both` dejaba la animación
>   aplicada para siempre, y en Chrome eso anulaba el vidrio en la vista pública (distinto del editor y de Safari).
> - **Degradé animado ("brillo" con degradé):** antes animaba una propiedad CSS registrada (`@property`) dentro del
>   degradé y en Safari/WebKit el texto se pintaba como un BLOQUE. Ahora: dos períodos del degradé sobre un fondo del
>   doble de tamaño en el eje (`gradientFlowAxis`: x / y / xy según el ángulo) y `background-position` animado
>   (`mnemo-text-gradient-flow-x|y|xy`). Con animación por letra + degradé + brillo, cada letra muestra su porción del
>   degradé QUIETA (rebota igual). `-webkit-text-fill-color: transparent` en todo texto con degradé.
>
> **Giroscopio más notorio (2026-11-04):** `useGyroTilt` llega a ±0,8 de la inclinación máxima con 14° de giro del
>   teléfono (antes ±0,5 con 25°) y se re-centra más lento (0,004 por evento): en el celular el 3D casi no se veía.
>   Pendiente: confirmarlo en un iPhone real.
>
> **Celulares viejos (2026-10-28):** un iPhone X veía el perfil gris oscuro. Next 16 compila por defecto para
>   Safari ≥ 16.4 (su runtime usa class static blocks); en un Safari más viejo el JS no arranca y la vista pública queda
>   oculta (`visibility: hidden` hasta medir; el contenido se carga en un efecto, el servidor no lo dibuja). Arreglo:
>   `browserslist` en `package.json` (Chrome 87, Edge 88, Firefox 78, Safari/iOS 14): 0 static blocks y 0 lookbehind
>   en los chunks. No borrarlo. Pendiente: confirmarlo en ese iPhone.
>
> **Card estirada en otros dispositivos (2026-10-28, `zaid`):** el bloque del nombre quedaba a 3 px de la foto (el motor
>   pide `BLOCK_GAP` = 8) porque la frase medía unos px más en el celular que en el Windows del dueño. El alto mínimo
>   (`compactVertical`, solo vertical) lo mandaba DEBAJO de la foto y la card pasaba de 439 a 515: el nombre cambiaba
>   de lugar y las imágenes del borde parecían subir (el estiramiento ya existía; las imágenes en el celular lo hicieron
>   visible). Arreglo en `cardSolver.ts` › `compactVertical`: dos bloques lado a lado con menos de 8 px se separan de
>   costado hasta 8 px antes de apilarse (la foto nunca se mueve). Barrido de todos los perfiles publicados: solo cambia
>   `zaid` (vuelve a 439). **Causa de fondo sin arreglar (decidir con el usuario):** el primer `@import` de Google Fonts
>   de `globals.css` se pierde en el build (Space Mono, DM Sans, Syne, Playfair, Bebas, Newsreader, Archivo NO cargan
>   en ningún perfil; cada dispositivo usa su fuente de reemplazo). Arreglarlo cambia el aspecto de muchas cards.
>
> **Avisos de errores (Sentry, 2026-10-29):** `@sentry/nextjs` en `src/instrumentation-client.ts` (navegador) y
>   `src/instrumentation.ts` (servidor, `onRequestError`); `ErrorBoundary` reporta los errores que atrapa. Solo errores:
>   sin trazas de rendimiento, sin replay, sin datos personales. **Apagado hasta que exista `NEXT_PUBLIC_SENTRY_DSN`**
>   en las variables de Vercel (lo carga el usuario). Sin subida de source maps (los errores llegan con código
>   minificado; agregarla con `withSentryConfig` + token si hace falta). Probado con un DSN local: el evento sale.
>
> **Crews ELIMINADOS (2026-11-03, decisión del usuario):** el sistema entero (salas de crew, avisos, roles, accesos
>   directos en la barra, notificaciones, chip/tag en la card, `/c/*`, `/crews`) se sacó como si nunca hubiera existido.
>   El código volvió al estado anterior (`ad59d29`); la base se limpia con
>   `supabase/migrations/20261103000000_remove_crews.sql` (borra tablas y funciones `crew_*`, el cron `crew-posts-gc`, las
>   claves `crew*` de las cards y deja `storage_gc_candidates` sin crews). Se conserva un arreglo general que nació ahí:
>   las WebP/PNG animadas no se "achican" al subir (`isAnimatedImageHeader` en `uploadRules.ts`, usado por
>   `shrinkImage.ts`). No reintroducir crews sin pedido explícito.
>
> **Buscar cards (2026-11-03, pedido del usuario):** lupa "Buscar" en la barra izquierda del editor (entre Capas y Tu
>   sala) → panel en el dock (`SearchPanel.tsx`, target `"search"` de `editorSelection`, sobrevive a cualquier
>   selección como Capas). Busca por @usuario o nombre en `GET /api/search?q=` (`src/lib/userSearch.ts`: limpia la
>   consulta, escapa `%`/`_`, ordena handle exacto → empieza con → nombre → palabra; máx. 20). Solo perfiles reales
>   (sin `temp_`, onboarding hecho) con sala; cada fila muestra la foto, el nombre y los colores de la card PUBLICADA
>   (`publicStateOf` + `ogCardOf`) y abre `/<handle>` en otra pestaña.
>
> **Cards de colección (2026-11-04, pedido del usuario: "somos una card, un núcleo"; foco en efectos, no en red social):**
>   - **Colección** (primera sección de Tarjeta › Efectos, `src/lib/cardFoil.ts`): **Holográfico** (`effects.holo`:
>     acabado Arcoíris / Glitter / Metal / Galaxia, intensidad, "Toda la card" o "Solo fondo", "Moverse solo") y
>     **Reflejo** (`effects.glare`: intensidad, tamaño). Siguen una "luz" (`--lx/--ly/--la` en la card) que mueven el
>     mouse, el dedo y el giroscopio (`useCardInteractions` / `useGyroTilt`, aun sin Inclinar 3D). Sobre card oscura
>     suman luz (color-dodge / screen); sobre card clara tiñen (multiply). La máscara va en la lámina misma (una
>     máscara en el padre aislaría el blend). **Entrada** (`effects.entrance`: Aparecer / Subir / Pop / Voltear / Caer
>     / Girar, duración, "Destello al entrar", botón "Ver entrada" en el editor): reemplaza el reveal por defecto del
>     perfil público; usa `translate/scale/rotate` sueltos (no pisa el `transform` de la card). Todo apagado si falta
>     el campo: ninguna card existente cambia. Music no los ofrece (matriz de capacidades).
>   - **Compartir como historia** (`src/components/share/ShareCardDialog.tsx`, `src/lib/export/`): botón en la barra
>     del editor y pastilla "Compartir" abajo a la derecha del perfil público (para cualquiera). Imagen JPEG o video de
>     6 s, 1080×1920: el fondo de la sala (mosaico a la escala de la card), la card entrando, girando apenas y con el
>     holo / reflejo moviéndose (`storyRender.ts`, cuadros deterministas). La card es UNA foto del DOM
>     (`html-to-image`, sin sus capas holo/glare ni la chrome); las `<img>` pasan a fotos quietas solo durante la
>     foto (los GIF gigantes no se dibujaban). **Desde 2026-11-04 incluye las imágenes y textos sueltos de la sala
>     que TOCAN la card** (`data-room-el` en CanvasBoard; la foto se toma del lienzo corrido, solo con la card y eso),
>     las animaciones se congelan en el cuadro actual durante la foto (`freezeAnimations`) y en Safari/iPhone la foto se
>     toma dos veces (la primera sale sin imágenes ni el canvas del strass). Las historias se arman en el navegador y
>     se descargan / comparten: no se sube ni se guarda nada en la base ni en el storage. Video: WebCodecs H.264 +
>     `mp4-muxer`; si no hay, MediaRecorder en tiempo real (H.264 MP4 si el navegador puede, si no WebM). En el celular
>     usa el menú de compartir (Instagram › Historia); en la compu descarga.
>   - El aviso BETA del editor se oculta mientras el panel lateral está abierto (tapaba los botones de la barra).
>   - Sin QA en un iPhone / Android real (giroscopio, compartir a Instagram).
>   - **Feedback del usuario (2026-11-04) — NO implementado, anotado:** los efectos de Colección "se ven genéricos"
>     (la Galaxia sobre todo). **Queda el Reflejo** (le gusta). **Aprobado para después: "holo de verdad"** como las
>     cards de colección: brillo por zonas (solo la foto / solo el borde / todo menos la foto, tipo "reverse holo"),
>     acabados reales (rayos verticales, arcoíris "rainbow rare", relieve/textura grabada que aparece solo donde pega la
>     luz, oro), foil que se sale del recuadro de la foto; reemplaza los 4 acabados actuales (Galaxia se va).
>     Referencia: simeydotme/pokemon-cards-css. **Antes de empezar, el usuario quiere decidir un set de animaciones /
>     efectos más destacables (no genéricos)** — no arrancar nada de esto sin su OK sobre la lista final.
>     **Lista que va armando el usuario (2026-11-04):** SÍ: Reflejo (ya existe), Holo de verdad, **Relieve en los
>     textos** (nombre/textos grabados, tipo Ultimate Rare de Yu-Gi-Oh, la luz se mueve sobre el relieve), **Fantasma**
>     (card pálida/plateada tipo holograma, brillo solo en los bordes, tipo Ghost Rare), **Imagen lenticular** (2–3
>     fotos que cambian al inclinar, mouse o giroscopio), **Acabados de figuritas** dentro del Holo de verdad (Hielo
>     quebrado / Cracked Ice, Refractor, Mojo). NO: Frame Break. Lo demás propuesto (paralelos numerados 1/1, autógrafo,
>     estuche de coleccionista, revelado tipo sobre, desarmar/armar, quemar y aparecer, visitante premiado, etc.) no fue
>     elegido todavía. Implementar solo con su OK.
>   - **IMPLEMENTADO (2026-11-04, noche) — Colección v2** (`cardFoil.ts`, `CardLayers.tsx`, `CardGlitter.tsx`,
>     `ProfileCard.tsx`, menú en Tarjeta › Efectos › Colección):
>     - **Holo de verdad** (`effects.holo`): 7 acabados — Rayos, Arcoíris secreto, Relieve (textura grabada), Oro, Hielo
>       quebrado, Refractor, Mojo — hechos con capas de fondo (texturas quietas + colores que siguen la luz) y una máscara
>       radial en la luz; zonas `scope`: Toda / Fondo (debajo del contenido) / Foto (dentro de la foto) / Borde (4 tiras,
>       el patrón alineado). Los acabados viejos se mapean: glitter→cracked, metal→refractor, galaxy→mojo (`holoStyleOf`).
>     - **Relieve en los textos** (`effects.emboss`): sombras claras/oscuras en `em` según la luz, sumadas a las de cada
>       texto (`withEmboss`). **Fantasma** (`effects.ghost`): contenido gris/pálido (filter), velo lechoso con brillo pastel
>       y canto iridiscente. **Lenticular** (`effects.lenticular.images`, hasta 2 extra): la foto cambia al inclinar
>       (opacidad por `--lx`). **Glitter** (`effects.glitter`): destellos SVG sobre cada texto (medidos con un Range, en una
>       capa hermana de la fila para que no se corten). **Strass** (`effects.strass`): piedras SVG a lo largo del borde
>       redondeado y destellos que solo se ven cerca de la luz.
>     - **"Moverse solo"** ahora mueve la LUZ (rAF en `useCardInteractions`, frena con reduced motion y pestaña oculta),
>       para holo / fantasma / strass. **Importante:** el reposo 3D se decide SOLO por la inclinación (`tiltSettled`): con
>       la luz moviéndose la card quedaba siempre en 3D (riesgo de la transparencia en iPhone).
>     - Historia: el holo se dibuja en el canvas con los nuevos acabados (aprox.); glitter/strass/fantasma salen quietos en
>       la foto del DOM. `nico` ya usaba holo+reflejo+destello publicados.
>   - **Correcciones (2026-11-04, feedback del usuario):**
>     - **FPS:** las vars de luz (`--lx/--ly/--la`) ya NO se escriben en la card (re-estilaban toda la card en cada
>       cuadro): solo en las capas `[data-light]` que las usan (holo, reflejo, fantasma, strass, nombre en relieve). La
>       luz que se mueve sola va a ~30 fps. El glitter ya no crea elementos (antes cientos de SVG animados).
>     - **Lenticular ELIMINADO** (no le gustó): sin tipo, menú ni render.
>     - **Relieve v3 = tarjeta grabada** (pedido del usuario: "como las tarjetas con relieve realistas"; la extrusión 3D
>       de la v2 se descartó): filtro SVG de iluminación (`EmbossFilter.tsx`, `withEmboss` agrega `filter: url(#…)` a
>       TODOS los textos): la forma de cada letra es el mapa de altura, una luz distante que viene del punto de luz da
>       sombreado difuso (mismo material), brillo especular y una sombra hacia el lado opuesto. Se actualiza solo cuando
>       la luz cambia (mouse, dedo, giroscopio, inclinación).
>     - **Strass = 3D real** (`StrassGL.tsx`): gemas talla brillante en WebGL (three.js, `InstancedMesh`, entorno
>       `RoomEnvironment`, facetas espejadas + sombra de contacto), **pegadas a la card**: se inclinan con su
>       `--tilt-x/--tilt-y` (antes giraban con la luz y parecían moverse aparte); la luz solo mueve los brillos. Dibujan
>       solo cuando cambia la inclinación o la luz; sin WebGL caen al SVG plano.
>       `preserveDrawingBuffer` para que salgan en la historia.
>     - **Glitter v3** (vuelta atrás pedida por el usuario: el relleno dentro de las letras "ni se ve"): destellos
>       chicos sobre cada texto (`glitterSparkles`: 3–9 px, máx. 30 por texto; estrellas con clip-path + puntitos),
>       `CardGlitter.tsx` en una capa hermana de la fila, animados solo con transform/opacity (sin drop-shadow).
>     - **Fantasma ELIMINADO** (decisión del usuario): sin tipo, menú ni render.
>     - **Relieve ELIMINADO** (2026-11-04, decisión del usuario: "no me gusta"): sin tipo, menú, filtro
>       (`EmbossFilter.tsx` borrado) ni render. Una card que lo tenía guardado simplemente ya no lo muestra.
>   - **Celular e historia (2026-11-04, feedback del usuario tras probar en el iPhone):**
>     - **Glitter v4** (`CardGlitter.tsx`): UN canvas por texto (antes hasta 30 spans animados por texto: cientos de capas
>       en el celular, lag, y Safari dibujaba mal las estrellas recortadas). Un reloj compartido a ~24 fps para todos, se
>       frena fuera de pantalla y con la pestaña oculta; sprites (brillo + estrella / punto por color) dibujados una vez.
>     - **Relieve:** el nombre con animación por letra no tenía el filtro (`nameShadowStyle` sin `withEmboss`): arreglado.
>       En el celular (`pointer: coarse`) el filtro se recalcula como máximo ~15 veces por segundo y solo con un cambio
>       visible de luz. Strass en el celular: canvas a 1,5× y ~30 redibujos por segundo; la sombra de cada piedra va dentro
>       de la escena (antes `drop-shadow` CSS sobre un canvas que se redibuja).
>     - **Historia igual en iPhone y PC** (`cardSnapshot.ts`): WebKit dibujaba el brillo/sombra exterior grande de la card
>       como un rectángulo corrido detrás ("sombra fea") y dejaba afuera los canvas (glitter, piedras). Ahora las sombras
>       exteriores de las capas del tamaño de la card se sacan de la foto y se dibujan en un canvas debajo (solo afuera de
>       la card, como CSS; `splitShadowList`/`parseShadow` con test) y cada canvas pasa a un `<img>` quieto durante la foto.
>       Verificado con WebKitGTK (MiniBrowser por WebDriver, UA de iPhone) — mismo motor que Safari.
>   - **Historia = captura / grabación de la vista del celular (2026-11-04, pedido del usuario: "siempre pone el mismo
>     efecto, se ve zoomeado, en mala calidad; debería verse igual que la vista mobile, como una captura y una grabación de
>     pantalla; NO crear efectos nuevos").** REEMPLAZA lo de arriba sobre la historia (card entrando, girando, holo/reflejo
>     dibujados aparte, viñeta, pastilla `myland.lol/…`): todo eso se borró.
>     - `storyRender.ts`: la historia es un celular de 390 CSS px en 9:16 a 1080×1920 (≈2,77 px por px). Misma cuenta que
>       el perfil público (`mobileView`): la card con sus stickers al tamaño y lugar del celular; el fondo de la sala como lo
>       pone la vista pública (wallpaper atado a la sala, a la escala de la vista, con el desenfoque / brillo / viñeta del
>       dueño). Imagen = PNG (una captura).
>     - `cardSnapshot.ts` › `startCapture`: foto (html-to-image) de la región de la sala que muestra ese celular — la card
>       real + las imágenes / textos que la tocan — a resolución completa; holo, reflejo, glitter y strass salen como en
>       pantalla. El vidrio (`backdrop-filter`) se dibuja aparte (la foto SVG no ve lo de atrás: salía un panel blanco) y las
>       sombras exteriores también (WebKit); ambos siguen a la card si flota.
>     - **Video = grabación cuadro a cuadro** (5 s, 30 fps, 14 Mbps): las animaciones CSS de la card se pausan y se ponen en
>       el tiempo de cada cuadro (Web Animations), y lo que mueve JS (luz que se mueve sola, glitter, strass) lo pone
>       `exportClock.ts` (`onExportFrame`, fases "light" → "paint"). Durante la captura no hay inclinación ni dedo/mouse/
>       giroscopio: la card en reposo, haciendo solo lo que hace sola. Una card sin nada que se mueva reutiliza el cuadro.
>     - `stillMedia.ts`: cada `<img>` y cada imagen de fondo CSS pasa, durante la captura, a un data URL chico al tamaño en
>       que se ve (JPEG si no tiene transparencia, si no WebP/PNG); los GIF / WebP animados se decodifican cuadro por cuadro
>       (`ImageDecoder`, donde exista) y el video muestra el cuadro que corresponde (antes el fondo GIF de 7 MB de `zaid` se
>       re-decodificaba en cada cuadro y quedaba quieto). Sin `ImageDecoder`, quedan quietos.
>     - Sin WebCodecs H.264, los cuadros se hacen primero (JPEG) y se reproducen en un MediaRecorder.
>     - En el editor, el paralaje del mouse (translate delante del `rotate` de cada elemento) se saca durante la captura
>       (`withoutParallax`): antes la card salía corrida.
>     - Medido en la máquina de pruebas (4 núcleos, sin GPU, sin H.264 en WebCodecs → camino MediaRecorder): imagen ~5–6 s,
>       video 5 s de `zaid` ~72 s y de `nico` ~90 s. En un celular / compu real debería ser menos; sin QA en iPhone real.
>   - **Sin video, solo captura (2026-11-05, decisión del usuario: "tarda un montón, se descarga un archivo random").** Se
>     sacaron el video, el botón y `mp4-muxer`. La captura es PNG de **1440×2560** (`STORY_W/H`, ≈3,7 px por px del
>     celular). El PNG (`File`) se arma al abrir el diálogo, así el toque abre el menú de compartir del teléfono en el acto
>     (Safari lo cancelaba tras la espera y caía en una descarga suelta): "Guardar imagen" la deja en la galería, o
>     Instagram. En la compu se descarga. Botón **"Copiar link"** (`https://www.myland.lol/<handle>`) para el sticker Enlace:
>     una web NO puede publicar una historia de Instagram con link (solo apps nativas mandan a Historias, y el sticker de
>     link lo pone la persona). `exportClock` / animaciones pausadas siguen (la captura es la card en reposo).
>
> **Favoritos, notas y acceso directo (2026-11-06, pedido del usuario — REEMPLAZA "No Favorites" y vuelve a abrir, en
>   versión anónima y sin red social, lo que se sacó el 2026-10-26):**
>   - **Base** (`supabase/migrations/20261106000000_favorites_notes.sql`, APLICADA por el conector): `favorites` (la tabla
>     vieja, con `pinned` / `hidden`): RLS = cada uno lee solo los favoritos que DIO; el dueño nunca ve quién le dio
>     (`favorite_counts()` solo cuenta). `notes`: una por usuario, 60 caracteres, 24 h (`post_note` reemplaza), cualquiera lee
>     las activas. `note_views` (una por persona: cuenta o clave del dispositivo; el dueño no cuenta) con `view_note`,
>     `note_view_count`, `my_seen_notes`. `note_alerts`: trigger al publicar → un aviso a cada persona que le dio favorito,
>     máx. uno por autor cada 24 h (borrar y volver a publicar no re-avisa: `note_id` se pone en null), Realtime.
>     `my_visit_counts` (visitas que hice, 60 días). Cron `notes-gc` diario. Probado con dos cuentas en una transacción.
>   - **Card:** el bloque Visitas = **ojo + visitas y corazón + favoritos**, juntos (un solo switch "Mostrar visitas y
>     favoritos", `StatsRow.tsx`; el motor reserva su ancho con `statsRowWidth`). El corazón se toca en el perfil público
>     (con sesión; sin sesión ofrece "Iniciá sesión", y el login vuelve con `?next=`). Bloque apagado → corazón al lado de
>     "Compartir" (`HeartPill`). Todas las cards que mostraban "N VIEWS" ahora muestran los íconos.
>   - **Nota:** cuadro fijo arriba de la card (`NoteBox.tsx`, `lib/noteBox.ts`): en el editor siempre (vacío = "Escribí una
>     nota…"; un toque abre la parte **Nota** en Contenido), en el perfil solo con nota activa; fuera de la historia de
>     Compartir; el encuadre público le deja lugar. Parte Nota (`ProfileNoteMenu.tsx`): publicar / reemplazar / borrar (al
>     instante, sin "Publicar"), vistas; estilo en `card.noteBox` (sale con "Publicar"): tamaño 90–115 %, color, redondez,
>     opacidad 20–100 % (debajo de 100 % = vidrio esmerilado; el texto nunca pierde opacidad), fuente / tamaño / color
>     (tamaño parejo entre fuentes con `font-size-adjust`), "Mostrar vistas a los visitantes". Sin respuestas; sin canción
>     (para después). El lápiz "Editar" de la card pasó a la izquierda (arriba está la nota).
>   - **Nota v2 (2026-11-06, feedback del usuario) — REEMPLAZA lo de arriba sobre el toque y la parte Nota:** el cuadro es
>     un WIDGET propio (`NoteBox.tsx`, dibujado por CanvasBoard fuera de la card, z 4000): ni el rebote / flotación / entrada
>     de la card lo mueven ni lo tapan los textos. Separación 28 px (+ la amplitud si la card flota, `noteGap`). Tamaño FIJO
>     por estilo (3 líneas + fila de datos, `noteBoxHeight`), con o sin nota, para que una decoración alrededor siempre
>     coincida. Editor: siempre con el estilo del dueño, vacío = sin texto; un toque escribe ahí mismo (barrita), Enter o
>     la flecha publican, Esc / clic afuera cancela; el engranaje pegado al cuadro abre SU panel (`NoteInspector.tsx`,
>     target `"note"` de `editorSelection`, vive con la selección vacía). La parte Nota de la card se borró
>     (`ProfileNoteMenu.tsx`). Perfil: con nota activa, o vacío si el dueño tocó el estilo (`noteBoxVisible`).
>   - **Ajustes (2026-11-06, pedido del usuario):** sin "Enter publica" (queda el contador `n/60`). Cuadro › **Ancho** y
>     **Alto** (`noteBox.w/h`, 85–115 %; el `scale` del primer día ya no se dibuja). **Capas:** el FONDO del cuadro va
>     debajo de todo lo de la sala (`[data-note-bg]`, z 0, dibujado antes que las imágenes: imágenes, card y stickers lo
>     tapan) y el TEXTO + el área para tocar + el engranaje arriba de todo (`[data-note-box]`, z 4000). **Corazón:** en la
>     card el corazón + número es solo un dato (sin tocar); el que da favorito está SIEMPRE al lado de "Compartir".
>     **Buscar:** la lupa salió de la barra izquierda y está al principio de la barra de abajo (`ShortcutsBar` › `search`;
>     conserva el id `mnemo-rail-search` para devolver el foco).
>   - **Encuadre con nota (2026-11-06):** la card es el CENTRO en el perfil (celular y compu); el lugar de la nota se
>     refleja abajo (`withNote` en CanvasBoard: +noteH arriba y abajo), así la nota entra arriba sin bajar la card.
>   - **Celular = lo que entra en la pantalla (2026-11-06, decisión del usuario) — REEMPLAZA "solo lo que toca la card":**
>     `fitRoomToCard` manda todas las imágenes / textos públicos y CanvasBoard dibuja los que caen dentro de lo que muestra
>     la pantalla (`phoneScreenRect` + `onPhoneScreen`; antes de medir, lo que toca la card). Lo que queda afuera no se
>     dibuja ni se descarga. El zoom sigue siendo la card + stickers, centrada (así aparece el marco de la nota).
>   - **Arreglos (2026-11-06):** el celular centra la CARD, no la card + stickers (`cardViewRect` refleja lo que salen
>     los stickers alrededor del centro de la card: con stickers solo a un lado la card quedaba corrida). El "Destello al
>     entrar" terminaba a 130 % de su ancho, todavía adentro del borde derecho, y su relleno dejaba una franja clara para
>     siempre: ahora sale entero de la card y se desvanece (`mnemo-entrance-shine` en `cardFoil.ts`).
>   - **Anuncio de novedades (2026-11-06):** `NewsDialog.tsx`, una vez por navegador (`mnemo_news_2026_11_06`) al entrar
>     al editor; quien entra por primera vez recibe el tutorial y no el anuncio. Mail "Novedades en myLand" mandado por
>     Resend a todas las cuentas registradas (sin las 2 de prueba). Para un anuncio nuevo: otra clave y otro texto.
>   - **Separación de la nota (2026-11-06, pedido del usuario):** Cuadro › Separación (`noteBox.gap`, 8–48 px, 28 por
>     defecto; la flotación se suma arriba). La card no se mueve. El encuadre (`withNoteRoom` en `noteBox.ts`) mantiene la
>     card en el CENTRO y achica lo mínimo para que la nota entre entera (nunca cortada); el lugar de la nota se mide desde
>     el borde de la card, así los stickers que ya salen por arriba no achican la card de más.
>   - **Perfil público y barra (2026-11-06, pedido del usuario):** sin la barra vieja de arriba en el perfil de compu
>     (`Topbar` solo en el editor); en su lugar `PublicBrandPill.tsx` (volver · logo · myLand · @usuario; volver = página
>     anterior si vino de myLand, si no `/`). La vista pública usa toda la altura (`desktopViewFit` con barra 0). Las
>     imágenes / textos se pueden llevar hasta el borde de arriba (límites de elementos con `topOffset: 0`; la card sigue
>     centrada con 44). Separación de la nota hasta 80 px. **Barra de abajo:** la lupa siempre (en un perfil abre una
>     búsqueda propia sobre la barra, `SearchPopover`); punto rosa cuando un favorito publicó cambios desde la última vez
>     que lo vi (`sig` = hash del estado publicado en `/api/shortcuts`; lo visto en `localStorage` `mnemo_seen_sigs`, la
>     primera vez no marca; abrirlo o estar en su perfil lo marca visto); sin campana (el sonido suena siempre) ni flecha
>     de esconder.
>   - **Acceso directo** (`ShortcutsBar.tsx`, `/api/shortcuts`, `useShortcuts.ts`, `lib/shortcuts.ts`): barra abajo,
>     horizontal, en el editor y en perfiles ajenos con sesión (compu): foto de la card, globo de la nota con su color y
>     fuente (tamaño fijo), anillo si no la viste. Orden: fijados → nota sin ver → visitas → favorito más nuevo; máx. 50,
>     scroll. Clic derecho / mantener = Fijar / Ocultar / otra pestaña; "Editar" lista todos; campana = silenciar; chevron =
>     esconder. Aviso en vivo: Realtime de `note_alerts` → recarga la barra y suena un acorde (WebAudio; el navegador lo
>     deja sonar recién después de un toque en la página). Celular: fila "Tus favoritos" en la pantalla de inicio.
>   - Sin QA en iPhone real (sonido, Realtime en Safari).
>
> **Billeteras cripto en los íconos (2026-11-13, pedido del usuario, "como guns.lol"):** en Contenido › Íconos se puede
>   pegar una dirección de billetera en lugar de un link (`src/lib/wallets.ts`, con test). La moneda se detecta por el
>   formato (Bitcoin, Ethereum, Solana, Litecoin, Dogecoin, Monero, USDT, BNB, Tron); `0x…` sirve para Ethereum / USDT /
>   BNB y `T…` para USDT / Tron: el menú muestra un selector y la elección se guarda en `ContactLink.coin`. Se guarda la
>   dirección limpia (sin `bitcoin:`, `?amount`, espacios). En la card el ícono es un BOTÓN que solo copia la dirección
>   (`WalletCopyIcon.tsx`, nunca un `<a>`) y muestra "Copiada · bc1qar…f5mdq". Una dirección con pinta de billetera pero
>   inválida no se agrega (aviso). Íconos propios SVG (símbolos, no logos) en `SocialIcons.tsx` (`Platform` incluye `Coin`).
>
> **Panel de admin y métricas propias (2026-11-07, pedido del usuario):** `/admin` (`src/app/admin/page.tsx` +
>   `src/components/admin/AdminPanel.tsx`), solo para quien está en la tabla `admins` (el dueño, `nico`, por user id);
>   cualquier otro ve el 404. Base: `supabase/migrations/20261107000000_admin_and_metrics.sql` (APLICADA). Funciones
>   `admin_*` (security definer, cada una verifica `is_admin()`): listar usuarios, **banear** (`banned_users` + RLS: el
>   perfil, la sala y la nota dejan de existir para todos; no puede entrar; el nombre sigue ocupado), desbanear,
>   **eliminar cuenta** (cascada; los archivos los borra la limpieza diaria), **renombrar** (el nombre viejo queda libre),
>   borrar la nota, reportes de errores e historial (`admin_actions`). `handle_available()` reemplaza la consulta a
>   `profiles` al reclamar (ve los baneados). **Métricas propias, sin grabaciones ni terceros** (`src/lib/track.ts` →
>   `track()`): eventos con nombres fijos en `events` (90 días) y "activo hoy" por dispositivo en `activity_days`
>   (400 días), cron `metrics-gc`. Pestaña Resumen: activos día/semana/mes, por día, embudo (landing → Reclamar →
>   registro → nombre → editor → tutorial → Publicar), retención por semana de registro, eventos, perfiles más vistos y
>   espacio usado en Supabase. Claude lee los mismos datos por el conector para resumirle al usuario.
>
> **Panel de admin v2 (2026-11-15, pedido del usuario):** pestañas nuevas en `/admin` (`AdminInsights.tsx` + estilos
>   compartidos en `adminUi.tsx`): **En vivo** (conectados ahora, mapa de calor día × hora, últimas sesiones con duración y
>   recorrido), **Actividad** (todo lo que pasa: entradas, acciones, ediciones agrupadas cada 10 min, visitas, favoritos,
>   clics; filtros por tipo y @), **Favoritos y visitas** (quién le da favorito a quién, quién visita a quién con sesión,
>   visitas anónimas por perfil, clics en links), **Espacio** (base y archivos, tablas más pesadas, archivos por persona) y,
>   en Usuarios, la ficha completa de cada persona (última actividad, horas, qué edita, favoritos dados/recibidos, visitas
>   hechas/recibidas, sesiones y su línea de tiempo). Base: `supabase/migrations/20261115000000_admin_insights.sql`
>   (APLICADA): `presence_sessions` + `ping()` (una fila por visita; el cliente `PresencePing.tsx`, montado en el layout,
>   pinguea cada minuto con la página visible; 5 min sin ping = visita nueva; 120 días, cron `presence-gc`) y las
>   funciones `admin_online/feed/relations/user_detail/space` (security definer, `admin_guard`). Las sesiones se miden desde
>   el 15/11; lo demás usa datos que ya existían. Verificado: ban / unban / renombrar / borrar nota en una transacción
>   deshecha, y las pestañas con un admin temporal en navegador.
>
> **Landing con cards reales (2026-11-16, pedido del usuario):** `LandingPage.tsx` ya NO es 1:1 con el `.dc.html`
>   (correr `regen.sh` pisaría esto; re-aplicarlo a mano). Hero: 7 de las cards del río son cards reales de la comunidad
>   (`public/landing/hero/r-<handle>.webp`: raincandy_u, gutted, zaid, faexiu, sorceror, cloms — drakovin salió a pedido del
>   usuario; capturadas de su perfil publicado con las imágenes que tocan la card, sin el fondo ni el velo semitransparente
>   que dejaba la captura alrededor: fuera de la card solo queda lo opaco). "Un solo link": el teléfono muestra el perfil de
>   `@gutted` (foto, `myland.lol/gutted`, grilla con recortes de su sala) y al tocar el link, su vista real de celular
>   (`video/gutted-phone.mp4`). **Bug arreglado:** las líneas con animación de entrada (`data-rise` / `data-reveal`) se
>   quedaban ocultas para siempre ("UN SOLO" sin "LINK.", y el link/texto de esa sección) porque `bind()` volvía a crear
>   el observer y los elementos ya marcados quedaban huérfanos; además la línea que sube no "intersecta" (está fuera de su
>   wrapper con overflow hidden): ahora se observa el wrapper y los pendientes se re-observan (`pendingReveal`).
>   **Tutorial nuevo** (`video/tutorial.mp4`, 1280×720, 25 s, ya en cámara rápida: se reproduce a 1×): grabado con la
>   cuenta de prueba `pruebacrewa` (el @ se ve como "luna"), zoom que sigue al cursor y un cartel por paso (foto, nombre,
>   fuente, frase, redes, holo y reflejo, fondo de la sala, imagen, arrastrar, publicar). La cuenta quedó reseteada a la
>   card en blanco. **Sección "Explorar"** (entre "Un solo link" y el video; decisión del usuario): previews de escritorio
>   (16:9, todas del mismo tamaño, `public/landing/explorar/<handle>.webp`) de 7 salas elegidas, cada una abre `/<handle>`;
>   4 + 3 centradas en compu, fila deslizable en el celular; debajo, solo `myland.lol/[tu-nombre] Reclamar` (mismo estado
>   y `claim` que el cierre). **Sin ranking por ahora** (el usuario lo pidió para después, tipo guns.lol). Los dueños de
>   esas salas dieron permiso. `/login` todavía usa las cards de ejemplo viejas.
>
> **Correcciones (2026-11-17, pedido del usuario):** **Ocultar la nota** (`noteBox.hidden`, interruptor "Mostrar la nota en
>   mi perfil" arriba del panel de la Nota): el perfil no la dibuja ni le reserva lugar (`noteBoxVisible`), la barra de
>   favoritos no muestra su globo (`/api/shortcuts`); en el editor queda como un fantasma gris (opacidad .28) para llegar
>   al engranaje. **Botones "Ajustado":** todos del MISMO largo (cada botón llena el bloque; el bloque mide lo que pide la
>   etiqueta más larga, `linkButtonsFitWidth`) y **Largo** (`linkButtonStyle.length`, 80–420 px, solo en Ajustado; nunca
>   más ancho que la card). **Sello ELIMINADO** (no le gustó): sin tipo, menú, render ni capacidades; una card que lo tenía
>   guardado ya no lo muestra.
>
> **Menú más intuitivo (2026-11-17, las 7 opciones aprobadas por el usuario: "no explicar con texto"):**
>   - **Probador:** pasar el mouse por una opción la muestra en la card sin guardarla (`src/lib/cardPreview.ts`: el
>     control corre su propio onChange en modo ensayo; `EditorHost` › `captureWrite(patch)` lo convierte en vista previa;
>     `ProfileCard` dibuja `useCardPreview`). Solo dentro de `ProfileInspector` (`CardTryOnContext`); en Nota / Music /
>     Texto el hover no hace nada (ahí onChange guardaría de verdad).
>   - **Dibujos en lugar de palabras:** `src/ui/ChoiceTiles.tsx` (`ChoiceTiles` + `Draw`): forma/relleno/ancho de botones,
>     forma de la foto, zonas del holo, reflejo, glitter, strass, polvo, dónde va el brillo.
>   - **Galería de efectos:** Tarjeta › Efectos con grupos siempre abiertos (`FxGroup` en `MenuSection.tsx`), tiles de 3
>     columnas con preview animada (`mn-pv-*` en editor.css), solo el nombre y un engranaje para los ajustes.
>   - **Fuentes a la vista:** `FontStrip` (fila de fuentes escritas con el texto real). **Sin textos explicativos:** las
>     notas pasan a un ícono "i" con globo (`MenuNote`), los resúmenes neutros se ocultan (`QUIET_SUMMARY`).
>     **Sliders:** glifo que muestra el valor (`SliderGlyph`), el número solo al pasar el mouse / foco.
>   - **Ejemplos en vacío** (`ExampleStrip`): redes en Íconos y Botones, fondos de sala (`public/editor/wallpapers/`) y
>     stickers (`public/editor/stickers/`).
>   - Todos los íconos de la galería de Efectos se mueven (los que estaban quietos tienen su animación en editor.css).
>
> **Comentarios (2026-11-17, pedido del usuario):** base `supabase/migrations/20261117000000_comments.sql` (APLICADA):
>   `comments` (150 caracteres, `owner_liked`), `post_comment` (solo con sesión; 3 cada 30 s y 30 por hora; respeta
>   `profiles.comments_off` y baneos), `like_comment` (solo el dueño), borrar = autor o dueño (RLS), `comment_counts`,
>   `comment_reads` + `my_unread_comments` / `mark_comments_seen` (el punto), Realtime en `comments`,
>   `admin_delete_comment` (sin UI en /admin todavía). Se muestran el @ y la foto de la card PUBLICADA de quien comenta
>   (`GET /api/comments?owner=&before=`, páginas de 30). Card: el bloque Visitas suma un globito + número
>   (`StatsRow`, `statsRowWidth(..., comments)`, `commentCount` en el motor). Perfil público: botón con globito al lado del
>   corazón (`CommentsButton`) → `CommentsPanel` (costado derecho en compu, hoja desde abajo en el celular). Editor: el
>   globito va en la barra de abajo junto a la lupa, con un punto rosa que titila si hay comentarios nuevos desde la
>   última vez que abrí el panel (`useUnreadComments`). Engranaje del panel → `CommentsInspector` (target `"comments"`):
>   "Permitir comentarios" (al instante) y el estilo mínimo `card.commentsBox` (color, opacidad = vidrio debajo de 100 %,
>   redondez, texto, acento; sale con "Publicar"). Probado con las cuentas de prueba A/B en navegador (comentar, punto,
>   corazón del dueño, "a @x le gustó", borrar); los comentarios de prueba se borraron.
>   **Merge a `main` (OK del usuario, 2026-11-17):** el menú más intuitivo y los comentarios están en `main` (`c9fd75c`).
>
> **Página de destino `/crear` (2026-11-20, pedido del usuario; en `main`):** la que abre el link de TikTok (`src/app/crear/page.tsx`,
>   `src/components/site/CrearPage.tsx`, `CrearClient` en `SiteClients.tsx`): "Tu perfil, 100 % a tu gusto", barra para reclamar
>   el nombre arriba (va a `/login?mode=register&from=claim&handle=`), cards reales pasando, "Cambiás todo", 3 pasos (avisa que se
>   edita desde la compu) y botón fijo abajo. `crear` es nombre reservado (`RESERVED_HANDLES`). Cuenta `landing_view` con path
>   `/crear` y `claim_click`. La página es su propio contenedor de scroll (`position: fixed; overflow-y: auto`): el body no scrollea.
>
> **Editor de celular (2026-11-23, pedido del usuario: "permiso a todo") — REEMPLAZA "Mobile = solo vista" para editar:**
>   `/dashboard` en un celular (User-Agent) abre el MISMO `CanvasBoard` con `phoneEdit`: se edita la CARD (la sala —
>   imágenes / textos sueltos, capas, cuadrícula— sigue siendo de la compu). Arriba `PhoneEditorBar.tsx` (Deshacer,
>   Rehacer, Más: Fondo de la sala / Ver mi perfil / Comentarios / Compartir / Salir, y Publicar); la card encajada
>   (`mobileView` + `cardViewRect`, como el perfil del celular, wallpaper atado a la sala) entre la barra y una hoja
>   inferior con el inspector de la card (`EditorHost` en modo "sheet", siempre abierto; Cerrar o deslizar hacia abajo la
>   pliega, deslizar arriba la abre). Tocar una parte de la card abre esa parte. `canInteract` queda en false (nada de
>   drag / resize / Editar); `ProfileCard` recibe `phoneEditor` (render de editor: inspector, outline, previews, entrada;
>   sin inclinación por dedo / giroscopio). La card nueva (sin card) se centra para una pantalla de compu (1440×900).
>   Stickers: `StickerEditor` usa pointer events (dedo y mouse), divide por la escala de la vista y agranda las
>   manijas en pantallas táctiles. **Arrastrar con el dedo (2026-11-23, feedback "tosco, no se pueden arrastrar las
>   cosas, mantener apretado selecciona texto"):** los bloques de la card (foto, nombre, ubicación, visitas, sobre mí,
>   íconos, botones) se arrastran directo con el dedo (`startPartDrag(e, key, true)`: pointer events, dividido por la
>   escala) y al soltar se abre su parte (`onPartMoved`); `html[data-phone-edit]` saca la selección de texto, el menú de
>   "guardar imagen" y el zoom/rebote sobre la card (los campos siguen seleccionables); la card se desliza al abrir /
>   plegar la hoja (52 % de alto); vibración corta al elegir una parte (Android); encabezado de la hoja sin la ruta. **Zoom (2026-11-23, pedido del usuario: "la card
>   se ve muy chica"):** tocar / arrastrar una parte (o elegir su chip) acerca la vista a esa parte (`phoneZoom` =
>   punto de la sala + k veces el encuadre de la card entera, hasta 2,4×; medido del DOM, `[data-role]`); las partes de
>   la card entera (Fondo, Efectos, Textos, Stickers), plegar la hoja o tocar fuera de la card vuelven a la card entera;
>   botones − / + (`.mn-phonezoom`, hasta 4×). La parte que el editor abre solo al cargar no hace zoom. El punto queda
>   siempre dentro de la card; el wallpaper acompaña con la misma transición. **Vista previa, Buscar y Favoritos (2026-11-23):**
>   ojo en la barra = vista previa (sin barra, hoja ni zoom; la card como en el perfil: entrada, dedo, giroscopio,
>   links; pastilla "Volver a editar"); Más › Buscar cards abre `SearchPanel` en la hoja; Más › Tus favoritos pliega la
>   hoja y con la hoja plegada aparece `ShortcutsBar` (lupa, comentarios, favoritos; prop `bottom`) sobre la barra. `RoomInspector` con `phone` oculta Lienzo y Cursor. Consejo de primera vez
>   (`mnemo_phone_tip_v1`). Métricas: `editor_open`, `publish`, `tour_done/skip` con `{ phone: true }`. `/setup` y la
>   pantalla "¡Es tuyo!" llevan al editor. **Rendimiento:** sin paralaje desde pantallas táctiles (un toque re-dibujaba
>   el lienzo ~2 s: 7 → 61 fps con CPU ×6), miniaturas de la galería quietas en táctil (salvo la tocada / activa),
>   campos de 16 px (iOS no hace zoom). Medido en build de producción: holo + reflejo a 60 fps con CPU ×4. Sin QA en un
>   iPhone / Android real.
> **Bug de ediciones no publicadas ARREGLADO (2026-11-23):** los dos escritores de ajustes de la sala ya no tocan
>   `updated_at` (y no escriben si nada cambió). Migración `20261123000000_canvases_server_updated_at.sql` (updated_at con
>   la hora del servidor) escrita pero **SIN aplicar** (el conector pidió una confirmación que no llegó; aplicarla con el
>   usuario). **Recuperación de afectados NO hecha:** distinguir ops perdidos de ops ya publicados requiere revisar
>   perfil por perfil (con el usuario).

> **Nuevos que editan y se van (2026-11-24, análisis + arreglos):** gente real del celular editaba 2–10 min y se iba
>   sin publicar: los efectos "no hacían nada" (fondo al 5,5 %, degradé negro, borde de 0 px). Ahora el primer color de
>   fondo sale opaco (`visibleBgColor`), el degradé nuevo arranca rosa → violeta (`GRADIENT_DEFAULT`), y cambiar color u
>   opacidad del borde de la foto con 0 px le da 2 px. **Guía para publicar** (`PublishHint.tsx`): solo a quien nunca
>   publicó, una vez por navegador (`mnemo_publish_hint_v1`), tras 3 ediciones y ~20 s: globo bajo Publicar (que late).
>   `/auth/callback` sin sesión (link del mail abierto en otro navegador) → `/login` dice "si recién confirmaste tu email,
>   ya está listo: entrá".
>
> **Guardado automático, código por mail y card que se toca (2026-11-25, pedido del usuario) — REEMPLAZA "Publicar" y
>   la guía `PublishHint` (borrada):** cada cambio sale en vivo ~2,5 s después del último (`publishSpace` con `dirtyRef` /
>   `publishingRef`; también al ocultar la pestaña o salir). El botón pasó a un estado ("Guardando…" / "En vivo",
>   `.mn-pill--live`); tocarlo con cambios pendientes publica ya. `track("publish")` una vez por visita (`auto: true`).
>   **Celular:** la card vacía invita a tocarla (cámara que respira `.mnemo-empty-slot`, "tu nombre" en gris; solo en el
>   editor, el layout mide el texto de muestra); tocar la foto vacía abre la galería del teléfono y la sube; tocar el
>   nombre vacío abre el teclado en el campo. La hoja arranca en Tarjeta › Efectos la primera vez de cada visita.
>   **Registro:** la pantalla "Revisá tu email" pide el **código de 6 números** (`siteAuth.verifyCode` → `verifyOtp`,
>   entra en la misma pestaña); `/auth/confirm?token_hash=…&type=email` confirma desde cualquier navegador.
>   **Pendiente del usuario:** pegar la plantilla "Confirm signup" en Supabase (con `{{ .Token }}` y el link a
>   `/auth/confirm`); sin eso el mail sigue trayendo solo el link viejo.
>
> **MURO (2026-11-25, pedido del usuario) — en la rama de prueba `feature/muro`, NO en `main`.** Reemplaza las Notas y
>   los Comentarios:
>   - **Notas ELIMINADAS** (cuadro arriba de la card, su panel, `useNote`, `noteBox.ts`, globos de nota en la barra de
>     favoritos). `card.noteBox` queda en el tipo por datos guardados (capacidad `retired`). Las tablas `notes`,
>     `note_views`, `note_alerts` no se borraron.
>   - **La card se da vuelta y su dorso es el MURO** (`src/components/wall/WallPanel.tsx`): la card gira sobre sí
>     (WAAPI `rotateY`, `composite: "add"`) y a los 90° aparece el muro con SU tamaño (≤ 400×640, centrado en la card)
>     terminando el giro. Se abre con el botón con ícono de celular en la esquina de la card o con una **pestaña** que
>     sale del borde derecho (`FlipControl.tsx`; `?flip=tab` / `?flip=button`, se recuerda en el dispositivo — el
>     usuario elige cuál queda), deslizando la card de costado en el celular, o con `?muro=1` (links del Feed / Avisos).
>   - Posts de hasta 280 caracteres, respuestas de un nivel, likes de cualquiera; cada post con el **estilo de quien lo
>     escribe** (fuente, color, globo, tamaño 12/15/18) elegido al tocar para escribir (previews, sin palabras) y
>     recordado (`profiles.post_style`: último + recientes). Moderación: borrar (autor o dueño), reportar, bloquear de
>     mi muro (`wall_blocks`); los reportes en `/admin` › Reportes (borrar post).
>   - **Tu card en miniatura** abajo a la izquierda en todos lados (`MyPhone.tsx` › `MyCardDock`; sin sesión, el logo →
>     `/`) → **tu celular**: Feed (posts de las cards a las que les di corazón), Mi muro y Avisos (posts en mi muro,
>     respuestas, likes; punto con número). En el editor de celular se abre desde Más › Tu celular.
>   - Configuración (engranaje del muro, `CommentsInspector.tsx`, target `"comments"`): Mostrar el muro
>     (`commentsBox.hidden`), Quién escribe (Todos / Solo yo = `profiles.comments_off`, al instante) y Aspecto
>     (fondo, opacidad, redondez, texto, acento; sin valor propio sigue a la card: `resolveWallLook`).
>   - Base: `supabase/migrations/20261125000000_wall.sql` (APLICADA en producción, compatible con `main`).
>     APIs: `/api/wall`, `/api/feed`, `/api/activity`, `/api/me`. `/api/comments` y `CommentsPanel` se borraron.
>   - NO va todavía (decisión del usuario): GIFs, Top 8, "feed vivo" (estrenos de cards, sugerencias).
>   - Sin QA en iPhone real (giro 3D sobre cards con vidrio, swipe).
>
> **MURO v2 (2026-11-26, feedback del usuario) — REEMPLAZA del bloque anterior: el panel aparte, "tu celular",
>   la mini card de abajo y la pestaña del costado.** Sigue en `feature/muro`, NO en `main`.
>   - **Dorso = la card de verdad:** `WallPanel.tsx` dibuja el muro dentro de `CardLayers` con los efectos de la card
>     (`backEffects`: borde, brillo, holo, retro, flotación, inclinación propia con `useCardInteractions`), tamaño FIJO
>     para todas (`WALL_W×WALL_H` = 380×600, solo se achica para entrar en la pantalla; sin opción "igual que la card",
>     decisión del usuario). La card se gira y se desvanece al llegar a 90° (no asoma el canto).
>   - **Pestañas del dorso:** Muro (público); en TU card además Feed y Avisos (solo vos). Feed = solo lo que cada
>     persona publica en SU propio muro (`my_feed` con `author = profile`).
>   - **Botón en la card** (`FlipControl.tsx`): va en el slot `over` de `CardLayers` (se inclina y flota con la card);
>     en el editor se arrastra (`commentsBox.button.x/y`, fracciones del centro, 8–92 %) y un toque abre Tarjeta ›
>     Muro; tamaño y color en el menú.
>   - **Tarjeta › Muro en el editor** (`ProfileWallMenu.tsx`, ObjectId `"wall"`): abrir la parte da vuelta la card en
>     vivo. Mostrar el muro · Quién escribe · Fondo (Como la card / Propio: color, imagen/GIF) · Opacidad · Redondez ·
>     Efectos de la card (on/off) · Fuente, texto, acento · Botón. `CommentsInspector` / target "comments" ya no se usan.
>   - **Posts:** contraste automático (`readableOn`, borde si el globo se pierde en el fondo), animación del texto
>     (`style.fx`: brillo, destello, arcoíris, rebote, ola, temblor; `PostText.tsx`), fijar uno arriba (`pin_post`),
>     doble toque = me gusta. Escritor: barra compacta (fuente con buscador, color, globo, tamaño, animación,
>     recientes). Base: `supabase/migrations/20261126000000_wall_v2.sql` (APLICADA).
>   - **Abajo a la izquierda:** tu foto redonda (`AvatarDock.tsx`) → tu home (con avisos, abre Avisos); "+" publica en tu
>     muro desde cualquier lado; en el editor la foto da vuelta tu card.
>
> **MURO v3 (2026-11-26, feedback del usuario; en `main`) — REEMPLAZA de v2 la parte Tarjeta › Muro y el botón por fracción:**
>   - **Pestaña propia Muro** en el selector de partes (Tarjeta · Perfil · Contenido · Muro; la activa con nombre, las otras
>     solo ícono): partes Muro (mostrar, quién puede escribir), Fondo (Como la card / Propio = el menú de fondo de la card
>     sobre `card.wallEffects`), Efectos (Como la card / Ninguno / Propios = la galería de efectos sobre `card.wallEffects`;
>     `commentsBox.fxMode`), Textos y Botón. `ProfileWallMenu.tsx` (`Wall*Section`); ObjectIds `wallMain/wallBg/wallFx/
>     wallText/wallButton`. Elegir una parte del Muro muestra el dorso; Botón y las otras pestañas, el frente; cerrar el
>     menú no gira; el botón de la card SOLO gira (nunca abre el menú); el dorso siempre tiene "Volver al frente".
>   - **Botón = bloque del motor** (`wallAnchorX/Y`): `profileLayout` lo ubica DESPUÉS del motor en espacio libre
>     (`placeInFreeSpace`) — nunca mueve otro bloque (barrido de las 27 cards publicadas: 0 cambios); se arrastra como los
>     demás (`startPartDrag(e, "wall")`, imanes). Ícono estándar "feed" + 3 más, o la imagen del dueño, Círculo / Suelto,
>     tamaño 24–64, color (`commentsBox.button`).
>   - **Celular:** el dorso usa efectos livianos (`wallBackEffects(card, { lite })`: sin holo / glitter / strass / retro /
>     movimiento) y la card de adelante se duerme mientras se ve el muro (pausa + `visibility: hidden`): Safari recargaba
>     la página en `drakovin`. La hoja del editor de celular arranca plegada. Sin "tu nombre" de muestra en la card vacía.
>
> **Explorar, avisos de favoritos y celular con pestañas (2026-11-26, pedido del usuario; en `main` con su OK, desde la rama
>   `claude/adoring-edison-j7pzhk`):**
>   - **Explorar** reemplaza la barra de accesos directos (`ShortcutsBar` ya no se monta; queda `SHORTCUTS_BAR_H`): botón
>     "Explorar" abajo (`ExploreButton`, con hasta 3 fotos de favoritos y punto rosa si alguno cambió) → panel
>     (`ExplorePanel.tsx`: dock a la derecha en la compu, pantalla completa en el celular): buscar, Tus favoritos (anillo =
>     cambió; Editar = fijar / ocultar) y Cards de la comunidad con pestañas Para vos / Nuevas / Más visitadas / Con holo.
>     Cada celda es la card REAL (`ExploreThumb.tsx`, `ProfileCard` escalada, montada solo en pantalla) sobre el fondo de su
>     sala, con corazón. Sin "Card de la semana" ni deslizar (decisión del usuario).
>   - **Ranking** (`src/lib/explore.ts`, con test; `GET /api/explore?tab=&offset=`): solo cards terminadas (cara + contenido
>     ≥ 4), "esmero" = contenido + minutos editando + ediciones (`explore_signals`, migración
>     `20261126030000_explore_and_favorite_alerts.sql`, APLICADA); "Para vos" mezcla esmero, actividad, novedad y un
>     sorteo por día y por persona (no siempre las mismas). Nunca tu propia card.
>   - **Arreglo (2026-11-26, el iPhone recargaba la página al tocar Explorar = sin memoria):** las imágenes de las
>     miniaturas pasan por `GET /api/thumb?u=&w=` (`sharp`, WebP de 400 px, GIF → primer cuadro, solo de nuestro storage,
>     cache de un año; `src/lib/thumbImages.ts` › `thumbify`, con test); en pantallas táctiles cada card va sin capas
>     pesadas (`liteEffects`: sin partículas, strass, glitter, retro, movimiento, vidrio) y la sala de atrás se duerme
>     mientras Explorar ocupa la pantalla (`phoneExploreShown` en CanvasBoard). De 29 a 8 megapíxeles en pantalla.
>   - **Ajustes (2026-11-26, feedback del usuario):** la pastilla Explorar va centrada en la pantalla; las filas de
>     Favoritos y de pestañas se mueven de costado con la rueda, arrastrando o con flechas (`HRow`); el panel de la compu
>     sin desenfoque de fondo y cada miniatura en su capa, montada una vez (scroll de 44 → 54 fps sin placa de video).
>     **Celular:** botón ‹ en la barra del editor y las pestañas en el historial (el "atrás" del teléfono vuelve a Inicio,
>     `goPhoneTab`); encabezado de la hoja en UNA fila (grupos como íconos + buscar + cerrar, título solo para lectores de
>     pantalla; CSS con `:has(.mn-partpicker)` en `editor.css`); la guía y el − / + se ocultan con la hoja abierta; Inicio
>     encaja la card arriba de Copiar link / Compartir.
>   - **Avisos:** `my_activity` suma `favorite` → "@x te agregó a favoritos" con botón **Agregar** (`FavBack` en
>     `WallPanel.tsx`). Las visitas siguen anónimas.
>   - **Celular:** pestañas abajo Inicio (tu sala + Copiar link / Compartir + campana de Avisos) · Explorar · Editar
>     (`PhoneTabs.tsx`); una card terminada abre en Inicio. Editar: el nombre ya viene puesto, arranca en Foto, guía
>     "n/4 · paso" (`PhoneGuide.tsx`: foto, nombre, redes, un estilo), festejo con copiar link / historia al completar, y
>     una vez el aviso "versión de escritorio" (PC o Mac). El consejo viejo `phoneTip` solo con la guía completa.
>   - **Novedades** (`NewsDialog.tsx`, clave `mnemo_news_2026_11_26`): en la compu y, en el celular, solo a quien ya tiene
>     la card terminada (los nuevos reciben la guía).
>   - **Mails (2026-11-26):** un solo mail por registro (código); el de bienvenida se borró (trigger
>     `profiles_welcome_email` eliminado). Hook "Send Email" de Supabase Auth → edge function `send-email`: Resend y, si
>     falla o se pasa del límite, Brevo (probado). Reenviar código: espera creciente y máx. 2 por mail por día.
>
> **Estudio en el editor de celular (2026-11-27, propuesta "A · Estudio de fotos" elegida por el usuario; en `main` con
>   su OK):** la hoja plegada del editor de celular pasó a ser
>   `PhoneStudio.tsx` (lo monta `ProfileInspector` cuando `studio` y la hoja está plegada; `EditorHost` › `studio`): la card
>   queda grande y abajo hay UN deslizador, UNA fila de opciones para el pulgar y las categorías Efectos · Fondo · Texto ·
>   Foto · Redes (cada una = una parte: `cardFx`, `cardBg`, `name`, `photo`, `links`). Efectos: Nada / Holo / Reflejo /
>   Glitter / Strass / Aura / Polvo / Canto / Flotar (toque = sumar, otro toque = sacar; deslizador del efecto en uso).
>   Fondo: degradé + colores (un color sólido saca el degradé) + Opacidad. Texto: fuentes del nombre escritas con el
>   nombre + Tamaño. Foto: Subir/Cambiar (la galería del teléfono) + forma + Tamaño. Redes: íconos, Agregar, Botones,
>   Tamaño de íconos. "Más" abre la hoja completa en esa parte (no se pierde ningún ajuste); cerrarla vuelve al Estudio.
>   Escribe con los mismos caminos que los menús (`useCardEffectActions`, `patchEffectGroup`, campos de la card): deshacer
>   y guardado automático iguales. Tocar una parte de la card cubierta por el Estudio cambia de categoría (no abre la
>   hoja); las demás partes abren la hoja. Sin los botones − / + sobre la card. Estilos `.mn-studio*` en `editor.css`.
>   Probado en iPhone emulado con una cuenta de prueba (borrada); sin QA en un iPhone real.
>
> **Estudio v2 (2026-11-27, aprobado por el usuario con capturas; en `main`) — REEMPLAZA del Estudio de arriba las 5
>   categorías y "Más":** `PhoneStudio.tsx` = tira de herramientas que se desliza (Efectos · Fondo · Texto · Foto · Acomodar ·
>   Tamaño · Stickers · Redes · Botones · Borde · Animar · Todo) + el panel de la herramienta (alto fijo `PHONE_STUDIO_H` =
>   252). Efectos: toque = sumar; tocar uno puesto abre SUS ajustes ahí mismo (acabados / forma / dónde + deslizadores) con
>   ✕ (vuelve `effects` a como estaba al abrir) y ✓, "Quitar" y "Todos los ajustes". Texto: "Nombre ▾" elige el texto (los 6
>   roles, campos `*Font` / `*FontSize` / `*Color`), "Aa Fuente ▾" abre una LISTA vertical con buscador (cada fuente escrita
>   con ese texto), colores y Tamaño. Acomodar: `html[data-arrange]` marca cada parte de la card (contorno punteado con su
>   color) y se arrastran con el dedo (el arrastre que ya existía); no abre la hoja ni cambia de herramienta. Tamaño: formas
>   (Vertical / Cuadrada / Horizontal / Alta) + Ancho / Alto con `clampProfileCardSize`, creciendo desde su centro. Stickers:
>   subir + los de ejemplo (`SAMPLE_STICKERS`), edición en la card con el dedo (`stickerEditing`), Delante / Detrás / Encima
>   de todo / Borrar. Borde: color, Grosor, Esquinas. Animar: Flotar, Respirar, Balanceo, Latido, Destello, Luz en el borde.
>   Las herramientas que no son una parte (Acomodar, Tamaño, Borde, Animar) no cambian la selección. "Todo" abre la hoja
>   completa en la parte actual.
>
> **Caída por saturación y optimizaciones (2026-11-27, en `main`):** con el pico de tráfico (~1.000 pedidos/min) la base del
>   plan gratis se saturó desde la 01:45 UTC (consultas cortadas por timeout, `/auth/v1/user` sin responder → sesiones
>   cerradas); no fue un ataque. Arreglos: el editor guarda los ops EN TANDAS (`scheduleFlush`: 600 ms de pausa o 2 s como
>   máximo; al ocultar la pestaña / salir se mandan en el acto; `flushOpsRef` = el flush más nuevo) y ya no cuenta
>   `canvas_ops` después de cada insert (`opsSinceCompactRef`: cuenta recién con ~50 nuevos); el beacon de salida corre en
>   `beforeunload` y `pagehide` y vacía la cola (nunca manda dos veces). `PresencePing` cada 2 min (el admin cuenta
>   "conectado" con 3 min). El punto de Avisos sin canal Realtime (cada 90 s y al volver a la pestaña; el muro abierto
>   sigue en vivo). `/api/explore`: candidatos leídos con la clave pública y guardados 5 min en el cache de datos de Next
>   compartido (`unstable_cache`, con la sala reducida a lo que usa el ranking: `slimRoom`). Explorar en el celular: solo
>   quedan montadas las cards cerca de la pantalla ("Ver más" acumulaba todas y el iPhone recargaba la página).
>   Recomendado al usuario: Supabase Pro antes del próximo pico.
>
> **Caídas en iPhone y Para vos (2026-11-27, pedido del usuario):**
>   - **Detector de caídas** (`src/lib/crashProbe.ts`, montado en `PresencePing`): mientras la página está visible guarda
>     un aviso en `sessionStorage` (`ml_alive`); salir normal o esconderla lo borra. Si al cargar sigue ahí, Safari mató la
>     página ("Ocurrió un problema…") → evento `crash` en `events` con las últimas "migas" (`crumb()`: ruta, pestaña del
>     celular, herramienta del Estudio, hoja abierta, elegir foto + MB, muro, compartir, explorar), versión de iOS. Base:
>     `supabase/migrations/20261127000000_track_crash.sql` (APLICADA, `track` acepta `crash`). Consultar:
>     `select props from events where name='crash' order by at desc`.
>   - **Memoria del editor de celular:** el zoom al tocar una parte llega a 1,6× (antes 2,4×: con la hoja abierta las
>     capas de la card ocupaban ~184 MB a 3×; ahora ~92). `shrinkImage` libera el canvas en el acto.
>   - El 36 % de "reabrir el editor en < 3 min" también pasa en la compu: es ir y volver, no caídas.
>   - **Para vos** (`rankExplore`, tab `para`): sorteo PONDERADO nuevo en cada visita a Explorar (el panel manda `seed` y
>     lo mantiene al paginar; sin seed, cambia cada hora): `paraWeight` = esmero + editada en los últimos 3 días + card
>     nueva + algo de actividad (1…~10); clave `u^(1/w)`. Saca las cards que la persona ya tiene en favoritos (solo en
>     Para vos). `canvases.updated_at` viaja como `updatedAt` (cache `explore-candidates-v2`).
>
> **Explorar v2 = fotos (2026-11-27, pedido del usuario; REEMPLAZA de "Explorar" las celdas con la card viva, `liteEffects`,
>   el montaje por pantalla, "Ver más" y el ranking que leía todas las salas):**
>   - **Causas:** `/api/explore` pedía las salas con `.in("user_id", <339 ids>)` (~12.500 caracteres en la URL: fallaba y la
>     lista vacía quedaba en cache → "no hay cards"); cada celda era la card real con efectos (lag en la compu y el iPhone
>     recargaba con "Ver más").
>   - **Base** (`supabase/migrations/20261127010000_explore_cards.sql`, APLICADA): `explore_cards` (una fila por card: foto,
>     `content`, `finished`, `collection`, nombre), `explore_index(...)` (el dueño escribe SU fila; la foto solo puede ser
>     `<uid>/explore-thumb.jpg`), `explore_list()` (perfiles reales, no baneados, con foto y terminados + `explore_signals`
>     en una llamada). La limpieza diaria (`storage_gc_candidates`) también mira `explore_cards`. El puntaje lo calcula la
>     app (`exploreNumbers` en `explore.ts`): un dueño podría inflar el suyo (solo afecta su lugar en Para vos).
>   - **Foto** (`src/lib/export/exploreThumb.ts`): la MISMA captura que Compartir (card + stickers + marcos + imágenes /
>     textos que la tocan, sobre el fondo de la sala, como el celular) en un celular 4:5 de 360×450 → JPEG 480×600
>     (~30–60 KB), siempre en el mismo archivo con `?v=`. La saca el editor después de guardar (`scheduleExploreThumb` en
>     CanvasBoard: 6 s después del último guardado, máx. 1 por minuto, no con el muro dado vuelta, Acomodar, stickers en
>     edición ni la pestaña oculta). `storyView` / `storyBackground` / `drawStoryFrame` aceptan otro tamaño.
>   - **Panel:** cada celda es un `<img>` 4:5 (`ExploreThumb.tsx`, `content-visibility: auto`); scroll infinito (de a 18,
>     `IntersectionObserver`); un error ya no se muestra como "no hay cards" (botón Reintentar). `/api/explore` lee
>     `explore_list` (cache de datos 2 min; un error no se guarda en cache).
>   - **Fotos de las cards existentes:** 167 cards terminadas, sacadas del perfil público en vista de celular y subidas con
>     una función temporal (`explore-backfill`, ya responde 410). Medido: 108 celdas sin errores.
>
> **Verificación opcional (2026-11-27, pedido del usuario):** base `supabase/migrations/20261127020000_verified_users.sql`
>   (APLICADA): `verified_users` (lectura pública) y `mark_verified()`, que marca la cuenta SOLO si la sesión actual se hizo
>   con código / link por mail o Google (lee el `amr` del JWT, nunca un valor que mande la app). Todas las cuentas con mail
>   confirmado al 27/11 quedaron verificadas (367). **Explorar muestra solo cuentas verificadas** (`explore_list`).
>   UI (`src/components/verify/Verify.tsx` + `src/lib/verify.ts`): pastilla "Verificá tu cuenta · aparecé en Explorar"
>   (compu: donde estaba "Tocá algo para editarlo", que se sacó; celular: arriba a la izquierda en Inicio; ✕ la oculta por
>   la visita), aviso en Explorar "Tu card todavía no aparece acá", y la ventana: beneficios (Explorar, tilde, recuperar la
>   cuenta) → "Mandarme el código" (`signInWithOtp`, mail "magiclink" de `send-email`) → 6 números (`verifyOtp`) →
>   `mark_verified`. Tilde azul al lado del @ en la pastilla del perfil público de compu (`PublicBrandPill`, `ownerId`).
>   **Pendiente del usuario (para que el registro deje de mandar mail):** apagar "Confirm email" en Supabase (Authentication
>   › Sign In / Providers › Email). El registro ya entra directo si Supabase devuelve sesión (`siteAuth.register`).
>   Recomendado antes: Cloudflare Turnstile en el registro (anti-bots), no implementado.
>
> **Sin verificar = solo tu card + anti-bots (2026-11-27, pedido del usuario tras apagar "Confirm email"):**
>   - Base `supabase/migrations/20261127030000_verified_only_actions.sql` (APLICADA, con la confirmación del usuario):
>     `is_verified(uid)`; `post_wall` exige cuenta verificada para escribir en muros AJENOS (el propio, no);
>     `toggle_post_like` exige verificada; favoritos (`fav_insert_own`) solo verificadas; subidas: 8 archivos sin verificar,
>     100 verificada (`ml_assets_insert_own`).
>   - App: esas acciones, si la base responde `verify_required` / RLS, abren la ventana de verificar (`requestVerify()` →
>     `VerifyGate` en `layout.tsx`); al llegar al tope de archivos sin verificar, también. La foto de Explorar no se sube
>     para cuentas sin verificar. La ventana va por encima de todo (z 2147483000: en el celular la tapaban las pastillas).
>   - **Anti-bots** (`src/lib/captcha.ts`): Cloudflare Turnstile invisible (`appearance: interaction-only`) para registro,
>     login, olvidé mi contraseña, reenviar y el código de verificar (`captchaToken` en cada llamada de Auth). Se activa
>     con `NEXT_PUBLIC_TURNSTILE_SITE_KEY` en Vercel; sin esa variable no hace nada. **Orden:** primero la variable en Vercel
>     (deploy), DESPUÉS encender Captcha (Turnstile + clave secreta) en Supabase › Authentication › Attack Protection — al
>     revés, nadie puede entrar.
>
> **Panel de admin v3 (2026-11-27, pedido del usuario):** `supabase/migrations/20261127040000_admin_walls_verified.sql`
>   (APLICADA; solo funciones nuevas, cada una con `admin_guard`): `admin_users_v2` (filtro Todas / Verificadas / Sin
>   verificar, + verificada, método, posts en muros y archivos), `admin_wall` (todos los posts, más nuevos primero; filtros
>   Todo / En muros ajenos / De cuentas sin verificar / Reportados; búsqueda por texto o @), `admin_verify_stats` (verificadas,
>   sin verificar, registros sin verificar en 24 h, cómo se verificaron, posts 24 h / ajenos / total, reportados) y
>   `admin_set_verified` (verificar / quitar a mano, queda en Historial). UI en `AdminPanel.tsx`: pestaña **Muros** (borrar
>   post), números de verificación en Resumen (`VerifySummary`) y filtro + insignias + botones Verificar / Quitar
>   verificación en Usuarios. Sin QA en navegador con una cuenta admin (las funciones se probaron en una transacción).
>
> **Recursos — "Compartí fragmentos de tu alma" (2026-11-28, pedido del usuario; en `main`):**
>   - **Dorso de la card:** pestañas Muro | Fragmentos (+ Avisos en tu card). Fragmentos (`src/components/wall/Resources.tsx`):
>     arriba los recursos de la card = sus stickers + las imágenes públicas de la sala (`resourcesOf` en `src/lib/resources.ts`;
>     nunca la foto ni el fondo de la card), en una fila con flechas / rueda / arrastre (`HRow.tsx`, compartida con Explorar);
>     abajo, en grilla, lo que esa card reposteó ("vía @x"). Miniaturas por `/api/thumb`.
>   - **Visor** (`ResourceViewer`): imagen, quién la subió, Ver perfil, números, comentarios, Repostear / Descargar (candado si
>     el dueño no deja) / me gusta / Reportar. El dueño: Permitir descargas, descripción (≤ 200), Ocultar de recursos y, SOLO en
>     el editor, Borrar (confirma; saca el sticker / la imagen de la card / sala y borra reposts, likes y comentarios). No se
>     puede repostear lo propio. Sin "usar en mi card" (decisión del usuario).
>   - **Reposts de posts del muro:** aparecen en el muro de quien repostea ("@x reposteó"), ordenados por la fecha del repost.
>   - **Nada se copia:** un repost guarda el link al archivo original; si el dueño saca la imagen de su sala, sus reposts dejan
>     de mostrarse (`resource_src_ok`) y la limpieza diaria borra el archivo como siempre.
>   - **Feed** salió del dorso y vive en Explorar (Cards | Feed, `ExploreFeed.tsx`, `/api/feed` → `my_feed_v2`): posts propios
>     y reposts de tus favoritos; SIN "quién le dio favorito a quién" (pedido del usuario).
>   - **Explorar:** 640 px en la compu, 3 columnas, tapa la card (la card NO se corre — decisión del usuario). Recuerda dónde
>     estabas (`src/lib/exploreMemory.ts`, sessionStorage 30 min): abrir una card desde Explorar abre el perfil nuevo con
>     Explorar en el mismo lugar (compu); en el celular se retoma al volver a abrirlo.
>   - **Avisos:** reposts de lo tuyo, me gusta y comentarios en tus recursos (`my_activity` manda la clave del recurso en `body`).
>   - **Editor del Muro** (parte Muro): Mostrar mis recursos · Permitir descargas Todas / Ninguna (`set_resource_settings`).
>   - **Admin › Reportes:** recursos reportados (Quitar = oculto para todos + borra reposts / Devolver).
>   - **Base** (APLICADAS): `supabase/migrations/20261128000000_resources.sql` (resource_meta, reposts, resource_likes,
>     resource_comments, resource_reports, profiles.resources_hidden / resources_locked, RPCs), `20261128010000_track_resources.sql`,
>     `20261128020000_feed_no_favorites.sql`. Clave de recurso: `st:<id sticker>` / `im:<id imagen>`.
>   - **Novedades** (`NewsDialog.tsx`, `mnemo_news_2026_11_28`): "Compartí fragmentos de tu alma", para TODOS (también los
>     nuevos, después del tutorial; en el celular también con la card sin terminar); "Ver mis fragmentos" da vuelta tu card.
>   - Cuentas de prueba `qarec_a` / `qarec_b` (qa-recursos-*@myland.lol) creadas para la QA: BORRARLAS con el OK del usuario.
>
> **Feed propio, En vivo, presencia y engranaje (2026-11-28, pedido del usuario; en la rama `claude/adoring-edison-j7pzhk`,
>   NO en `main` hasta su QA) — REEMPLAZA del bloque Recursos "Feed vive en Explorar":**
>   - **Feed** (`src/components/feed/FeedPanel.tsx`): botón propio al lado de Explorar (compu: dock de 560 px; celular:
>     pestaña Inicio · Explorar · **Feed** · Editar, y botones redondos en el perfil público). Arriba "¿Qué estás pensando?"
>     publica en TU muro; tirar para actualizar (dedo, o seguir girando la rueda arriba de todo) + botón; número de novedades
>     (`feedBadge.ts`, `feed_count_since`, visto en `localStorage` `ml_feed_seen`). Reposts de imágenes de una persona con
>     < 30 min entre sí = UN bloque ("@x reposteó 7 cosas", `groupFeed` en `src/lib/feed.ts`, con test); sugeridos de gente
>     que no tenés en favoritos cada 6 (`feed_suggested`: likes + respuestas + reposts + likes de tus favoritos, 7 días;
>     `withSuggested`). Comentar ahí mismo (`PostThread.tsx`): nunca manda al perfil; también en los reposts del muro.
>   - **Explorar › En vivo** (`ExploreTab` "vivo"): las cards de quien está conectado (últimos 3 min, `live_now`), con
>     etiqueta EN VIVO en todas las pestañas. **Nuevas**: las cards de las últimas 24 h rotan al azar arriba en cada visita
>     (`NEW_ROTATE_DAYS`), después por fecha.
>   - **Presencia** (`user_presence`, escrita por `ping()`; `last_seen_of`; `src/lib/presence.ts` con test): "En vivo" /
>     "Activo hace 5 min / 3 h / 2 días / más de una semana" en la pastilla del perfil (compu) y arriba en el celular.
>     Tu sala › Conexión › "Mostrar cuándo estoy conectado" (`profiles.presence_hidden`, `set_presence_hidden`).
>   - **Engranaje** en la card del editor de compu (siempre visible, reemplaza el lápiz "Editar"): abre Y cierra el menú.
>   - **Admin › Comunidad** (`AdminCommunity.tsx`, `admin_community_stats`): reposts, descargas, recursos abiertos, Feed,
>     publicado desde el Feed, En vivo, por día (14), recursos más reposteados y quiénes más repostean. Eventos nuevos:
>     `feed_post`, `feed_refresh`, `feed_reply`, `live_open`.
>   - Base: `supabase/migrations/20261128030000_feed_live_presence.sql` (APLICADA). `ExploreFeed.tsx` se borró.
>
> **Diseño "Grafito" (2026-11-28, aprobado por el usuario con capturas; en la rama `claude/adoring-edison-j7pzhk`, NO en `main`
>   hasta su OK):** Mac OS X viejo (Aqua grafito) + iOS 6, modernizado, para lo social: `src/styles/grafito.css` (clases `gf-*`,
>   importado en `layout.tsx`; Inter por next/font como `--font-gf`). Ventanas SÓLIDAS gris claro con rayitas y barra metálica
>   (sin las tres luces, el usuario las sacó): Feed, Explorar y el visor de fragmentos; título grande en Inter 300; grupos blancos. Vidrio
>   claro SOLO en lo que flota (barra Explorar · Feed, botones redondos del celular, Copiar link / Compartir, presencia).
>   Lima `#C6F432` con brillo de gel = lo activo / principal / nuevo (chips, segmentos, Repostear, Enviar, números, gema "en
>   vivo"); grises para el resto; rosa SOLO en el corazón dado. Celular: barra de pestañas grafito brillante con la activa en
>   lima. El dorso de la card sigue con el estilo del dueño; solo sus pestañas pasan a un control segmentado Aqua.
>   Maquetas: scratchpad `mock5/`.
>
> **Grafito v2 = "combinar" (2026-11-28, aprobado por el usuario con capturas; en la rama `claude/adoring-edison-j7pzhk`, NO en
>   `main`) — REEMPLAZA del bloque anterior la barra metálica, el título grande aparte y "Listo":**
>   - **Menú del editor** = el actual con toques del viejo, SOLO en los temas Lima (reglas `:root[data-editor-theme^="lime"]`
>     al final de `editor.css`, colores en tokens `T.ui.gloss` / claves `gel`, `sheen`, `gem`, `pin`… de cada paleta): lo
>     elegido (pestaña del grupo, parte) en gel lima con brillo, reflejo arriba en botones redondos, íconos de cada fila de
>     colores (por `data-icon`), puntitos de "modificado" = gemas lima, etiquetas en mayúscula chica, interruptor y
>     deslizador con relieve, rayitas suaves en el panel. **El tema por defecto pasó a `limeDark`** (`DEFAULT_EDITOR_THEME`;
>     quien ya había guardado otro lo conserva). Botón claro / oscuro en el encabezado del menú (`ThemeSwitch` en
>     `InspectorHeader.tsx`: Lima oscuro ⇄ Lima claro).
>   - **Feed / Explorar / visor** = Grafito con toques del menú: encabezado con título grande y botones redondos (claro /
>     oscuro, actualizar, cerrar), bordes de 26 px, pestañas de Explorar en una pastilla (`HRow pills` + `.gf-pills`). Sin
>     barra de Mac ni los tres puntitos. **Claro / oscuro propio** (`src/lib/gfTheme.ts`, `myland.gfTheme`,
>     `<html data-gf-theme>`; script en `layout.tsx` antes de pintar; botón `GfThemeButton`); `grafito.css` usa variables
>     con su juego oscuro. Por defecto claro.
>   - **Menú más simple (2026-11-28, mismo pedido):** en la compu los 4 grupos con nombre (Tarjeta · Perfil · Contenido ·
>     Muro; antes solo el elegido tenía nombre y "Contenido" salía cortado); la ruta mono bajo el título solo para lectores de
>     pantalla; todo lo "encendido" (tiles de efectos, elecciones, fuentes, el indicador del deslizador) en el mismo lima con
>     brillo (`success` de los temas Lima = lima: antes era verde menta); en el celular el claro / oscuro va en Más (en la
>     hoja no entraba y tiraba la X a otra fila); un archivo con nombre UUID se muestra como "Cargada".
>   - **Nuevas:** dentro de las últimas 24 h el sorteo pesa la antigüedad (`newWeight`: recién hecha ≈ 4×, de casi un día 1×).
>
> **Merge a `main` (OK del usuario, 2026-11-28):** Feed propio, En vivo, presencia, engranaje, métricas de comunidad,
>   Grafito y Grafito v2 (menú combinado, claro / oscuro, menú más simple, Nuevas con peso) están en `main`
>   (fast-forward desde `claude/adoring-edison-j7pzhk`, `08f22cf`). Los "NO en `main`" de esos bloques describen el estado previo.
>
> **Perfil que reinicia Safari en iPhone (2026-11-28, `@valo`):** su card tenía 7 stickers GIF / WebP animados, logo y
>   botón del muro animados: ~220 MB de cuadros decodificados (un sticker de 2048 px mostrado a ~100 px, un botón de 151
>   cuadros). Ahora el perfil público en el celular pide TODAS las imágenes de nuestro storage (foto, logo, stickers, botón
>   del muro, fondos de la card / el muro, imágenes de la sala, wallpaper) por `/api/thumb?anim=1` al ~doble del tamaño en
>   que se ven en el teléfono más ancho (`phonePictures` en `thumbImages.ts`, con test): conserva la animación, y ante
>   cualquier falla redirige al original. En @valo: 219 → 94 MB. Los recursos siguen nombrando el archivo original
>   (`originalSrc` en `resourcesOf`: repostear / descargar no cambian). La compu no cambia. Sin QA en un iPhone real.
>   **No alcanzó:** seguía reiniciándose. Con `?dbg=` / `?sin=` (interruptores temporales, ya borrados) el usuario probó en su iPhone 14 Pro: carga sin efectos, sin aura + polvo o sin holo + profundidad;
>   no carga sin retro ni sin brillos/movimiento. No es un efecto roto: es la SUMA de capas. Optimizado sin cambiar el
>   aspecto: el polvo titila en la misma capa que se mueve (6 → 3 capas; en táctil 2, con las mismas partículas,
>   `dustLayers(..., lite)`), el aura sin máscara cuando el fondo de la card es opaco (`cardBgOpaque`), y las bandas del
>   holo con el margen justo de su deslizamiento en cada eje (`band` en `cardFoil.ts`). Estimado en @valo: 88 → 60 MB de capas.
>   Después cargó, pero se reiniciaba al mantener el dedo y arrastrar sobre la card (el giroscopio andaba): en táctil la
>   card ya no se selecciona ni se arrastra como imagen ni abre el menú de mantener apretado (`globals.css`,
>   `@media (pointer: coarse)` sobre `[data-profile-card]`: la lupa de selección de iOS es una foto ampliada de todas las
>   capas), y el foco de luz escribe `--spot-x/y` en su propia capa (`[data-spot]`), no en toda la card.
>   Seguía al arrastrar el dedo; con `?sin=interactions.hoverGlow` andaba perfecto: el culpable es el **brillo al tocar**
>   (sombra de 48 px con fundido de opacidad → capa propia sobre la card en 3D). En táctil se prende sin fundido
>   (`[data-hover-glow]` en `globals.css`), así se dibuja con la card. **Confirmado por el usuario en su iPhone 14 Pro.**
>
> **Feed v3, posts con fragmento y Explorar › Stickers (2026-11-28, pedido del usuario con maqueta aprobada; en `main`
>   con su OK, `d25995c`):** base `supabase/migrations/20261128040000_feed_v3_fragments.sql`
>   (APLICADA).
>   - **Feed v3:** entre lo de tus favoritos se intercalan posts de gente que no tenés en favoritos (`feed_discover`):
>     **Nuevo** = vuelta de prueba (todo post de < 48 h que vieron < 20 personas, aunque no tenga likes) y **En subida** =
>     interacción por vista (likes + 2·respuestas + 3·reposts + 4·likes de tus favoritos, sobre las vistas; la mitad cada
>     24 h). Sorteo nuevo en cada visita (`seed`), uno por persona, nunca lo visto en 3 días. Mezcla según tus favoritos
>     (`discoveryEvery`: ≥ 8 → 1 cada 3; 3–7 → 1 cada 2; menos → mitad) alternando En subida / Nuevo (`alternateKinds`).
>     Vistos: `feed_seen` (lo que estuvo ≥ 50 % en pantalla 0,7 s, `feed_mark_seen` en tandas; cron `feed-seen-gc`, 7 días).
>     Admin: `admin_feed_reach()` (sin UI todavía).
>   - **Posts con fragmento:** botón de imagen en el escritor del Feed y de tu muro → hoja "Adjuntar un fragmento"
>     (`src/components/feed/Fragments.tsx`: Mi card · Mi sala · Reposteados). `comments.attach` = `{o, k, s}` (solo la
>     referencia; `post_wall_v2` valida que sea tuyo o reposteado y siga en la card); el texto puede ir vacío. Se ve grande,
>     fondo transparente, sin borde ni cuadritos (decisión del usuario); tocarlo abre el visor. Si el dueño lo saca o lo
>     oculta, deja de verse (`attach_ok`).
>   - **"@x agregó un sticker":** `resource_events` (todo lo publicado antes quedó como `backfill`, nunca se anuncia);
>     después de publicar, el editor llama `note_resources` con sus stickers / imágenes; los nuevos salen en el Feed de
>     quien lo tiene en favoritos (`my_feed_v3`, tipo `new_resource`, agrupado como los reposts).
>   - **Explorar › Stickers** (`StickerWall.tsx`, `GET /api/stickers`, `sticker_list`): Cards | Stickers; Para vos / Nuevos
>     / Más reposteados / Más vistos (`resource_viewed`, una vista por persona y visita al abrir el visor). Solo cuentas
>     verificadas. Mantener apretado = repostear. Los GIF se mueven.
>   - **En vivo = todos los conectados** (pedido del usuario): después de las cards de Explorar, el resto (verificadas
>     primero, después las sin verificar con el cartel "Sin verificar"); sin foto de Explorar usan la vista previa de su
>     card (`/<handle>/opengraph-image`). `GET /api/explore?tab=vivo`.
>   - **Novedades** (`NewsDialog.tsx`, `mnemo_news_2026_11_28b`): 3 pasos con capturas reales (`public/news/fragmentos/`).
>   - **Arreglos:** orden de los cambios guardados en tanda (`src/lib/opStamp.ts`; reporte de @zaid: una imagen mandada
>     atrás volvía adelante) y la música de la sala que se borraba al entrar al editor (@mximo777: el guardado de ajustes
>     corría antes de cargar la sala).
>   - **Ojo:** `supabase-js` no manda un `.rpc()` hasta que alguien lo espera: siempre `.then(...)`, nunca `void rpc(...)`.
>   - Pendiente: borrar la tabla auxiliar `_reel_blank` (la creó la grabación del reel; el conector pide confirmación).
>
> **Feed v4, "Imagen borrada", admin de imágenes y "tú" (2026-11-28, pedido del usuario; en `main`):** base
>   `supabase/migrations/20261128050000_feed_v4.sql` (APLICADA).
>   - **Feed:** tus propios posts / reposts también salen en tu Feed (`my_feed_v4` suma `auth.uid()` a los favoritos);
>     los de descubrimiento ya no llevan cartel y se mezclan POR FECHA con lo demás (`mergeByDate`; cuántos entran sigue
>     dependiendo de tus favoritos). `feed_discover` v4: solo posts de < 48 h; el peso se reduce a la mitad cada 6 h;
>     "en subida" solo con ≥ 2 interacciones de otros y ≥ 5 vistas.
>   - **Imagen borrada:** un repost / post con fragmento cuya imagen el dueño sacó se ve como "Imagen borrada"
>     (`ok` en `my_feed_v4` / `reposts_of_v2`, `gone` en `PostAttach` / `FeedResource` / `RepostItem`, `Gone` en
>     `Fragments.tsx`). Nada se copia: un repost es solo una fila con la referencia.
>   - **Admin › Comunidad:** alcance del Feed (`admin_feed_reach`), imágenes más reposteadas (24 h / 7 / 30 días,
>     `admin_top_resources`), últimos reposts de imágenes con quién → de quién (`admin_resource_reposts`) y posts con imagen
>     (`admin_attach_posts`).
>   - **"tú" en vez de "vos"** en toda la app (pedido del usuario): imperativos y presente ("Toca", "Prueba", "puedes",
>     "Para ti"…), también las claves de `src/lib/i18n/en.ts` para que el inglés siga encontrando cada texto. "acá" y
>     "Dale" quedaron. Los mails (edge function `send-email`) NO se tocaron.
>   - **Arreglo:** en el celular las imágenes de la sala no se dibujaban (las copias livianas `/api/thumb?…` no empiezan
>     con "http" y el filtro las descartaba; desde el arreglo de @valo). Afectaba a todos los perfiles.
>
> **Admin › Muros con imágenes (2026-11-28, pedido del usuario):** `admin_wall_v2`
>   (`supabase/migrations/20261128070000_admin_wall_attach.sql`, APLICADA) suma la imagen adjunta de cada post (`attach`, de quién es,
>   si todavía se ve) y el filtro "Con imagen"; la pestaña Muros muestra la imagen (abre el original), "de su card" o "de @x
>   (reposteado)" y "YA NO SE VE (BORRADA)". `admin_wall` sigue existiendo sin uso.
>
> **Feed con reposts de la comunidad (2026-11-28, pedido del usuario):** antes un repost (de imagen o de post) solo le
>   llegaba a quien tenía al que reposteó en favoritos. `feed_discover_reposts` (`supabase/migrations/20261128080000_feed_discover_reposts.sql`,
>   APLICADA) suma en la primera página del Feed reposts de las últimas 48 h de gente que no tienes en favoritos (sorteo nuevo
>   por visita, lo nuevo pesa más, hasta 8 personas, todos sus reposts de 30 min juntos); `/api/feed` los mezcla por fecha.
>
> **Feed: lo mismo no sale siempre (2026-11-28, pedido del usuario):** `feed_views` + `feed_mark_views`
>   (`supabase/migrations/20261128090000_feed_view_cap.sql`, APLICADA): cada cosa del Feed cuenta una vista por visita al
>   Feed (≥ 50 % en pantalla 0,7 s; claves `p:` / `rp:` / `rr:` / `nr:`, `viewKeys` en `src/lib/feed.ts` con test). Lo de tus
>   favoritos deja de salir a las 4 vistas, lo de los demás (descubrimiento, reposts de la comunidad, @nico) a las 3; lo tuyo
>   nunca. `my_feed_v5` (reemplaza a v4 en `/api/feed`), `feed_discover` y `feed_discover_reposts` lo respetan (antes un post
>   de descubrimiento visto una vez no volvía en 3 días). Feed vacío con favoritos = "Ya viste todo por ahora". Vistas: 30 días.
>
> **Feed sin repetidos (2026-11-28, pedido del usuario: "sale que gente reposteó mi post muchas veces"):** `collapseFeed`
>   (`src/lib/feed.ts`, con test): un post ocupa UN lugar (su aparición más nueva) y junta a todos los que lo repostearon
>   ("@a, @b y 3 más repostearon", `repostersLine`); el post original, otros reposts y su sugerencia se sacan. Una imagen
>   reposteada por varios sale una vez ("@a y 2 más repostearon"). Las vistas cuentan para todos los juntados.
>
> **Feed como Twitter (2026-11-29, pedido del usuario: "después de bajar un toque siempre salen los mismos posts de tus
>   favoritos"; "una vez que recargas que no vuelvan, salvo un post de discusión") — REEMPLAZA de "Feed: lo mismo no sale
>   siempre" el tope de 3–4 vistas y el descubrimiento solo en la primera página:** base
>   `supabase/migrations/20261129050000_feed_twitter.sql` (APLICADA): todo sale UNA vez (`my_feed_v6`; lo tuyo siempre); un
>   post visto vuelve solo si desde que lo viste sumó ≥ 3 likes / respuestas / reposts de otros (`post_heat_since`, 7 días).
>   Descubrimiento en TODAS las páginas (`feed_discover_v5`, `feed_discover_reposts_v3`): `POST /api/feed` recibe lo que la
>   visita ya mostró (`x` posts, `xa` personas) y cada tanda trae otros; cuando se acaban los favoritos (`cursor` null →
>   `fav: false`) el Feed sigue solo con la comunidad. Nuevo (< 48 h, < 20 vistas) = vuelta de prueba; sin interacción a las
>   10 vistas pesa 0,3 y a las 20 deja de salir; con interacción sube y lo movido en las últimas 6 h pesa más (discusión, hasta
>   72 h). El panel guarda cada página aparte (`spreadSuggested` reparte el descubrimiento en las siguientes). Índices nuevos
>   `reposts_post_idx`, `comment_likes_comment_at` (descubrimiento 3,7 s → 0,2 s). **Responder a una respuesta:** en los
>   hilos (muro y Feed) cada respuesta tiene su botón; queda en el mismo hilo con "@quien" al principio.
>
> **Feed más inteligente (2026-11-30, pedido del usuario: "siempre me salen los mismos, los favoritos te consumen el
>   feed"; medido: 10 personas = 21 % de todo lo visto en 24 h, 50 = 44 %, entre 1.332; los primeros 31 lugares de @nico
>   eran de 8 personas) — REEMPLAZA de "Feed como Twitter" la regla de vuelta (≥ 3 siempre) y "lo tuyo siempre":** base
>   `supabase/migrations/20261130000000_feed_smart.sql` (APLICADA). `my_feed_v7`: lo tuyo sigue la misma regla que lo demás;
>   un post visto vuelve mientras la conversación siga viva, cada vez más difícil (3, 5, 7… interacciones nuevas desde la
>   última vista) y con la marca "Sigue la conversación · N respuestas" (`back`). `feed_discover_v6`: **tu círculo**
>   (`my_circle`: con quién interactuaste en 30 días + favoritos) — lo que le gustó o respondió tu círculo sube, y un autor
>   con el que ya interactuaste también; **cansancio** (cada post suyo que viste en 3 días ×0,6) y **reparto** (vistas de
>   todos en 24 h: ÷(1 + n/300)). `/api/feed`: máx. 2 lugares por persona por página (`capPerActor`; un bloque de imágenes
>   cuenta 1; lo que no entra sale otra visita) y la comunidad intercalada desde arriba, 1 a 1 con tus favoritos
>   (`discoveryEvery` = 1, `spreadSuggested` en todas las páginas, reposts de la comunidad repartidos también en la primera).
>
> **Velocidad de la base y stickers tapados (2026-11-30, pedido del usuario: "el admin me funciona re caído, la app está
>   saturada"; reporte de @lenkko: "no me deja editar mis primeros stickers porque los demás se sobreponen"):**
>   - Medido con `pg_stat_statements`: `my_unread_activity` (el punto de Avisos, cada 90 s por persona) era el **41 %** de
>     todo el tiempo de la base (526 ms × 228k llamadas). Ahora cuenta solo lo posterior a la última vez que abriste Avisos,
>     con índices: 33 ms con la cuenta más activa (`supabase/migrations/20261130010000_fast_activity.sql`, APLICADA; también
>     `my_activity` sin el OR que recorría todas las respuestas). La regla de subida contaba los archivos del usuario
>     recorriendo los 113k del bucket (`storage_user_file_count`): ahora por rango del índice, 45 → 2 ms.
>   - **Admin:** `admin_metrics` tardaba > 25 s y `admin_space` / `admin_online` / `admin_moderation_stats` de 1 a 7 s. Ahora
>     se calculan en segundo plano (`admin_cache` + `admin_cache_refresh`, pg_cron `admin-cache-fast` cada 10 min y
>     `admin-cache-metrics` a las :07 y :37) y el panel lee el último resultado al instante (`_cached_at`); las versiones
>     en vivo quedan como `admin_*_live` (`supabase/migrations/20261130020000_admin_cache.sql`, APLICADA).
>   - `/api/stickers`: `sticker_list` (1,4 s, igual para todos) guardado 2 min en el cache de datos de Next.
>   - **Stickers tapados:** en la card, tocar de nuevo el sticker elegido elige el que está debajo en ese punto (y así
>     en ronda, `CardStickers.tsx` › `cycle`); en el Estudio del celular, una fila deslizable con barra con TODOS los
>     stickers de la card para elegirlos (`.mn-studio__mine`) y los botones "Al frente" / "Atrás".
>
> **Vercel al mínimo (2026-11-30, pedido del usuario: "no gastar un centavo más con Vercel"; Usage: Fast Data Transfer
>   6,43 USD, Observability Events 3,36 — el usuario apagó Observability Plus —, Fluid CPU / memoria ~2,5):**
>   - **Archivos del sitio desde Supabase:** bucket público `site` (mismas rutas que `public/`: `landing/`, `news/`,
>     `editor/`), referenciados con `ASSET` (`src/lib/siteAsset.ts`; sin URL de Supabase cae a `/public`). Los de `public/`
>     se conservan (cards guardadas apuntan a stickers / fondos de ejemplo `/editor/...`). Subidos con una función temporal
>     (`site-upload-once`, ya responde 410). Para sumar uno: subirlo al bucket `site` con la misma ruta.
>   - **Sentry** solo se descarga si existe `NEXT_PUBLIC_SENTRY_DSN` (antes ~137 KB comprimidos en cada visita, apagado).
>   - Lista de moderación directo a Supabase (`moderation_hidden`, cada 3 min); barra de favoritos (`/api/shortcuts`) una
>     vez cada 5 min y compartida (`useShortcuts`).
>   - **Perfil público** (`src/app/[handle]/page.tsx`): perfil + sala + miniaturas listas leídos con la clave pública y
>     guardados 60 s (`unstable_cache`, `public-profile-v1`); quién mira, de la cookie de sesión (`getSession`, sin ida al
>     servidor de Auth). Un cambio del dueño llega a los visitantes en ≤ 1 min.
>   - **PNG animados (APNG) rechazados al subir** (pesan mucho y `sharp` no lee su animación); GIF / WebP animados hasta
>     8 MB, convertidos en el servidor; tope de 100 MB por cuenta (`my_storage_bytes`, `USER_SPACE_MB`).
>   - **Ojo (recompresión 2026-11-30):** una pasada única reemplazó 18 archivos pesados en su lugar; 13 PNG animados de la
>     cuenta `6bcfbf72…` quedaron en su primer cuadro (no recuperables). `recompress-once` responde 410; no repetir con APNG.
>
> **Feed más rápido (2026-11-30, "siento que el feed tarda más"):** `/api/feed` pide TODO a la vez (favoritos, reposts de
>   la comunidad, descubrimiento, fijado, cantidad de favoritos) y completa todos los posts en UNA pasada (antes 7 pasos
>   en cadena); la sesión sale de la cookie (`getSession`). `hydratePosts` pide los adjuntos junto con lo demás. Base
>   (`supabase/migrations/20261130050000_feed_fast.sql`, APLICADA): `author_reach` (vistas de cada autor en 24 h, pg_cron
>   `author-reach` cada 10 min) en lugar de calcularlo en cada Feed (540 ms); `my_feed_v7` toma los 300 más nuevos de cada
>   tipo antes de juntar. Medido con una cuenta activa: favoritos 669 → 255 ms, descubrimiento 475 → 353 ms.
>
> **Perfiles armados de antemano y lecturas directo a Supabase (2026-11-30, pedido del usuario: menos Vercel, más rápido):**
>   - **Perfil público = ISR:** `src/app/[handle]/page.tsx` con `revalidate = 60` + `generateStaticParams() { return [] }`
>     (sin esa lista vacía Next lo deja dinámico): cada perfil se arma en su primera visita y la red de Vercel lo sirve sin
>     correr código; se rehace a lo sumo una vez por minuto. Sin cookies ni User-Agent en el servidor: celular / compu, la
>     visita (`profile_views`, salvo el dueño) y el recorte del celular se deciden en el navegador
>     (`src/components/canvas/PublicProfileView.tsx`, mismas funciones; no dibuja nada hasta saber el dispositivo).
>     Verificado con capturas antes / después (compu e iPhone): igual salvo el cuadro de las animaciones.
>   - **Feed, Muro, respuestas, Avisos, "yo" y Fragmentos se leen DIRECTO de Supabase en el navegador:** la lógica de
>     `/api/feed|wall|activity|me|resources` pasó a `src/lib/feedLoad.ts` y `src/lib/api/*` (las rutas siguen y llaman a lo
>     mismo); `apiJson` (`src/lib/api/direct.ts`) la corre con la sesión del navegador y solo si falla usa la ruta. Mismos
>     permisos (RLS / `auth.uid()`). `wallAuthors` / `hydratePosts` viven en `src/lib/` (`src/server/*` re-exporta).
>   - **`author_rooms(ids)`** (`supabase/migrations/20261130060000_author_rooms.sql`, APLICADA, security invoker): de cada
>     autor solo la lista de cards publicada + color / fondo de la sala, en vez de la sala entera (trabajo + publicada).
>     Comparado con el código viejo sobre 150 autores: idéntico, 455 → 188 ms.
>   - Quedan en Vercel (a propósito): Explorar y Stickers (guardados 2 min y compartidos por todos: más barato así),
>     favoritos (`/api/shortcuts`, necesita las salas enteras, 1 vez cada 5 min), búsqueda, subidas y miniaturas.
>
> **"Me deslogueo cada tanto" y muro chico (2026-11-30, pedido del usuario):**
>   - **Causa:** ~406.000 `/auth/v1/user` por día (servidores de Vercel + navegadores). Con Auth lento (04–09 UTC del
>     30/11: ~360 cortes de 13 s), `middleware.ts` (getUser + 4 s) y `/dashboard` / `/setup` tomaban la demora como "no
>     logueado" y mandaban al login. **Ojo:** el proyecto de Supabase está en **us-east-2 (Ohio)**, no en Brasil.
>   - **Arreglo:** `middleware.ts` solo mira si hay cookie de sesión (`sb-*-auth-token`) y la renueva con `getSession()`;
>     nunca manda al login por una demora. `sessionUser` / `sessionUserOrRetry` (`src/lib/supabase/sessionUser.ts`) leen la
>     sesión guardada en lugar de `getUser()` donde la base igual verifica el token (CanvasBoard, verify, BetaBits,
>     `/api/explore`, `/api/shortcuts`, `/api/flush-ops`, `/dashboard`, `/setup`). Con Supabase caído y sesión guardada,
>     `/dashboard` y `/setup` muestran "Conectando…" y reintentan (`Reconnecting.tsx`). Siguen con `getUser()`: admin,
>     callbacks de auth, subidas de archivos y limpieza.
>   - **Muro en el celular:** se le reservaban 252 px abajo (la barra del Estudio) aunque no se viera, así que TU muro salía
>     más chico y arriba. Ahora solo la hoja abierta reserva lugar, y en el celular el muro se centra en la pantalla libre
>     (en la compu sigue centrado en la card).
>
> **myLand Pro (2026-11-30, pedido del usuario; en `main`, SOLO activo para @nico como Fundador #0001 hasta que estén los
>   pagos):** Pro 3,20 USD/mes y Fundador 7,40 USD/mes (los dos mensuales; cobro todavía sin hacer).
>   - **Base** (`supabase/migrations/20261130080000_pro.sql` + `20261130090000_pro_feed_reach.sql`, APLICADAS):
>     `pro_members` (tier, serial, until, `prefs` jsonb; lectura pública, escritura solo a mano / pagos), `pro_tier()`,
>     `post_max()` (280 / 450 Pro / 650 Fundador, lo controla `post_wall_v2`), `set_pro_prefs()` (el dueño, sin HTML,
>     ≤ 6 KB), `pro_list()`; archivos por cuenta 8 / 100 / 150 Pro / 250 Fundador (policy del bucket); `author_rooms` suma
>     `pro`; `feed_discover_v6` da ×1,5 de peso y 30 vistas de prueba (en vez de 20) a los posts Pro.
>   - **Límites en la app** (`src/lib/proCore.ts` › `LIMITS`, `myLimits()`): imágenes 15 / 25, stickers 15 / 20, MB 150 / 250,
>     posts 450 / 650, 3 canciones de 8 MB.
>   - **Cambiar el @ cada 14 días, para todos** (trigger `profiles_handle_guard`, `handle_holds`): el @ viejo queda 14 días
>     reservado y redirige al nuevo (`handle_redirect` en `[handle]/page.tsx`); se cambia en Tu sala › Tu @. Elegir el
>     nombre la primera vez (temp_) y el admin no cuentan.
>   - **Lo que se ve** (`src/components/pro/ProBits.tsx`, `src/styles/pro.css`): insignias (`public/pro/badge-pro.webp`,
>     `badge-founder.webp`, los emblemas del usuario) al lado del @ en posts y en la pastilla del perfil (Fundador con
>     `#0001`); **caja del post** (fondo color / degradé / vidrio, marco fino / neón / brillo / degradé que gira / punteado,
>     esquinas, sombra, efectos sutiles respirar / holo suave / destello; el texto pasa a blanco / negro si no contrasta);
>     **Fundador**: @ con la fuente y el degradé del nombre de su card y **anillo** en la foto (degradé / brillo / neón /
>     oro, quieto / gira / late, grosor); marco de luz en Explorar; **fuentes góticas** en el escritor (solo Pro;
>     `src/lib/gothicFonts.ts`, se cargan recién cuando se usan). Animaciones solo con transform / opacity, solo en pantalla
>     y máx. 4 a la vez (`useBoxAnim`); con "reducir movimiento", quietas.
>   - **Menú Pro** (`src/components/pro/ProPanel.tsx`): compu = pastilla propia al lado de Explorar · Feed (editor); celular
>     = pestaña "Pro" (solo si sos Pro). Insignia, caja, nombre y anillo, reproductor, mascota.
>   - **Reproductor retro** (`RetroPlayer.tsx`, `card.proPlayer`): pieles WMP 2003 / iPod / Cassette, color, tamaño,
>     compacto / grande; en la compu se arrastra en la sala; en el celular barra compacta arriba o abajo de la card; hasta 3
>     MP3 de 8 MB; el audio se descarga recién al tocar play y pausa la música de la sala (`PAUSE_ROOM_MUSIC`).
>   - **Música de la sala** (para todos): suena una vez, sin repetir.
>   - **Zorrito** (`Pet.tsx`, `public/pets/fox.png` recortado del sprite de Gemini, sin salto ni cabeza suelta): camina por
>     abajo de la pantalla, frena, mira (ojitos cerrados), se sienta, bosteza, duerme si nadie toca nada; tocarlo = corazón;
>     sentado arriba de los posts Pro (`PetPerch`).
>   - **Falta:** los pagos (que escriban `pro_members`), el anuncio para hacerse Pro, QA con login en el editor (no se pudo
>     probar el editor con la cuenta de @nico; se probaron las piezas con datos de prueba y el perfil público).
>
> **Pro v2 "Estudio Pro" (2026-11-30, pedido del usuario; en `main`, solo @nico):** el menú Pro pasó a ser un estudio
>   (`ProPanel.tsx`): vista previa del próximo post arriba + herramientas Marco · Caja · Globo · Blinkies · Mascota · Presets ·
>   Insignia · Música. **Marcos con personalidad** (`Look.tsx` › `LookFrame`, `.pth--*` en `pro.css`): Gótico, Scene,
>   Windows 98, Kawaii, Matrix, Aero, Emo, Ángel, o "A mi gusto" (la caja). **Motor de blinkies** (`Blinkie.tsx` +
>   `BlinkieMaker.tsx`): blinkie 150×20, botón 88×31 y banner 234×60 dibujados SOLO con CSS desde un JSON chico (fondo,
>   letra, borde, movimiento, símbolos; 1em = 1 px de diseño con container queries); biblioteca en `prefs.blinkies` (24) y
>   hasta 6 por post (`look.deco`: Normal / Grande / Enorme, arriba o abajo del texto). **Mascota libre** (`PetRoam`):
>   pasea por toda la caja detrás del texto, o sentada / dormida. **Presets** (`prefs.presets`, 8) y fila de presets en el
>   escritor (`PresetRow.tsx`: elegir = guardar como `prefs.look`; "Sin diseño" = `prefs.plain`). Modelo en `proCore.ts`
>   (`PostLook`, `cleanLook`, con test; lee el formato v1). Base `supabase/migrations/20261130110000_pro_studio.sql`
>   (APLICADA): el trigger `comments_stamp_pro` estampa `prefs.look` en cada post nuevo (máx. 8 KB; nada con `plain`);
>   prefs hasta 40 KB. Los posts viejos nunca cambian. Spotify en posts: para después (decisión del usuario).
>
> **Pro v2.1 (2026-11-30, pedido del usuario; en `main`):** **Cajas propias** — la pestaña Caja reemplaza Marco + Caja: los
>   marcos son plantillas (`BOX_TEMPLATES` en `Look.tsx`, 10) y cada uno se puede hacer tuyo con el **creador de cajas**
>   (`BoxMaker.tsx`: fondo, borde y grosor, esquinas + símbolo, barra de ventana Win98 / Aero / Y2K, color del texto, efectos);
>   biblioteca `prefs.boxes` (12), el post guarda `look.frame` (`BoxDesign`, `cleanBoxDesign`; `theme` / `card` siguen
>   leyéndose en posts viejos). Los dos creadores (blinkies y cajas) usan `Maker.tsx` › `MakerShell`: lo que estás haciendo
>   siempre a la vista (arriba, fijo) y las opciones en acordeón (una abierta, las cerradas muestran su valor). Arreglo: los
>   blinkies en contenedores que se ajustan al contenido medían 0 (`.blkw` con ancho fijo + `max-width`).
>   **Anuncios de @nico:** `boost_unseen()` (`supabase/migrations/20261130120000_boost_unseen.sql`, APLICADA): los posts de
>   `feed_boost` de los últimos 3 días salen ARRIBA del Feed de cada persona hasta que los vio una vez (`feed_seen` /
>   `feed_views`); `feedLoad.ts` los pone primero en la primera página.
>
> **Escritor con diseño, ventanas que se mueven e íconos propios (2026-11-30, propuesta 2 aprobada por el usuario; en `main`):**
>   el escritor de posts (`Composer` en `WallParts.tsx`) tiene UNA fila: Imagen · **Diseño ▾** (solo Pro; `DesignPicker.tsx`) ·
>   **Aa ▾** (letra, color, globo, tamaño y animación en pestañas, para todos) · Enviar. Diseño abre un menú con cada diseño
>   mostrando el texto que estás escribiendo (Mis diseños · Plantillas · Sin diseño · Crear / Abrir Estudio, evento
>   `OPEN_PRO_STUDIO`). Un preset guarda también el estilo del texto (`PostLook.style`) y `prefs.active` dice cuál está
>   puesto: cambiar letra o globo deja el diseño "modificado" (vale para ese post) con Guardar en … / Como nuevo / Deshacer.
>   Pro con diseño ve arriba "Así va a salir" (`LookSample`). `PresetRow.tsx` se borró. **Ventanas:** Feed, Explorar y Pro
>   en la compu se arrastran desde el encabezado (`src/lib/useDragWindow.ts`, solo en memoria: al recargar vuelven a su
>   lugar). **Símbolos** de blinkies y cajas dibujados con SVG propio (`Sym.tsx`): iPhone / Android los mostraban como emoji.
>
> **Moderador de imágenes (2026-11-29, pedido del usuario; en `main`):** OpenAI `omni-moderation-latest` (gratis; clave
>   `OPENAI_API_KEY` en los secrets de las Edge Functions, la cargó el usuario). Las imágenes se suben al instante como
>   siempre; `pg_cron` `moderate-images` (cada 30 s) → edge function `supabase/functions/moderate-images` (secreto
>   `moderation_secret` de Vault) toma hasta 24 imágenes nuevas del bucket (las más nuevas primero), le manda a OpenAI el
>   archivo directo de Supabase (GIF: el primer cuadro por `/api/thumb`) y la base aplica las reglas del usuario
>   (`moderation_record`, `supabase/migrations/20261129000000_image_moderation.sql`, APLICADA): **dudosa** = se ve borrosa en
>   todos lados + Admin › Reportes (Está bien / Borrar); **desnudo** = se borra, la 2.ª vez + aviso, la 3.ª baneo; **muy
>   gore** = se borra + aviso una vez, la siguiente baneo; **extremo** = baneo en el acto (con mail al dueño de myLand).
>   Cortes en `verdict.ts` (con test): dudosa ≥ 40 % sexual / 50 % violencia gráfica / 60 % autolesión; desnudo ≥ 85 %; gore
>   ≥ 85 %; extremo = violencia gráfica ≥ 98 %, sexual + violencia, o autolesión gráfica. Las cuentas de `admins` nunca se
>   banean solas; lo subido antes del moderador se revisa una vez pero no suma avisos ni baneos (`backfill`). Lo borroso /
>   borrado se aplica en el navegador por el nombre del archivo (`ModerationShield` + `moderationCss.ts`, lista pública
>   `/api/moderation/hidden`); el aviso, `ModerationNotice` ("Entendido"). Al actuar se saca la foto de Explorar del dueño.
>   **No detecta menores en imágenes** (esa categoría de OpenAI es solo texto). Al arrancar había 12.378 imágenes (2 GB):
>   ~4 h para revisarlas todas.
>
> **Miniaturas guardadas en Supabase (2026-11-29, pedido del usuario: Vercel transfería 37 GB y cobraba):** al lado de
>   cada imagen del bucket, en la misma carpeta, sus copias `<nombre>.v1a<ancho>.webp` (animadas, 160–1280) y
>   `.v1s160/240.webp` (quietas). Se hacen con LA receta de `/api/thumb` (`src/server/thumbRender.ts`; verificado: idénticas
>   byte a byte, también GIF / WebP animados con todos sus cuadros) al subir (`/api/media/thumbs`, en segundo plano, la
>   `a160` al final = marca de "listas") y para las existentes con un backfill (función temporal `thumbs-backfill` de
>   firmas de subida; progreso: `select thumbs_progress()`; las que fallan quedan en `thumb_backfill_skip`). La app las pide
>   DIRECTO a Supabase (`src/lib/thumbVariants.ts`, `thumbImages.ts`): el perfil del celular pregunta cuáles existen
>   (`thumbs_ready`, por los fondos CSS) y cualquier `<img>` cuya copia falte vuelve sola a `/api/thumb` (`ThumbFallback`).
>   Caché de 1 año (nombres con versión `v1`; una receta nueva = `v2`). Base: `supabase/migrations/20261129010000_thumb_variants.sql`
>   (APLICADA): la limpieza diaria borra una copia solo si su original ya no existe, las copias no cuentan para el tope de
>   archivos y el moderador no las revisa (al borrar una original borra sus copias). **Volver atrás:** `NEXT_PUBLIC_THUMBS_DIRECT=0`
>   en Vercel → todo vuelve a `/api/thumb` (que no se borró; los originales no se tocan).
>
> **Miniaturas: 3 copias como máximo (2026-11-29, pedido del usuario: "no me gusta que se hagan tantas copias")** —
>   REEMPLAZA del bloque de arriba las 8 copias y el respaldo a `/api/thumb`: cada imagen guarda solo `a400` (animada,
>   chica), `a960` (animada, mediana) y `s240` (quieta, Fragmentos), y SOLO las que quedan más livianas que la original
>   (`/api/media/thumbs` no guarda las que no achican). Copia que falta = la app usa la ORIGINAL de Supabase
>   (`animThumbUrl` con `thumbs_ready`, que devuelve qué copias existen; `ThumbFallback` pasa a la original), nunca Vercel.
>   Base: `supabase/migrations/20261129040000_thumbs_three.sql` (APLICADA): `thumbs_ready` nuevo, `thumbs_prune_list`, y el
>   admin cuenta solo originales (`admin_space`, `admin_users_v2`). Se borraron ~84.000 copias sobrantes (función temporal
>   `thumbs-prune`, ya responde 410): quedan 47.577 copias (~2,6 por imagen) y 1,2 GB, antes ~4,7 GB; originales intactas.
>
> **Landing / login livianos (2026-11-29):** las cards de la portada (`public/landing/hero/*.png`), las salas
>   (`landing/salas/*.png`), el logo (`landing/logo.png` 1024 px y `/logo.png`) y el avatar pasaron a WebP calidad 90 del mismo
>   tamaño (logo 384 / 136 px y avatar 320 px: 2–3× lo que se muestra): 13,1 MB → 0,9 MB, PSNR 37–45 dB (sin diferencia
>   visible). Los PNG siguen en `public/` (volver atrás = cambiar las rutas). `next.config.ts`: `/landing`, `/news`, `/editor` y
>   `/logo.webp` con caché de una semana en el navegador. Medido en local: `/` 142 KB de imágenes, `/login` 73 KB, `/crear` 325 KB.
>
> **Fijado en el Feed, links y logo oficial (2026-11-29, pedido del usuario):** `feed_pins` (`post_id`, `until`;
>   `supabase/migrations/20261129020000_feed_pins.sql`, APLICADA) pone un post ARRIBA del Feed de todos hasta `until` (el de
>   Patreon de @nico, 3 días; también quedó fijado en su muro). `/api/feed` lo manda en `pinned` y `FeedPanel` lo muestra
>   primero con "Fijado" (y lo saca del resto). Los links http(s) de los posts se pueden tocar (`PostText` › `Linked`, pestaña
>   nueva, `nofollow`). Las cuentas de `src/lib/official.ts` (`nico`) llevan el logo de myLand al lado del nombre en los posts.
>
> **Visibilidad máxima de @nico en el Feed (2026-11-28, pedido del usuario):** `supabase/migrations/20261128060000_admin_reach.sql`
>   (APLICADA): la tabla `feed_boost` (solo `nico`) hace que sus posts y sus reposts (de posts y de imágenes) salgan en el Feed
>   de TODOS durante 3 días, sin marca, y sumen al número de novedades; solo lo hecho después de las 23:10 UTC del 28/11
>   (`admin_reach_ok`). Para sumar a alguien: una fila en `feed_boost`.
>
> **Idioma español / inglés (2026-11-27, pedido del usuario; en `main`):** `src/lib/i18n/lang.ts` (`getLang` / `setLang`,
>   clave `myland-lang` — la misma que ya usaba la landing; primera visita = idioma del navegador: español → es, otro → en)
>   y `src/components/i18n/Translator.tsx` (montado en `layout.tsx`): con inglés, cambia los textos y las etiquetas
>   (placeholder, aria-label, title, data-tip, alt) que estén en el diccionario `src/lib/i18n/en.ts` (texto exacto →
>   inglés, ~780, más patrones con valores en `EN_PATTERNS`) y vuelve al original al elegir español. NUNCA toca la card
>   (`[data-profile-card]`), lo que se escribe, los posts (`[data-mnw-fx]` / `PostText`) ni lo marcado `[data-no-i18n]`
>   (nombres de la búsqueda, cuerpo de los avisos); la landing sigue con su `data-en`. Cambiar: Tu sala › Idioma (compu y
>   celular), Más › English/Español en el editor de celular, y el de la landing. Un texto que falta en el diccionario queda en
>   español: para sumarlo, agregarlo a `en.ts` tal cual aparece en el código.
>
> **Efectos de la card v3 (2026-11-11, pedido del usuario; lista aprobada con "ok"):**
>   - **Rendimiento:** todo efecto que sigue la "luz" se dibuja UNA vez y después solo se MUEVE (`src/lib/lightLayers.ts`:
>     cada capa dice cómo se mueve en `data-lm` y `useCardInteractions` › `applyLight` le escribe un `transform` por
>     cuadro). Ya no hay variables CSS que cambien por cuadro (`--lx/--ly` no existen más; `--la` solo al entrar/salir) y la
>     inclinación se escribe directo en `[data-tilt-layer]` (antes re-estilaba toda la card). La caída de brillo del holo es
>     una imagen de 64 px estirada (`foilFalloff.ts`). **Strass sin WebGL:** `StrassRing.tsx` dibuja las piedras talladas
>     una vez en un canvas 2D (`StrassGL.tsx` se borró); una "ventana" que sigue la luz (`CardFx` › `LightWindow`) muestra
>     la versión brillante. Flicker y Scanlines sin `mix-blend-mode` (con negro es idéntico). Fuera de pantalla: la luz no
>     se mueve y las animaciones CSS esperan (`[data-fx-paused]`). Calidad automática: si no llega a ~33 fps sostenidos,
>     `data-fxq="low"` oculta las capas `[data-fx-heavy]`. Medido sin placa de video (Playwright, drakovin + un efecto):
>     holo 19/12 → 51/35 fps (quieta/moviendo), strass 17/12 → 60/60, reflejo 60/37 → 60/60, glitter 60/43 → 60/60;
>     nico con todo prendido 13/12 → 40/20 (iPhone emulado 6/11 → 40/22). zaid sin efectos nuevos no cambia: lo suyo es el
>     GIF de fondo con vidrio (no se tocó).
>   - **Menú Tarjeta › Efectos** (ya no existe "Colección"): Holo y reflejo · Partículas · Borde, sombra y brillo ·
>     Animaciones · Al tocar o pasar el cursor · Entrada · Retro. Holo con grilla de acabados con miniatura real
>     (`FxMenuParts.tsx` › `FinishGrid`) y selector de paleta compartido (`PaletteField`).
>   - **Paletas** (`src/lib/fxPalette.ts`, `FxPaletteId`): Arcoíris, Pastel, Oro, Plata, Fuego, Hielo, Neón, "Mi card"
>     (`cardPalette.ts` › `fxCardColors`) y "Míos" (2–4 colores). Sin paleta = el aspecto propio del efecto (las cards
>     guardadas no cambian de color). Solo hex llega al CSS (`cleanColors`).
>   - **Holo:** 10 acabados (nuevos: Estrellitas, Mosaico, Lisa), hechos con bandas de color que se deslizan + textura
>     quieta + barras de brillo cruzadas (técnica de pokemon-cards-css); Tamaño del dibujo y Ángulo. **Reflejo:** forma
>     (punto / franja / ambos) y color. **Glitter:** Dónde (Textos / Toda / Borde), destella donde pasa la luz. **Strass:**
>     forma (redonda / corazón / estrella) y paleta.
>   - **Nuevos** (`src/lib/cardFx.ts`, `CardFx.tsx`): Canto metálico (`effects.edge`), Aura (`aura`, alrededor de la card,
>     no la tiñe), Polvo de estrellas (`dust`), Sello (`seal`), Foto con profundidad (`depth`, sigue al puntero / giroscopio,
>     nunca a la luz que se mueve sola). **Animaciones** (`effects.motion`): Respirar, Balanceo, Latido, Destello que cruza,
>     Luz en el borde; al tocar: Onda, Rebote, Giro (Web Animations; en el editor, botón "Probar"). Respirar / Balanceo usan
>     `scale` / `rotate` sueltos (se suman a Flotar). Todo apagado si falta el campo; nada con "reduce motion".
>   - **Cambia de aspecto (avisado):** `nico` (holo Rayos en la foto + reflejo): más marcado que antes. El resto, igual.
>   - Sin QA en iPhone / Safari real (no hay WebKit en el entorno): confirmar transparencia de la card con capas
>     `will-change: transform`, giroscopio y las máscaras del borde (`mask-composite`).
>
> **BUG (encontrado 2026-11-10; ARREGLADO el 2026-11-23, ver arriba): ediciones no publicadas
>   se pierden al volver a abrir el editor.** La carga del editor (`CanvasBoard.tsx`, carga desde `canvas_ops`) lee solo
>   los ops con `created_at > canvases.updated_at`. Pero el auto-guardado de ajustes de la sala (el `useEffect` de
>   `spaceCursor/spaceMusic/spaceFont`, ~línea 1020, y `saveGlobalSettingsToSpace`, ~línea 3020) hace
>   `update({ data: merged, updated_at: now })` SIN volcar los ops en `data` — y corre al abrir el editor. Resultado: todo
>   lo que no se publicó (Publicar sí escribe la foto completa) deja de leerse. Quien nunca publicó pierde la card entera y
>   el editor le crea una en blanco cada vez (`@raincandy_u`: sala `{}`, 5 `add_profile` desde el 28/10; también `@mymo`,
>   `@tor`, `@ghostcitygroup559` con sala vacía). Existe desde septiembre (`538e714`).
>   **Arreglo propuesto:** esos dos escritores no deben tocar `updated_at` (ni correr al cargar). **Recuperación:** para
>   cada afectado, volver a leer sus ops viejos (siguen en `canvas_ops`), quedarse con la card más editada (raincandy: la
>   del 7/11, `3750b76b…`) y descartar las en blanco. Hacerlo solo con el OK del usuario.
>
> **El plan v3 está completo (0, A–I).** **Siguiente acción:** QA en navegador de las Fases A–I; nada nuevo sin el OK
> del usuario.
>
> **Dirección visual:** "Darkroom" (monocromo), descrita más abajo, quedó **SUPERADA**
> por el diseño de Claude Design: colores de marca y modos Light/Dark/OG solo del editor.
>
> **Si algo de abajo contradice el plan v3, manda el plan v3.**

**Checkpoint anterior: 2026-10-06, al cerrar la Fase 2 (Inspector
acoplado + lista de objetos) del rediseño de menús** (antes: 2026-10-05,
Fase 1). Donde contradiga secciones más viejas de este archivo,
en particular "La próxima sesión" al final, que todavía apunta a Responsive
como próximo paso, manda esta sección.

### Estado actual

- **Proyecto:** MNEMO / MyLand. **Branch principal:** `main`.
- **Último commit estable:** el commit `fix(editor): Menu Design
  Refinement — Iteration 0` (2026-10-05), pusheado a `origin/main`. Su
  padre es `72c26d8` (checkpoint docs), que a su vez va sobre `ae8d8ea`
  (Block 2). Con `git log --oneline -3` se confirma.
- **Block 2 y la Iteración 0 del Menu Design Refinement están TERMINADOS.**
- **Fase 1 (Cimientos) del rediseño de menús: TERMINADA (2026-10-05).**
  - Commit `feat: establish menu editor UX foundations`, sobre `2e76d1a`
    (docs de la dirección UX), en la branch de sesión
    `claude/zealous-goldberg-xlerxx` (pusheada; pendiente de merge a
    `main`). Detalle en "Qué quedó implementado en la Fase 1".
  - Verificación: `npm test` 452/452 (tras la revisión de cierre), `tsc` y
    `next build` limpios. Sin
    cambios visibles: el CSS resuelto es idéntico (comparación mecánica y
    206 estilos computados en Chromium, 0 diferencias).
- **Fase 2 (Inspector acoplado + lista de objetos): TERMINADA (2026-10-06).**
  - Commit `feat: implement menu editor inspector phase 2` (`44f4acc`),
    sobre `06a1cc9`. **Las Fases 1 y 2 se mergearon a `main` (fast-forward,
    2026-10-06): `main` = `44f4acc`.** Detalle en "Qué quedó implementado en
    la Fase 2".
  - Verificación: `npm test` 504/504, `tsc` y `next build` limpios
    (13/13 páginas).
  - Revisión:
    - El plan lo revisaron Interaction, A11y y Design Systems.
    - La implementación la revisaron Visual, UX Critic, A11y y
      Capacidades/Regresiones.
    - Hubo una ronda de 17 correcciones y verificación de cierre: los
      cuatro dieron APPROVE.
  - **Sin QA en navegador todavía** (ver la lista de QA de la Fase 2).
- **Verificación al cerrar la Iteración 0 (2026-10-05):**
  - `npm test`: 415/415.
  - `npx tsc --noEmit --incremental false`: limpio.
  - `npx next build`: limpio.
- **Working tree esperado:** solo `.claude/settings.local.json`, con
  permisos locales.
  - `next-env.d.ts` puede aparecer modificado de forma transitoria al
    correr `next dev`/`next build`, porque Next lo regenera. No es trabajo
    del equipo.
- **Etapa actual:** Menu Design Refinement.
  - La Iteración 0 está cerrada y revisada.
  - **Nueva dirección UX/UI consolidada (2026-10-05)** en
    **`docs/ux/menu-redesign/`**:
    - `design-direction.md`;
    - `interaction-model.md`;
    - `implementation-plan.md`.
  - **Esos tres documentos son la fuente de verdad del rediseño de menús.**
    Hay que leerlos ANTES de implementar. Superan a la "Dirección UX/UI
    aprobada" de abajo (facetas como entrada, filas resumen en texto) y a
    las propuestas anteriores donde se contradigan.
  - **Fases 1 y 2 cerradas y en `main`.**
  - **Las Fases 3–7 de `implementation-plan.md` quedaron reemplazadas** por
    el plan MYLAND Editor v3 (`docs/ux/menu-redesign/myland-editor-v3-plan.md`).
  - **Próximo paso:** la Fase A de ese plan, con el OK explícito del usuario.
  - **Pendiente aparte:** la QA en navegador de la Fase 2.
- **`.claude/settings.local.json` NO entra nunca en commits.** Commitear
  siempre con `git add -A -- . ':!.claude/settings.local.json'` o agregando
  rutas explícitas.

### Blocks completados (rediseño del editor de personalización)

**Block 1: corrección crítica, estado y seguridad de interacción.**
- Terminado y pusheado. Commit `acda388`.
- **Seguridad de teclado:** guard de teclado sobre `[data-mnemo-editor]`
  (`src/lib/editorGuards.ts`).
- **Aislamiento de eventos:** los eventos del panel no mueven la card.
- **Pausa de efectos:** modelo de pausa `effects.paused`
  (`src/lib/effectPause.ts`). Pausar ≠ borrar.
- **Estado efectivo:** los menús leen el valor efectivo y escriben el raw
  (`src/lib/effectEditorDefaults.ts`, con test de paridad).
- **Una propiedad, un dueño:** se eliminó "Fuente general". Un solo
  "Interlineado de textos secundarios". El color de Ubicación/Views tiene
  como dueño a TEXTO.
- **Varios:** Gallery salió del menú `+`. El fondo de MyLand ya no borra el
  wallpaper.

**Block 2: infraestructura visual y controles compartidos.**
- Terminado y pusheado. Commit `ae8d8ea`.
- **Tokens:** `T.ui`, `T.type`, `T.motion` y `T.z` en `src/ui/tokens.ts`.
  Los tokens viejos se mantienen porque las cards renderizan con ellos.
- **`src/ui/editor.css`:** scope `[data-mnemo-editor]`/`[data-mnemo-ui]`,
  importado una sola vez desde `src/app/layout.tsx`.
- **Íconos:** set SVG en `src/ui/icons` + `IconButton`. Reemplazó los
  glifos unicode de los menús.
- **Controles:**
  - switch accesible;
  - slider con valor editable;
  - tabs y segmented con flechas;
  - Collapsible animado;
  - color well + `ColorPopover` con alpha;
  - `GradientBar`.
- **Estados de campo:** modificado/heredado con reset que borra la key.
- **Panel:** `MenuPanel` con `role="dialog"` y devolución de foco.
- **Helpers puros con tests:** `src/lib/colorModel.ts` y
  `src/lib/uiNumeric.ts`.
- **Revisión:** la hicieron el Visual/UI Designer, el UX Critic y el
  Accessibility Reviewer sobre el código real. **Se corrigieron los 31
  hallazgos.** Tests, `tsc` y build limpios.
- **Decisión deliberada:** DM Sans 600 NO se carga. Cambiaría el render de
  perfiles existentes: el Nombre en DM Sans pide 700 y pasaría de bold
  sintético al peso real. Por eso el título del editor usa 500. Ver el
  comentario en `tokens.ts`.
- **Spec del rediseño:** el Design Review Final del editor está en
  https://claude.ai/code/artifact/2a81416c-9e43-4364-88f2-d5eaa8c8bbd2.
  Es la decisión de diseño del equipo, no una spec inmutable.

### Backup de recuperación

- **Branch local:** `recovery/block2-wip`.
- **Commit WIP:** `04f8543eab2f97e770f82795c9904fcc2a4a1725`, con padre
  `acda388`. Nunca fue pusheado.
- **Qué guarda:** se creó como respaldo del trabajo parcial de Block 2.
  `ae8d8ea` ya contiene el trabajo terminado.
- **Eliminación:** la branch se puede borrar cuando se considere seguro con
  `git branch -D recovery/block2-wip`, siempre con confirmación del usuario.
- **No hacer checkout** de esa branch sobre un working tree con cambios.

### Historial de recuperación (por qué existe `recovery/block2-wip`)

- **El corte:** el 2026-10-01, el primer ingeniero de Block 2 se detuvo a
  mitad del bloque por el **session limit de Claude**. No fue un error
  técnico ni el corte de luz posterior.
- **Qué sobrevivió:** su trabajo quedó intacto en el working tree. Una
  auditoría read-only lo verificó byte a byte contra su transcript.
- **El backup:** se hizo con un índice temporal (`GIT_INDEX_FILE` +
  `write-tree` + `commit-tree` + `update-ref`), sin cambiar de branch. Hacer
  checkout de la WIP y volver a `main` habría borrado los archivos nuevos
  del working tree.
- **El cierre:** un ingeniero de continuación completó Block 2 desde ese
  working tree, sin rehacerlo. Después vinieron la review, las correcciones,
  el commit y el push de `ae8d8ea`.

### Decisiones de producto que no deben perderse

**Alcance del producto**
- ProfileCard es el núcleo del producto.
- Music es un elemento independiente del canvas.
- Las imágenes y decoraciones siguen siendo elementos visuales separados.
- **No reintroducir:**
  - SocialCard ni StatsCard standalone;
  - Guestbook ni Gallery como módulos;
  - Analytics;
  - Favorites;
  - ninguna otra feature ya descartada del roadmap.
- Stats queda limitado a Views.
- No estilos prearmados.

**Personalización**
- No presets visuales (Minimal / Glass / Creator ni ningún otro, visibles o
  "invisibles").
- No perfiles genéricos generados por IA.
- No inline editing por ahora. Click en el canvas puede seleccionar o
  enfocar, pero la edición pasa por el panel.
- Mantener la personalización profunda. Progressive disclosure sí,
  eliminación de capacidades no. Los controles avanzados siguen existiendo.
- No sacrificar capacidades para simplificar la interfaz.
- Background independiente por elemento/módulo.
- La opacidad afecta solamente al background, nunca al contenido.
- Efectos granulares mediante sliders, no presets.

**Estética del editor**
- Puede usar estética glass/translucent inspirada en principios de
  iOS/macOS, sin ser un clon. "Glass" es la estética del EDITOR; **no es un
  preset de perfil**.
- La dirección visual aprobada es **"Darkroom" ("Cuarto oscuro")**: editor
  monocromático, con vidrio solo en el chrome y el header. Refina el
  "vidrio ahumado, cuerpo sólido" de Block 2. Ver "Dirección UX/UI
  aprobada".
- Objetivo: un editor creativo premium, moderno, minimalista, profesional y
  con personalidad.

### Menu Design Refinement: cómo se decidió

> **SUPERADO PARCIALMENTE (2026-10-05).** La dirección de diseño de menús vigente está en
> `docs/ux/menu-redesign/`.
>
> **Qué cambió:**
> - Se pasó de un modelo por facetas a uno objeto-primero: "tocá lo que ves y dale estilo".
> - La entrada es una lista de objetos más un atajo de canvas que solo navega.
> - Los controles principales son visuales y los efectos son tiles con preview.
> - Se agregaron deshacer de estilo y vista previa de los efectos de hover.
>
> **Qué sigue vigente de esta sección y la siguiente:**
> - el proceso histórico;
> - los límites de producto;
> - O1–O4;
> - los valores de Darkroom no reemplazados;
> - la Iteración 0.
>
> **Si algo de abajo contradice esos documentos, mandan los documentos.**

**Block 2 creó la infraestructura, pero el diseño de los menús NO está
terminado.** El 2026-10-02 el equipo especializado hizo la auditoría y la
propuesta de Menu Design Refinement. No se implementó nada todavía.

**Proceso:**
1. **Seis auditorías independientes sobre el código real:**
   - UX Lead / IA;
   - Interaction Designer;
   - Visual/UI Designer;
   - Design Systems;
   - UX Critic;
   - Accessibility Reviewer.
2. **Debate entre roles sobre 10 puntos en disputa.** El UX Lead tuvo la
   decisión final de estructura y el Critic poder de bloqueo con evidencia.
3. **Propuesta consolidada.**
4. **Decisiones finales del usuario sobre O1–O4.**

**Límite de la auditoría:** todo se juzgó leyendo el código. No hubo
navegador manejable (ni Claude in Chrome ni Playwright). Solo se renderizó
un mock estático con Edge headless.

**Dónde están los reportes completos:** en el scratchpad de la sesión del
2026-10-02, que es temporal y puede no sobrevivir:
- `mdr_*.md`;
- `mdr_pos_*.md`;
- `mdr_decision.md`.

Lo que hace falta para continuar está resumido acá. El Design Review Final
anterior sigue en
https://claude.ai/code/artifact/2a81416c-9e43-4364-88f2-d5eaa8c8bbd2.

**Principio:** `same grammar, different vocabulary`. Todos los objetos
comparten una gramática, y cada uno tiene su propio vocabulario.

### Dirección UX/UI aprobada (decisión de producto)

**Estructura**
- **Inspector lateral acoplado a la derecha**, de unos 320px y colapsable.
  - Es un landmark `<aside>` con un h2 visible (el nombre del objeto). Al
    abrir, el foco va al h2; Esc lo devuelve a "Editar".
  - En pantallas angostas o con zoom pasa a ser un overlay modal.
  - Cambia de contenido según la selección.
  - **No escribe nunca `card.x`/`card.y`.** Si la card queda tapada, se
    compensa solo con un offset de vista.
  - Ya no se mueve cuando la card crece.
- **Botón "Editar" real** en lugar del engranaje `div` de 20px.
- **ProfileCard: facetas `Contenido / Fondo / Texto / Efectos`.**
  - Usan tabs APG con tabpanel y un header fijo al scrollear.
  - No se desmontan: el estado abierto y el scroll se recuerdan por objeto
    durante la sesión.
  - Cada faceta tiene "Abrir todo".
  - No hay faceta "Layout": posición y tamaño se hacen arrastrando.
- **Filas resumen.**
  - Patrón APG Disclosure: un botón con `aria-expanded`, y el switch al
    lado del botón, nunca dentro.
  - El resumen se muestra en texto, en este orden: estado → valor principal
    → resto. El estado nunca se trunca.
  - Hay un solo nivel de detalle más **"Más ajustes"** inline.
  - Profundidad máxima: faceta + fila + Más ajustes.
- **Efectos agrupados por lo que se ve:** Borde y sombra · Brillo (Glow +
  Pulso + Al pasar) · Movimiento · Retro.
  - Arriba va un radiogroup "Alcance: Card | Foto".
  - Los efectos de la foto salen de Contenido. Usan las mismas paths
    `effects.pfp.*`, así que no hay migración.
  - El radio de esquinas pasa a Fondo › Forma.
  - Borde NO lleva switch mientras no exista una pausa real para borde en
    `effectPause` (con test). Un ancho de 0 se muestra como "Sin borde".
- **Music:** facetas Pista · Fondo · Texto · Efectos.
- **Imagen:** el mismo inspector, sin facetas. Lleva header "Imagen" y
  filas Forma · Capa (Fondo/Medio/Frente) · Link, con Bloquear y Eliminar en
  el menú ⋯. En el canvas solo quedan los handles, más una toolbar APG de
  botones reales.
- **Espacio (MyLand):** sale del menú `+` y pasa al mismo shell.

**Estados y acciones**
- **Heredado/modificado en todos los campos.**
- **Un solo modelo para reset, pausa y quitar.**
  - Reset siempre borra la key cruda, también el doble click del slider.
  - El punto de modificado es siempre visible: dibujado con SVG o borde
    para que sobreviva a forced colors, con área de 24×24 y tooltip en
    hover y en foco.
  - La fila cerrada muestra "N cambios", con "Restablecer sección" y
    Deshacer.
  - Una pausa se muestra como "Pausado · valores".
  - "Quitar X" es explícito y ofrece Deshacer en un snackbar `role=status`
    de 10s o más.
- **Editores de efectos compartidos** (Borde, Sombra, Brillo, Fondo,
  Gradiente de N stops, Movimiento, Estilo de bloque).
  - Se arman componiendo primitivas estructurales: `EditorShell` (que
    evoluciona a partir de `MenuPanel`), `ObjectHeader`, `FacetTabs`,
    `Group`, `SummaryRow`, `Field`, `PreviewChip`, `MediaField` y
    `useEditorAnchor`.
  - Cada objeto le pasa sus `caps`.
  - **NO hay menús generados desde un schema ni registro de objetos.**
- **Adaptadores por objeto:** un `EffectBinding` por dueño que encapsula
  leer el valor efectivo, escribir el crudo y pausar.
- **Test de matriz capacidad → ruta en la UI:** falla si un campo editable
  queda sin lugar en la interfaz.

**Dirección visual "Darkroom" ("Cuarto oscuro")**
- **El editor es estrictamente monocromático y gris.** El único color que
  aparece es el del propio usuario.
- **Glass/translucency solo en el chrome y en el header fijo.**
  - Chrome: fill ≥ .86, blur 24, saturate 140, hairline .14.
  - Header: fill ≥ .88, blur 20.
- **Cuerpo opaco .96.** Es la única superficie que admite texto terciario.
  - Tiles .035/.07, que pasan a .055/.11 al abrirse.
  - Opacidades de texto: meta activa .56, meta apagada ≥ .50, valor
    heredado .50.
  - Tipografía: parámetros en 12px solo dentro de tiles y con contraste
    ≥ .62; nombres de fila e inputs en 13px.
- **Forced colors:** el fondo pasa a `Canvas` sin blur.
- **Jerarquía:** el título de grupo pesa más que el label de fila, y el
  label más que el parámetro. Un disclosure no se ve igual que un header.
  Space Mono solo para números y hex.
- **Previews:**
  - muestras de texto con la fuente, color o gradiente reales, sobre una
    placa con el fondo efectivo de la card;
  - chips de fuente renderizados en su propia fuente;
  - una barra de gradiente única;
  - miniaturas estáticas de Borde, Sombra y Brillo.
- **Vocabulario:** uno solo (Intensidad / Tamaño / Velocidad) con unidades
  humanas, y nunca valores crudos como 0.055.
  - Las filas no se llaman "Activar".
  - Peso solo con los pesos cargados. Un peso guardado que no está cargado
    se muestra como "700 · sintético" y nunca se reescribe.
  - Flotación pasa a "Duración del ciclo (s)", sin cambiar el raw.
  - Todo en español.
  - Nombres, unidades y `fmt` se centralizan en `effectEditorDefaults.ts`.
- **Tokens:** una sola fuente. Las `--ui-*` se generan desde `T.ui` o
  tienen un test de paridad, y otro test falla ante tokens legacy o
  `rgba(` literales en menús o `src/ui`.

**Microinteracciones de la Iteración 1**
- **Quedan:**
  - header y tabs fijos al scrollear;
  - Reveal de los controles que dependen de un toggle;
  - entrada del panel en 220ms y salida en 150ms (el foco vuelve al
    empezar el cierre);
  - resumen vivo con un fade de 120ms;
  - aparición del punto de modificado;
  - snackbar de Deshacer;
  - todo con su rama de reduced-motion.
- **NO se agregan:** springs, destello del valor, stagger, parallax,
  sonido, blur en el cuerpo y modo Simple/Avanzado. Este último sería un
  preset encubierto.
- **Pasan a la Iteración 2:** scrubbing numérico y miniaturas animadas.

**Siempre:**
- sin presets;
- sin modo Simple/Avanzado;
- sin pérdida de capacidades;
- el drag sigue siendo la interacción principal;
- no convertir el editor en un formulario genérico de developer settings.

### Decisiones del usuario (2026-10-02)

- **O1, Accesibilidad: "Teclado + medidas ocultas".**
  - El drag sigue siendo la interacción principal.
  - Con un elemento seleccionado, las flechas lo mueven y Shift multiplica
    el paso (×10).
  - **Ctrl + flechas (Windows/Linux) o ⌘ + flechas (Mac) cambian el
    tamaño.** Esto reemplaza al "Alt + flechas" original por decisión del
    usuario del 2026-10-05: Alt+← es "Atrás" en Windows y Option+flechas
    edita texto en Mac. Alt no se usa.
  - Los cambios se anuncian vía `role=status`.
  - Se agrega la fila "Medidas", cerrada por defecto dentro de "Más
    ajustes", con campos numéricos de ancho/alto y X/Y. Es una alternativa
    secundaria de precisión y accesibilidad.
  - Todo escribe por los mismos caminos que el drag:
    `clampFreeformCardSize`/`centerCardPosition` y
    `nextAnchorAxis`/`snapAxis`. No se toca el motor.
  - **No convertir Width/Height en sliders principales.**
- **O2, Music: conectar "Tamaño" y "Fuente" al player.**
  - Los controles deben afectar de verdad el render de Music, que hoy los
    ignora y usa texto fijo de 10/8/7px.
  - Sin un valor guardado se mantienen los tamaños actuales, así ningún
    Music existente cambia.
- **O3, Glow: "Neutro solo para lo nuevo".**
  - Al encender un glow o un hover glow nuevo, el editor escribe un color
    neutro explícito.
  - El fallback de render `#a855f7` queda intacto.
  - NO se migran destructivamente los perfiles que ya tienen violeta.
- **O4, Music defaults: "Mismos editores, defaults propios".**
  - Music usa los mismos editores e infraestructura que ProfileCard.
  - Conserva sus defaults (radio 10, glow `outer:true`, tilt 5, spotlight
    65) vía `caps`, con un test de paridad.
  - Corrección del 2026-10-05: el tilt por defecto real de Music es 5; 15
    es solo el máximo del slider.
  - No modificar el aspecto de los Music existentes.

### Orden de implementación (próximo trabajo)

**Cada iteración termina con:**
- revisión del Visual/UI Designer, el UX Critic y el Accessibility Reviewer
  sobre la implementación real;
- correcciones;
- `npm test`, `tsc` y `next build`;
- commit (sin `settings.local.json`) y push.

**La Iteración 0 tiene que quedar completamente cerrada y validada antes
de empezar la Iteración 1.**

**ITERACIÓN 0: CERRADA (2026-10-05).**

**Proceso:**
- El ingeniero verificó cada ítem contra el código y escribió un plan.
- Interaction, A11y y Design Systems revisaron el plan.
- Se implementó.
- UX Critic, A11y y Visual revisaron la implementación real.
- Hubo una ronda de correcciones, con verificación de cierre de los tres.
  Los tres dieron APPROVE.

La lista de abajo era el alcance; lo implementado se resume en "Qué quedó
implementado en la Iteración 0".

**Alcance original.** Son problemas que el equipo encontró leyendo el
código; se verificaron al corregirlos.

**Teclado y borrado**
- **Backspace/Delete puede borrar elementos indebidamente.** En el submenú
  de MyLand y en el menú `+`, un click en una zona no enfocable o un botón
  que se desmonta solo deja el foco en `<body>`, y `isEditorOpen` ignora
  `data-mnemo-ui`.
  - Arreglo: `tabIndex=-1` en esas superficies y un guard positivo, que
    deja borrar solo si el foco está en el canvas o en la selección.
  - Esc tiene que cerrar MyLand y el `+`.
- **Esc + Backspace puede borrar la ProfileCard.** El que abre el panel es
  un `div`, así que el foco cae a `<body>` y la card sigue seleccionada.
  - Arreglo: un botón "Editar" real con `data-mnemo-ui` y devolución de
    foco.
  - El engranaje no puede seguir tapando el handle de resize nw.

**Alto contraste (forced colors)**
- Desaparecen los colores de los wells, el área SV, las barras de tono y
  alfa del ColorPopover, la barra y los stops del gradiente, y el punto de
  modificado.
  - Arreglo: `forced-color-adjust: none` donde el color es la información,
    y el punto dibujado con SVG o borde.

**Labels y foco**
- **Descriptor, Ubicación y Bio** (`ProfileMetadataMenu.tsx`) no tienen
  label (solo placeholder) ni foco visible.
  - Arreglo: migrarlos a `TextInput`.
- También se nombran solo con un placeholder Título/Artista de Music y el
  link de la imagen.
- El `<img>` del avatar no tiene `alt`.
- El hex del well se anuncia solo vía `aria-description`; tiene que pasar a
  `aria-labelledby`.
- Al quitar o eliminar algo el foco cae a `<body>`: foto, logo, fondo, un
  link, un MP3 o un módulo. Arreglo: reusar `refocusFieldControl`.

**Music (P0: el editor miente)**
- Lee `card.effects` crudo en vez del valor efectivo: el switch de Glow se
  muestra apagado mientras la card renderiza un glow legacy.
  - Arreglo: `getMusicCardEffects()` en `src/lib`, con test de paridad.
- Apagar el gradiente lo borra; tiene que pausarlo.
- Glow y sombra pueden quedar encendidos con intensidad 0.
- "Tamaño" y "Fuente" no hacen nada. Se conectan según O2.

**Otras P0/P1 del reporte**
- Esc dentro de los campos Hex/Alfa del ColorPopover: el primero revierte
  lo escrito y el segundo cierra.
- El color sólido "deshabilitado" por un gradiente sigue siendo operable
  con teclado (`RoleTypographyFields.tsx`).
- `minWidth:0` en la fila de edición de Contact Links.
- El texto heredado (`.mn-value`/`.mn-hex`) a .46 queda en 4.47:1: subirlo
  a .50.
- El ítem "Profile" del menú `+` no hace nada si la card ya existe.

**ITERACIÓN 1: ProfileCard Premium.** La lista de abajo es histórica. El alcance y el orden vigentes están en
`docs/ux/menu-redesign/implementation-plan.md`, que tiene 7 fases y empieza por la Fase 1: Cimientos.
- Inspector acoplado + "Editar" + guard por foco. El guard no puede quedar
  activo solo porque el aside está montado, porque eso mataría
  Backspace/Ctrl+Z del canvas.
- Las 4 facetas persistentes con tabpanel.
- Filas resumen + "Más ajustes".
- Agrupación de efectos.
- Modelo de reset, pausa y quitar.
- Darkroom.
- Vocabulario.
- Previews estáticas.
- Editores compartidos + `EffectBinding` usados por Profile.
- Escritura al soltar: la preview se aplica localmente en cada tick y la
  cola de ops une los patches consecutivos del mismo id, con flush al
  soltar, a los 250ms, en blur o al desmontar. Se hace en la cola, no en
  los controles. Tests: 1 gesto → 1 op, sin commits perdidos, orden de
  publicación intacto.
- Región de status.
- Test de matriz de capacidades.
- O1.

**ITERACIÓN 2: Music / Image / Space.**
- La misma gramática llevada a Music (con O4), Imagen y Espacio.
- Menú `+` con íconos y en español.
- Chrome sin lima.
- Click en un bloque → su fila, y hover en una fila → resaltado del bloque.
  Esto toca el drag y el hit-stack de 3B.4, por eso se difirió.
- Scrubbing numérico.
- Miniaturas animadas.
- Tira de preview del fondo.
- Copiar ajustes entre roles: no es un preset.
- Sin reintroducir features descartadas.

### Qué quedó implementado en la Iteración 0

**Teclado y foco**
- **Guard positivo de teclado** (`canvasShortcutAllowed` en
  `src/lib/editorGuards.ts`).
  - Los atajos del canvas (Delete/Backspace, Ctrl/⌘+Z/C/V/D, flechas,
    `[` `]`, Enter) solo actúan si el foco Y el target son el propio
    wrapper del canvas (`data-mnemo-canvas`).
  - Nunca actúan con el foco en `<body>`, ni sobre un link, botón o input
    enfocado dentro del canvas.
  - Escape conserva el guard negativo.
  - Ya no depende de `isEditorOpen`, así que es compatible con un inspector
    siempre montado.
- **Canvas enfocable.**
  - Atributos: `tabIndex=0`, `role="group"`, `aria-roledescription=
    "lienzo"`, ayuda en `aria-describedby` y `aria-keyshortcuts`.
  - Anillo bicolor solo en `:focus-visible`, dibujado con `::after` debajo
    de la topbar.
  - El mousedown-capture lo enfoca, salvo sobre campos editables, el texto
    en edición y las superficies editor/ui.
- **Selección mínima por teclado:** `]`/`[` recorren en orden z, Enter
  selecciona la card y Esc deselecciona. Se anuncia "Seleccionado: X, n de
  m" en una región `role=status` siempre montada.
- **Esc por capas:** panel → "Editar" → canvas → deselecciona.

**Chrome del canvas**
- **Botones reales** (`CanvasChromeButton.tsx`), con `data-mnemo-ui` y
  `data-mnemo-chrome`:
  - Editar, candado, rotar, toolbars de imagen/texto y el chip Link;
  - con un click de puntero el foco vuelve al canvas.
- **Ubicación con fallbacks** (`src/lib/openerPlacement.ts`, con tests):
  siempre dentro del canvas, nunca bajo la topbar y a más de 12px de los
  handles de resize.
- **`MenuPanel`:** suma `returnFocusTo` + `id`.
- **`+` y MyLand:** son enfocables, Esc los cierra y devuelve el foco. "Card
  de presentación" se oculta del `+` si ya existe.

**Mover y redimensionar (O1)**
- Lógica en `src/lib/canvasNudge.ts`. `src/lib/resizeMath.ts` es una
  extracción pura de `useDragDrop`, igual que `persistDragResult`.
- Usa los mismos escritores que el drag y persiste en keyup/blur.
- Para la ProfileCard solo aplica el tamaño, porque la posición siempre se
  recentra.
- **No hace falta un piso de alto:** el efecto de growth tiene
  `extraBlocks=[]` y nunca escribe `h`, así que la carrera de C.2.5 no
  puede ocurrir. Si un bloque estructural vuelve a usar growth, hay que
  reintroducir el piso (ver el comentario en `nudgeResize`).
- **"Medidas"** (`src/ui/NumberField.tsx`):
  - es un Collapsible cerrado;
  - ProfileCard: al final de Contenido, con Ancho/Alto;
  - Music: antes de Eliminar, con X/Y/Ancho/Alto/Rotación, rangos reales,
    anuncio de ajuste y deshabilitado si está bloqueado;
  - en la Iteración 1 pasa a "Más ajustes".

**Accesibilidad**
- `TextArea` nuevo, con contador. Descriptor/Ubicación/Bio, Título/Artista
  de Music y el link de imagen tienen label.
- `alt` en el avatar. El well usa `aria-labelledby` con su valor.
- El color sólido bajo un gradiente queda `inert` y con una nota.
- `refocusFieldControl` + `src/lib/focusRecovery.ts`: el foco nunca cae a
  `<body>` después de quitar o eliminar algo.
- **Forced colors:** wells, picker, gradiente, el punto de modificado
  (dibujado con borde) y la chrome del canvas.
- El terciario a .50, con test de paridad entre tokens y CSS.
- Esc en dos tiempos en Hex/Alfa.

**Efectos y estado**
- El doble click del slider borra la key cruda.
- Las intensidades con switch arrancan en 0.01, así nunca quedan
  "encendidas a 0".

**Music (O2/O4)**
- `getMusicCardEffects()` en `profileCardEffects.ts`, con test de paridad.
- El menú lee el valor efectivo y escribe el crudo. El gradiente y la
  sombra se pausan en vez de borrarse.
- Los clears borran la key. Delete y "Eliminar Music" tienen undo.
- "Tamaño del texto" (en %, donde 8 = 100%) y "Fuente" afectan de verdad el
  player.
  - Sin valor guardado, el render es idéntico (test).
  - **Los Music que ya tenían `textSize`/`font` guardados por los controles
    que antes no hacían nada ahora cambian de aspecto.** Es la consecuencia
    directa de O2.

**Glow (O3)**
- `src/lib/neutralGlow.ts`, con `GLOW_NEUTRAL_COLOR="#ffffff"`.
- Al crear un glow sin color guardado escribe blanco. Nunca recolorea un
  glow visible.
- Nota de QA: un glow blanco inner sobre una card clara, u outer sobre un
  wallpaper claro, casi no se ve. No es un bug.

**Vocabulario**
- "Card de presentación" (h2), "Fondo", "Texto libre", "Eliminar Music",
  "Ángulo", "Duración del ciclo", "Sin título", "No se pudo cargar el
  audio", "Link"; toolbars en español.

### Qué quedó implementado en la Fase 1 (Cimientos)

Separación: **estado de edición** (`effectBinding.ts`) · **capacidades**
(`editorCapabilities.ts`) · **defaults** (`effectEditorDefaults.ts`) ·
**presentación** (`src/ui` + menús, que ya no deciden semántica).

- **`src/lib/effectBinding.ts`:** un solo modelo de efecto para ProfileCard,
  PFP, texto y Music. `EffectOwner {kind, raw, effective, write, variant?}`;
  `effectState` (on/paused/off + modified; "on" = visible, del efectivo);
  `setEffectEnabled` (apagar = pausar; encender = reanudar o el default
  "on"; revive intensidad 0; O3 en glows nuevos; centinela del PFP shadow
  en guns/poster); `setGlowFlag`, `setHoverGlow`, `patchEffectGroup` (clear
  borra la key); `bindEffect`/`effectActions`; `displayDefaultsFor` (O4).
  Reemplazó los 4 cableados duplicados (ProfileEffectsMenu, Music,
  Typography, Identity). Test de equivalencia contra el cableado anterior,
  verbatim, sobre 18 fixtures × variantes.
  - `owner.write` es la costura donde la Fase 6 (style undo) toma snapshots.
- **Defaults** (`effectEditorDefaults.ts`): `NAME_FONT_DEFAULT`,
  `MONO_ROLE_FONT_DEFAULT`, `MONO_LINE_HEIGHT_NORMAL`, `ROLE_WEIGHT_FALLBACK`,
  `ROLE_TYPOGRAPHY_RANGES`, `EFFECT_ON_DEFAULTS` (valores que escribe un
  switch al encender) y `GRADIENT_NEW_STOP_FALLBACK`. Paridad testeada
  contra `textEffects.ts` y `ProfileCard.tsx`.
  `MUSIC_DEFAULT_TEXT_COLOR` vive en `profileCardEffects.ts` (render+editor).
- **Tokens, una sola fuente:** `T.ui`/`T.motion` generan TODAS las `--ui-*`
  (`uiCssVars()`, nombre `--ui-<grupo>-<key>`), inyectadas una vez por
  `layout.tsx` (`<style id="mnemo-ui-tokens">`) en
  `:where([data-mnemo-editor],[data-mnemo-ui],[data-mnemo-canvas])`.
  `editor.css` ya no declara valores; solo `var()`. `--mn-*` = valores de
  runtime por control (`--mn-pct`). Se resolvió una divergencia: el token
  `shadow.popover` adoptó el valor que realmente renderizaba el CSS.
- **Guardia de tokens** (`uiTokens.test.ts`): falla si `editor.css` declara
  `--ui-*` propias, referencia una variable no generada o tiene colores
  literales (única excepción: el chevron del select en data-URI, con
  paridad a `T.ui.text.secondary`); si `src/ui` tiene literales o tokens
  legacy; o si los menús suben su baseline de tokens legacy (Config 2,
  Identity 5, Music 8 — solo puede bajar).
- **Matriz capacidad→ruta** (`editorCapabilities.ts` + test): cada campo
  de ProfileCard, sus efectos, efectos por rol, block styles, Music y sus
  efectos es `route` (con evidencia en el código), `superseded` (apunta a
  una ruta), `system`, `retired` o `unsupported` (caps por dueño). Exhaustiva
  por tipo: un campo nuevo sin decidir rompe `tsc`; mover un control sin
  actualizar su ruta rompe `npm test`. **No genera UI** (no es un registro
  ni un schema de menús). Los `unsupported` de Music (border.opacity,
  glow.radius/animation, sombra avanzada, hoverScale, retro) son los gaps
  de paridad que cierra la Fase 4.
- `src/lib/sourceScan.ts`: helper de los tests que leen código real.
- **Revisión de cierre (2026-10-06):** Visual, UX Critic y Accesibilidad
  revisaron `2e76d1a..d617ea2` y los tres dieron APPROVE WITH NOTES, sin
  regresiones (A11y: 0 diferencias de estilo computado y screenshots
  idénticos en 6 modos, incluidos forced colors y reduced motion/
  transparency). Se corrigió lo introducido por la fase:
  - matriz: evidencia ambigua de Flicker; `textColor`, `opacity` legacy
    (card/Music) y `blockStyle.identity.textColor` pasan a `retired` (no
    tienen UI ni render que los reemplace); test nuevo de evidencia única;
  - `rule()` de `effectBinding` exhaustivo (`never`);
  - guardia de tokens: grupos de `T.ui` emitidos automáticamente, scope del
    anillo del canvas, reglas de contraste atadas a sus tokens, bloques de
    forced colors/reduced motion/transparency, colores con nombre, alias
    de `T`, data-URI exacto, y el render de cards no puede leer `--ui-*`.
- **Notas para fases siguientes (de la revisión):**
  - **Pregunta de producto abierta:** `card.textColor` (color base de
    todos los textos) perdió su control en FASE 2 (`41f7ea3`), no en este
    rediseño. Decidir si vuelve como "color de todos los textos".
  - Los switches por rol (gradiente/shimmer/animación por letra) todavía
    pasan por `setRoleTextEffect` en ProfileTypographyMenu; migrarlos a
    `setEffectEnabled` en la Fase 3/4. `effectState` aún no lo usan todos
    los toggles. `modified:false` = heredado (la Fase 4 puede necesitar
    distinguir "valor legacy" de "ausente").
  - Los literales de `CanvasBoard.tsx` (toolbars, `+`, MyLand) son previos
    y fuera del guard; sumarlos a `MENU_FILES` cuando la Fase 2/7 mueva esas
    superficies. Considerar renombrar `T.ui.chrome` → `canvasChrome` antes
    de que la Fase 2 agregue tokens del vidrio del inspector.

### Qué quedó implementado en la Fase 2 (Inspector acoplado + lista de objetos)

**Shell (`src/ui/InspectorShell.tsx`)**
- `<aside aria-label="Inspector">` fijo a la derecha, debajo de la topbar.
  No es un dialog.
- Ancho `T.ui.size.inspectorW = 320`; z-index `T.z.inspector = menu − 1`.
- Superficie `.mn-panel--docked`. El header (h2 del objeto activo + Cerrar)
  es sticky y el cuerpo scrollea aparte.
- `usePanelFocus` se extrajo de `MenuPanel` y lo comparten los dos.
- **Overlay por debajo de 992px** (`T.ui.breakpoint.inspectorOverlay`).
  - El valor sale de un test: `320 + maxW 640 + 32`. Con 960 la card más
    ancha quedaba tapada.
  - Es no modal y sin scrim. Si tapa la card y el foco entra al canvas, se
    colapsa a una pestaña con chevron.

**Offset de vista (`src/lib/inspectorViewOffset.ts`, función pura)**
- Es un `translate` sobre `canvasWrapperRef` de CanvasBoard que centra la
  card en el área visible. Para la ProfileCard, que siempre está centrada,
  da un dx constante de `inspectorW/2` = 160.
- En overlay se aplica solo si alcanza para destapar la card.
- **Se congela durante todo gesto de puntero** mientras el inspector está
  abierto. `data-view-gesture` pone `transition:none`.
- **Nunca escribe `card.x/y`.** Todas las conversiones puntero→canvas ya
  usaban el rect del wrapper. El marquee pasó a coordenadas de canvas.
- Mientras se edita, lo que esté en `x < dx` queda fuera de vista. Es así
  por diseño.

**Lista de objetos**
- Archivos: `src/components/canvas/ObjectList.tsx` y
  `src/lib/inspectorObjects.ts`.
- Es un tablist APG, con roving tabindex y Home/End, y el tabpanel toma su
  nombre del h2.
- 12 objetos en 3 grupos de orden fijo:
  - Textos: Nombre, @usuario, Frase, Ubicación, Bio, Visitas.
  - Bloques: Foto, Links, Logo.
  - Card: Fondo, Efectos, Todos los textos.
- Los chips muestran el contenido real. El nombre accesible contiene el
  texto visible (2.5.3). Los vacíos se ven con placeholder punteado. Visitas
  muestra el conteo.
- Los ids de rol coinciden con `TextRole` (base para `data-role` en la
  Fase 5). `chip()` devuelve datos, no JSX.
- La sesión recuerda, por card, el objeto activo y el scroll
  (`inspectorSession.ts`).

**Secciones por objeto**
- `OBJECT_SECTIONS: Record<ObjectId, Section[]>` en ProfileConfigMenu
  (ProfileInspector).
- Typography y Effects se recompusieron con hooks
  (`useTypographyActions`, `useCardEffectActions`) y secciones
  (`RoleTextSection`, `GlobalTextSection`, `CardCornersSection`,
  `CardEffectsSection`). Identity y Metadata usan `only`. Las tabs de
  faceta se eliminaron.
- Movimientos:
  - el radio de la card pasó a Fondo › Esquinas;
  - el pulso del glow, a Efectos › Glow › Pulso;
  - los efectos de la foto, a Foto.
- "Estilo del bloque" es el término único. El de identidad se monta en
  Nombre, @usuario, Frase y Bio con el alcance en el label.
- Enlaces cruzados:
  - desde cada rol hacia "Sombra, brillo y contorno: en Todos los textos";
  - entre Esquinas y el borde.

**Color de todos los textos**
- Escribe `card.textColor`; el reset borra la key.
- `cardBaseColor()` se movió a `cardColors.ts` y la usan el render y el
  menú.
- Cuando no tiene valor propio muestra "Automático". La nota "también tiñe
  los íconos de Links y el borde de la foto" va por `aria-describedby`.
- Los colores de cada rol sin valor propio muestran "Todos los textos".
- En la matriz, la capacidad pasó de `retired` a ruta.

**Teclado y foco**
- "Editar" abre el inspector, o lleva el foco al h2 si ya está abierto.
  Nunca lo cierra.
- Esc por capas: borrador → popover → inspector (vuelve a Editar) →
  Editar (al canvas) → canvas. En el canvas, el primer Esc cierra el
  inspector y el segundo deselecciona.
- F6 alterna canvas ⇄ inspector.
- El foco nunca cae a `<body>`. El guard sigue basado en el foco.

**Capacidades**
- Ninguna se perdió. El reviewer comparó control por control contra
  `06a1cc9`.
- Rutas con la forma "Card de presentación › <Objeto> › …".
- El test cruza la evidencia de cada ruta con el archivo **y la sección**
  que monta ese objeto, e incluye un test negativo.

**Lo que no cambió en esta fase**
- Music y los widgets legacy siguen con su `MenuPanel` flotante (Fase 4/7 y
  P4B).
- El lightbox de Gallery sale por portal a `<body>`.
- `space_mobile` abre el inspector sin offset; nada más cambió ahí.
- No se tocaron render, composición, geometría, resize, hit-testing,
  `useDragDrop` ni `useCardInteractions`.

**Notas de los reviewers para la Fase 3** (no son bugs)
- La lista ocupa unos 230px con contenido real. Con la placa espécimen
  conviene compactarla, o pasarla a una fila con scroll horizontal mientras
  se edita.
- Agregar un encabezado mínimo por grupo.
- Que el chip seleccionado tome la familia tipográfica del rol.

### QA en navegador pendiente de la Fase 2

1. **Offset de vista**
   - Al abrir, la card queda centrada en el área visible.
   - Con resize horizontal o vertical, incluso con dx=0 al empezar, el
     canvas no se mueve durante el gesto.
   - Un click durante la animación del offset no corre el marquee.
   - Al cambiar la selección, el canvas vuelve en 180ms, o al instante con
     reduced motion.
   - Siguen funcionando drop, pegar, rotar y el hit-stack (imagen sobre la
     card).
   - `card.x/y` no cambian al abrir ni al cerrar.
   - Lo que queda fuera de vista en `x < 160`.
2. **Overlay**
   - A 900px con una card de 240, el offset se aplica.
   - A 700px con una card de 500, el offset queda en 0.
   - Al tabular hacia el canvas, el overlay colapsa a la pestaña.
   - La pestaña, F6 y "Editar" lo vuelven a abrir.
3. **Teclado**
   - Recorrido con Tab: header → chips → secciones.
   - Flechas y Home/End en los chips.
   - Esc por capas y F6 en los dos sentidos.
   - Backspace y Ctrl+Z dentro del aside no tocan el canvas.
   - Delete y las flechas funcionan con el foco en el canvas y el inspector
     abierto.
4. **Chips**
   - Grupos con 2 o más chips por fila.
   - Foto y Logo vacíos.
   - Fondo transparente, con imagen o con gradiente sobre el damero.
   - NVDA y control por voz ("clic Efectos 3 activos").
   - Windows High Contrast.
5. **Navegación entre objetos**
   - Los enlaces llevan al objeto correcto con el foco en su h2.
   - Color de todos los textos: heredado, modificado y reset que borra la
     key.
   - Los roles muestran "Todos los textos" cuando heredan.
   - Guardar y recargar.
6. **Sin controles perdidos**
   - Recorrer los 12 objetos, incluidos Medidas, Esquinas, Pulso y el
     Estilo del bloque.
   - Music sigue con su panel flotante.
   - `space_mobile`.
   - Lightbox de Gallery con el inspector abierto.

### Huecos conocidos después de la Iteración 0 (documentados, no bugs)

- **WCAG 2.5.7:**
  - Imagen y texto libre no tienen alternativa de un solo puntero para
    mover y redimensionar, ni Medidas. Se resuelve en la Iteración 2,
    cuando pasan al inspector.
  - Rotar con un click de puntero no hace nada; con teclado, Enter gira
    15°.
- **Navegación por teclado:** la navegación completa entre objetos es de la
  Iteración 1. Hoy existen `[`, `]` y Enter.
- **Atajos con foco en un hijo:** si el foco queda en un hijo enfocable del
  canvas (un link de Contact Links, el play de Music), los atajos del canvas
  no actúan hasta volver a clickear el canvas. Es intencional.
- ~~**Esc, Esc, Backspace** borra la card.~~ Ya no: la card nunca se borra (2026-10-21).
- **Mobile:** `MobilePublicCanvas`/`space_mobile` no recibieron O2, nudge
  ni Medidas (regla de mobile legacy).
- **Cards legacy:** su toolbar de capas sigue con `div`s (P4B).

### QA en navegador pendiente (Block 2 + Iteración 0)

**Todo se verificó solo leyendo código y con tests.** Hay que probar en
navegador:

1. **Atajos:**
   - Ctrl/⌘ + flechas no disparan atajos del navegador. Alt+← sigue
     siendo "Atrás" y no toca el canvas.
   - `[`/`]` funcionan con AltGr en un teclado LatAm.
2. **Anillo del canvas:** visible con Tab sobre wallpaper claro y oscuro, e
   invisible con un click.
3. **Hijos enfocables:** con el foco en un link de Contact Links, Enter
   abre el link; en el play de Music, Space/Enter reproduce y Backspace no
   borra.
4. **Click en chrome:** después de un click en la chrome, Delete y las
   flechas actúan.
5. **Elementos contra los bordes y esquinas:** toda la chrome sigue visible
   y el candado no salta.
6. **Esc por capas:** también en las toolbars y en el diálogo de Link, y
   en el picker (dos tiempos en Hex/Alfa).
7. **NumberField:** 350 → 300 aplica las dos veces, y se anuncia el ajuste.
8. **Music:**
   - con 150% en un bloque de 64px el título se sigue viendo;
   - sin valores guardados se ve idéntico;
   - uno legacy con glow muestra el switch encendido.
9. **Glow nuevo:** sale blanco y los violetas existentes no cambian.
10. **Windows High Contrast.**
11. **Sin regresiones** en drag, resize (incluido el vertical de la card),
    rotate, marquee, papelera, hit-stack (imagen sobre la card) ni edición
    de texto libre.

### Recuperación ante corte de luz o pérdida de sesión

Si la sesión se pierde, **NO comenzar desde cero**. Primero verificar:

1. `git status`
2. `git log --oneline -5`
3. `git remote -v`
4. `git branch`
5. `git ls-remote origin main`
6. que existan `ae8d8ea` y el commit de la Iteración 0
   (`git log --oneline -3`)
7. el estado de `CLAUDE.md` (esta sección)

Estado esperado: `main` y `origin/main` en `44f4acc` (Fases 1 y 2), o en
uno posterior documentado acá. El trabajo en curso está en
`feature/myland-editor-v3`.

Después:
- Recuperar el contexto desde este archivo y revisar el código real antes de
  hacer cambios.
- Si hay cambios sin commitear que no se reconocen, auditarlos read-only y
  respaldarlos antes de tocarlos. No resetear ni limpiar.
- No asumir que hace falta una conversación anterior para reconstruir el
  proyecto.
- **Próximo paso:** seguir el plan MYLAND Editor v3.
  1. Leer `docs/ux/menu-redesign/myland-editor-v3-plan.md`, en especial
     § 1 Checkpoint y § 6 Fases.
  2. `git switch feature/myland-editor-v3`.
  3. Arrancar la Fase A, **solo con el OK explícito del usuario**.
  - La QA en navegador de la Iteración 0 ya la hizo el usuario.
  - Antes de empezar, confirmar que el working tree solo tiene
    `settings.local.json` modificado.

### Agentes y flujo de trabajo

La próxima ronda vuelve a usar el equipo especializado. Cada agente
inspecciona el código REAL:

- UX Lead / Information Architecture;
- Interaction Designer;
- Visual/UI Designer;
- Design Systems Specialist;
- UX Critic;
- Accessibility Reviewer, cuando corresponda;
- Engineer, para implementación y correcciones.

Ni el orquestador ni nadie dicta componentes específicos antes de que el
equipo evalúe alternativas.

**Flujo:** INSPECT → DISCUSS → DECIDE → IMPLEMENT → REVIEW → CORRECT → TEST
→ TSC → BUILD → COMMIT → PUSH.

**Reglas de resiliencia:**
- Los ingenieros dejan una bitácora de progreso por ítem para poder retomar
  si se cortan.
- No commit ni push hasta que los reviewers terminaron y sus correcciones
  están aplicadas.

## Arquitectura

- ProfileCard es el **núcleo funcional** de MNEMO — el único componente
  funcional del canvas.
- No existen (ni son objetivo del producto) standalone functional modules:
  Social, Music, Links, Stats, Guestbook, etc. son **capacidades/bloques
  internos de ProfileCard**, no elementos independientes del canvas.
  Etapa 4.2-C.2.1-P4A (cerrada) sacó del menú `+` los entry points de
  creación que todavía contradecían esto ("New Card", "Links", "Media",
  "Guestbook") — `addLinksCard`/`addMedia`/`addGuestbook`, el flujo
  `creatingCard`, los reducer cases y los render paths (`visCards`,
  `visGuestbooks`, `visSocialCards`, `visMusicCards`, `visLinksCards`,
  `visStatsCards` en `CanvasBoard.tsx`/`PublicCanvas.tsx`) siguen intactos
  deliberadamente — no crean nada nuevo, pero siguen mostrando/editando datos
  ya existentes. Ver **P4B pendiente** más abajo antes de tocarlos.
- El canvas = ProfileCard (fija, centrada, no draggable) + elementos
  decorativos libres (imágenes, GIFs, stickers, marcos, overlays).
- Los elementos decorativos **sin link asociado** son "ghost" en
  vista pública (`pointer-events: none` — no deben poder seleccionarse ni
  interceptar clicks); los que sí tienen link siguen siendo interactivos. Ver
  `hitStack.ts` / `canvasSelectionGuards.ts` (Etapa 3B.4, cerrada).
- Los elementos decorativos **nunca deben bloquear** a los elementos
  funcionales de ProfileCard (Contact Links, Music player, etc.) — confirmado:
  `CardLayers.tsx`'s content layer nunca aplica `pointer-events: none` a los
  bloques internos.
- No tocar `space_mobile` ni la arquitectura mobile legacy
  (`MobilePublicCanvas.tsx`, `mobileMerge.ts`) salvo requerimiento explícito
  de una etapa futura.
- La Etapa 3 de composición/constraints está **cerrada, no reabrir**:
  - `computeComposition()` (`cardComposition.ts`) — las 5 topologías,
    `resolveAxis`, `resolveCentered`, `resolveContentBlock`, scoring. No es el
    lugar para agregar features nuevas.
  - `blockConstraints.ts` — anchor↔rect, snapping/hysteresis, anti-overlap.
    Reutilizar, no duplicar.
  - `computeBlockLayout()` es el punto de extensión real para bloques nuevos:
    cadena de prioridad fija PFP → Identity → Location → Views → Links →
    Music (cada bloque nuevo se agrega como parámetro opcional adicional,
    mismo patrón que `links`/`music`; con el parámetro ausente, el output es
    byte-idéntico al estado anterior — ver los tests de regresión en
    `cardComposition.test.ts`).
  - `computeRequiredCardHeight()` (`cardGeometry.ts`) — el growth vertical de
    ProfileCard. Generalizado en 4.2-C.1 de `extraBlock` (un solo bloque) a
    `extraBlocks[]` (array, suma en una sola llamada — dos llamadas separadas
    por bloque subestiman el alto real cuando hay más de un bloque presente,
    ver el doc comment del archivo). Reutilizar este shape para cualquier
    bloque nuevo que necesite crecer la card.
  - La arquitectura de imágenes decorativas / hit-testing de 3B.4 tampoco debe
    reabrirse salvo que exista un bug real.
- `src/lib/dragClickGuard.ts` (Etapa 4.2-C.2.1) — helper puro
  `resolveClickAfterDrag()` compartido por `useDragDrop.ts`/`CanvasBoard.tsx`
  (drag de elementos top-level) y `ProfileCard.tsx`'s `startBlockDrag`
  (drag de bloques internos, hoy solo Contact Links lo consume). Distingue
  un click real del click final que el navegador dispara al terminar un
  drag ("consumir y limpiar" — leer el flag siempre lo resetea). Reutilizar
  este patrón para cualquier bloque interno futuro que combine drag +
  elemento clickeable (ej. un link real, un botón de play).
- **Regla: cualquier `<a>`/elemento nativamente draggable dentro de un bloque
  con drag propio DEBE llevar `draggable={false}`** (Etapa 4.2-C.2.1 round 2).
  Sin esto, mousedown+move sobre ese elemento dispara EN PARALELO nuestro
  drag por JS y el drag-and-drop nativo HTML5 del navegador — el nativo
  hijackea el gesto (deja de emitir `mousemove`/`mouseup` normales) y burbujea
  como `dragenter`/`dragover` hasta el wrapper del canvas, disparando el
  overlay "DROP IMAGES" de `CanvasBoard.tsx` y dejando el drag propio en un
  estado a medio terminar (el click de cierre no ve el drag como completado y
  termina navegando). Ya aplicado a Contact Links (`ContactLinkIcon` en
  `ProfileCard.tsx`) y a las imágenes del canvas (`<img draggable={false}>`
  en `CanvasBoard.tsx`, precedente ya existente). Aplicar el mismo patrón a
  cualquier `<a>`/`<img>` interno futuro dentro de un bloque con drag propio.
  Complementario: los handlers `onDragEnter`/`onDragOver` que muestran "DROP
  IMAGES" ahora filtran por `e.dataTransfer.types.includes("Files")` — sin
  ese filtro, CUALQUIER drag nativo que entre al canvas (no solo archivos)
  disparaba el overlay.
- **Music Block simplificado a MP3-only, sin artwork** (Etapa 4.2-C.2.3,
  filosofía "guns.lol mejorado" — building blocks simples, no un
  reproductor configurable). `ProfileMusicMenu.tsx` ya NO tiene tab
  URL/selector de source type (solo "subir MP3") ni ninguna UI de artwork
  (upload/reemplazar/quitar). `ProfileMusicPlayer.tsx` ya no renderiza
  artwork en absoluto. `sourceType`/`artwork` **siguen existiendo** en
  `MusicBlockData` por compatibilidad con datos ya persistidos (el player
  nunca leyó `artwork` para renderizar tras este cambio, y nunca leyó
  `sourceType` para nada) — no reintroducir esa UI sin pedido explícito.
  Ancho del bloque = `card.musicWidth` (slider en el menú, **único eje
  resizeable** — la altura es siempre `MUSIC_BLOCK_HEIGHT` fijo, nunca
  depende del ancho), clampeado entre `MUSIC_BLOCK_WIDTH_MIN=120` y el
  ancho disponible de la card. Music chico puede convivir horizontalmente
  al lado de otro bloque (Links) si hay espacio — eso ya lo resuelve
  `resolveOverlap()`/`escapeRect()` (`blockConstraints.ts`, sin tocar)
  eligiendo la dirección de escape más barata entre 4 candidatos, no hace
  falta lógica nueva de composición.
- **`CardFormat` ya no gatea el tamaño de ProfileCard** (Etapa 4.2-C.2.2,
  actualizado en 4.2-C.2.4). Sigue existiendo en el modelo de datos y sigue
  alimentando `FORMAT_BIAS` en `cardComposition.ts` (desempate suave de
  topología, nunca un gate estructural — `computeComposition()` nunca tocó
  w/h). El tamaño real es libre: `getFreeformCardBounds()` (`cardGeometry.ts`)
  usa `MIN_PROFILE_CARD_WIDTH=240` / `MIN_PROFILE_CARD_HEIGHT=220` — **constantes
  de producto explícitas, deliberadamente NO derivadas de `CARD_FORMATS`**
  (dos intentos previos de derivarlas — `Math.min` sobre los 5 formatos,
  después `Math.max` sobre los `ratioKind:"range"` — resultaron ser números
  indirectos con forma de formato, no una decisión real de producto; ver el
  doc comment de la función). `maxW`/`maxH` sí siguen derivándose de
  `CARD_FORMATS` (sin problema reportado ahí). `clampFreeformCardSize()`
  clampea ancho/alto de forma independiente, sin ratio lock. **No hay
  sliders de Width/Height en el menú** — `GeometryControls` se eliminó por
  completo de `ProfileConfigMenu.tsx`; el tamaño se cambia únicamente
  arrastrando los resize handles del canvas.
- **Una sola fuente de verdad para la posición de ProfileCard: `centerCardPosition(canvasW, canvasH, w, h, topOffset)`**
  (`cardGeometry.ts`, Etapa 4.2-C.2.4) — centra la card en ambos ejes,
  usado de forma idéntica por el resize-drag (`useDragDrop.ts`, síncrono, en
  el mismo `setElements` que escribe w/h), por el efecto de growth
  (`ProfileCard.tsx`, persiste `x`/`y` en el mismo `updateProfile` que `h`),
  y por `addProfile()` (`CanvasBoard.tsx`) al crear la card. Antes de esto
  existían DOS escritores de posición compitiendo (un efecto de recentrado
  vertical separado + el resize preservando "el centro que ya tenía") — eso
  causaba el salto/drift real. `card.x`/`card.y` siguen siendo la única
  fuente de verdad persistida — nunca un `top`/`left` de render calculado
  aparte. `viewportW`/`viewportH` viajan como props desde `CanvasBoard.tsx`,
  explícitamente `undefined` para `canvasMode==="space_mobile"`.
- **El growth automático de ProfileCard se pausa mientras hay un resize
  manual activo** (`shouldApplyGrowth(isResizing)` en `cardGeometry.ts`,
  Etapa 4.2-C.2.5) — `computeRequiredCardHeight()` solo puede crecer
  (`Math.max(currentH, ...)`); si el efecto de growth corre en paralelo a
  un resize-drag que está achicando la card, cada tick el growth
  "re-agranda" por encima de lo que el usuario acaba de arrastrar,
  produciendo oscilación/salto — root cause real de un bug de resize
  vertical que **dos intentos previos (minH derivado, luego
  `centerCardPosition`) no habían resuelto porque el problema nunca fue el
  cálculo de tamaño/posición en sí, sino que dos escritores competían por
  `card.h` durante el mismo gesto.** `isResizing` se deriva en
  `CanvasBoard.tsx` de `resizing?.type==="profile" && resizing.id===prof.id`
  (el mismo `resizing` state que ya expone `useDragDrop` — no es un segundo
  sistema de resize-state). Mientras `isResizing`, el efecto de growth sale
  temprano sin tocar `h`/`x`/`y`; al soltar, corre de nuevo normalmente y
  corrige la altura si el contenido lo requiere. **Cualquier problema nuevo
  de resize/growth debe revisarse primero por acá antes de tocar
  `computeRequiredCardHeight()`/`centerCardPosition()`/`clampFreeformCardSize()`,
  que ya están confirmados correctos en aislamiento.**

## Decisiones de producto

- No presets visuales.
- No estilos genéricos/generados por IA.
- No inline editing (todo pasa por el menú de configuración).
- No emojis en ningún lado de la UI (iconos son SVG propios o los ya
  existentes en `SocialIcons.tsx`).
- No Guestbook.
- No Favorites (sacado del roadmap).
- No agregar más Stats — **Views es el único stat que mostramos**.
- Music con plataformas externas (Spotify/YouTube/SoundCloud embeds/SDKs)
  queda **diferido indefinidamente**, no es parte del roadmap actual.
  `musicEmbed.ts` sigue siendo código muerto (no usado) — no limpiar/tocar
  salvo que se retome esa decisión explícitamente.
- Music implementado = **solamente subir un MP3**, sin artwork configurable.
  Filosofía: "guns.lol pero mejorado" — simple building blocks + libertad de
  personalización de tamaño/posición, no un reproductor con muchas opciones.
  **Desde "Product closeout" (2026-09-29, ver checkpoint) Music ya NO vive
  dentro de ProfileCard** — es un elemento de canvas independiente
  (`MusicCardData`/`MusicCardWidget.tsx`), misma filosofía MP3-only.
  `MusicSourceType`/`sourceType` siguen en el tipo por compat con datos
  viejos, sin UI.
- Gallery será la **última feature grande** que se agrega dentro de
  ProfileCard.
- Después de Gallery: Effects + Personalization (sistema compartido de
  efectos visuales).
- Después de eso: Global Design System.
- A partir de ahí, no agregar features nuevas salvo bugs reales o necesidad
  concreta — foco en polish/QA.

**Reprioridad 2026-09-18 — TERMINAR PROFILECARD primero.** Antes de tocar
Social/Browse o limpiar Analytics, ProfileCard tiene que llegar a un estado
prácticamente terminado: funcionalmente completa, personalizable, responsive,
estable, con arquitectura preparada para construir el resto del producto
alrededor suyo sin rehacerla. Orden vigente (ver roadmap abajo):
**Music → Gallery → Effects/Personalization → Responsive → ProfileCard
QA/freeze → recién ahí Social/Browse → eliminar Analytics → Global Design
System → QA final.** No agregar nada fuera de este alcance mientras
ProfileCard siga incompleta.

## Estado del roadmap

```text
4.1 Cleanup              DONE
4.2-A Infrastructure     DONE
4.2-B Contact Links      DONE
4.2-C Music
  C.1 Composition        DONE
  C.2 Player             DONE
  C.2.1 Editor Interaction + Canvas Cleanup
    P1 Selection bug post-drag        DONE (commit 23343f7)
    P2 Contact Links drag≠navigate    DONE (23343f7 + fix real en d06f241 —
                                       ver "Bugs resueltos" abajo)
    P3 Contact Links resize           DONE (commit 23343f7)
    P4A Cortar creación standalone    DONE (commit 23343f7)
    P4B Purga de datos legacy         PENDING — YA NO bloquea el roadmap de
                                       ProfileCard (deprioritizado 2026-09-18,
                                       ver nota abajo). Retomar cuando el
                                       usuario decida, no antes de Social/Browse.
  C.3 Music Menu         DONE (commit 8e698a0)
  C.2.2 Music redesign minimalista + ProfileCard freeform
        width/height + vertical centering estructural
                          DONE (commits 81b43a9, 0a13bb4, 0863b52 — 2026-09-19)
  C.2.3 Music simplificado (MP3-only, sin artwork, musicWidth)
                          DONE (commit d526770 — 2026-09-18)
  C.2.4 Fix resize/centering — minH explícito (240×220) +
        centerCardPosition() single source of truth
                          DONE (commit f41a88f — 2026-09-18)
  C.2.5 Fix growth-vs-resize race (shouldApplyGrowth/isResizing)
                          DONE (commit 9304607 — 2026-09-18)
GALLERY                  ELIMINADA DEL ROADMAP (2026-09-19) — no implementar,
                          no reintroducir sin pedido explícito del usuario.
                          Todo lo documentado en checkpoints previos sobre un
                          plan de Gallery queda obsoleto/no vigente.
5. Effects + Personalization
   FASE 1 — Personalization Core (infra)     DONE (commit ef160a2 — 2026-09-28)
   FASE 2 — Personalization UI/UX            DONE (commit 41f7ea3 — 2026-09-29)
   FASE 3 — Text & Motion Effects            DONE (mismo commit que este
                                              checkpoint — ver detalle abajo)
6. Responsive ProfileCard      decisión pendiente (celulares reales sí/no,
                                 ver abajo) — ya no depende de Gallery
7. ProfileCard QA / freeze
8. Social → Browse
9. Eliminar Analytics
10. Global Design System
11. QA final / polish
```

**Reprioridad 2026-09-18:** el roadmap de arriba reemplaza cualquier mención
anterior de retomar Social/Browse o Analytics antes de cerrar ProfileCard —
ver la nota de "Reprioridad 2026-09-18" en Decisiones de producto. P4B
(purga de datos legacy) sigue documentado como pendiente pero explícitamente
**ya no bloquea** avanzar con Music/Gallery/Effects/Responsive — el usuario
decidió priorizar terminar ProfileCard por sobre cerrar esa purga.

**Checkpoint 2026-09-16 (commit `23343f7`) y 2026-09-17 (commit `d06f241`),
pusheados a `origin/main`:** cerraron 4.2-C.2.1 completo. `d06f241` fue la
corrección real de P2 — el fix de `23343f7` (consume-and-clear de `didDrag`)
era necesario pero no suficiente; la causa real era que el `<a>` de Contact
Links es nativamente draggable, lo que disparaba un drag-and-drop HTML5 del
navegador en paralelo al drag propio por JS y mostraba el overlay "DROP
IMAGES". Ver la regla arquitectónica de `draggable={false}` más arriba.

**Checkpoint 2026-09-18 — Music Menu (4.2-C.3) implementado.** `card.music`
ahora es configurable desde `ProfileConfigMenu.tsx` → "datos" vía el nuevo
`src/components/canvas/ProfileMusicMenu.tsx`: activar/desactivar (presencia
de `card.music`, mismo criterio que Contact Links con `contactLinks`), URL
directa o upload de audio (`accept="audio/*"`, mismo `uploadToStorage()` que
PFP/artwork), title, artist, artwork (upload/reemplazar/quitar), volumen
inicial. Artist/Artwork/Volumen quedan detrás de un `Collapsible` ("Más") —
progressive disclosure, no presets. Cero cambios en `cardComposition.ts`,
`blockConstraints.ts`, `cardGeometry.ts` ni en `ProfileMusicPlayer.tsx` — el
menú solo escribe a `card.music`, el bloque existente (`extraBlocks`,
`computeBlockLayout`, drag) se encarga solo del resto, exactamente como
estaba cerrado. Sin tests unitarios nuevos — no hay lógica pura nueva que
valga la pena testear (el componente es UI pura sobre infraestructura ya
testeada).

**Checkpoint 2026-09-19 — Music redesign + freeform sizing + vertical
centering (C.2.2), pusheados a `origin/main`:**
- **Music redesign** (`81b43a9`) — Music dejó de reclamar todo el ancho
  disponible (`computeMusicNaturalSize()` ahora acotado: 130px sin
  title/artist, 220px con — nunca más `availableWidth`) y perdió su
  background/border por defecto (hereda del ProfileCard, igual que Contact
  Links). `ProfileMusicPlayer.tsx` pasó de 3 filas fijas (100px) a 2 filas
  compactas (56px), con el volumen detrás de un popover en vez de una fila
  siempre visible. `MusicBlockData`/`ProfileMusicMenu.tsx`/persistencia sin
  cambios — cambio 100% de presentación/sizing.
- **Freeform width/height** (`0a13bb4`) — `GeometryControls`
  (`ProfileConfigMenu.tsx`) ya no tiene selector de formato: dos sliders
  Ancho/Alto, bounds vía `getFreeformCardBounds()` (`cardGeometry.ts`, unión
  de los min/max de los 5 `CARD_FORMATS` existentes, sin hardcodear un
  segundo set de números). El resize-drag de ProfileCard
  (`useDragDrop.ts`) ya no bloquea proporción para ningún formato,
  incluidos los que antes eran `ratioKind:"fixed"` (square/phone). `card.format`
  **sigue existiendo** en el modelo de datos y sigue alimentando
  `FORMAT_BIAS` en `cardComposition.ts` como desempate suave de topología —
  simplemente ya nadie lo vuelve a elegir desde el menú.
- **Vertical centering** (`0863b52`) — nuevo efecto en `ProfileCard.tsx`,
  mismo patrón que el efecto de growth existente: recalcula
  `Math.max(44, viewportH/2 - card.h/2)` cada vez que cambia `card.h` o el
  viewport, persiste solo si difiere. `viewportH` viaja desde
  `CanvasBoard.tsx` como prop nueva, **explícitamente `undefined` para
  `canvasMode==="space_mobile"`** (el efecto no corre ahí — cero cambios en
  la arquitectura mobile legacy). `card.y` sigue siendo la única fuente de
  verdad de posición (no hay override de render separado).
- Ningún cambio en `computeComposition()`, `blockConstraints.ts`, ni en la
  arquitectura de hit-testing/selección. 213/213 tests, `tsc`/`build`
  limpios en los 3 commits.

**Gallery fue eliminada del roadmap el 2026-09-19** — el plan técnico
detallado que existía en un checkpoint anterior (data model, sizing,
reorder, menu) **ya no es vigente**. No implementar, no retomar salvo
pedido explícito y nuevo del usuario.

**Checkpoint 2026-09-18 — Music simplificado + 2 rondas de fix de resize/centering
vertical, pusheados a `origin/main`:**
- **Music simplificado** (`d526770`) — se sacó el tab URL/source-type y toda
  la UI de artwork de `ProfileMusicMenu.tsx`; `ProfileMusicPlayer.tsx` ya no
  renderiza artwork. Nuevo `card.musicWidth` (slider en el menú, único eje
  resizeable — altura siempre fija). Ver la regla de Arquitectura
  correspondiente más arriba. `sourceType`/`artwork` quedan en el tipo por
  compat, sin UI.
- **Fix resize/centering, ronda 1** (`f41a88f`) — QA manual detectó que el
  resize vertical podía saltar a ~120px y que la card se desplazaba al
  resizear. Causa real: dos escritores de posición compitiendo (efecto de
  recentrado vertical separado + el resize preservando "el centro que ya
  tenía", nunca el centro real del canvas) — no el `minH` derivado de
  `CARD_FORMATS` de la etapa anterior. Fix: `centerCardPosition()` como
  única fuente de verdad (ver Arquitectura), `MIN_PROFILE_CARD_WIDTH=240`/
  `MIN_PROFILE_CARD_HEIGHT=220` como constantes explícitas (ya no derivadas
  de `CARD_FORMATS`), sliders de Width/Height eliminados del menú.
- **Fix resize/centering, ronda 2** (`9304607`) — el fix anterior no
  alcanzó: QA siguió viendo saltos/oscilación específicamente en resize
  **vertical** (horizontal funcionaba bien). Causa real, esta vez
  confirmada con una traza completa del gesto: el efecto de growth
  (`computeRequiredCardHeight()`, que solo puede crecer) corría en paralelo
  a un resize-drag activo que achicaba la card — cuando había Contact
  Links/Music configurados y el usuario arrastraba por debajo de lo que
  esos bloques necesitaban, growth re-agrandaba la card por encima de lo
  que el drag acababa de setear, tick a tick, generando la oscilación.
  Fix: `shouldApplyGrowth(isResizing)` — el growth se pausa mientras hay un
  resize manual activo sobre esa card. Ver la regla de Arquitectura
  correspondiente — **es la explicación definitiva de por qué las dos
  rondas anteriores de fix de resize no alcanzaban solas.**
- 234/234 tests, `tsc`/`build` limpios en las 3 rondas. Ningún cambio en
  `computeComposition()`, `cardComposition.ts`, `blockConstraints.ts`,
  `ResizeHandles.tsx`.

**Incidente de deployment 2026-09-18 (Vercel, no relacionado al código):**
después de pushear `9304607`, Vercel dejó de generar deployments para
`origin/main` — investigado a fondo (GitHub API: push/branch/commit
confirmados correctos, webhook "Git Integrations: Operational"). Causa
real: incidente de plataforma en Vercel ("Elevated Errors Triggering
Deployments", Build & Deploy en Partial Outage) confirmado en
vercel-status.com, iniciado ~20:32 UTC — nada de nuestro lado estaba roto.
Se pushearon dos commits vacíos para reintentar una vez Vercel empezó a
recuperarse (`61f6aa1` a las 20:40 UTC, todavía dentro del incidente;
`f543d02` a las 21:16 UTC, ya con el incidente en "Monitoring") — **ninguno
de los dos cambia código**, son únicamente triggers. Al momento de este
checkpoint, Vercel ya volvió a aceptar builds (generó y el usuario canceló
manualmente un deployment de `9304607` desde el dashboard) pero **todavía
no se confirmó que `f543d02` (el HEAD actual) haya deployado
exitosamente.**

**MUY IMPORTANTE para la próxima sesión: lo primero que hay que hacer es
confirmar en el dashboard de Vercel (o reconsultando la Deployments API de
GitHub) que `f543d02` — o el commit que sea HEAD de `origin/main` en ese
momento — deployó bien, y recién ahí hacer QA manual real de los fixes de
resize vertical de `f41a88f`/`9304607`, que nunca se pudieron verificar en
producción por el incidente.** No asumir que el fix funciona en producción
solo porque los tests pasan — esta etapa específica quedó sin QA en vivo.

**Checkpoint 2026-09-28 — FASE 1: Personalization Core (commit `ef160a2`),
pusheado a `origin/main`.** Infraestructura pura, cero UI nueva:
- `src/lib/cardColors.ts` — `resolveCardColors(baseColor, overrides)`, color
  por rol (name/handle/descriptor/location/bio/views/linksIcon). `withOpacity`/
  `luminance` movidos acá desde `ProfileCard.tsx` (misma implementación,
  ahora compartida).
- `src/lib/cardTypography.ts` — única fuente de verdad de tipografía para
  render (`resolveCardTypography`) Y el composition engine
  (`resolveTypographyMetrics`) — `TEXT_METRICS` se movió de
  `cardComposition.ts` a acá (como `TYPOGRAPHY_METRICS`, importado con el
  mismo nombre local, cero otro cambio de línea allá).
  `CompositionTypographyInput` extendida solo con opcionales — sin overrides,
  medición byte-idéntica a antes.
- `src/lib/textEffects.ts` — shadow/glow/stroke de texto,
  `resolveTextEffectStyle()`.
- `src/lib/blockStyle.ts` — primera versión de overrides visuales por
  bloque (`card.blockStyle`): background/textColor/iconColor/radius
  ÚNICAMENTE — deliberadamente sin padding/border/tamaño (cambiarían la
  caja que mide `computeBlockLayout()`).
- `CardLayers.tsx`: shadow/glow desacoplados de `intensity` (blur/offset/
  opacity independientes); border opacity separada de shadow/glow en su
  propia capa; tilt y floating separados en wrappers anidados (bug
  confirmado: una animación CSS y un `transform` inline en el MISMO
  elemento compiten, la animación siempre gana mientras corre — por eso
  tilt quedaba muerto con floating activo); background color + imagen
  ahora conviven (`bgStyle.ts` dejó de usar el shorthand `background`, que
  pisaba `background-color`).
- Todo campo nuevo opcional, default = comportamiento exacto anterior.
  262/262 tests, `tsc`/`build` limpios.

**Checkpoint 2026-09-29 — FASE 2: Personalization UI/UX (commit `41f7ea3`),
pusheado a `origin/main`.** La UI completa sobre la infraestructura de FASE 1:
- **Navegación aplanada**: `ProfileConfigMenu` pasó de root→puertas
  Datos/Estilo→4 puertas más, a un solo Tabs bar de un nivel: **Content /
  Background / Text / Effects**. "Forma" se eliminó — pasó a llamarse
  "Borde" (colisionaba conceptualmente con la "Forma"/shape del PFP).
- Nuevos primitivos en `@/ui`: `ColorRow`, `FontSelect`, `OffsetRow`.
- Nuevos componentes compartidos: `BlockStyleFields.tsx` (un solo editor
  reutilizable de `blockStyle` para los 5 bloques, un Toggle comunica
  explícitamente "hereda" vs "override personalizado"),
  `RoleTypographyFields.tsx` (editor reutilizable por rol de texto:
  Color/Font/Size visibles, Weight/Letter-spacing/Line-height detrás de
  "Avanzado").
  `ProfileTypographyMenu.tsx` reescrito como la pestaña TEXT (6 roles +
  Efectos de texto). `PersonalizePanel.tsx` reemplazado por
  `ProfileBackgroundMenu.tsx` (tab Background) + `ProfileEffectsMenu.tsx`
  (tab Effects: Borde/Sombra/Glow/Movimiento/Spotlight, 5 secciones
  independientes en vez de un "Más efectos" único).
- `CardEffects.pfp` nuevo (border/shadow/glow del PFP), wireado en
  `ProfileIdentityMenu.tsx`.
- 264/264 tests, `tsc`/`build` limpios.

**Checkpoint 2026-09-29 — FASE 3: Text & Motion Effects, pusheado a
`origin/main`.** Cierra la capa de efectos visuales/motion de ProfileCard:
- **Fix `hoverGlow`/`hoverScale`** — existían Toggles en 5 archivos desde
  antes de esta fase, pero ningún renderer los leía (confirmado por audit,
  no solo "a verificar"). Ahora `useCardInteractions.ts` expone también
  `onMouseEnter` (mismo hook, mismo ref, mismo mecanismo de CSS vars que
  tilt/spotlight — no un segundo sistema de eventos), y `CardLayers.tsx`
  lee `--hover-glow`/`--hover-scale` en capas/wrappers propios (glow: capa
  de opacity con `transition`; scale: wrapper anidado con `transform` +
  `transition`, sin tocar el wrapper de tilt). Tilt + Spotlight + Hover
  Glow + Hover Scale + Floating: los 5 pueden estar activos simultáneamente,
  cada uno en su propia capa/propiedad.
- **`src/lib/cardMotion.ts`** (nuevo) — centraliza las 2 animaciones nuevas
  (`mnemo-text-shimmer`, `mnemo-glow-pulse`) en un solo par de `@keyframes`
  globales, inyectados una sola vez (no por-card, a diferencia de floating,
  cuyo keyframe sí hornea un valor por-card) — evita repetir
  `<style>`-injection ad-hoc en 3 componentes. `resolveShimmerAnimation`/
  `resolveGlowPulseAnimation` son funciones puras testeadas
  (`cardMotion.test.ts`).
- **Text gradient/shimmer — per-role, deliberadamente separado de
  `card.effects.text`.** `card.effects.text` (shadow/glow/stroke/blur) sigue
  siendo card-wide, sin cambios de forma (compat total con FASE 1/2, ya
  shippeado). Gradient/shimmer viven en un campo NUEVO,
  `card.effects.textRoles?: Partial<Record<TextRole, RoleTextEffect>>` — el
  único efecto que el producto pide explícitamente por rol (username-style
  accent, no un tratamiento uniforme de toda la card).
  `resolveTextEffectStyle(effect?, roleEffect?)` ahora toma dos parámetros
  independientes; `ProfileCard.tsx` resuelve un estilo por rol (6 llamadas,
  no una compartida). **La única exclusión real**: gradient reemplaza el
  color sólido (`color: transparent` es requisito de
  `background-clip: text`) — el `ColorRow` de color sólido se atenúa/
  deshabilita en la UI cuando el gradient de ese rol está activo. Shadow/
  glow/stroke siguen aplicando normalmente sobre gradient text (operan
  sobre la forma del glyph, no sobre el fill — sin conflicto real de CSS).
  Shimmer requiere gradient en el MISMO rol (si no, es inerte a propósito —
  no hay gradient sintético de fallback).
- **PFP glow-pulse** — `AvatarEl` se reestructuró en un wrapper +
  dos capas (glow propio vs. borde+sombra+foto), para que el pulso de
  glow nunca anime la sombra plana ni el borde.
- **Border animation** — pulsa el Glow existente de la card
  (`CardEffects.glow.animation`), reutilizando el sistema Border/Glow que
  ya estaba cerrado en vez de crear uno nuevo; un borde sin glow visible
  configurado simplemente no muestra pulso (comportamiento esperado, no bug).
- **NO implementado, deliberadamente**: glitch/RGB-split/chromatic
  aberration, cursor trail, particles de fondo, typewriter, noise
  configurable, spotlight con posición manual — ver el audit previo a esta
  fase para el razonamiento de cada exclusión.
- Cero cambios en `computeComposition()`, `blockConstraints.ts`, resize,
  anchors, mobile/`space_mobile`. Todo campo nuevo opcional, default =
  comportamiento exacto anterior. 276/276 tests, `tsc`/`build` limpios.

## Modelo de datos — bloques internos ya implementados

- **Contact Links** (`ContactLink[]` en `card.contactLinks`): `{id, url}` —
  la plataforma se deriva de `url` vía `detectPlatform()`
  (`SocialIcons.tsx`) en cada render, nunca se persiste. Posición vía
  `linksAnchorX/Y`. Tamaño de ícono configurable vía `card.linksIconSize`
  (14–32px, slider en `ProfileContactLinksMenu.tsx`, Etapa 4.2-C.2.1-P3) —
  ausente = `CONTACT_LINK_ICON_SIZE` (`contactLinksBlock.ts`), igual que
  antes de esta etapa.
- **Music dejó de ser un bloque interno de ProfileCard** ("Product
  closeout", ver checkpoint 2026-09-29 más abajo) — ahora es
  `MusicCardData`, un elemento de canvas top-level independiente
  (`MusicCardWidget.tsx`), igual que Links/Gallery/Image. `card.music`
  (`MusicBlockData`), `musicAnchorX/Y` y `musicWidth` **siguen existiendo**
  en `ProfileCardData` solo por compat con datos ya persistidos — nada los
  lee ni los escribe más. `ProfileMusicMenu.tsx`/`musicBlockSizing.ts`
  fueron eliminados.
- **Logo** (`ProfileCardData.logo`): `{url, anchorX, anchorY, w, h,
  opacity?, rotation?, zIndex?}` — el nuevo bloque interno que reemplazó a
  Music en el menú CONTENIDO (`ProfileLogoMenu.tsx`). Free visual element
  dentro de los bounds de ProfileCard, NO estructural: no participa de
  `computeBlockLayout`, nunca afecta el growth vertical. Posición vía
  drag directo sobre la card (mismo patrón anchor-drag que PFP —
  `startLogoDrag`/`nextAnchorAxis`+`snapAxis`, sin anti-overlap); tamaño
  vía sliders en el menú (no hay drag-resize interno, mismo criterio que
  el Music block viejo). `zIndex` (default 0) es el único bloque interno
  con profundidad explícita — todos los demás apilan por orden de DOM.

**Checkpoint 2026-09-29 — "Product closeout" (mega-fase única, PARTE 1-10 del
pedido del usuario), commit pendiente de push a `origin/main`.** Pedido
explícito del usuario de cerrar en una sola fase sin microstages: auditoría
+ UX subagent, purga de Analytics (preservando Views), Music fuera de
ProfileCard como elemento independiente, Logo como elemento interno nuevo,
fix de shimmer, gradiente multicolor, animación por letra, efectos
retro/CRT, y reorganización UX del menú Personalizar. 281/281 tests, `tsc`
y `build` limpios.

- **Analytics eliminado** (`AnalyticsCanvas.tsx`, `useAnalytics.ts`
  borrados; tab/vista/rutas sacadas de `CanvasBoard.tsx`/`Topbar.tsx`) —
  **esto adelanta fuera de orden el paso 3 del roadmap anterior** ("Social/
  Browse → eliminar Analytics"), por pedido explícito del usuario en esta
  fase, no por decisión unilateral. `ProfileViewTracker.tsx`,
  `useProfileViews.ts`, `src/lib/analytics.ts` (telemetría genérica,
  `analytics.canvasEdit(...)` sigue en uso) y el insert de `profile_views`
  en `[handle]/page.tsx` quedaron **intactos** — el contador de Views
  público no depende de ninguno de los archivos borrados.
- **Music dejó de participar de `computeComposition`/`computeBlockLayout`**
  — ya no crece la card, ya no tiene anchor propio dentro de ProfileCard.
  Reaparece como `MusicCardData`, un elemento top-level más del canvas
  (`addMusicCard()` en `CanvasBoard.tsx`, entrada "Music" en el menú `+`,
  mismo patrón `add_music`/`update_music` que ya existía desde la vieja
  etapa standalone). `MusicCardWidget.tsx` ahora renderiza el reproductor
  real (`ProfileMusicPlayer.tsx`, el mismo componente, self-hosted MP3
  únicamente) en vez del viejo link-preview de Spotify/YouTube/SoundCloud;
  nuevos campos `audioUrl/title/artist/volume` en `MusicCardData`. **Sin
  migración automática**: un `card.music` viejo (dentro de ProfileCard) no
  se traslada solo a un `MusicCardData` nuevo — el owner tiene que crear el
  elemento Music de nuevo y resubir el MP3 si lo quiere de vuelta. Ver
  "Music dejó de ser un bloque interno" en Modelo de datos, arriba.
- **Logo agregado como bloque interno de ProfileCard** (`card.logo`) — ver
  su entrada en Modelo de datos, arriba. Reemplazó a Music en el tab
  CONTENIDO del menú (`ProfileConfigMenu.tsx`).
- **Shimmer fix** (`textEffects.ts`) — el bug real era que shimmer no hacía
  nada sin un gradiente explícito configurado (invisible sobre color
  sólido). `resolveTextEffectStyle` ahora sintetiza un gradiente plano de 2
  stops a partir del color sólido resuelto del rol cuando no hay gradiente
  — shimmer funciona en cualquier combinación shadow/glow/stroke/blur +
  color sólido o gradiente. Intensidad/banda reafinadas (más sutil).
- **Gradiente multicolor** — `TextGradientEffect.colors: string[]` (N≥2,
  antes `{from,to}` fijo a 2) + nuevo primitivo `@/ui/GradientStops.tsx`
  (agregar/quitar stops). `{from,to}` sigue leyéndose como fallback
  defensivo de datos viejos. Disponible en cualquier rol de texto vía
  `RoleTypographyFields.tsx`.
- **Animación por letra en Nombre** (`card.effects.textRoles.name.letterAnimation`,
  `{amplitude?, speed?, stagger?}`) — `NameLine` en `ProfileCard.tsx` pasa a
  renderizar un `<span>` por carácter cuando está activa. Combinada con
  gradiente multicolor: color sólido interpolado por índice de letra
  (`colorForLetterIndex`, `cardColors.ts`), NO un gradiente posicional —
  evita el "corte" visual que produciría un `background-clip` fijo sobre
  letras que se mueven independientemente. Combinada con shimmer: pulso de
  opacidad escalonado por letra en vez del barrido normal, misma razón.
  Shadow/glow/stroke se heredan del contenedor padre (CSS cascade/`filter`
  ya componen todo el subárbol), sin duplicar por `<span>`. Nuevas
  keyframes compartidas en `cardMotion.ts` (`mnemo-letter-bounce`, lee
  amplitud de `--letter-amp` por span; `mnemo-letter-shimmer-pulse`).
- **Efectos retro/CRT** (`CardEffects.retro` — scanlines/noise/flicker/
  chromaticAberration, cada uno independiente) — nuevas capas en
  `CardLayers.tsx`, renderizadas sobre el Content Layer. Scanlines: overlay
  `repeating-linear-gradient` + `mix-blend-mode: multiply`. Noise: reutiliza
  el mismo data-URI SVG `feTurbulence` que `GuestbookWidget.tsx`/
  `MobilePublicCanvas.tsx` ya usaban para grano estático, ahora
  parametrizado/toggleable. Flicker: reutiliza el sistema de keyframes
  compartido de `cardMotion.ts` (`resolveFlickerAnimation`, mismo patrón
  que el glow-pulse existente). Aberración cromática: **no clona el
  contenido** — aplica `filter: drop-shadow(...)` con dos offsets rojo/cian
  directamente sobre el Content Layer (técnica CSS estándar liviana, sin
  canvas). UI: nuevo Collapsible "Retro" en `ProfileEffectsMenu.tsx`, mismo
  patrón de agrupamiento que "Movimiento".
- **Reorganización UX del menú Personalizar** — auditoría hecha por un
  subagente especializado en UX/UI (persona de product designer senior),
  lanzado explícitamente para esto por pedido del usuario; su reporte se
  tomó como insumo de diseño, no como instrucción con autoridad de usuario.
  Se mantuvo la estructura de 4 tabs raíz (CONTENIDO/FONDO/TEXTO/EFECTOS,
  ahora en español) — se evaluó reestructurar pero no se encontró una
  alternativa mejor que además respetara "no navegación anidada profunda".
  Cambios: "Efectos globales de texto" subido al tope del tab TEXTO;
  "Gradient"→"Gradiente"; PFP "Avanzado"→"Estilo de foto" (colisión de
  nombre con el "Avanzado" de BlockStyleFields); Retro agrupado en un solo
  Collapsible (ver arriba) en vez de 4 sueltos. Cero presets, cero estilos
  generados, cero reducción de capacidades — solo reorganización.

**Limitaciones conocidas, sin resolver dentro de esta fase:**
- Logo y los efectos Retro no llegan a `space_mobile`/`MobilePublicCanvas.tsx`
  (regla explícita de no tocar mobile legacy salvo necesidad estricta —
  acá la única edición a ese archivo fue reponer un helper `musicLabel`
  inline que se rompió al borrar `ProfileMusicMenu.tsx`, cero cambio de
  comportamiento).
  `PublicCanvas.tsx` (un componente separado, no referenciado por
  `[handle]/page.tsx`, que sí importa `ProfileCard.tsx`) tampoco se tocó.
- El tuning visual exacto de los efectos retro (opacidades/curvas de
  scanlines, ritmo de flicker, offset de aberración cromática) no se pudo
  verificar en navegador — valores elegidos por criterio, no medidos.
- Ningún dato viejo de `card.music`/`musicAnchorX/Y`/`musicWidth` se migra
  automáticamente al nuevo `MusicCardData` — ver arriba.

## La próxima sesión

Debe empezar revisando este archivo y el estado real del repo (`git log`,
código) antes de escribir código.

**Prioridad vigente: terminar ProfileCard antes que cualquier otra parte del
producto** (ver "Reprioridad 2026-09-18"). **Gallery está eliminada del
roadmap (2026-09-19) — no implementar, no retomar sin pedido explícito.**

**Effects/Personalization y el "Product closeout" del 2026-09-29 (ver
checkpoint arriba) están DONE** — ya no son el próximo paso. El incidente de
Vercel de 2026-09-18 quedó resuelto hace mucho, no hace falta re-verificar
deployment por ese incidente puntual.

**QA manual pendiente** (nunca ejecutado en vivo dentro de esta sesión —
ninguno de los dos checklists de abajo se pudo correr en navegador real):
- De FASE 3: Gradient por rol + color sólido deshabilitándose correctamente,
  Blur, Shimmer, Gradient+Shimmer combinados, Border animation, Hover Glow,
  Hover Scale, Tilt+Hover, Tilt+Spotlight+Hover, Floating+Tilt sin regresión
  de movimiento, PFP border/shadow/glow/glow-animation, persistencia
  (cambiar→guardar→recargar), y confirmar que `space_mobile` no se vio
  afectado.
- Del "Product closeout" (2026-09-29): shimmer sin gradiente configurado,
  gradiente multicolor (3+ stops), animación por letra sola y combinada con
  gradiente multicolor/shimmer, Logo (subir/arrastrar/resize/opacidad/
  rotación/profundidad, dentro de los bounds de la card), Music como
  elemento independiente (crear desde el menú `+`, subir MP3, drag/resize
  del elemento, reproducción real), los 4 efectos Retro individualmente y
  combinados entre sí y con el resto de los efectos existentes, y el nuevo
  menú Personalizar completo (los 4 tabs, el Collapsible Retro, "Estilo de
  foto").

Orden exacto de lo que queda:

1. **Responsive** — el motor de composición ya es size-aware; el gap real es
   que `card.w`/`card.h` son valores fijos sin binding al viewport en vista
   pública (hoy se re-escala con `scale()` uniforme, no reflow real).
   **Decisión pendiente del usuario, todavía sin resolver:** hoy un
   User-Agent de celular real nunca llega a ProfileCard/CanvasBoard — se
   enruta 100% a `MobilePublicCanvas`/`space_mobile` desde `[handle]/page.tsx`.
   Si "responsive" tiene que cubrir celulares reales, en algún momento hay
   que dejar de enviarlos a esa ruta (sin editar `MobilePublicCanvas.tsx`,
   pero sí dejar de usarlo para ese tráfico) — confirmar con el usuario si
   eso cuenta como excepción válida a "no tocar mobile legacy" antes de
   planificar esta etapa en detalle.
2. **ProfileCard QA/freeze** — las combinaciones de bloques/tamaños/efectos
   ya especificadas por el usuario (incluye los dos QA manuales pendientes
   de arriba).
3. Recién después: Social/Browse, Global Design System, QA final. P4B
   (purga de datos legacy) se retoma cuando el usuario lo pida — ya no
   bloquea nada de lo anterior. Analytics ya fue eliminado (ver checkpoint
   2026-09-29) — no queda pendiente.

No reintroducir Gallery sin pedido explícito, y no tocar Social/Browse/
Global Design System hasta cerrar ProfileCard QA.
