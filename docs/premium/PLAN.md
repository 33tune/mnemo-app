# myLand Premium (pago único) — plan decidido (2026-12-09)

Decidido con el usuario en la sesión del 2026-12-09. Las maquetas están en `docs/premium/mockups/` (abrir
`index.html` o mirar los PNG). **Nada de esto está programado todavía.** Este archivo es para la sesión que lo programa
(la que tiene el conector de Supabase).

## Los planes

| | Gratis | **Premium** | Pro | Fundador |
|---|---|---|---|---|
| Precio | 0 | **3,99 USD, pago único, de por vida** | 3,49 USD/mes | 7,49 USD/mes |
| Card: foto de perfil, nombre, frase, links (íconos y botones) | ✓ | ✓ | ✓ | ✓ |
| Subir fondo de card | ✓ | ✓ | ✓ | ✓ |
| Verificar la cuenta (likes, favoritos, escribir en muros, Explorar) | ✓ | ✓ | ✓ | ✓ |
| Postear y responder (sin diseño) | ✓ | ✓ | ✓ | ✓ |
| **Insignia verificada** al lado del @ | ✗ | ✓ | ✓ | ✓ |
| Efectos de card (Tarjeta › Efectos: holo, reflejo, glitter, strass, aura, polvo, canto, profundidad, animaciones, entrada, retro) | ✗ | ✓ | ✓ | ✓ |
| Stickers en la card | 0 | **3** | 15 | 20 |
| Imágenes en la sala | 0 | **3** | 15 | 25 |
| Diseño de posts (letra, color, globo, tamaño, animación de texto) | ✗ | ✓ | ✓ | ✓ |
| Diseños de post guardados | 0 | 2 | 8 | 8 |
| Música de la sala | ✗ | ✗ | ✓ | ✓ |
| Widgets (reproductor retro, mascotas de la sala) | ✗ | ✗ | ✓ | ✓ |
| Estudio Pro (cajas, blinkies, mascotas en posts), Mis salas, posts largos, más alcance, salas de chat sin límite | ✗ | ✗ | ✓ | ✓ |
| Salas de chat | 3 de prueba | 3 de prueba | sin límite (20) | sin límite (30) |

Reglas:
1. **Pro incluye Premium.** Además, la primera vez que alguien paga Pro o Fundador queda Premium para siempre
   (`premium_members.source = 'pro'`): un mes de Pro ya cuesta más que Premium.
2. **Si Pro termina**, la persona sigue siendo Premium. Lo que pasa del límite Premium (stickers 4+, imágenes 4+, música,
   mascotas de sala, widgets) se guarda 3 días en `pro_locked` (ya existe) y después se borra; si vuelve a Pro en esos
   3 días, vuelve todo. Aviso: maqueta 7. Hoy esto solo pasa con las cuentas gratis nuevas: hay que hacerlo para
   cualquier ex Pro (bug conocido: hoy alguien que pagó y canceló queda como "gratis nueva" y se le recorta a 3/3).
3. **Probar antes de pagar.** El gratis puede prender efectos, poner stickers e imágenes y diseñar posts en el editor;
   se ven solo en su editor (borrador). Al publicar sale la barra "Tu card usa cosas Premium" (maqueta 2): «Publicar sin
   ellas» o «Desbloquear · 3,99 USD». En posts, igual que Diseñar post hoy: «Tu diseño usa cosas Premium».
4. **La tilde gratis deja de verse.** `verified_users` sigue igual (es el filtro anti-spam para likes, favoritos y muros),
   pero `VerifiedMark` solo se muestra si la cuenta es Premium/Pro (`PublicBrandPill.tsx`, `Visitor.tsx` y donde más
   aparezca). La insignia Premium es nueva (maquetas: roseta lima con tilde; dibujarla como SVG/webp propio).
5. **Cuentas que ya existen no cambian** ("una card guardada no cambia sola"). Rige para cuentas creadas desde el
   momento del lanzamiento (nuevo corte, como `NEW_FREE_FROM`). Las de antes mantienen sus límites actuales (10/10 o 3/3
   según su fecha) y sus efectos, pero **no** tienen la insignia sin pagar.
6. **Regalar Premium** (maqueta 5): a un @ o con link de regalo. Quien regala gana la insignia «Regalador» (opcional,
   segunda etapa si complica). Si el @ ya tiene Premium, no se deja regalarle; se ofrece el link.
7. Precio: **3,99 USD + impuestos** (producto "Excludes tax", como Pro). 14 días de garantía igual que Pro.

## Base de datos (migración nueva, aplicarla con OK del usuario)

- `premium_members (user_id pk → auth.users, source text check in ('paddle','gift','pro','manual'), txn_id text,
  gifted_by uuid null, since timestamptz default now(), revoked_at timestamptz null)`. RLS: select para todos (la
  insignia es pública), sin insert/update desde la app.
- `public.premium_of(uid) returns boolean`: Premium vigente (`revoked_at is null`) **o** `pro_tier(uid) is not null`.
- `gift_codes (code text pk, buyer uuid, txn_id text, to_user uuid null, message text, redeemed_by uuid null,
  redeemed_at timestamptz null, created_at)`; RPC `redeem_gift(code)` (verificada, no Premium todavía, un uso).
- `premium_apply(...)` (como `paddle_apply`): idempotente por `event_id` (reusar `paddle_events`), escribe
  `premium_members` o crea el `gift_codes`. Revocar en reembolso o contracargo (`revoked_at = now()`).
- En `paddle_apply`: al aplicar una suscripción activa, `insert into premium_members (user_id, source) values (uid,'pro')
  on conflict do nothing`.
- Servidor (hoy solo lo controla la app, ver auditoría):
  - `post_wall_v2`: si no es Premium y es cuenta nueva, guardar el post sin `style` (o rechazar `fx`/diseño).
  - `set_post_designs`: solo Premium.
  - Cards: un trigger en `canvases` que, al cambiar `data.published` de una cuenta nueva no Premium, recorte
    stickers/imágenes/efectos al límite (como `_trim_room` de `20261201140000_pro_locked.sql`).
- `pro_list()` / `author_rooms()`: sumar `premium` para que la insignia salga en Feed, Explorar y salas.

## App

- `src/lib/proCore.ts`: `PREMIUM_LIMITS = { ...FREE_LIMITS, images: 3, stickers: 3 }`, nuevo
  `NEW_FREE_LIMITS = { images: 0, stickers: 0 }` para cuentas desde el nuevo corte; `limitsOf` mira Premium.
- `src/lib/pro.ts`: `myPremium()`, `useMyPremium()`; `effectsLockedForMe` / `musicLockedForMe` según plan.
- Paywall nuevo (maquetas 1 y 3): `src/components/pro/Paywall.tsx` → `PremiumPaywall` (insignia, "3,99 USD / de por
  vida", "Paga una vez. Es tuyo para siempre.", beneficios con tilde, «Comprar por 3,99 USD» que abre el checkout de
  Paddle directo, botón de regalo, link «¿Quieres más? Mira Pro»). En el celular, hoja de abajo.
  Razones nuevas: `effects`, `stickers`, `images`, `postDesign`, `badge`. Lo de Pro (música, widgets, más de 3) sigue con
  el paywall Pro actual.
- `/pro` (`ProPricing.tsx`, maqueta 4): 3 tarjetas (Gratis · Premium destacado con «PAGO ÚNICO · DE POR VIDA» · Pro),
  franja de Fundador y la tabla comparativa de arriba. ES y EN (sumar al diccionario `src/lib/i18n/en.ts`).
  Leer `?from=` y registrar con `track()`: `paywall_open`, `checkout_open`, `checkout_done` con `{ plan, from }`.
- `src/lib/paddle.ts`: `PRICE_IDS.premium` (sandbox/live), `PRICE_USD.premium = 3.99`,
  `openCheckout(P, "premium", user, lang, { gift_to?, gift_link? })` con `customData: { user_id, kind: "premium" |
  "gift", gift_to?, message? }`. Esperar a `premium_members` igual que con Pro.
- Insignia: componente `PremiumBadge` y mostrarla donde hoy sale `VerifiedMark` / `ProBadge`.
- Textos con "tú", sin emojis (íconos SVG propios).

## Paddle (lo hace el usuario en el panel; pasos en `docs/premium/PADDLE.md`)

- **Live Premium: `pri_01m9ebs24efrkrv7sna5nvtny5`** (producto "myLand Premium", 3,99 USD, One-time, Exclude tax, SaaS).
- Sandbox: **no se usa** (decisión del usuario: todo directo en Live). En el código, `PRICE_IDS.premium` lleva el ID de
  Live en los dos ambientes; la prueba es una compra real del usuario + reembolso desde Paddle.
- Webhook de Live: ya tiene sumados `transaction.completed`, `adjustment.created` y `adjustment.updated` (2026-12-09).

## Prompt para la otra sesión

> Programa myLand Premium siguiendo `docs/premium/PLAN.md` y las maquetas de `docs/premium/mockups/`. Rama nueva desde
> `main`. Primero la migración (muéstramela antes de aplicarla), después webhook, después app. Antes de commit:
> `npm test`, `npx tsc --noEmit --incremental false`, `npx next build`. Precio de Premium en Live:
> `pri_01m9ebs24efrkrv7sna5nvtny5` (no hay Sandbox). Al terminar, el usuario compra Premium de verdad con su cuenta,
> revisa que aparezca la insignia, se hace el reembolso desde Paddle y revisa que se quite.
