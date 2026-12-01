# myLand (MNEMO) — contexto vigente para Claude Code

Lo vigente, corto. **El historial completo (cada fase, por qué se decidió algo, bugs viejos) está en
`docs/historial.md`**: buscá ahí con grep antes de tocar algo con historia. Si el historial contradice este archivo,
manda este archivo. Verificá siempre el código real (`git log`, grep) antes de asumir que algo existe.

## Reglas de trabajo
- Branch principal `main`. Se mergea a `main` solo con OK explícito del usuario.
- Nunca commitear `.claude/settings.local.json` (`git add -A -- . ':!.claude/settings.local.json'`).
- Antes de commit: `npm test`, `npx tsc --noEmit --incremental false`, `npx next build`.
- Nada se cambia en la base de producción ni se borra (tablas, archivos, cuentas) sin OK del usuario. Las migraciones
  van en `supabase/migrations/` y se aplican con el conector de Supabase (a veces pide una confirmación que no llega:
  entonces la pega el usuario en el SQL Editor).
- `supabase-js` no manda un `.rpc()` hasta que alguien lo espera: siempre `.then(...)` / `await`, nunca `void rpc(...)`.
- Textos de la app en español con **"tú"** (no "vos"); sin emojis en la UI (íconos SVG propios). Inglés por diccionario
  (`src/lib/i18n/en.ts`, texto exacto → inglés): un texto nuevo que no esté ahí queda en español.
- No reintroducir sin pedido explícito: crews, notas, Gallery, Guestbook como módulo, Analytics viejo, chats,
  seguidores, Music como widget, Sello, Relieve, Fantasma, Lenticular, presets visuales de perfil.
- `browserslist` en `package.json` (Safari/iOS 14) es a propósito: no borrarlo.
- Proyecto Supabase `xfefrruwyrhkiijrhxtp` en **us-east-2 (Ohio)**. Hosting en Vercel (minimizar su uso: archivos y
  miniaturas salen de Supabase; perfil público con ISR de 60 s).

## Producto (estado actual)
- **Card** (`ProfileCard`) = núcleo. Siempre existe (no se borra). Motor libre de bloques (`cardSolver.ts` +
  `profileCardLayout.ts`): foto, nombre, @, frase, ubicación, visitas/favoritos/comentarios, sobre mí, íconos (links y
  billeteras cripto), botones con link, logo, botón del muro. Stickers (máx. 10, 3 niveles). Efectos de Tarjeta ›
  Efectos (`cardFoil.ts`, `cardFx.ts`, `lightLayers.ts`): holo, reflejo, glitter, strass, aura, polvo, canto, profundidad,
  animaciones, entrada, retro. Todo efecto apagado si falta el campo: una card guardada no cambia sola.
- **Sala** = una pantalla de 2560×1440 centrada en la card (`roomBounds.ts`), sin scroll. Imágenes (máx. 10, 15/25 Pro)
  y textos sueltos. Música solo de la sala (`spaceMusic`).
- **Editor**: compu (inspector a la derecha, temas Lima por defecto) y celular (`phoneEdit`: Estudio con herramientas,
  hoja inferior). Guardado automático (~2,5 s); la fila `space` guarda `published`.
- **Perfil público** (`/[handle]`, ISR): compu = card centrada con la sala; celular = la card grande y lo que entra en
  pantalla (`mobileFit.ts`).
- **Dorso de la card = Muro** (posts 280/450/650 caracteres, respuestas, likes, reposts, Fragmentos/recursos).
- **Feed** propio (`FeedPanel`, `feedLoad.ts`, `my_feed_v7` + `feed_discover_v6`), **Explorar** (fotos de cards,
  `explore_cards`, pestañas Para ti / Nuevas / Más visitadas / Con holo / En vivo; Stickers), **Avisos**, presencia.
- **Verificación**: Explorar, favoritos, likes y escribir en muros ajenos solo para cuentas verificadas.
- **Moderación** de imágenes con OpenAI (`moderate-images`, cada 30 s): borrosa / borrada / avisos / baneo.
- **Admin** en `/admin` (tabla `admins`): usuarios, ban, muros, reportes, métricas propias (`track()`), comunidad; las
  métricas pesadas se calculan cada 10 min (`admin_cache`).
- **Mails**: hook "Send Email" de Supabase → edge function `send-email` (Resend, respaldo Brevo). Registro sin
  confirmar email; Turnstile anti-bots si existe `NEXT_PUBLIC_TURNSTILE_SITE_KEY`.
- **Sentry** solo con `NEXT_PUBLIC_SENTRY_DSN`.

## myLand Pro y pagos (Paddle)
- Planes: **Pro 3,49 USD/mes** y **Fundador 7,49 USD/mes** (desde el 2026-11-30; antes 3,20 / 7,40) (productos "Excludes tax": Paddle suma impuestos).
- Quién es Pro lo decide SOLO la base: `pro_members` (tier, serial de Fundador, `until`, `prefs`, `source`).
  `source = 'manual'` (p. ej. @nico Fundador #0001) nunca lo toca un pago.
- Límites en `src/lib/proCore.ts` › `LIMITS`; lo que se ve en `src/components/pro/` y `src/styles/pro.css`.
- **Pagos (2026-11-30, en Sandbox):**
  - `/pro` (`ProPricing.tsx`) abre el checkout de Paddle.js (`src/lib/paddle.ts`) con `customData.user_id` y espera
    a que `pro_members` muestre el Pro.
  - Webhook = edge function **`paddle-webhook`** (Supabase, `verify_jwt` apagado; valida `Paddle-Signature` con el
    secreto `PADDLE_WEBHOOK_SECRET`) → `paddle_apply()` (migración `20261130130000_paddle.sql`): idempotente, ignora
    eventos viejos, calcula el Pro con todas las suscripciones de la persona (Fundador gana), gracia 3 días
    (7 si `past_due`), asigna el número de Fundador.
  - Precios (en `src/lib/paddle.ts` y en el webhook): sandbox Pro `pri_01m8qacqh7ad88kez4tqd6mev2`, Fundador
    `pri_01m8qadg0acdebkmsz9y6c8vtj`; live Pro `pri_01m8qdxk63x8drtzdf7c0v3d76`, Fundador `pri_01m8qdycymacxacn1q1hswfds4`.
  - Vercel: `NEXT_PUBLIC_PADDLE_CLIENT_TOKEN` (sin él, los botones dicen "Muy pronto"), `NEXT_PUBLIC_PADDLE_ENV`
    (`sandbox` / `production`), `NEXT_PUBLIC_LEGAL_NAME` (nombre legal del vendedor en las páginas legales).
  - Páginas legales que pide Paddle: `/terminos`, `/privacidad`, `/reembolsos` (`LegalPage.tsx`, español e inglés con selector ES/EN, garantía de 14 días;
    vendedor en `src/lib/legal.ts`). `/pro` también en los dos idiomas.
  - Precio mostrado en `src/lib/paddle.ts` › `PRICE_USD`: si cambia en Paddle, cambiarlo ahí también.
- Pagos en vivo (2026-12-01: @toto pagó Pro). Pro a mano (`source = 'manual'`): @nico #0001, @esqueletomatero #0002,
  @theodoro #0003 (Fundador); @geral, @drakovin (Pro).
- `/pro` con el look Grafito (ventanas Mac OS X, gel lima), 2 planes lado a lado también en celular. Anuncio
  "MYLAND PRO" (`NewsDialog.tsx`) solo para no-Pro: 1.ª entrada y cada 3 (`proAdDue`). El botón/pestaña PRO de un
  no-Pro va directo a `/pro`.
- Visibilidad: `boost_unseen` = arriba del Feed lo no visto: posts de @nico (3 días, hasta 8) + Pro/Fundador
  (solo el post más nuevo de cada uno en 24 h, 1 por carga en el 3.er lugar, el mismo autor 1 vez por día por persona, hasta 250/400 vistas). Publicar usa siempre `post_wall_v2` (límite Pro con `post_max`).
- Mascotas (`src/lib/pets.ts`, hojas de 48 px en `public/pets/`): zorrito, hada, murciélago, cuervo, Mochi (personaje
  propio; solo personajes originales, nada con derechos de terceros). En el post: hasta 3 (`look.pets`, antes `pet`),
  pasean por toda la caja por encima del texto. En la sala: hasta 3 (`prefs.roomPets`), más chicas; un clic/toque en
  la sala manda una al azar a ese punto (`Pet.tsx`).
- Blinkies del post: hasta 12 (`MAX_DECO`). Uno solo = Normal/Grande/Enorme; más de uno = grilla que se achica con la
  cantidad (`decoCols`: largos de a 2 de punta a punta, botoncitos 4→5→6 columnas).
- Paywall (2026-12-01, opción A): cuentas gratis creadas desde 2026-11-30 17:00 UTC (`NEW_FREE_FROM`) = 3 imágenes,
  3 stickers, sin música de sala ni efectos de texto en posts nuevos (`NEW_FREE_LIMITS`, `myNewFreeAccount`). Lo que
  tenían de más quedó 3 días en `pro_locked` (migración `20261201140000_pro_locked.sql`, cron `pro-locked-gc`; la limpieza
  de archivos lo respeta); el editor recorta en vivo (`lock_extras`) y, si pagan, lo devuelve. `Paywall.tsx`: paywall por
  límite (`openPaywall`), anuncio personalizado (`ProPitch`: poster = 5+ posts, decorator = 5+ stickers o 3+ imágenes) y
  `LockedNotice`. Las demás cuentas siguen con 10 / 10 / música.
- Retención (2026-12-01): las cuentas que postean vuelven 62% vs 14% las que solo hacen su card. Al terminar la card
  (celular: al cerrar el festejo; compu y cuentas viejas: 2,5 s después de entrar) sale una vez "Ahora saluda a la
  comunidad" (`FirstPostSheet` en `PhoneGuide.tsx`) si nunca escribió. Registro: aviso "¿Quisiste decir …@gmail.com?"
  (`emailTypoFix` en `AuthPage.tsx`; un typo dejó a @logo sin poder entrar: su correo real termina en @gmai.com).
- Rendimiento (2026-12-01): `feed_post_stats` (cron cada 2 min) alimenta `feed_discover_v6`; puntito de avisos con un
  solo sondeo compartido (2 min); foto de Explorar cada 10 min y solo si cambió; `admin_users_v2` cuenta solo la página.
- Vercel (2026-12-01): muro, respuestas, Avisos, "me" y Fragmentos ya se leen directo de Supabase (`src/lib/api/direct.ts`;
  la ruta es solo respaldo). Búsqueda y atajos quedan en Vercel (leen salas enteras: en el navegador sería más lento).
  Mascotas e insignias con caché de 1 semana (`next.config.ts`): si cambia una imagen, cambiarle el nombre. Juntar los
  cambios en pocas subidas a `main` (cada subida es un build). Perfiles públicos: ISR 60 s, el usuario no quiere tocarlo.

## Salas de chat (2026-12-01, en main; solo admins abren)
- Sala efímera con tema (= título): 30 min / 1 h / 3 h; al terminar se borran todos los mensajes (la fila queda 1 día
  para la pantalla "La sala terminó"). Pro: 1 abierta a la vez, hasta 20; Fundador: 2 a la vez, hasta 30; gratis
  verificadas: 2 salas de prueba de 30 min (`chat_trials`). Unirse: cualquier cuenta verificada. Privada = entran con el
  link (`?sala=<id>&k=<invite>`) o si la dueña acepta el pedido.
- **Por ahora solo admins abren salas** (`app_flags.chat_open_all = false`). Abrir a todos:
  `update public.app_flags set enabled = true where key = 'chat_open_all';`
- Base: migración `20261201150000_chat_rooms.sql` (aplicada): `chat_rooms`, `chat_members` (asiento ocupado si hizo ping
  en 2 min), `chat_messages`, `chat_blocks`, RPCs `chat_*`, cron `chat-rooms-tick` cada minuto. Todo directo a Supabase
  (RPC + canal privado de Realtime `chatroom:<id>` enviado desde la base con `realtime.send`; RLS en `realtime.messages`
  solo para miembros adentro). Nada pasa por Vercel.
- UI: `src/lib/chatRooms.ts`, `src/components/rooms/` (`ChatRoomHost` montado en `CanvasBoard`, ventana estilo
  Messenger / Frutiger Aero, `src/styles/rooms.css`), Explorar › Salas, franja arriba del Feed, sala del dueño flotando
  en su perfil público.
- Paywall: una cuenta gratis que usó sus 2 salas de prueba ve, al tocar "Abrir una sala", "Usaste tus 2 salas de prueba"
  con Pro / Fundador y "Hazte Pro" (→ `/pro`); 1 h y 3 h con candado llevan a `/pro`; al terminar su 2.ª sala, lo mismo.
- Falta: avisar a los favoritos cuando alguien abre una sala; reportar mensajes.

## Pendientes conocidos (no arrancar sin OK)
- QA en un iPhone real de varias cosas (giroscopio, vidrio, compartir).
- Fuentes de Google que no cargan (`@import` perdido en `globals.css`): arreglarlo cambia el aspecto de muchas cards.
- Migración `20261123000000_canvases_server_updated_at.sql` escrita y SIN aplicar.
- Tablas viejas sin uso (chats, notas, etc.) no borradas; `_reel_blank` por borrar; cuentas de prueba `qarec_a/b`.
- `space_mobile` / `mobileMerge.ts` sin entrada en la UI (limpieza pendiente).
- Supabase Pro y Vercel Pro recomendados antes de un pico de tráfico.
