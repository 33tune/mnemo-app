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
  seguidores, Music como widget, Sello, Relieve, Fantasma, Lenticular, presets visuales de perfil, Alma (stats y títulos:
  se probó y se eliminó el 2026-12-13, migración `20261213040000_alma_remove.sql`).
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
  `explore_cards`, pestañas Para ti / Nuevas / Más visitadas / Con holo / En vivo; Stickers apagado), **Avisos**, presencia.
- **Verificación**: Explorar, favoritos, likes y escribir en muros ajenos solo para cuentas verificadas.
- **Moderación** de imágenes con OpenAI (`moderate-images`, cada 2 min): borrosa / escondida / avisos / baneo. El admin decide antes de que se borre (ver «Revisar antes de borrar»).
- **Admin** en `/admin` (tabla `admins`): usuarios, ban, muros, reportes, métricas propias (`track()`), comunidad; las
  métricas pesadas se calculan cada 10 min (`admin_cache`).
- **Mails**: hook "Send Email" de Supabase → edge function `send-email` (Resend, respaldo Brevo). Registro sin
  confirmar email; Turnstile anti-bots si existe `NEXT_PUBLIC_TURNSTILE_SITE_KEY`.
- **Sentry** solo con `NEXT_PUBLIC_SENTRY_DSN`.

## myLand Pro y pagos (Paddle)
- Planes: **Premium 3,99 USD una vez** (ver «myLand Premium»), **Pro 3,49 USD/mes** y **Fundador 7,49 USD/mes** (desde el 2026-11-30; antes 3,20 / 7,40) (productos "Excludes tax": Paddle suma impuestos).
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
- `/pro` (hoy `/store`) con el look Grafito (ventanas Mac OS X, gel lima), 2 planes lado a lado también en celular. Anuncio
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

## myLand Premium (2026-12-10, rama `claude/keen-galileo-tqio09`; plan en `docs/premium/PLAN.md` de `claude/upbeat-euler-gervfz`)
- **Premium = 3,99 USD pago único, de por vida** (+ impuestos, 14 días de garantía). Precio Live `pri_01m9ebs24efrkrv7sna5nvtny5`
  (sin Sandbox: el mismo ID en los dos ambientes; `NEXT_PUBLIC_PADDLE_PRICE_PREMIUM` lo pisa). Da: insignia verificada al
  lado del @ (`PremiumBadge`, solo Premium/Pro: el tilde gratis ya no se muestra), efectos de card, 3 stickers, 3 imágenes
  de sala, diseño de post (letra, color, globo, tamaño, animación) y 2 diseños guardados. Sin música, widgets, Estudio Pro
  ni salas más allá de las 3 de prueba. **Pro incluye Premium mientras está pago.** Ex-Pro sin Premium: aviso «Tu Pro
  terminó · Volviste al plan gratis» (`ProEndedNotice premium={false}`). Las filas `premium_members` 'pro' que ya existían
  se conservan (la regla vieja de «2 meses de Pro = Premium» se quitó: migración `20261210050000_premium_gives_pro_trial.sql`).
- **Premium trae 30 días de Pro gratis y Pro se compra solo con Premium (2026-12-10, pedido del usuario: prueba de Paddle,
  con cobro automático después).** El checkout de Premium lleva un 2.º ítem: el precio Pro con `trial_period` de 30 días
  (`PRO_TRIAL_PRICE_ID` = `pri_01m9gj1whee8pz5rja54mws14r` en `src/lib/paddle.ts`, env `NEXT_PUBLIC_PADDLE_PRICE_PRO_TRIAL`; vacío = no hay prueba y no se
  promete nada). Una vez por cuenta (`proTrialFor`: nunca tuvo suscripción ni es Pro). Quien recibió Premium de regalo
  la tiene en su primer Pro. Sin Premium, los botones de Pro/Fundador compran Premium. El webhook toma como Pro cualquier
  precio del producto myLand con prueba (`PRODUCTS` en `paddle-webhook`). Si Paddle rechaza el checkout combinado
  (`checkout.error`), se abre Premium solo. Paywalls de Pro: a quien no es Premium, «Hazte Premium» con los 30 días.
- Base (migración `20261210120000_premium.sql`, aplicada): `premium_members` (paddle/gift/pro/manual, `revoked_at`),
  `gift_codes`, `premium_of()`, `premium_list()`, `_room_limits()`, trigger `canvases_premium_guard` (recorta SOLO
  `data.published` de cuentas creadas desde el corte `_premium_from()` = `PREMIUM_FROM` en `src/lib/premiumCore.ts`,
  migración `20261209224000_premium_from_now.sql`), `premium_lapse_tick` (cron `premium-lapse`, 10 min: ex-Pro → lo de
  más a `pro_locked` 3 días), `premium_apply` (webhook, idempotente), `redeem_gift` / `gift_info`, `_post_style_for`
  (`post_wall_v2` guarda sin estilo a las cuentas del corte sin Premium), `author_rooms.premium`.
  `20261210150000_premium_revoke_trim.sql` (reembolso → recorta lo publicado en el momento), aplicada.
  `20261210020000_premium_guard_empty_fix.sql` (aplicada): la sala nueva vacía (`data = {}`) no se toca; antes el guardia
  dejaba `data` en NULL y 94 cuentas nuevas (22:40–02:00 UTC del 2026-12-09/10) quedaron sin sala (404) hasta volver a entrar.
- Webhook `paddle-webhook`: `transaction.completed` con el precio Premium → `premium_apply` (`custom_data`: `user_id`,
  `kind` premium|gift, `gift_to`, `message`); `adjustment.*` aprobado (refund/chargeback) → revoca por `transaction_id`.
- Cuentas viejas (anteriores a Premium), desde el 2026-12-28 (pedido del usuario): **conservan los stickers y las imágenes que tienen, y todo lo nuevo se paga** (`decoLockedForMe` / `decoKeptForMe` en `pro.ts`; `myLimits()` = lo que se
  puede agregar, `myKeepLimits()` = lo que se conserva: nunca recortar con `myLimits()`). Duplicar o reemplazar también es nuevo; deshacer no. Antes de borrar sale el aviso (`KeepDeco.tsx` › `askBeforeDelete`, una vez por visita): un lugar nuevo
  que borre stickers o imágenes tiene que pasar por ahí. Con Premium vuelven a su límite de antes (10/10 o 3/3). Los efectos de la card siguen gratis para ellas, y el fondo de la card y de la sala, para todos. Solo lo frena la app: la
  base (`canvases_premium_guard`) recorta solo a las cuentas del corte. Sin insignia si no pagan.
- **Cuentas nuevas desde el 2026-12-09 22:40 UTC** (`_premium_from()` = `PREMIUM_FROM`) sin Premium: 0 stickers, 0 imágenes,
  sin efectos Premium ni diseño de post. **Tocar algo Premium abre el paywall y no se aplica** (pedido del usuario: nada de
  "se ve solo en tu editor"; guardia `premiumBlock` en `enqueueOp` de CanvasBoard, `myLimits()` 0/0, `set` de
  PostDesigner). Etiqueta «Premium» en los efectos (`PremiumTilesContext`). La base además recorta lo publicado.
- UI: `src/components/premium/` (`PremiumPaywall`, `GiftDialog`, `ProEndedNotice` = maqueta 7, `GiftRedeem` en
  `/regalo/[code]`, `PendingGiftBoot`), `src/lib/premiumBuy.ts` (checkout directo desde el paywall y espera a la base),
  `src/styles/premium.css`. `openPaywall(reason)`: razones Premium → paywall Premium; `gift` → regalar.
- **Ventas v4 (2026-12-19, rama `claude/paywalls-zorrito`, sin mergear):** el v2 del 17/12 (tarjeta única sin
  imágenes, checkout directo) bajó paywall→checkout de ~8% a ~4%. v4 = estética de «hoja de comisiones» de artista
  (papel, tinta, sombras duras, resaltador, precio encerrado a mano, sellos; letras Grandstander + Caveat declaradas en
  `layout.tsx`, no en el componente: next/font rompe los tests). Paywall corto (`SaleWindow`: zorrito apoyado en el borde
  de la tarjeta, sello del plan, título con palabra resaltada `*así*`, 3 beneficios, precio) cuyo botón va a
  **`/pro?from=&plan=&back=`** (`proHref`); `/pro` (`ProPricing.tsx`) = «Tabla de planes», post-it «Venías por…»,
  Premium y Pro lado a lado con compra en cada uno (Pro sin Premium compra el bundle), barra fija en el celular solo si
  no se ve el botón de la tarjeta, sellos de garantía, letra chica y preguntas. Mascota: 7 poses en
  `public/mascot/fox-*.webp` (`Fox.tsx`; recortadas para que el borde de abajo sea la línea donde se apoya; caché 1 semana:
  si cambian después de subir a `main`, cambiarles el nombre). Ir a /pro = `paywall_close` con `how: "buy", to: "pro_page", v: 4`.
  Vista previa: `/dev/ventas` (`?page=pro&from=…&plan=…`); capturas en `docs/monetizacion/capturas-v3/`.
  Métricas: `paywall_open` / `checkout_open` / `checkout_done` con `{ plan, from }`.
- Falta: insignia «Regalador» (segunda etapa); regalar Pro 1 mes (botón «Más adelante»). Prueba final = compra real del
  usuario, ver la insignia, reembolso desde Paddle, ver que se quita.

## Diseñar post (2026-12-09, rama `myland-os`)
- (Historia: desde el 2026-12-26 esto vive en «Publicar», `QuickPost.tsx`; `DesignRow` se borró.) Escritor: fila «DISEÑOS» (`src/components/post/DesignRow.tsx`: chips, «Ver todos», «Diseñar»)
  en vez de «Diseño ▾» y «Aa» (las respuestas siguen con «Aa»). «Diseñar» abre `PostDesigner.tsx` (ventana en la compu,
  pantalla completa en el celular): Texto · Globo · Animación gratis (animación Pro en cuentas gratis nuevas); Caja,
  forma del globo, Blinkies y Mascota Pro, se pueden probar → «Tu diseño usa cosas Pro» (borrador en localStorage
  `ml_post_design_draft`, se aplica solo al pasar a Pro). Lógica pura en `src/lib/postDesign.ts`.
- Gratis: hasta 2 diseños (solo estilo) en `profiles.post_style.designs` vía `set_post_designs` (migración
  `20261209120000_post_designs.sql`, aplicada; `set_post_style` ahora mezcla en vez de pisar).
- Dock de la compu: «Post» abre el escritor. Estudio Pro: pestaña «Posts» con «Diseñar post» y los diseños guardados
  (renombrar/borrar); mascotas de sala, Mis salas, Insignia y Música siguen ahí.

## Salas de chat: BORRADAS (2026-12-15, pedido del usuario)
- Código fuera: `src/components/rooms/` (ChatRoom, RoomBits, RoomLists, RoomLook, RoomsNews), `src/lib/chatRooms.ts`,
  `src/styles/rooms.css`; sin pestaña Salas en Social / Explorar / Dock / menús, sin salas en el Feed, Descubrir, la vista
  previa de perfil ni flotando en el perfil. `/social/salas` y `?social=salas` abren el Feed. Note it pasó a
  `src/components/noteit/NoteIt.tsx`; `useUiFlags` a `src/lib/uiFlags.ts`. "Mis salas" (presets de la sala) NO es esto: sigue.
- Base: BORRADO todo (OK del usuario, `20261215130000_chat_rooms_drop.sql`): tablas `chat_rooms/members/messages/blocks/
  prefs/trials` (29 salas, 135 mensajes), funciones `chat_*` / `_chat_*`, cron `chat-rooms-tick`, reglas de Realtime y
  los flags; `ui_flags()` ya no devuelve `salas`. `chat_participants` / `chat_windows` son del chat VIEJO (no se tocaron).
  No reintroducir sin pedido explícito.

## Comunidad en Discord (2026-12-03)
- `DiscordNews.tsx`: invitación al servidor de Discord (https://discord.gg/XdN53EFHXz) con botón "Unirme" y el logo; una
  vez por navegador (clave `mnemo_news_2026_12_03_discord`) para todos los que entran (su sala o un perfil, con o sin
  cuenta). Esa visita no sale ningún otro anuncio. Post fijado de @nico = "Hola, métanse a discord".

## Widgets y Mis salas (2026-12-01; desde 2026-12-09 Widgets lo ven todos: `widgets_visible_all = true`)
- Widgets: todos lo ven; reproductor y mascotas solo Pro (a una cuenta gratis, tocar el interruptor o el widget abre el
  paywall `music` / `pets`). Note it: prueba gratis de 3 días, después paywall `notes`.
- **Widgets** (`src/components/pro/WidgetsPanel.tsx`): botón junto a Explorar · Feed (compu) / botón en Inicio
  (celular). Reproductor de música (WMP/iPod/Cassette, canciones, arriba/abajo en el celular) y mascotas de la sala salen
  de Estudio Pro. Todos lo ven; sin Pro, con candado "Hazte Pro para activarlo". Las mascotas de los posts siguen en Pro.
- **Mis salas** (`MisSalas.tsx`, Estudio Pro › Mis salas; migración `20261201170000_room_presets.sql`): guarda la sala
  completa (card + sala) y la pone de nuevo (borrador y publicada; recarga el editor). Pro 3, Fundador 5; sin Pro quedan
  guardadas con candado. La limpieza de archivos (cron y `runStorageCleanup`) respeta `room_presets` y `pro_locked`.

## Note it, redes y app instalable (2026-12-09)
- **Redes**: 46 redes con ícono (`src/lib/networks.ts`, `NetworkPicker.tsx`: buscador + «pega tu link»), en Tarjeta › Íconos.
- **Note it gratis para todas desde el 2026-12-22** (pedido del usuario; migración `20261222120000_note_it_free.sql`:
  `_note_it_locked()` = false). Lo de la prueba de 3 días de abajo es historia.
- **Note it** (`src/components/rooms/NoteIt.tsx`, `src/lib/noteIt.ts`, migración `20261209150000_note_it.sql`, aplicada):
  pila de notitas (dibujo + texto 120). **Solo está si la dueña la prende en Widgets** (interruptor, apagado por defecto;
  `note_it_boards.shown`, migración `20261209170000_note_it_switch.sql`). La dueña la mueve manteniéndola apretada y
  arrastrando (posición guardada aparte para compu y celular, `pos`). Escriben cuentas verificadas; 5 por persona por sala,
  80 por sala. Dueña: quitar, aprobar, Abiertas / Las reviso / Apagadas. **Gratis = prueba de 3 días** desde la primera vez
  que la prende (`first_on`); después se apaga, sale una vez el cartel `openPaywall("notes")` y en Widgets queda con
  candado. Pro / Fundador: siempre. Las notitas quedan guardadas.
- **Widgets**: cada uno con interruptor (reproductor `proPlayer.on`, mascotas `prefs.petsOff`, Note it).
- **App instalable (PWA)**: `src/app/manifest.ts`, íconos en `public/app/`, `public/sw.js` (solo página sin conexión +
  push/notificationclick listos; no cachea la app), `/app` (`AppDownload.tsx`: pasos del iPhone, botón Instalar en
  Android/compu, aviso si se abre desde Instagram/TikTok). `AppInstallBoot.tsx` (layout): registra el SW y muestra
  «Descarga la app» cada vez que se entra desde el navegador (nunca dentro de la app instalada, ni en /app, legales,
  admin, login). Handles `app` y `descargar`
  reservados. Push sin hacer: falta tabla de suscripciones + claves VAPID.

## Análisis de retención y monetización (2026-12-05, datos de producción)
- ~10k cuentas; las altas bajan (2.300/día en el pico → ~400 el 4/12), pero ~950 personas vuelven cada día (núcleo
  estable). Vuelve algún día después del día siguiente: 20,5% (camadas 28/11–2/12). D1 20–27%, D3 10–14%, D7 3–6%.
- Lo que retiene es lo SOCIAL del primer día: 59% no hace ninguna acción social y vuelve 7%; con 5 acciones (publicar,
  dar like, favorito, recibir favorito, recibir like) vuelve 76%. Responder/escribir en muros ajenos/repostear → ~70%.
  Sin verificar vuelve 5% (vs 36%): la verificación bloquea like/favoritos/escribir. Celular retiene 18,6% vs compu
  33,9%, y el 85% entra por celular.
- Uso (activos 3 días): editor 98%, muros ajenos 73%, Feed 59%, búsqueda 51%, likes 34% (~20 c/u), postean 33%.
- Pagos: 8 activos (7 Pro, 1 Fundador), ~US$32/mes, 1 cancelación; /pro 587 visitas en 7 días → 1,4%. Pagan los MÁS
  sociales (12x posts, 28x respuestas, 20x likes, 11x favoritos recibidos, 15x visitas): pagan por destacarse (caja del
  post, mascotas en posts, reproductor). 108 gratis usaron salas de prueba, 12 las agotaron.
- Plan propuesto (sin aprobar todavía): 1) que todo nuevo reciba likes/favoritos el 1.er día (su card y 1.er post se
  muestran sí o sí en Nuevas/descubrimiento + aviso visible); 2) like y favoritos sin verificar (escribir sigue con
  verificación); 3) celular: al volver abrir en Feed, cerrar el registro con "agrega 3 favoritos / da 3 likes"; 4) mail
  diario de resumen (likes/favoritos/respuestas); 5) medir: track de paywall visto/clic. Después: PWA instalable con
  notificaciones push (iOS 16.4+ si la agregan a inicio; Android + Play Store vía TWA, US$25), entrada por invitación o
  pago único "Pro de por vida", evento "invita a 3 → Pro". Para Play Store: Google exige su facturación para lo digital
  y reportar contenido (falta reportar mensajes en salas).
- `track()` en la base solo acepta una lista fija de nombres: un evento nuevo hay que agregarlo a `public.track` o se
  descarta sin aviso (arreglado el 2026-12-10 para pagos y salas: migración `20261210040000_track_paywall_events.sql`).

## Consumo de Supabase (2026-12-11, rama `claude/adoring-mccarthy-cui9oo`)
- Plan Pro: 250 GB de egress con caché (US$0,03/GB de más) y 20 GB de logs (US$0,50/GB de más). El usuario apagó el
  Spend cap (con el tope prendido Supabase restringe el proyecto). Medido el 11/12: ~93 GB/día de Storage (60 GB fotos
  originales, sobre todo la fotito de autor del Feed/muros; 29 GB la landing: `tutorial.mp4` 18 GB) y ~4 M pedidos/día.
- Arreglos: `avatarSrc()` (`thumbImages.ts`, copia s240 para fotitos; CSS de fondo sigue con la original),
  `wallAuthors` con caché de 3 min en el navegador, `tutorial.mp4` con `preload="none"`, sondeos más espaciados
  (Avisos 5 min, moderación 10 min, salas en vivo 90 s, Note it 3 min, presencia 4 min), `track()` en lote
  (`track_batch`, migración `20261211120000_track_batch.sql`, aplicada).
- Backfill de copias faltantes (~18.800 originales): edge function TEMPORAL `thumbs-put` (clave de un solo uso en
  `_thumbs_put_token`, lista en `_thumbs_todo`); al terminar se reemplaza por un stub 410 y se borran esas dos tablas.
- Visto de paso: ~100–200 timeouts de la base (544) cada 15 min, de antes de estos cambios. Sin investigar.

## Incidente de Disk IO (2026-12-12/13) y arreglos aplicados
- La base se ahogó (Disk IO agotado, caídas 01:03 y 01:43 UTC del 13/12, 521 de Cloudflare). Causa principal:
  `moderation_take` recorría toda `storage.objects` (231 mil archivos, ~240 MB) en cada corrida; además
  `feed_post_stats_refresh` (~70 s) y `admin-cache` (70–106 s).
- `20261213010000_feed_stats_incremental.sql`: `feed-post-stats` cada 10 min; `admin-cache-*` **pausados** (para
  volver: `cron.alter_job(jobid, active := true)`); vistas por post en `feed_post_imp` (las suma `feed_mark_views`).
- `20261213020000_db_relief.sql`: `moderate-images` cada 2 min, `author-reach` cada 30 min, `explore_list()` guardado
  10 min en `explore_list_cache` (falla conocida: si el recálculo se pasa de tiempo devuelve error, no la copia vieja).
- `20261213030000_moderation_queue.sql`: trigger `moderation_enqueue` en `storage.objects` encola cada imagen original
  al subirla (no miniaturas ni explore-thumb); `moderation_take` lee solo la cola (índice `image_moderation_queue`):
  de ~4 s y 232 MB a ~30 ms y ~150 kB por corrida. Si Supabase quitara ese trigger, las imágenes nuevas dejarían de
  moderarse: revisar que exista. Las 10.483 'pending' con 4 intentos agotados se reencolaron el 2026-12-14.
- Las imágenes son públicas apenas se suben; la moderación las oculta después (hasta 2 min).

## Caída de la base (2026-12-14, 02:01–03:09 UTC)
- Postgres se colgó en el pico (522 de Cloudflare en el login, Auth 100% 5xx); volvió con Restart. No fue ataque ni
  pico de tráfico (ayer hubo más). Causa: `feed_post_stats_refresh` con plan cuadrático (estimaba ~13 posts de 72 h en
  vez de ~3.800): 70 s vacía, 100–200 s en el pico, creciendo cada día.
- `20261214030000_feed_post_stats_temp_ids.sql` (aplicada): ids en tabla temporal + `ANALYZE` → 190 ms.
- Ojo con CTEs filtrados por funciones (`is_banned`, `is_verified`…) que se cruzan varias veces: la estimación se hunde
  y Postgres elige Nested Loop. Si son miles de filas, tabla temporal + `analyze`.
- Mismo día (`docs/optimizacion-2026-12-14/`): `20261214040000_feed_discover_views_prefetch.sql` (aplicada; vistas de
  la persona leídas una vez: v6 393→~120 ms, reposts 237→~135 ms), índice `reposts_created_at_idx`, ANALYZE + VACUUM.
  Copias s240 faltantes (~143 mil 400 por día): `/api/media/thumbs` hace s240 primero y sigue si una copia falla;
  `thumbMissing.ts` recuerda 1 día en el navegador las copias que no están y el dueño las vuelve a pedir.
- Sin tocar (necesitan OK): sacar tablas de la publicación de Realtime; limpieza de índices (esperar stats de varios días).

## Arreglos del 2026-12-14 (tarde, con OK del usuario)
- Cards duplicadas (37 salas, `20261214110000_card_dup_repair.sql`): queda una card por sala; respaldo en
  `_card_dup_backup_20261214` y `_card_dup_ops_backup_20261214` (borrables cuando nadie reclame).
- Nombres reales: `profiles.display_name` = el @ para todas (3.904 filas; respaldo privado en
  `_display_name_backup_20261214`, borrable). Nada de la UI lo muestra; las cuentas nuevas no guardan el nombre de Google.
- Limpieza por persona (`cleanupPlan.ts`): ya no borra miniaturas ni `explore-thumb.jpg` (solo las miniaturas de un
  original que se borra). `storage_gc_candidates` (cron diario) solo borra miniaturas huérfanas, 8.000 archivos por
  corrida con cursor (`storage_gc_cursor`).
- Moderación: un 429 de OpenAI devuelve el intento (`moderation_release`); las 10.483 trabadas volvieron a la cola como
  backfill (se borran si son prohibidas, sin avisos ni baneos).
- Explorar: 1.833 `explore_cards.thumb` rotas quedaron en null (vuelven cuando la persona guarda).

## 2026-12-16 (Creem en vivo)
- `/admin` › **Pagos** (`AdminPayments.tsx`, `admin_payments()`, migración `20261216170000_admin_payments.sql`): embudo por
  día en personas (paywall → /pro → checkout → pagó en Creem), cobrado, cancelaciones y la lista de quienes tienen
  Premium o Pro ahora con @ y correo.
- Note it volvió (`20261216160000_note_it_handle_fix.sql`): `note_it_list` usaba `_chat_handle`, borrada con las salas;
  ahora `_user_handle`. Antes de borrar funciones, buscar quién las usa en `pg_proc.prosrc`.
- `loadMyPro()` relee al cambiar de sesión (una cuenta nueva sin recargar quedaba sin paywalls). Cuentas nuevas sin
  Premium: una vez «¿Todavía no tienes Premium?» y después el paywall Premium en vez del anuncio Pro.

## Pocket OS 2 (2026-12-17; en `main` desde el 2026-12-21)
- Diseño: `docs/pocket-os-2/`. 6 temas del dorso: Dock (el pocket de antes, gratis entero desde el 2026-12-22: estilos
  rápidos `t` e íconos `ic`/`ip` incluidos; `POCKET_PREMIUM_KEYS` = `l`, `os`) + Mosaico, Kawaii, Grilla, Fotoblog, Aero (Premium: `pocket.l` y `pocket.os[tema]`, en
  `POCKET_PREMIUM_KEYS`). Lógica en `src/lib/pocketOs.ts`; Inicios y marcos en `PocketThemes.tsx`; CSS `pocket-os.css`.
  Una visita ve el tema solo si la dueña tiene Premium según la base (`layoutOf`). Nunca se imprime el nombre del tema.
- **Note it ya no flota en la sala**: vive en el dorso (`PocketNotes.tsx`), mismo interruptor y mismas tablas;
  Personalizar › Widgets lo prende. Fragmentos pasó a «Todas las apps».
- **MyBoard** (`src/lib/myBoard.ts`, `MyBoard.tsx`): boards de imágenes; crea y sube solo Pro (chequeo en el cliente),
  todos ven y se suscriben (con sesión y verificación). SIN migración: una fila `canvases` con `type = 'myboard'` por
  persona (la limpieza de archivos la respeta porque recorre todas las filas). Sin conteo de suscriptores.
  Límites (2026-12-18): 3 boards por Pro, 15 imágenes cada uno (`MAX_BOARDS` / `MAX_IMAGES`); la grilla del board
  abierto se ajusta a la cantidad para que entren todas (`boardGrid`).
- **Orden del inicio (gratis)**: cada tema tiene lugares fijos de grande a chico; `card.pocket.ord` (uno para todos los
  temas, `orderFor` en `pocketOs.ts`; el Muro primero por defecto) dice qué widget va en cada uno. Lo de adentro es
  `WidgetBody` (`PocketThemes.tsx`), igual en todos los temas, y se adapta al tamaño del lugar. App nueva como widget =
  sumarla a `WIDGETS` + `WidgetBody`. Personalizar › «Ordenar el inicio»: tocar dos widgets (o arrastrar en la compu).
- **Gratis prueba los temas**: elegir Mosaico/Kawaii/… muestra la barra de prueba; «Aplicar» abre el paywall. Volver a
  Dock o cambiar algo gratis (fondo, orden) mientras prueba guarda solo lo gratis (`saveFree`).
- **Dorso y paneles**: si el dorso está abierto y se abre Feed, Explorar, Pro, Widgets, Avisos, etc., el dorso se cierra
  (efecto `anyPanelOpen` en CanvasBoard).
- **Imágenes de boards en posts** (Fragmentos › pestaña «Boards»: los míos y los que sigo): el post guarda solo la
  referencia `bd:<board>-<img>` en `comments.attach` (como los recursos de Fragmentos; nada se sube de nuevo). Migración
  `20261217120000_board_attach.sql` (`board_src_ok`, `attach_ok`, `post_wall_v2`), aplicada el 2026-12-21.
  Si la dueña borra la imagen, el post muestra «Imagen borrada».
- **Contraste**: un color de letra, un fondo propio o un acento negro/blanco que no se lee pasa a negro o blanco
  (`readableOn`): tinta del Dock contra su fondo real (PocketOS), tiles de vidrio e íconos BlackBerry (`cVars`), acentos
  usados como texto en Mosaico/Kawaii/Grilla y `--pk-accent` dentro de las apps.
- **Widgets en la sala v2 (2026-12-21, solo compu; la v1 de tiles Lumia y MP3 suelto se descartó por pedido del usuario)**:
  cada widget es la app REAL. Muro, MyBoard y Amigos = las apps del dorso (`PocketSolo` en `PocketOS.tsx`, mismo look con
  `useOsLook`) dentro del marco del tema de Pocket OS de la dueña (`FRAMES[...]` con `solo`; Dock = barra de la app sobre
  su fondo). Note it = la misma pila y ventana (`NotePile`, `PocketNotesWindow`). Reproductor = el `RetroPlayer` de
  siempre (`proPlayer`; las manijas cambian `scale`, 0,6–1,8); NO hay widget MP3 aparte. Datos en `card.roomApps`
  (`{id, x, y, w, h, pin?, board?, tone?, back?}`, medidas libres con mínimo/máximo por app en `LIMITS`, `src/lib/roomApps.ts`;
  sin migración); se dibujan solo si la dueña es Pro según la base (`roomPro`); poner/mover sin Pro abre el SaleWindow
  `roomWidgets`. Capa: `src/components/roomapps/RoomApps.tsx` (`RoomAppsLayer`, `Shell`): visita = usa la app ahí mismo;
  dueña en el editor = tocar selecciona (8 manijas, medida en vivo, Shift sin deformar, flechas mueven) y abre el menú
  Mac OS X (Abrir, qué board, color/fondo de Note it, modelo del reproductor, Fijar, Al frente, Tamaño original, Quitar).
  El muro de la sala se lee una vez sin canal de Realtime (`useWall(owner, open, live=false)`).
- **Widgets en la sala v3 (2026-12-21)**: arrastrar y agrandar solo cambian `transform` en el DOM (sin re-render ni
  escritura hasta soltar; `Shell` en `RoomApps.tsx`). Un clic selecciona; el engranaje abre el menú. Capa = la de la card
  (`z0` = z de la card + 1): una imagen traída al frente queda encima, y la de una visita no tapa clics (sin link =
  `pointer-events: none`). Ocultos en pantallas táctiles (CSS). Cabeceras compactas con `solo` en cada marco; adentro se
  adapta con container queries. MyBoard en la sala = `BoardGallery.tsx` (pestañas «Mis Boards» / «Suscriptos», fila de
  boards, grilla s240, visor a960; reemplazada en v4). La fila MyBoard se lee con `loadMyBoardCached` (3 min, compartida).
  El dorso sigue a la card si la sala se mueve (WallPanel: rAF ~0,9 s tras cambiar `right`, y en scroll/transitionend).
- **Widgets en la sala v4 (2026-12-21)**:
  - **MyBoard = álbumes**: el widget de la sala es la app MyBoard del dorso (`MyBoardApp` con `solo`): pestañas «Mis
    Boards» / «Suscriptos» (los que sigue la dueña) para todos, portadas → galería, «Suscribirme» en cada portada y en el
    board. Álbum automático **«Reposts»** (gratis y Pro, primero en Mis Boards): `loadRepostsCached` (`reposts_of`, 60,
    3 min) en `myBoard.ts`, id `_reposts` (nunca se guarda ni se suscribe). El menú del widget: «Todos los álbumes» o un board fijo.
  - **La app Fragmentos del dorso se quitó** (sus reposts = álbum Reposts); `?muro=recursos` y «Ver sus boards» abren
    MyBoard. El id `frags` queda en el tipo para datos viejos. **El selector de imágenes del post = solo MyBoard**
    (pedido del usuario): «Mis Boards» (Reposts primero + mis boards) / «Suscriptos». Una imagen de Reposts se adjunta
    con su clave de recurso (`st:`/`im:` de su dueño, `BoardImg.ref`); la de un board, `bd:<board>-<img>`.
    Álbumes en grilla chica (3 columnas en el dorso, ~86 px en el widget).
  - **Achicar como la card**: mínimos mucho más chicos (`LIMITS`); por debajo de `BASE` la app se dibuja a ese tamaño
    y se achica entera con zoom parejo (`insideOf`, `.rw__zoom`). Reproductor hasta `scale` 0,25. Banco: `?tiny=1`.
  - Editar › Sala: el botón que abría Widgets se llamaba «Mascotas»; ahora «Widgets».
  - **Capas**: cada widget (y el reproductor) es una fila de Capas con su `zIndex`/`layer` (en `roomApps[]` y en
    `proPlayer`), pintado en `zIndex + layer × 100` como las imágenes (`widgetLayers` en `roomApps.ts`; sin datos = justo
    encima de la card, como antes). Ids `rw:<app>`; `applyLayerPatches` manda los de widgets a la card en el mismo paso
    de historia. «Traer al frente» del menú usa el mismo cálculo.
  - **Clic = seleccionar, segundo clic o doble clic = usar** (sin tapa ni manijas, contorno verde, «Usando · clic afuera
    para terminar»); mientras se usa, las imágenes dejan pasar los clics (`widgetUsing`) y siguen dibujadas encima.
  - **Reproductor = el MP3 del dorso** (`PocketMp3Solo`: iPod, WMP, BlackBerry, Minimal, mismo motor de audio), pantalla
    380×600 a `scale` (0,8 sin dato); el menú «Modelo» = los 4 del dorso. Ya no se usa `RetroPlayer` en la sala.
  - Banco: `/dev/room-apps?deco=1&layers=1` = imágenes decorativas + el panel Capas real.
- **Celular sin widgets de sala (2026-12-21, pedido del usuario)**: ni botón/menú de Widgets, ni reproductor flotante, ni
  mascotas de sala, ni Note it en la sala (editor y perfil público). En el celular los widgets son las apps del dorso:
  «Widgets» del Estudio abre Personalizar › Widgets (`pocketSettingsAtWidgets`). La compu sigue igual.
- **Contraste del dorso (2026-12-21)**: el claro/oscuro de las cajas (`look.theme` → `--pk-panel`) sigue a la letra final
  (`useOsLook`): letra clara = cajas oscuras. En los temas, Personalizar y el MP3 eligen la letra contra lo que hay detrás
  (negro, o la card con «Tu foto»); antes Aero/Mosaico en modo claro daban letra negra sobre negro. Banco: `/dev/pocket-real`
  (`?l=aero&dark=0&c=%23000000`, `?l=dock&th=light&bg=%23000000`, `?news=desk|phone`).
- **Aviso «Lo nuevo en myLand» (2026-12-21)**: `UpdateNews.tsx`, una vez por navegador (`mnemo_news_2026_12_21_pocket2`),
  a toda cuenta que entra a su sala (pedido del usuario); en esa entrada no sale el anuncio Pro ni la invitación a Discord
  (queda para otra visita). 4 puntos (temas, MyBoard/Reposts, stickers desde MyBoard, widgets en la sala o «en el
  celular, todo en el dorso»); «Ver mi dorso» abre Personalizar.
  **Paywall después de curiosear**: ~2,5 min en la página (una vez por navegador, `mnemo_paywall_2026_12_21_pocket2`; espera
  si hay otra ventana o panel abierto, `paywallBusyRef`): sin Premium → `openPaywall("pocket")`; Premium sin Pro → `roomWidgets`
  (compu) / `myboard` (celular); Pro no ve nada.
- **Stickers e imágenes desde MyBoard (2026-12-21)**: Tarjeta › Stickers (compu: «Desde MyBoard»; celular: «MyBoard» en el
  Estudio) y Agregar › «Desde MyBoard» / «Imagen desde MyBoard» (sala) abren la hoja de MyBoard (`BoardPickSheet` en
  `Fragments.tsx`: Reposts + mis boards / Suscriptos). `src/lib/boardPick.ts`: lo de MI carpeta del bucket se usa tal cual
  (sin archivo nuevo); lo de otra persona se COPIA a mi carpeta con `uploadToStorage` (si su dueña lo borra, no se rompe;
  pasa por MB/100 archivos y la moderación). Mismos límites de siempre (`myLimits()`, paywall, `premiumBlock`).
- **Menú de Widgets = galería con vistas previas reales** (`WidgetsPanel.tsx`, CSS `wg-*` en `room-apps.css`): 2 columnas,
  cada tarjeta dibuja el componente real achicado (`Fit`) con «+» para agregar y arrastre a la sala (copia quieta del
  preview). Muro, MyBoard, Amigos, Reproductor, Note it (al ponerla en la sala se prende), Mascotas. Banco de prueba:
  `/dev/room-apps?l=mosaico|kawaii|grilla|fotoblog|aero|dock&visit=1` (404 en producción; lee datos públicos de @nico si
  el servidor tiene las variables de Supabase; no escribe nada).
- Consumo: favoritos (`useFavorite`) y Note it del dorso con caché de 3 min en el navegador; la imagen del board en el
  Inicio es la copia a400.

## Pocket libre (2026-12-24)
- Reemplaza a «Ordenar el inicio». Lápiz del dorso (o mantener apretado) = editar el Inicio en su lugar: widgets movibles
  y con tamaño libre en los 6 temas (grilla 12×16, se empujan sin encimarse; el mínimo = ícono de la app), notitas propias
  y stickers (subir, MyBoard, de la casa) con mover / tamaño / giro (dos dedos). Barra: Widgets, Notita, Stickers, Estilo
  (= Personalizar), Deshacer. Guarda solo.
- Datos sin migración, gratis: `card.pocket.lay` (una disposición para todos los temas) y `card.pocket.deco` (máx. 20).
  Sin `lay` se dibuja el tema como siempre: nada cambia hasta que la dueña mueve algo. **Stickers del pocket = Premium**
  (toda cuenta sin Premium, `pocketGate` › `pocketStickers`; tope `myLimits().stickers`). Notitas y todo el tema Dock, gratis.
- Lógica pura `src/lib/pocketFree.ts` (tests); `PocketFree.tsx` (`Stage`: dibuja y arrastra), `PocketFreeBar.tsx` (barra).
  Cada tema da su `area` y su `tile`. App nueva: sumarla también a `NEW_SIZE`. Banco: `/dev/pocket-real?s=home&l=…`.
- **Inicio sin barras (propuesta, 2026-12-24)**: en los 6 temas se fueron encabezado y barras; un botón despliega las apps a
  la manera de cada tema (`PocketDock.tsx`, CSS `.pd--<tema>`; arriba en Kawaii/Grilla/Fotoblog, abajo en los demás) y
  otro vuelve a la card. El Inicio siempre se dibuja con el `Stage` (sin `lay`, desde `seedLay`) y scrollea: `ROWS` = lo que
  entra, `MAX_ROWS` = 24, notitas hasta `DECO_Y`. El código viejo de cada tema (ramas `!d.free`) quedó sin uso: borrarlo al aprobar.
- **Personalizar nuevo (2026-12-24, opción «Lista» elegida por el usuario)**: lista de secciones iguales en todos los temas (Tema,
  Fondo, Colores, Íconos, Letra y detalles, Privacidad), cada una con lo que tiene puesto; al entrar, arriba se ve lo que cambia
  (en Íconos, los íconos reales). Marco: `PocketLookShell.tsx`; contenido: `PocketSettings.tsx`. Las opciones se muestran dibujadas.
- **Apps que ven las visitas**: ya no hay lista aparte. En Editar › Widgets, quitar un widget lo suma a `pocket.hide` (la visita no
  lo ve; el Muro nunca se esconde) y ponerlo lo saca; la dueña lo sigue teniendo en el menú, apagado. Lo oculto de antes sigue oculto y
  «Volver al orden original» no lo muestra. Se quitaron de la UI: «Barra de abajo» (`nav`, lo trae el estilo rápido), «Mostrar mis
  Fragmentos» (sale solo si alguien lo tenía apagado) y el interruptor de Note it (se prende al poner su widget).
- Estudio del celular › Widgets abre el dorso en Editar › Widgets (`pocketStart.ts`). Banco: `/dev/pocket-real?s=home&free=1`.
- **Widgets sin nombre (2026-12-24)**: en ningún tema llevan título. MP3 = mini reproductor que funciona (`MiniPlayer.tsx`,
  `pocket-mini.css`): los 4 modelos, dos diseños según la forma (cuadrado / alargado, `isLong`), se escala entero. Note it = la pila suelta.
  Los dos sin marco (`bareTile`). Un widget vacío dice qué es.
- **Título mini y Note it suelto (2026-12-24, corrige lo anterior)**: Muro, MyBoard, Amigos e Intereses llevan su nombre en una línea de 13 px
  (`bareTile` / `.pf-name`); MP3 y Note it no. Note it salió de la grilla: es un `deco` de tipo `"p"` (uno, id `noteit`, no cuenta para el máximo
  de 20) que se mueve, agranda, gira y se encima como un sticker. Sin guardar, sale donde el tema le da lugar (`pileFromCell`).
- **Dorso cerrado a las visitas** (`commentsBox.hidden`, 73 cuentas): el dueño siempre tiene el botón en el editor y adentro ve
  «Tus visitas no pueden entrar aquí · Activar» (antes no podía volver a entrar para prenderlo: caso @joha).
- **Dorso y paneles**: girar la card cierra los paneles y el escritor; abrir cualquier panel (aunque haya otro) la da vuelta; en la compu
  el dorso deja libre el Dock. Banco: `/dev/pocket-real?s=home&skin=wmp&lay={"mp3":[0,0,12,3]}` · `&closed=1`.
- «+» de las visitas (`onLeave`): solo se ve en el banco (`&visit=1&demo=1`); falta la base, el interruptor y moderarlo.
- Falta (acordado): tema Escritorio con íconos coloreables y estéticas de un toque.

## Navidad: Premium a 2,99 y regalar Premium (2026-12-24)
- **Promo hasta el 8/1/2027** (era hasta el 31/12; el usuario la extendió una semana el 1/1; `XMAS_USD`, `XMAS_END` y `PROMO_DAY`, la fecha que dicen los paywalls, en `creemCore.ts`): Premium se muestra a 2,99 con el 4,99 tachado (`premiumUsd()` /
  `premiumWasUsd()` en `payProvider.ts`) en paywalls, `/pro` y la landing; después vuelve solo a 4,99. En Creem son los productos de siempre y se
  cambian A MANO: MyLand Premium (pago único) y el Trial period de Premium + Pro. El checkout nunca abre el bundle si cobra más de lo que se
  muestra (`premiumCentsOk`: 499 o 299); si no coincide, vende Premium solo. La base da Premium desde 2,99 (`_creem_initial_ok`).
- **Regalar Premium** = el mismo producto Premium con `metadata.kind = "gift"`: a un @ (lo ve al entrar) o por link (`/regalo/pm…`), de por vida.
  Pantallas en `src/components/sales/PremiumGift.tsx`; lógica en `src/lib/premiumGift.ts` (interruptor `GIFT_READY`); pago en `/api/creem/gift`;
  tabla `premium_gifts`. En la sala propia, durante la promo, su anuncio (descuento para quien no es Premium, regalar para quien ya lo es) sale CADA vez que entra (pedido del usuario) y reemplaza a los demás; la sección de `/pro` queda.
  Banco: `/dev/ventas?xmas=ad|form|paid|got|done&phone=1` y `?page=pro&gift=1`.
- Migración `20261224150000_premium_gifts.sql` y `creem-webhook` nuevos: aplicados el 2026-12-24. `creem_apply` no se tocó: los regalos van a `creem_gift_apply`.
- **Al terminar (9/1/2027, 08:00 UTC)**: la app vuelve sola a 4,99; el usuario vuelve a poner 4,99 en Creem en los dos productos (Premium y el Trial period de Premium + Pro). Siguen en 2,99 desde el 24/12.
- Medido: de quienes abren el pago de Premium, paga el 5% a 4,99 (17 al 24/12, 11 de 206) y el 23% a 2,99 (24/12 al 1/1, 38 de 168). Parte puede ser Navidad: repetir la cuenta al terminar.
- Los regalos viejos (`gift_codes`, `GiftDialog`) son solo de Paddle y siguen apagados con Creem.

## Intereses (2026-12-22, ex «Vitrina»; en inglés «Interests»)
- App del dorso + widget del Inicio + widget de la sala (compu): juegos, pelis, series, anime y libros favoritos, hasta 6 por
  categoría; el primero de cada una = «Favoritos». Id interno `shelf` (`card.shelf`, sin migración: se guarda con la card).
  `src/lib/shelf.ts` (datos y reglas, `IMG_HOSTS`), `src/lib/shelfSearch.ts` (búsqueda desde el navegador: Open Library,
  AniList, TVmaze, TMDB si `NEXT_PUBLIC_TMDB_KEY` o iTunes, RAWG si `NEXT_PUBLIC_RAWG_KEY` o Wikipedia), `Shelf.tsx`,
  `shelf.css` (clases `itr-`: con `sh-` pisaba los paywalls de `sales.css`; hereda letra/tinta/acento del tema; nada torcido ni cartoon: el usuario lo pidió así). Gratis para todos.
  Portadas desde CDNs públicos (no Supabase ni Vercel). Una visita ve la app solo si tiene algo. Banco: `/dev/vitrina`.

## Prueba A/B «primero el Feed» (2026-12-23, en `main`)
- `src/lib/feedFirst.ts`: mitad de las cuentas nuevas (último dígito del id par, creadas desde `FEED_FIRST_FROM`; `null` = apagada)
  pasan al Feed al terminar la card (`FirstPostSheet toFeed` → `goFeedFirst`) y ven los planes al salir del Feed. En el
  celular, con foto + nombre + estilo sale `FeedPill` («Tu card ya está online · Ver el Feed») en vez del paso de redes.
  En ese grupo el paywall por tiempo no sale sobre el Feed. El resto: flujo de siempre (planes → «Ahora saluda» → editor).
- Activa para cuentas creadas desde el 2026-12-23 03:30 UTC (`FEED_FIRST_FROM`). Medición (solo lectura): `docs/experimentos/primero-el-feed.sql`.
- Ojo: `publish` (`auto: true`) es el primer guardado automático, no «terminó la card».

## Arreglos de los reportes (2026-12-23, rama `claude/fervent-mendel-3sg6re`)
- **Sala desordenada**: al abrir el editor, cada elemento se metía por separado en la pantalla actual y se guardaba así.
  Se quitó: la card se recentra y `shiftRoom` mueve todo junto. Nunca recortar posiciones al cargar.
- **Sesión que se cierra**: `middleware.ts` cubre también `/`, `/login`, `/crear`, `/reset-password` (una página no puede
  guardar la cookie renovada); `authFetch.ts` (navegador): un 429 al renovar no borra la sesión y un celular con la hora
  adelantada no renueva en cada llamada. «Salir» cierra solo ese dispositivo.
- **Muro con textos animados** (cierres en iPhone): `PostText` anima solo lo que está en pantalla y, en el celular, los
  textos largos por palabras (`postFxPieces.ts`).
- Vos › Cuenta: «Cambiar mi @» (`handleChange.ts`) y «Cambiar mi correo» (`emailChange.ts`; aparece solo si la base tiene
  `my_email_change`). Registro: un correo con error de tipeo se frena (`emailTypo.ts`; `.con` nunca pasa).
- **Cambiar el correo: activo (2026-12-24, OK del usuario)**: `20261223120000_email_change.sql` (tabla `email_changes`)
  y edge function `change-email`. Para apagarlo: borrar `my_email_change()` (la opción desaparece sola).
- **SIN APLICAR**: `20261223130000_sticker_list_fast.sql` (Explorar › Stickers: 4,3 s → ~0,2 s).
- **Explorar › Stickers apagado (2026-12-24, pedido del usuario)**: `STICKERS_ON = false` en `src/lib/stickerWall.ts`
  (sin pestaña; `/api/stickers` no consulta la base). Los stickers de las cards siguen igual. Para volver: aplicar antes
  la migración `sticker_list_fast` (la consulta vieja da error 500).

## Widgets que se desordenaban y egress (2026-12-24)
- **Widgets**: al recentrar la card para otra pantalla, `shiftRoom` movía imágenes y textos pero no `roomApps` ni
  `proPlayer` (viven dentro de la card). Ahora van juntos (`shiftWidgets` en `roomApps.ts`). Ese movimiento usa
  `enqueueOp(..., { system: true })`: sin paywall, porque al cargar el plan todavía no se leyó.
- **Egress medido** (~6,6 GB/día de Storage): música 2,1, imágenes originales 2,5 (1,1 son GIF), copias 0,9, landing 0,7,
  Explorar 0,6. Música de la sala con `preload="none"` (baja al empezar a sonar). Perfil público en compu: fotos,
  stickers e imágenes chicas usan la copia guardada (`deskPictures`, solo si existe; fondos siempre original).
- Pendiente (necesita OK): ~1.300 fotos de perfil sin copia s240 (casi todas del 7 al 13/12) → el Feed manda la original.

## Auditoría y arreglos de seguridad (2026-12-25, rama `claude/wonderful-cannon-upndpe`)
- **Aplicada**: `20261225120000_internal_functions_private.sql`. `_creem_grant_premium` y otras 3 internas se podían llamar con la
  clave pública (Premium gratis). Una función interna nueva (`_algo`) nace pública en Supabase: siempre `revoke execute ... from
  public, anon, authenticated`.
- **Cancelar y reembolsar (2026-12-26, decisión del usuario)**: reembolso = Premium y Pro se van en el momento. Cancelar dentro de los 30 días
  incluidos = Pro se corta en el momento y Premium queda (no se devuelve nada a quien ya canceló). Quien pagó un mes aparte lo conserva hasta
  la fecha paga: `20261225130000_cancel_paid_month.sql` (**SIN APLICAR**; primeras renovaciones: 14/1/2027).
- **SIN APLICAR**: `20261225140000_abuse_guards.sql`, DESPUÉS de publicar el código: visitas (una cuenta suma 1 cada 30 min por perfil; sin
  cuenta, 60 por minuto y 300 por hora; Explorar ordena por cuentas distintas), @, boards solo Pro, bucket sin HEIC/SVG. Pruebas en
  Postgres local: `supabase/tests/creem_live/run.sh` y `supabase/tests/abuse_guards/run.sh`.
- Fotos HEIC / SVG / BMP: se convierten al subir (`convertToWeb`) o se rechazan con aviso; antes entraban sin pasar por moderación.
- Next 16.5.3 y sharp 0.35.6 (fallas de seguridad). El aviso «Unknown at rule: @tailwind» del build es viejo: no se usa Tailwind.
- Captcha (Turnstile): programado, pero en producción falta `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, así que está apagado.

## Feed y Muro en piezas (2026-12-26; en `main` desde el 2026-12-27)
- Mismo algoritmo y mismos datos; cambia el formato: grilla despareja de posts («bento», plano y negro). Sin migraciones.
- **Fondo negro por defecto** adentro del Feed y del post abierto (`.pstf-black`, también en tema claro); el Muro conserva el color del dorso. Desde el 2026-12-28 cada uno lo cambia con 3 botoncitos (ver «Feed según tus gustos»).
- `src/lib/postGrid.ts` (pura, tests): bandas de columnas desparejas, con pares lado a lado; una página nueva
  no mueve lo ya visto. Tamaños (2026-12-27, pedido del usuario; `postRank`): un post nuevo entra mediano 12 h (`NEW_HOURS`, lugares anchos), crece con
  interacciones (`HOT_AT`; las respuestas pesan 3) y sin ellas se achica; los de @nico, grandes sus primeros 3 días. El grande lleva un cartel con sus respuestas. La letra se agranda hasta llenar la pieza. Imágenes con su forma, con mínimo y máximo (nada se rompe con una de 6000 × 20).
- **Algoritmo del Feed (2026-12-27, pedido del usuario: «inteligente», mejorando el que ya funcionaba; sin migración)**: la base elige qué ve cada uno (`my_feed_v8`, `feed_discover_v6b`) y su orden es el
  punto de partida (`baseOrder`: favoritos y comunidad por turnos); `src/lib/feedMix.ts` (pura, tests) lo mueve con lo que pasa en ese momento. «Pulso» = las respuestas de las últimas 6 h, leídas una vez por
  página (~2 ms), y los corazones recientes de esos posts, que pesan un tercio que la respuesta de alguien nuevo; todo se apaga a la mitad cada 2 h. También suben lo nuevo, lo que nadie respondió y, un poco,
  los posts de quien les responde a otros. Nadie dos veces en 4 lugares, algo de azar: cada recarga, otro orden. El orden se decide al cargar (`order`, `live`): un corazón después no mueve nada. Los
  publicados hace menos de 15 min se leen aparte (la base tarda hasta 10 min en contarlos). Una charla con 3+ personas en los últimos 45 min va grande. **Sin carteles** de «Comentando ahora» (el usuario no los quiere).
- **Repetidos** (`feedSeen.ts`, en el navegador, `ml_feed_posts:<id>`: cuándo vi cada post y cuántas veces): vuelve si escribieron después de que lo vi (cada vez hacen falta más respuestas), o a las 2 h si la
  charla sigue viva; nunca en los primeros 5 lugares ni a los pocos minutos. La base también lo sabe (`feed_seen`) pero no deja leerlo.
- **El Feed no se termina**: si la página trae menos de `PAGE_MIN` (18), `olderPosts` (`feedLoad.ts`) suma posts de antes que no vi. La consulta ordena por `parent_id` y `created_at`: sin eso, lee los 32 mil.
- Medido (2026-12-27): ~460 posts por día, 66% sin ninguna respuesta, la primera tarda ~110 min (mediana), 28 personas ven cada post (mediana), ~490 personas abren el Feed por día. Para comparar después.
- **«Leer más»**: solo si de verdad no entra. El texto usa el lugar que le dejó la banda (`fillLines`) o agranda la letra; hasta 12 renglones no se corta. Banco: `/dev/feed?v=art&long=1`.
- `PostTile` (la pieza: letra, colores, animación, marco, blinkies y mascotas con que se publicó; `pieceSkin` = quién pinta qué; pie de una
  línea: quién y los números; repost, hora y menú están en el post abierto), `PostGrid`, `PostOpen` (post abierto: en la compu, la pieza a la
  izquierda y las respuestas a la derecha; en el celular, abajo), respuestas en lista (desde el 2026-12-27), `PieceWriter` (se
  escribe sobre la pieza), `WallPieces` (widget Muro del dorso). CSS `post-tiles.css`, clases `pst-` (`pz-` ya es de
  Personalizar). Premium / Pro sin caja propia = borde de su color; Fundador, dorado.
- `src/lib/postFonts.ts` + `layout.tsx`: las 12 letras de los posts se cargan con next/font (antes no cargaban nunca, por el `@import` perdido).
  Solo posts: las cards siguen igual.
- El Muro (`WallBody`, dorso y widget de la sala) usa lo mismo. Descubrir salió del Feed. Borrar / Reportar desde el Feed ya funcionan (antes no hacían nada).
- **Un aviso abre su post ahí mismo** (`NoticePost.tsx`, `/api/wall?post=<id>`), con la respuesta marcada y lista para contestar. «Te mencionó» (`mention`):
  migración `20261226120000_mentions.sql`, aplicada el 2026-12-26 (tabla `comment_mentions` llenada por trigger, hasta 5 por post).
- **Colores para gratis**: 12 de caja y 8 de texto (`FREE_BGS` / `FREE_COLORS` en `wall.ts`, tonos apagados); el resto sigue Premium.
  Migración `20261226130000_free_post_colors.sql`, aplicada el 2026-12-26 (`FREE_COLORS_ON = true`). Pruebas: `supabase/tests/mentions/run.sh`.
- **Cajas (Pro)**: 8 plantillas nuevas (Cómic, Píxel, Aurora, Cuaderno, Plano, Rayos, Oro, VHS; siempre al final de `BOX_TEMPLATES`), fondos, bordes y efectos
  nuevos en `proCore.ts` / `Look.tsx` / `pro.css`. «Diseñar post»: Colores · Caja · Letra · Animación · Blinkies · Mascota, con la pieza real de vista previa.
- Banco: `/dev/feed` (`?v=muro`, `&w=240`, `?v=post`, `?v=avisos`, `?v=box`, `?v=design&b=Oro`, `&troll=1`, `&t=light`). Pendiente: pensar el algoritmo (pedido del usuario, sin empezar).

### Temas (Pro) y «Publicar» (2026-12-26; en `main` desde el 2026-12-27)
- **Publicar (2026-12-28, `QuickPost.tsx` = la única pantalla; `NewPost` y «Más diseño» se borraron)**: se escribe sobre la pieza real y debajo hay íconos: Imagen · Estilos · Color · Letra ·
  Efecto · Extras (paneles en `PostPanels.tsx`, siempre en grilla que baja, nada se arrastra de costado). Celular = pantalla completa, como X: los íconos van pegados al teclado y su panel ocupa el
  lugar del teclado (`useKeyboard`: `--vvt`, `--vvh`, `--kb`, `--panel`); tocar el texto lo vuelve a abrir. Compu = la barra crece en el lugar (N abre, Ctrl/⌘+Enter publica); el Dock, en una cajita
  (`sheet`). Abrir siempre con `flushSync` dentro del toque o el teclado no sale. «Diseñar post» de Estudio Pro abre lo mismo en Estilos. Estado y reglas en `usePostWriter.ts`.
- **Estilos**: fila a mano (sin estilo, lo guardado, lo último usado y «Más estilos»). Guardados: hasta 3 con Pro (`prefs.saved`, `MAX_SAVED`); 2 sin Pro (`set_post_designs` corta en 2; subirlo pide migración).
  **Todos empezaron de nuevo (pedido del usuario)**: `prefs.presets` / `boxes` y los `designs` viejos siguen en la base pero no se muestran; `prefs.saved` presente (aunque vacío) = ya publicó con el nuevo.
- **Lo Pro se prueba (pedido del usuario)**: sin Pro, un tema, mascota, blinkie o caja se pone y se ve («Así queda tu post… [Quitar] [Usar]»); «Usar» y «Publicar» abren el paywall `themes` y no publican (`offer`).
  Letras, colores y efectos Premium siguen abriendo su paywall al tocarlos. Lo último usado queda en el navegador (`postWorn.ts`): NO en `pro_members.prefs`, que viaja con cada autor (egress).
- **Subir desde ahí (2026-12-27, pedido del usuario)**: Imagen › «Subir una imagen» (`AttachPicker` con `onLocked`, `addToBoard` en `myBoard.ts`): Pro sube, queda en su board (el abierto, o el último que usó con lugar, o uno nuevo «Mis posts»)
  y va al post. Sin Pro abre el paywall `myboard`. Un board lleno nunca descarta una imagen vieja: puede estar en un post. MyBoard abierto en otro lado se entera (`onBoardAdd`) para no pisarla al guardar.
- **«Imagen borrada» en una foto recién subida (arreglado el 2026-12-29)**: la copia a400 tarda ~1,5 s en existir y algunas fotos no la tienen (78 de 646 posts en 7 días). `ThumbFallback` pone la original en `src` ANTES de que llegue el `onError` de React:
  un `onError` que mira `src` cree que falló la original. Contar los fallos (`fell` en `TileMedia`) y dar `key` con la dirección a toda imagen que pueda cambiar.
- **Ancho del post al escribir**: en iPhone el texto se salía y se arrastraba de costado (globo dentro de una caja vieja). Lo de adentro nunca decide el ancho (`.pstw__in`: `width: 100%`, `contain: inline-size`);
  nada de `field-sizing`; la altura la pone `PieceWriter`. Prueba en el banco: `?v=publicar&box=3&fx=1&text=…`.
- **Palabras marcadas** (más grande, color, resaltado; hasta 12 por post, para todos): seleccionar, o Color › «Pintar o agrandar una palabra». `style.m` del post (`postMarks.ts`, `MarkField.tsx` = la caja editable,
  `PostText` las dibuja). **Prendido** (`MARKS_ON = true`): migración `20261227120000_post_marks.sql`, aplicada el 2026-12-27. Pruebas: `supabase/tests/post_marks/run.sh`.
- **Posts con título, prendidos para todos (2026-12-27, pedido del usuario: experimento de un día)**: `TITLES_ON = true` en `wall.ts` (apagarlo = `false` y otra subida). En el muro propio el título es
  obligatorio (80, `TITLE_MAX`) y el texto opcional (600, `LONG_MAX`; la base acepta 90 y 3.000). En el Feed: solo título + imagen + quién + respuestas, corazones y reposts; con imagen y sin caja, el título va encima
  (`coverOver`, `pst--over`). Abierto: título, autor, imagen, texto y la charla. Al publicar se ve al lado cómo queda en el Feed (celular: pestaña «En el Feed»). Los posts de antes no cambian.
  La base rechaza un post sin texto ni imagen: un título solo viaja también como texto (`titledBody`) y al abrirlo no se repite (`storyOf`). El primer post (`FirstPostSheet`) también sale con título.
  Palabras marcadas: no se ofrecen en un post con título. Banco: `/dev/feed?v=titulos&plan=founder` (no escribe en la base: `devBench.ts`).
  **Algoritmo**: cada página lee los posts con título de las últimas 24 h (misma consulta que «lo recién publicado», ~3 ms) y suma hasta 14 que no vi, 2 por persona; desde el 2026-12-28 se ordenan
  igual que los demás. Sin hacer: frenar los que tienen varios reportes (la base no deja leerlos: pide migración).
  **Acordado**: después de un día vuelve el Feed de antes (la lista de `1697bde^`) y los posts con título pasan a su propia pestaña, «Foro», que se abre sola la primera vez.
- **Sin color elegido = caja negra y letra blanca (2026-12-27, pedido del usuario: «muy colorido, duele la cabeza»)**: `resolvePostStyle` ya no toma los colores de la card del autor (`DEFAULT_POST_STYLE`). Vale para
  los posts de antes y las respuestas; lo elegido a mano y los temas quedan igual.
- **Tamaños en el Muro (2026-12-27)**: ahí no cuenta ser nuevo ni ser @nico (salían todos gigantes, uno abajo del otro): todo en grilla, y crece solo el que tiene el doble de movimiento que lo habitual en ese muro
  (`wallRanks` en `postGrid.ts`). Dos columnas desde 230 px. Un post en `feed_pins` ocupa todo el ancho y sale enorme: para dar alcance a uno de @nico alcanza con el boost de siempre. Banco: `/dev/feed?v=muro&mine=1&w=280`.
- **Hace cuánto se publicó (2026-12-27, pedido del usuario)**: al lado del @ en todas las piezas (`PostWhen.tsx`): recién, min, h, d, meses, años. Corre sola con un único reloj para toda la página (nada va a la base);
  más clara los primeros 10 minutos. En una pieza muy angosta baja al renglón de los números, en el lugar del repost (que sigue adentro del post).
- **Respuestas en lista (2026-12-27, pedido del usuario)**: adentro de un post van una abajo de la otra (`PostThread` con `PostView`), nunca en grilla. Vale en el Feed, el Muro y Avisos.
- **Se llaman «Temas» y son de Pro**: 50, sin nombres a la vista. Todos los ven; sin Pro se prueban y «Usar» abre el paywall `themes` (el elegido queda en el borrador
  por si paga). Al publicar se guarda `prefs.look` y la base lo copia en el post (`comments_stamp_pro`) solo a quien es Pro.
- **Temas de tinta (2026-12-27, `artBoxesInk.ts`, 18)**: la dirección de diseño que pidió el usuario. Las imágenes que manda son para inspirarse y transformar, NO para copiarlas.
  Dibujos propios (SVG en celdas, `public/temas/ink/`, 50 KB en total; scripts en `docs/temas-tinta/`), 2 o 3 colores planos, un solo gesto y mucho aire. Se usan de máscara:
  los colores salen de `pal` (`--c0`…), así cada variante no es otra imagen ni un filtro. Una celda mide 1, 2, 3 o 4 px ENTEROS según el ancho (`inkPx` = los mismos cortes que
  `--px` en el CSS): nada se estira ni sale borroso. `room` = márgenes del texto en celdas (arriba, derecha, abajo, izquierda); los adornos nunca van abajo del texto ni de los números.
- Los otros 25 son de imagen (`artBoxes.ts`, `artBoxesMore.ts`, `artBoxesSky.ts`, `artBoxesDark.ts`, `public/temas/*.webp`, ~165 KB en total). Se quitaron 46 que el usuario llamó horribles
  (metal, vaca, bola de espejos…: foto pixelada a la fuerza y estirada). No volver a eso. Nadie los usaba. Si cambia una imagen, cambiarle el nombre (caché de 1 semana).
  Los marcos `fr_*` vienen de imágenes de internet de autor desconocido: si alguien reclama, cambiar esa imagen.
- **Marcos por piezas (2026-12-27)**: los 6 marcos (Huesos, Telaraña, Vampiro, Carmesí, Rubíes, Espejo) nunca se estiran. `at: "marco"` en `artBoxesDark.ts`: `mc_<n>` = esquinas + tramo liso
  (columnas iguales, crece sin que se note) y `mc_<n>_o` = adornos enteros, los que entren (`border-image-repeat: space`). Todo CSS, sin medir nada. La celda (`--fp` en `post-tiles.css` = `MARCO_STEPS` en
  `artBoxes.ts`, un test los compara) y los márgenes del texto van en celdas. Los cortes se hacen con `docs/temas-marcos/cortar.py` desde los `fr_*` (originales: no borrarlos). Un marco nuevo se corta ahí, a mano.
- **Marcos finos (2026-12-28, 7 imágenes que mandó el usuario, `artBoxesMarcos.ts`)**: Volutas, Encaje, Líneas, Campanas, Espinas, Estrellitas y Tribal. Mismo motor, con el dibujo tal cual (`smooth`, sin pixel art). Se cortan con
  `docs/temas-marcos/cortar_finos.py` (originales en `fuentes/`): esquina entera y, en el medio, un tramo liso o una pieza corta en espejo que se repite entera (`tile`). `loose` = solo adornos colgados (Campanas). `mat` = con solo una
  foto, cuánto fondo queda alrededor para que el marco no se pierda. Autores desconocidos: si alguien reclama, sacar esa imagen.
- **Movimiento**: `move: [nombre, segundos, desfase]`. Solo corre con `data-pa` (en pantalla, 4 cajas a la vez, nunca con «reducir movimiento») y solo con translate / rotate / scale / opacity.
- **Rendimiento del Feed (2026-12-27)**: el vidrio borroso de `.ml-dsocial` (`backdrop-filter`) va solo detrás de la barra: sobre toda la ventana se recalculaba en cada cuadro del scroll
  (20 → 60 cuadros por segundo). Nunca un `backdrop-filter` detrás de algo que se mueve. `PostGrid` recuerda cada pieza (`deps(key)`: todo lo que la pieza muestra tiene que estar ahí, o no se
  actualiza), `content-visibility` en `.pstg-band`, textos animados con tope (3 en celular, 6 en compu), filtros por capa. Nada de esto pide más a la base ni a Vercel.
- Que el Feed no se vea todo igual (pedido del usuario): cada tema con su paleta y su forma, nada de sumar flúor. Personajes y adornos originales; lo gore
  va estilizado, sin autolesión ni pastillas (hay menores en la app).
- **Post con título** (prendido, ver arriba): migración `20261226140000_post_titles.sql`, aplicada el 2026-12-26.
  Título de hasta 90, texto de hasta 3.000 para todos, solo en el muro propio. Las listas piden título + 240 letras (`POST_COLS` en `wallPosts.ts`); el texto
  entero se lee una vez, al abrir (`postText.ts`). Pruebas: `supabase/tests/post_titles/run.sh`.
- Banco: `/dev/feed?v=nuevo` (escribir en el Feed), `?v=publicar` (el del Dock: `&plan=free|new|premium|pro|founder`, `&open=styles|color|font|fx|more`, `&art=vampire`, `&box=3`, `&old=1`, `&text=…`), `?v=art` (todos; `&only=moon,cloud:2` = solo esos, tema:tono).

## Bloquear personas (2026-12-27, pedido del usuario; sin migración)
- `src/lib/blocks.ts` (`useBlocks`, `loadBlocks`, `blockUser`, `unblockUser`): la lista (`wall_blocks`, la tabla que ya existía) se lee una vez por visita y esconde a esa persona en el Feed (`loadFeed` + `itemShows`),
  muros, respuestas, Avisos y Explorar. En su propio muro sí se ve (hay que ir a propósito). La base ya impedía que escriba en mi muro, responda mis posts o me mencione. No se le avisa.
- Se bloquea desde ⋯ de un post o respuesta abierta, o ⋯ de su perfil (`BlockDialog.tsx`: opción de borrar lo que escribió en mi muro; aviso con «Deshacer»). Se quita en Vos › Cuenta › Personas bloqueadas (`BlockedList.tsx`).
- No hace (pide migración): que la persona bloqueada no vea lo mío; descontar sus avisos del puntito (`my_unread_activity`) y sus respuestas del número del post. La búsqueda la sigue encontrando.

## Filas que se deslizan de costado (2026-12-27, pedido del usuario: ni él sabía que «Textos» tenía más pestañas)
- `src/components/ui/SideScroll.tsx` (CSS `.hsc` al final de `myland-os.css`): si no entra todo, el borde se desvanece, sale una flecha y una barrita que se arrastra; si entra, no
  se ve nada. **Toda fila nueva con scroll de costado va adentro de esto** (`active` = lo elegido queda a la vista). `HRow` lo usa por dentro.
- En pestañas de carpeta la barrita va arriba, para no despegar la pestaña de su panel. Banco: `/dev/os` (editor de compu y Estudio del celular).

## Imágenes en los posts, para todos (2026-12-27, pedido del usuario; en `main` desde el 2026-12-28)
- Toda cuenta verificada sube 1 imagen por post, sin límite a la vista (freno oculto: 20 por día). Solo posts: card, sala y boards siguen igual. Pro conserva GIF, boards y temas.
- Va del navegador a **Cloudflare R2** y se ve desde ahí (nada de Supabase Storage ni Vercel). `src/lib/postImages.ts` (dos copias redibujadas: 1280 y 480 px), edge function `post-image`
  (permiso + revisión de OpenAI ANTES de poder publicar; solo pasa `ok`, lo dudoso no), tabla `post_images`, clave `pi:<id>` en `comments.attach`. `post_wall_v2` acepta solo una propia, aprobada y sin usar.
- Prendido: la dirección (`https://img.mylandimg.online`) está en `next.config.ts`. Para apagarlo, `NEXT_PUBLIC_POST_IMAGES_URL=off` en Vercel y volver a publicar (subir vuelve a ser Pro). Migración `20261227180000_post_images.sql` y función `post-image`: aplicadas el 2026-12-27. Pasos: `docs/imagenes-posts.md`. Pruebas: `supabase/tests/post_images/run.sh`.
- La foto entra al post apenas se elige (`AttachChoice.coming`): sube y se revisa mientras se escribe; «Publicar» espera solo si todavía está subiendo. Limpieza de R2 una vez por hora, solo si hay algo. Banco: `/dev/feed?v=publicar&plan=free&wait=4000&fail=1`.
- **Publicar no espera la revisión (2026-12-28, pedido del usuario)**: el post entra con `comments.review = 'wait'` (lo ve solo quien lo escribió) y `post_image_done` lo muestra o lo borra; la revisión corre en el servidor aunque la persona cierre la app.
  Si OpenAI está saturado, la función insiste 25 s y después `post-images-wait` (cron, cada minuto, índice casi siempre vacío) la vuelve a pedir; un día sin respuesta = se borra. Rechazada: aviso y el texto queda en el borrador (`postRefused`).
  Migración `20261228140000_post_images_wait.sql`, aplicada el 2026-12-27. Pruebas: `supabase/tests/post_images_wait/run.sh`. OpenAI: 500 pedidos por minuto con 5 USD comprados, 2.000 con 100; cada foto usa 2.
- **Reportes (2026-12-28, pedido del usuario)**: a los 3 (cuentas verificadas con más de 2 días) el post se esconde solo (`comments.review = 'held'`, en la regla de lectura `comments_read`; quien lo escribió lo sigue viendo) y espera en
  Admin › Muros › «Por revisar»; `admin_keep_post` lo devuelve y no se vuelve a esconder. Migración `20261228120000_post_reports.sql`, aplicada el 2026-12-27 (ya esconde de verdad; la pantalla «Por revisar» llega a `main` con esta rama). Pruebas: `supabase/tests/post_reports/run.sh`.
- **Peso y costo (2026-12-28, pedido del usuario: «que no me venga una cuenta re cara»)**: cada copia tiene un tope (`BUDGET` en `postImages.ts`: 360 kB la grande, 80 kB la de las listas; si no entra, se redibuja más liviana). Las listas
  usan siempre la chica. En R2 la descarga es gratis; se paga lo guardado (10 GB gratis, después US$0,0185 por GB por mes) y las lecturas (10 millones gratis por mes, US$0,36 el millón). OpenAI no cobra la moderación. Cuentas hechas en
  `docs/imagenes-posts.md`. No guardar originales ni sumar una tercera copia sin rehacerlas.
- **Modo prueba (terminó el 2026-12-28)**: se sacó del código. En la base quedan `post_wall_test` (solo admins) y el cron `post-tests-clean`, sin uso: borrarlos con OK. Una función `security definer` que lea `comments` tiene que mirar `review`: no
  pasa por la regla de lectura (`feed_count_since` y `post_reposts_of` ya lo hacen).
- **«Mis cosas»** (`_things`, `loadThingsCached` en `myBoard.ts`): álbum automático al lado de Reposts con los stickers de la card y las imágenes de la sala, gratis y Pro, sin migración. `isAuto(id)` = los dos automáticos.
- Después (acordado, sin empezar): que el Pro destaque más en el Feed: insignias propias y nombre personalizable (letra, colores, efectos). Mostrarle opciones antes de programar.

## El Feed como «nuevo tumblr»: etapa 1 (2026-12-28; en `main` desde el 2026-12-28)
- **Social con pestañas de navegador** (`socialTabs.ts`, `DeskSocial.tsx`): Feed · Explorar · Mi muro + una por muro abierto (máx. 6). En la compu, pantalla completa por defecto (el botón la hace ventana;
  `ml_social_full`). **El Dock nunca queda tapado** (pedido del usuario): a pantalla completa va encima, sin `backdrop-filter` y con sombra (`dock`, `data-social-full` en `<html>`), y cada lista deja 104 px abajo. Celular: «Mi muro» al lado de Explorar; un muro ajeno = pantalla propia que se cierra con «atrás» (`PhoneWall`). CSS: `social-wall.css`.
- **Muro en grande** (`src/components/social/BigWall.tsx`): se abre con `openWallTab()` desde «Ver en grande» (app Muro del dorso) y «Ver su muro» (vista previa del perfil).
  **Todo junto en una sola grilla** (pedido del usuario): fotos, textos, charlas y reposts mezclados. Se probaron filtros (Fotos · Textos · Charlas · Reposts) y tipos de muro (Blog, Charlas…) y se quitaron: no volver a separarlos.
  Seguir = los Favoritos de siempre.
- **Nada se estira (2026-12-28, pedido del usuario: «ocupa mucho y es un título corto», «los posts están todos juntos»)**: cada pieza mide lo que muestra; lo que le sobra a una columna va al aire entre sus
  piezas (`gapFor`: 6 a 18 px según el ancho) y las filas quedan desparejas. Un título corto sin foto y con menos de 3 respuestas (`isThin`) nunca es grande, por más corazones que tenga.
- **~20 px a la vista (2026-12-28, el usuario entró con su cuenta y los vio «muy separados»; fue bajando: 33, 26, 17, y después pidió «un poquito más»)**: eran 33 + lo que cada pieza se corría = 58 de verdad, más un hueco al lado de cada post largo (los reales van de 5 a 600 letras). Ahora `gapFor` da 14 en la
  compu y con el corrimiento quedan ~20; `even` ensancha o angosta cada columna hasta que terminen a la par, y `PostGrid` mide el alto real de cada pieza nueva antes de mostrarla (`off`). Lo ya repartido no se vuelve a calcular (`done`). Banco con
  largos reales: `/dev/feed?v=nuevo&real=1`. Para ajustar la separación, medir lo que se ve, no el número.
- **Aire entre posts (elegido por el usuario el 2026-12-28; propuestas de modo blog, encuestas y stickers en posts ajenos: descartadas, no hacerlas)**: ~20 px en la compu, ~17 en el celular, 7 en
  un muro de menos de 300 px (`gapFor`, `sideFor` en `postGrid.ts`). Cada pieza se corre un poco de su columna, siempre igual para el mismo post (`insetOf`), y cada columna arranca a otra altura. La luz de los Pro
  crece con ese aire (`--pstg-gap`) y sus temas con luz flotan apenas (`pst-float`).
- **Fondo de la sala detrás de los posts** (`roomBack.ts`, `RoomBack.tsx`): borroso y más oscuro. En el Feed, el de SU sala si lo elige en los 3 botoncitos; en un muro en
  grande, el de su dueño. Una sala sin tocar = como antes (Feed negro, muro con su color). Sin migración: `author_rooms` ya lo trae. Quieto y con la copia chica; el desenfoque se dibuja una sola vez en un canvas de 72 px (con `filter` de CSS el scroll caía de 55 a 16 cuadros por segundo: no volver a eso). Banco: `&room=tarde` o `&room=%23336699`.
- **Post que es solo una foto** (`photoOf` en `PostTile.tsx`): el título es opcional si hay foto. Pro = la foto ocupa toda la caja, con su marco (`photo` en `artBoxes.ts`) o sin marco; gratis y Premium = encerrada en la caja con su borde.
- **Pro resalta más**: 4 px más de aire (`PRO_ROOM`), borde con luz, y 20 temas con neón, halo o sombra (`aura` en `artBoxes.ts`). Volvieron 6 imágenes de temas que se habían borrado (velas, mariposas, mar de la polaroid…): un test revisa que existan todas.
- **Pie de las piezas (2026-12-28, pedido del usuario: nada de botones encima de la foto)**: en todos los posts, respuestas, corazón, repost y tres puntitos (`Foot` en `PostTile.tsx`); si no entra en un renglón, van abajo del nombre.
  Los puntitos (`PostMenu.tsx`, una lista con palabras por encima de todo) = Guardar imagen, Reportar, Bloquear; en lo propio, Borrar y Fijar. «Guardados» = fila privada `mysaved` en `canvases` (`savedPics.ts`, hasta 120, solo referencias), álbum en MyBoard que ve solo su dueña;
  «Ver» lo abre encima (`SavedHost`). Reposts suma las fotos de los posts reposteados.
- **Reusar una foto ajena en un post** («Foto de @autor», sin subirla de nuevo): desde Guardados o Reposts en el selector de imágenes. Migración `20261228160000_reuse_pics.sql`, aplicada el 2026-12-28 (pruebas `supabase/tests/reuse_pics/run.sh`); se apaga con `REUSE_ON` en `savedPics.ts`.
- Banco: `/dev/feed?v=muros` (`&open=me|mili|luna|vale|ro`), `?v=fotos` (`&only=moon,gate`).
- Falta (acordado): «Más como esta», «Muros parecidos», que aprenda lo que te gusta, avisos agrupados.

## Feed según tus gustos y cards entre los posts (2026-12-28, pedido del usuario; en `main` desde el 2026-12-28)
- **Gustos** (`src/lib/feedTaste.ts`, sin migración): likes (1), respuestas (1,5) y reposts (2) de los últimos 30 días por persona, a la mitad cada 14 días, más los favoritos. Se lee en el navegador con la sesión propia y se guarda ahí
  (`ml_feed_taste:<id>`, un día; se renueva por detrás a los 20 min): el Feed no lo espera. Un like o favorito nuevo ya cuenta en la recarga siguiente (`bumpTaste`, `favTaste`). «Conocido» (`isKnown`) = favorito o unos 2 likes recientes (`KNOWN_FROM`).
- **Orden con pesos MEDIDOS** (`W` en `feedMix.ts`; datos, prueba y tabla de antes en `docs/experimentos/orden-del-feed.md`): pesa quién lo escribe, los likes que ya tiene, la charla viva, la foto y, un poco, que sea nuevo; un «hola» sin foto baja. Un título
  solo ya no suma (medido: reciben un poco menos). 1 de cada 2 lugares es de un conocido con algo nuevo de 72 h, y otros son de un post nuevo sin reacciones (quien recibe likes vuelve a publicar: 66% contra 40%). En la prueba, +39% de interacciones en
  los primeros 10 contra el orden anterior. No cambiar un peso a ojo: medirlo. Después de publicar, correr `orden-del-feed.sql` una vez por semana. `loadFeed` suma lo nuevo de quien me gusta y no tengo en favoritos (`liked`, 2 por persona).
- Medido antes: 79% de lo que se veía era de gente a la que nunca le dieron like; a esa gente se le da like al 8,7% de los posts, contra 19 a 39% si ya hubo likes. La persona típica tiene ~21 posts sin ver de conocidos; 1 de cada 4 no tiene ninguno.
- **Posts nuevos: a quien reacciona (2026-12-28, pedido del usuario: «que siempre salgan, sin saturar»)**. Medido: todos los posts ya recibían ~20 vistas parejas; el problema era QUIÉN los veía (quien da likes seguido reacciona al 27% de los que nadie tocó; quien casi
  nunca da, al 1%, y se llevaba el 40% de las vistas). `givesOf` (`feedTaste.ts`) = likes de la semana ÷ posts vistos en ese navegador; `chanceEvery` y `firstViews` (`feedMix.ts`) = 1 lugar de cada 3 a 12, y cuántos «fresh» de la base quedan en la página. Un azar fijo por
  persona y post reparte cuáles. En la prueba: +34% de primeros likes para posts nuevos, ~4% menos de interacciones en los primeros 10 (sigue +29% sobre `main`). Abrir un post cuenta 0,4 para los gustos (`openTaste`, solo en ese navegador, sin medir).
- **Más textos y un lugar para gente nueva: probado y QUITADO (2026-12-28, al usuario no le gustó)**. Se puso un tope de fotos (3 cada 5 lugares) y más abajo más de la mitad eran textos; estuvo en `main` desde las 19:06 UTC. No repetirlo sin pedido.
  La versión corregida (~2 textos de 10) quedó en el commit `0d4bf02`. Medición en `docs/experimentos/orden-del-feed.md`.
- **Cards** (`src/lib/feedCards.ts`, `FeedCard.tsx`): la misma celda de Explorar (`ExploreThumb`), nunca la sala entera (pedido del usuario). Una después del 4.º post y después cada 6 (en 3 columnas o más, hasta 2 por banda y nunca pegadas), por turnos: gente que me gusta y no tengo en favoritos,
  favoritos que cambiaron su card (3 días), cards lindas recientes. Una card vista descansa 3 días en ese navegador (`ml_feed_cards`). Sale de `explore_cards` directo de Supabase, no pasa por Vercel. En la grilla: `cap` = ancho máximo (260).
- **Fotos de cards vacías (2026-12-28, reporte del usuario)**: 48 de 200 fotos recientes de Explorar tenían solo el fondo (pasa desde principios de diciembre): la card estaba escondida detrás del dorso, o el navegador devolvió la captura en blanco, y se subía igual.
  Ahora `startCapture` mira si salió dibujada (3 intentos más) y sin card no se sube (queda la de antes). La foto revisada lleva 14 dígitos en `?v=` (`checkedV`, `blankThumb.ts`); las de antes se miran al cargar (`looksBlank`): en Explorar la celda
  se va, en el Feed entra otra (`SPARE` = 4 de repuesto). Una vacía con un wallpaper detrás no se reconoce así: se arregla cuando la persona guarda; las revisadas salen primero.
- **Consumo (medido el 2026-12-28)**: Storage ~6,4 GB por día (música 2, originales 2,6); las cards del Feed suman ~0,35. Pico: ~920 páginas de Feed por hora; lo nuevo le cuesta a la base ~15 ms por página. Las listas de cards se guardan 10 minutos en
  memoria (`kept`) y las fotos de cards, un año en el navegador (cada versión tiene otra dirección). Nada de esto pasa por Vercel.
- **Fluidez**: la letra de una pieza se ajusta con 3 mediciones como mucho (`PostTile`; cada una rehace la página entera), las tandas nuevas entran de a poco (`startTransition` en `PostGrid`) y la forma de las fotos de la tanda siguiente se lee antes.
- **3 botoncitos (2026-12-28, pedido del usuario)**: Fondo negro (por defecto) / claro / de mi sala (solo si tiene uno), en el navegador (`ml_feed_look`, `readFeedLook` en `roomBack.ts`; la clave vieja `ml_feed_room` ya no se lee). En claro (`.pstf-light`, contexto
  `PostLight`), un post sin color elegido va blanco con letra oscura y lo elegido queda igual; escribir sigue siendo una caja oscura.
- Banco: `/dev/feed?v=nuevo&real=1` (`&cards=0` sin cards, `&cards=/carpeta` con fotos `c0.jpg`…).

## Guardado que falla (2026-12-28; en `main`)
- Si la base rechazaba un guardado del editor, se reintentaba sin pausa: una compu (reloj atrasado, por lo que se ve: la sesión vencida le parecía buena) mandó 24.790 pedidos rechazados (401) en una hora. Ahora cada intento espera más, hasta 1 minuto, y con un 401 se renueva la
  sesión (`src/lib/saveRetry.ts`, usado en `flushOps` y `publishSpace`). Un guardado nuevo que reintente solo tiene que usar `saveWait`.

## Insignias, Invitar y Store (2026-12-29; en `main` desde el 2026-12-29)
- Migración `20261229120000_badges_invites.sql`: aplicada el 2026-12-29 (con OK del usuario).
- 15 insignias en píxeles (`public/insignias/`, cada una también en blanco `-w`; un dibujo por nivel). Datos y reglas en `src/lib/badges.ts`: Invitados 1/5/10/20/50/100, Vistas 100/300/500/1.000, Favoritos 10/50/100/1.000.
  Componentes en `src/components/badges/`, CSS `badges.css`. Solas: OG (primeras 1.000 cuentas), Navidad (entró entre el 24/12 y el 6/1), Discord (tocó «Unirme»), Regalador (`premium_gifts`). A mano desde el admin: Staff, Ganador, Ayudante, Creador, Cazador de bugs.
- **Qué se ganó lo dice la base** (`badge_stats.arts`, por `author_rooms.badges`), nunca la card: `realArts` pisa `card.badges.arts` en el perfil público (`src/server/publicProfile.ts`), el Feed (`wallAuthors`) y el link. En el editor, `useArtsSync` corrige el dibujo guardado.
- En la card, bloque `badges` del motor (`badgeRow`; sin insignias ganadas no existe y la card queda igual), se arrastra como los demás. Al lado del @, las 3 primeras (`feedArts`; quien paga y no eligió muestra la de su plan).
- Ventanas: `BadgesHost.tsx` (compu a la derecha, la card se corre por `viewDx`; celular hoja). «Ganaste…» una vez por insignia y navegador (`ml_badges_seen:<id>`). La pestaña «Insignia» de Estudio Pro se va; Fundador conserva «Nombre y foto».
- **Link `/visita/<@>`** (`VisitClient.tsx`, ISR 60 s; sirve también el @ viejo), con el registro adentro; el código es el @ y se puede escribir en `/login` (`InviteField`). Queda en `ml_invited_by` 7 días y `invite_claim` lo reclama en la primera entrada (mail o Google).
- **Anti-trampa**: suma si es otro navegador (`ml_dev`), otra conexión (hasta 2 por conexión, contando la de quien invita) y card terminada con foto. 20, 50 y 100 esperan el OK en Admin › Invitados. Marcas cifradas, se borran a los 90 días (cron `invite-gc`); dicho en `/privacidad`.
  Quien hace trampa ve «No suma», sin el motivo. «Verificada» NO es una condición (hoy es solo un botón).
- Pruebas: `supabase/tests/badges_invites/run.sh`, `badges.test.ts`, `badgesReal.test.ts`. Banco: `/dev/insignias` y `/dev/feed?v=nuevo&real=1&badges=1`.
- **Por etapas (2026-12-29, pedido del usuario)**: `OPEN_BADGES` en `badges.ts` = solo Invitados, Premium, Pro, Fundador y Regalador; las demás salen en gris como «Muy pronto» y no se ven en la card, el Feed ni «Ganaste…», aunque la base ya las junte. Para abrirlas todas: `null`.
- Tamaño en la card = barra de 8 a 20 px (`BADGE_SIZE`, 13 sin elegir; `look.size` es un número). Al pasar el mouse, el nombre (`data-tip`). La barra de arriba de un perfil (`VisitorBar`) muestra las 3 primeras.
- **Premios por invitar** (`Rewards.tsx`, pestaña «Premios» de Invitar): 5 = marco liso para sus posts; 10 = el marco con llamas + luz en el borde de la card; 20 = azul; 50 = blanco; 100 = dorado. Las llamas solo desde los 10 (pedido del usuario:
  que no sea mejor que lo de Pro). No pasan por la base: el nivel sale de `author_rooms.badges` (`frameOf` → `author.fire`; `fire` en el perfil público) y la card guarda solo si los prendió (`badges.frame` / `badges.light`). Un tema, caja o diseño propio gana sobre el marco.
  La luz es el efecto `borderRun` de siempre, puesto al dibujar (`withLight`). Las llamas se dibujan con `docs/insignias/fuego.py`. Banco: `/dev/insignias?v=premios`, `?open=invite&n=6`, `/dev/feed?v=nuevo&real=1&badges=1&fire=1`.
  **Premium es siempre pago (2026-12-29, pedido del usuario)**: nunca se regala como premio, ni por invitar ni por otra cosa.
- Falta (el usuario lo quiere más adelante): sumar las de Fundador a la pestaña Pro.
- **Diseño de la Store (2026-12-29, pedido del usuario: oscura, profesional, «que se sienta store», sin perder los stickers)**: cada plan es un paquete colgado con el precio en un riel. Adentro van **el @ de quien mira con la
  insignia del plan puesta y la lista de lo que trae** con dibujos en píxeles (`packRows`, `NamePlate` en `StoreParts.tsx`; íconos en `public/store/`, hechos con `docs/store/iconos.py`). Al usuario no le gustó ver ahí la card o el
  reproductor achicados: no volver a eso (se prueban más abajo, en `PlanShowcase`). Estilos en `src/styles/store.css` (`.sto`, letra Dela Gothic One); los paywalls siguen en papel (`sales.css`).
  Celular: pestañas con los tres planes y su precio, un paquete a la vez (se cambia tocando o con el dedo) y la compra **siempre fija abajo**. Compu: un solo botón lleno (el plan destacado: el que pidió la URL o el paywall) y,
  al bajar, el mismo botón arriba. Junto a TODO botón de compra: los impuestos y, si vienen los 30 días, cuánto sale después. La cuenta regresiva es la de verdad (`XMAS_END`). Nunca inventar «más vendido», reseñas ni cupos.
  **Regalar Premium va pegado debajo de los planes** (al final de la página nadie lo encontraba) y `openPaywall("gift")` (botón de la insignia Regalador) abre el formulario de regalo.
  Banco: `/dev/ventas?page=pro&gift=1&s=out|bundle|pro|owned` (`&plan=pro&from=music`, `&card=1`, `&msg=founderDone`). La página corre dentro de `<body>` (no de la ventana).
- **Medido antes de publicar la Store nueva (22 al 29/12, personas)**: paywall 1.677 → `/pro` 226 → abrió el pago 172 → pagó 37. Solo celular: 1.274 → 147 → 127 → 19; solo compu: 259 → 26 → 15 → 3. La página casi no pierde gente: se pierde
  antes (paywall) y sobre todo **en la pantalla de Creem** (paga 1 de cada 5). A la mitad le cobran 2,99 y al resto más, por impuestos (3,47 lo más común): por eso se avisa antes. Repetir la cuenta después de publicar.
- **Store (2026-12-29, antes `/pro`)**: `src/app/store` (`ProPricing.tsx`). `/pro` redirige con sus parámetros (`next.config.ts`; las imágenes `/pro/badge…` siguen ahí). En los menús: «Store» para todos y «Estudio Pro» solo para quien es Pro. Handles `store` y `tienda` reservados.
- **Fundador = el @ en dorado con la corona al lado y borde de oro en los posts, US$10 una sola vez, sin tope** (pedido del usuario): no da Premium ni Pro. **El número NO va al lado del @** (ocupaba mucho): sale al pasar el mouse y en la Store (`GoldName`, `NameBadges`). `FounderCard.tsx` (`/store?plan=founder` baja hasta ahí), `StatusTag.tsx` y `withPlate`; el brillo que recorre el nombre, solo los primeros 100.
  Tabla `founders`, `founder_status()`, `creem_founder_apply()`: migración `20261229160000_founders.sql`, aplicada el 2026-12-29 (pruebas: `supabase/tests/founders/run.sh`). Un número nunca se repite, ni con la cuenta borrada ni con el pago devuelto. Los 5 de antes (`pro_members`, tier `founder`) quedan como están.
  La base lo manda como `fd:<n>` entre `author_rooms.badges` (`founderIn`). Reembolso = la insignia se va sola.
  El producto de Creem (`prod_6VEnpQXiU11cvtohDnbCG5`, SaaS, impuestos aparte) ya está en `FOUNDER_PRODUCT` (`src/lib/creemCore.ts` y `supabase/functions/creem-webhook/core.ts`, un test los compara). **A la venta desde el 2026-12-29**, con `creem-webhook` v13. Falta una compra real con reembolso. Para apagar la venta: vacío = «Muy pronto». Banco: `/dev/ventas?page=pro&plan=founder` (`&f=mine`, `&soon=1`, `&msg=founderDone`).
- Orden de estatus: Fundador > invitar > insignia propia. Ranking de los que más invitan y pestaña de Fundadores en Social: solo maqueta (`/dev/insignias?v=estatus`), **no conectarlo sin que el usuario lo pida**.
- **Aviso «Llegaron las insignias»** (`UpdateNews.tsx`, reemplaza al de Pocket OS 2): una vez por navegador (`mnemo_news_2026_12_29_badges`), a quien entra a su sala: premios por invitar, Fundador y la Store. Sale ANTES que el anuncio de
  Navidad, que vuelve en la entrada siguiente (si no, nadie lo vería hasta el 1/1); en esa entrada «Tienes N insignias» espera a la próxima. Banco: `/dev/pocket-real?news=desk|phone`.
- Más adelante: insignia propia paga (US$10, cuando se abran todas) y nombre personalizado en el Feed (tocan Creem); captcha.

## Lag en la compu (2026-12-31)
- **Nunca un estado de React que cambie en cada cuadro en `CanvasBoard`** (el Feed y todo cuelgan de ahí). El corrimiento con el mouse (`useParallax.ts`) lo hacía: cada movimiento, también sobre el Feed, rehacía
  todo en cada cuadro y seguía ~3 s. Ahora son dos variables CSS (`--plx` / `--ply`, sin herencia) puestas en cada elemento que se mueve.
- **La sala descansa** (`roomSleep.ts`): escondida y en pausa detrás de Social a pantalla completa (`data-room-covered`), quieta si la ventana no tiene el foco (`data-room-rest`). `needRoom()` = despierta para sacarle una foto.
  Un bucle nuevo de la sala (rAF o interval) pregunta `roomAsleep()`; una capa nueva de la sala fuera del lienzo lleva `data-room-view`.
- `/admin` en `middleware.ts` (renueva la sesión) y `adminRpc` (reintenta con un 401). Landing: el lienzo 3D se apaga al bajar.

## Revisar antes de borrar (2027-01-02, pedido del usuario; en `main`, migración y funciones aplicadas)
- Nada que marque el moderador se borra sin que el admin lo vea: pasa en el momento de `canvas-assets` a `moderation-hold` (bucket privado, lo abre solo un admin con dirección firmada) y queda `held`. Avisos y baneos
  automáticos siguen igual. «Devolver» lo pone en su lugar y, si causó un baneo automático, lo saca; «Borrar» = 30 días más y recién ahí se va. Sin decidir no se borra nunca, salvo que la cuenta ya no exista.
- **Admin › Imágenes** (`AdminImages.tsx`, lógica en `imageReview.ts`; salió de Reportes): Por revisar · Baneos · Borradas · Pasaron el filtro, y «Ver todo lo que subió» de cada persona (también desde Usuarios). Visor con teclas A / B / ← →,
  «Deshacer» y «Las demás están bien». Banco: `/dev/admin?img=1`.
- Las fotos de posts rechazadas quedan en `moderation-hold/post/`: se ven y se marcan «Visto»; el post no vuelve (la persona ya recuperó su texto).
- Quién mueve los archivos: la edge function `moderate-images`, con lo que dice `moderation_files()`; después `moderation_files_done()` mira dónde quedó cada uno. Nunca borrar del bucket desde la función.
- Migración `20270102120000_moderation_hold.sql`; `moderate-images` y `post-image` van sin `verify_jwt`. Consumo medido: ~30 imágenes marcadas por semana, nada que pese. Pruebas: `supabase/tests/moderation_hold/run.sh`.

## Pendientes conocidos (no arrancar sin OK)
- QA en un iPhone real de varias cosas (giroscopio, vidrio, compartir).
- Fuentes de Google que no cargan (`@import` perdido en `globals.css`): arreglarlo cambia el aspecto de muchas cards.
- Migración `20261123000000_canvases_server_updated_at.sql` escrita y SIN aplicar.
- Tablas viejas sin uso (chats, notas, etc.) no borradas; `_reel_blank` por borrar; cuentas de prueba `qarec_a/b`.
- `space_mobile` / `mobileMerge.ts` sin entrada en la UI (limpieza pendiente).
- Supabase Pro y Vercel Pro recomendados antes de un pico de tráfico.
