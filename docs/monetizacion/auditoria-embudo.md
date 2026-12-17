# Auditoría del embudo de pago (2026-12-17, solo lectura)

Datos de producción. Cuento **personas únicas** salvo que diga "veces". Ventana: desde que Creem salió en vivo
(2026-12-16 02:00 UTC) hasta el 2026-12-17 ~15:00 UTC (~37 h).

## Lo que se vende de verdad
- Un solo checkout (Creem): **4,99 USD hoy (+ impuestos)** = Premium de por vida + 30 días de Pro. Después, Pro a
  **3,49 USD/mes** hasta que se cancele. Se cancela desde /pro › «Administrar» (portal de Creem) y Premium queda.
- El bundle es una vez por cuenta. Sin bundle (ya tuvo prueba), "premium" compra Premium solo.
- Fundador y regalos ocultos mientras Creem está prendido.
- Ojo: el brief habla de "USD 3,74 cada 30 días"; en el código y en la base Pro es 3,49 USD/mes (producto de 5,49 con
  un descuento permanente de 2 USD que manda el servidor). La orden de 579 centavos es la de 4,99 más impuestos.

## Embudo
| Paso | Personas |
|---|---|
| Vio algún paywall | 1.034 (4.098 veces) |
| Entró a /pro | 50 |
| Abrió el checkout de Creem (`checkout_open`) | 45 |
| Volvió y vio el plan activo (`checkout_done`) | 6 |
| Órdenes pagadas en `creem_orders` | 7 (todas bundle; 0 reembolsos) |

- Paywall → checkout: **4,4%**. Checkout → pago: **15,6%**. Paywall → pago: **0,7%**.
- El salto más grande está en el checkout (85% de los que lo abren no pagan). No sabemos por qué: no hay datos de
  "envió la tarjeta" ni "tarjeta rechazada" (ver más abajo).

## Por origen del paywall
| Origen | Vieron | Veces | Abrieron checkout* | Pagaron |
|---|---|---|---|---|
| ad (anuncio automático) | 904 | 2.020 | 32 | 2 |
| music | 258 | 434 | 14 | 2 |
| stickers | 255 | 637 | 16 | 1 |
| cardFx | 209 | 447 | 17 | 2 |
| postDesign | 117 | 325 | 8 | 0 |
| pocket | 87 | 102 | 8 | 0 |
| notes | 44 | 44 | 1 | 0 |
| images | 34 | 54 | 2 | 2 |
| plans (nuevo, desde ayer) | 22 | 22 | 1 | 0 |
| pets | 12 | 12 | 1 | 1 |

\* "abrieron checkout" = esa persona abrió un checkout en algún momento, no necesariamente desde ese paywall.

- **El anuncio automático** llega a casi todos (904) pero convierte 0,2%. Los paywalls por intención (imágenes, cardFx,
  music, pets) convierten 1–6% sobre muestras chicas.
- `checkout_open` por origen: ad 19, **pro_page 14**, music 6, stickers 6, cardFx 4. /pro es la 2.ª fuente de checkouts
  con solo 50 visitantes: quien llega a /pro tiene intención alta.

## Fatiga
| Paywalls vistos (37 h) | Personas | Orígenes distintos (prom.) |
|---|---|---|
| 1 | 366 | 1,0 |
| 2–3 | 327 | 1,5 |
| 4–6 | 160 | 2,5 |
| 7–10 | 108 | 3,5 |
| 11+ | 77 | 4,2 |

- 185 personas vieron 7 o más paywalls en 37 h. Hay repetición del mismo origen (stickers: 637 veces / 255 personas).
- **No se mide el cierre**: no existe evento `paywall_close` / `dismiss`. No se puede saber cuántos cierran, en cuánto
  tiempo, ni cooldowns por persona. Tampoco hay evento de "vio /pro" (solo `events.path ~ '^/pro'`).

## Checkout: qué sabemos y qué no
- `checkout_open` = el servidor devolvió la URL de Creem y el navegador redirige. No distingue curiosidad de intención.
- `checkout_done` = volvió a /pro con `?creem=` y en ≤60 s la base mostró el plan. Si cierra la pestaña antes, no se
  registra (por eso 6 vs 7 órdenes). La verdad está en `creem_orders`.
- No hay: "empezó a llenar", "envió", "tarjeta rechazada", "abandonó". Creem lo sabe (y manda su correo de
  recordatorio de pago sin terminar), pero el webhook solo recibe pagos y suscripciones.
- Oportunidad externa (sin tocar Creem): ver en el panel de Creem si hay eventos de checkout fallido o abandonado y si se
  pueden mandar al webhook; métodos de pago locales para LatAm.

## Problemas en /pro (código)
1. **Promete salas de chat**, que se borraron el 2026-12-15: «3 salas de chat de prueba» (Gratis), «Más alcance y salas
   de chat sin límite» (Pro) y la fila «Salas de chat» de la tabla. Es una promesa falsa: hay que sacarla ya.
2. El hero dice «Paga Premium una sola vez y te regalamos 30 días de Pro» solo sin Creem; con Creem el texto del bundle
   está chico, debajo del botón. Precio, frecuencia y renovación no están juntos arriba del botón.
3. No hay preguntas frecuentes (¿se renueva solo?, ¿qué pasa si cancelo?, ¿qué pasa con mis cosas?, ¿cómo pago?).
4. No hay imágenes reales de myLand (efectos, stickers, insignia): todo es texto y tildes.
5. Pro para quien no es Premium dice «Empieza con Premium»: está bien, pero no explica que es el mismo checkout.
6. Estética de /pro (fondo #111114, radiales lima/azul, tipografía del sistema) no sigue la identidad pedida
   (#0a0a0c, verde #d4f0c4, rosa #ff408d, Newsreader, Space Mono).
