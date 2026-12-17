# Inventario de paywalls (auditoría de código, 2026-12-17, solo lectura)

## Router
- `openPaywall(reason)` → evento `mnemo:paywall` → `PaywallHost` (`src/components/pro/Paywall.tsx`), montado solo en
  `CanvasBoard`. `askPaywall` espera al cierre (`mnemo:paywall-closed`).
- Ruteo: stickers/images de cuenta de la era Premium sin Premium, y las razones Premium (`premium, cardFx, postDesign,
  badge, publish, effects, pocket`) → `PremiumPaywall`; el resto (images, stickers, music, notes, pets) → `<Paywall>` Pro.
- `ad` y `plans` los abre `CanvasBoard` directo con `PremiumPaywall`.
- Razones muertas: `gift`, `badge` (nunca se disparan); rama `effects` del Paywall Pro inalcanzable.

## Inventario
| # | Qué | Dónde | A quién | Medición |
|---|---|---|---|---|
| 1 | Paywall Pro (images, stickers, music, notes, pets) | Paywall.tsx:179 | Cuentas viejas, Premium en límite Pro, música/notas/mascotas sin Pro | `paywall_open` plan pro |
| 2 | ProPitch (anuncio Pro poster/decorator/general) | Paywall.tsx:211, NewsDialog | No Pro y no era Premium; entradas 1, 4, 7… por navegador | **Ninguna** |
| 3 | LockedNotice «Guardamos tus cosas» | Paywall.tsx:241 | Cuenta gratis con `pro_locked` | **Ninguna**; sale en cada carga 3 días |
| 4 | PremiumPaywall por razón | PremiumPaywall.tsx:155 | Era Premium sin Premium | `paywall_open` plan premium |
| 5 | PremiumPaywall `ad` («¿Todavía no tienes Premium?») | CanvasBoard.tsx:6235 | Era Premium sin Premium; mismo contador que #2 | sí |
| 6 | PremiumPaywall `plans` (tabla) | CanvasBoard.tsx:6242 | Terminó la card en esta visita | sí |
| 7 | GiftDialog | PremiumPaywall.tsx:250 | Solo Paddle (oculto con Creem) | — |
| 8 | ProEndedNotice «Tu Pro terminó» | PremiumPaywall.tsx:365 | `pro_locked` + (Premium o ex-Paddle) | solo «Volver a Pro» |
| 9 | PremiumUseBar «Tu card usa cosas Premium» | PremiumUseBar.tsx | Editor usando fx/stickers/imágenes Premium | solo `premium_strip` |
| 10 | Pista y chips Premium en efectos | ProfileEffectsMenu, PhoneStudio, EffectRow | Era Premium | — |
| 11 | Botón de límite de stickers | ProfileStickersMenu.tsx:142 | En el límite | — |
| 12 | Candado de PostDesigner | PostDesigner.tsx | Era Premium sin Premium | vía #4 |
| 13 | «Tu diseño usa cosas Pro» | PostDesigner.tsx:477 | No Pro con caja/blinkies/mascota | **Ninguna**; va a /pro sin `from` |
| 14 | Estilos de respuesta | WallParts.tsx:458, 492 | Bloqueados | vía #4 |
| 15 | Candados de Widgets | WidgetsPanel.tsx | No Pro | vía #1 |
| 16 | Note it automático | NoteIt.tsx:80 | Prueba terminada, una vez por navegador | vía #1 |
| 17 | Estudio Pro (NotPro) y Mis salas | ProPanel.tsx, MisSalas.tsx | No Pro | **Ninguna**; muestra Fundador |
| 18 | Pocket TryBar | PocketOS.tsx | No Premium / no Pro | vía `askPaywall` |
| 19 | Notas de candado en PocketMp3 | PocketMp3.tsx | Plan gratis | vía #1 |
| 20 | /pro | ProPricing.tsx | Todos | solo `path`; `?from` |
| 21 | CreemProConfirm | CreemProConfirm.tsx | Premium que compra Pro | `checkout_open` |
| 22 | Entradas de menú a Pro | CanvasBoard, VosPanel | Todos | — |
| 24 | DiscordNews | DiscordNews.tsx | 1.ª visita por navegador; tapa al anuncio | — |

## Inconsistencias
1. /pro promete **salas de chat** (borradas el 2026-12-15): Gratis «3 salas de chat de prueba», Pro «salas de chat sin
   límite», fila de la tabla (ProPricing.tsx:66, 87, 93 + inglés).
2. Con Creem el Paywall Pro dice «Desde 3,49 USD al mes · 14 días de garantía» y no dice que Pro necesita Premium ni
   que el primer cobro es 4,99.
3. PostDesigner «Hazte Pro · 3,49 USD/mes» y Mis salas «Hazte Pro» llevan a /pro, donde el botón dice «Empieza con
   Premium» y se cobran 4,99: el precio del botón no es el que se cobra.
4. Fundador aparece con Creem apagado para la venta: Estudio Pro (tile «Fundador», ancla `/pro#planes` que no existe),
   Mis salas «5 con Fundador».
5. La insignia figura como de Pro (ProPitch, `PRO_PERKS_SHORT`); desde el 2026-12-10 es de Premium.
6. LockedNotice dice «las cuentas gratis tienen 3 imágenes, 3 stickers»; las de la era Premium tienen 0/0.
7. Cuenta solo Premium (nunca Pro) con `pro_locked` ve «Tu Pro terminó». `exPro` mira solo `paddle_subscriptions`: un
   ex-Pro de Creem sin Premium ve LockedNotice.
8. `en.ts:51` traduce «Hazte Premium · 3,99 USD»; con Creem el texto es 4,99 y queda sin traducir.
9. Números fijos fuera de las constantes: texto del bundle en ProPricing, «3,49» en GiftDialog, «3 stickers y 3
   imágenes» en PERKS_PHONE y GiftRedeem, «450 / 650».

## Medición
- No se mide **ningún cierre**.
- Sin `paywall_open`: ProPitch, LockedNotice, «cosas Pro» de PostDesigner, Widgets, Mis salas, Estudio Pro, TryBar,
  PremiumUseBar (solo `premium_strip`).
- Con Creem, `checkout_done` pierde el origen (vuelve con `from = pro_page`: el `success_url` no lleva `from`).
- El contador del anuncio (`mnemo_pro_ad_n`) es por navegador, no por cuenta. LockedNotice y ProEndedNotice sin tope.

## CSS y componentes
- Pro (#1–3): CSS en línea `.mpw*` + `gf-win ml-glasswin`.
- Premium: `src/styles/premium.css` + `PremiumBits`.
- PostDesigner: `myland-os.css`. Pocket: `pocket.css`, `pocket-mp3.css`. /pro, CreemProConfirm, GiftRedeem: CSS en línea.
