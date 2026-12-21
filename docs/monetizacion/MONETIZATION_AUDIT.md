# Auditoría de monetización (2026-12-21, solo lectura)

> **Decisiones del 2026-12-21 (mandan sobre lo de abajo):** se descartaron el checklist «Tu mes Pro», los avisos
> del primer cobro (D-7 / D-3, mails, notificaciones), las ofertas después del primer like o favorito, la encuesta
> al volver del checkout, la vista previa de la card en el paywall y la pantalla antes de cancelar. /pro es la
> referencia; la compra directa sigue solo como experimento medido por compras e ingresos. Lo vigente está en
> `IMPLEMENTATION_ROADMAP.md`.

Datos de producción leídos con SELECT; código de `main` (ventas v4, en vivo desde el 2026-12-19 ~21:00 UTC).
Amplía `auditoria-embudo.md` e `inventario-paywalls.md` (17/12): lo ya arreglado en v4 no se repite.

## 1. Qué se vende de verdad (no lo que dice el brief)
| Plan | Real | Diferencia con el brief |
|---|---|---|
| Free | Cuentas desde el 9/12: 0 stickers, 0 imágenes, sin efectos ni diseño de post. Cuentas viejas: 10/10 o 3/3. Todo lo social es gratis (likes, favoritos y escribir piden verificación). | — |
| Premium | **4,99 USD** una vez (+ impuestos), Creem. Insignia verificada, efectos de card, 3 stickers, 3 imágenes de sala, diseño de post (letra, color, globo, animación) y 2 diseños guardados, temas Pocket. Una vez por cuenta trae 30 días de Pro. | CLAUDE.md todavía dice 3,99 (era el precio de Paddle). |
| Pro | **3,49 USD/mes**, solo se compra con Premium (bundle). 15 imágenes, 15 stickers, música con reproductor, mascotas (sala y posts), posts más arriba en el Feed, 450 caracteres con cajas y blinkies, Mis salas (3), Note it sin límite. | "Textos personalizados" y "mejores temas" son de **Premium**, no de Pro. Pro no tiene "widgets" propios: Widgets lo ven todos; reproductor y mascotas son Pro. |
| Fundador | 7,49 USD/mes, oculto con Creem. | — |

## 2. Números (personas únicas)
**Ingresos**
- Creem (15–20/12): 18 compras del bundle, 95,67 USD cobrados con impuestos, 0 reembolsos.
- Suscripciones pagando hoy: 11 de Paddle activas (Pro/Fundador viejos). Las 34 restantes son pruebas.
- **Semana del 11/01/2027: vencen 30 pruebas que no cancelaron** (14 Creem + 16 Paddle; ya cancelaron 2 + 2).
  Si todas pagan, +~105 USD/mes antes de impuestos: **es el evento de ingresos más grande del próximo mes** y hoy no
  tiene ningún tratamiento propio (ni aviso, ni activación, ni recuperación).

**Embudo antes y después de v4**
| Ventana | Horas | Vieron paywall | Fueron a /pro | Abrieron checkout | Compras |
|---|---|---|---|---|---|
| 16/12 02:00 → 19/12 21:00 (v3, checkout desde el paywall) | 91 | 3.101 | 90 | 147 (**4,7%**) | 12 (0,39%) |
| 19/12 21:00 → 21/12 (v4, paywall → /pro → checkout) | 29 | 1.149 | 49 | 29 (**2,5%**) | 2 (0,17%) |

- La caída de apertura de checkout es significativa (z ≈ 3,2). La de compras no se puede afirmar (z ≈ 1,1, 14 casos).
  Confusores: el 16/12 fue el lanzamiento de Creem (demanda acumulada) y v4 lleva solo 29 h.
  Lectura: **el paso extra por /pro casi seguro cuesta clics**; falta ver si filtra curiosos y la compra se mantiene.
- Checkout → compra ~7–8% en los dos períodos: el agujero más grande sigue estando dentro de Creem.

**Exposición por origen en v4 (personas)**: anuncio Premium automático (`ad`) 630 · anuncio Pro automático (`general`)
409 · `music` 136 · `stickers` 124 · `plans` 100 · `cardFx` 98 · `postDesign` 89 · `poster` 61 · `pocket` 53.
Checkouts por origen: `ad` 8, **`studio` 7** (Estudio Pro), `stickers` 6, `music` 3, `poster` 3.
- 2 de cada 3 personas expuestas lo son por un paywall que no pidieron. El anuncio Pro `general` se muestra a gente
  que no puede comprar Pro sin antes comprar Premium.

## 3. Problemas reales (por impacto)
1. **No vemos los cierres.** `paywall_close` y `paywall_nudge` no están en la lista de `public.track()`: la migración
   `20261217120000_track_paywall_close.sql` está en el repo pero **nunca se aplicó**. Toda la memoria de cierres de v4
   funciona (es local), pero no hay ni un dato de clics, cierres ni tiempo en paywall. **Arreglado el 2026-12-21 02:24 UTC**
   (migración aplicada con OK; se guardan desde ahí).
2. **La cohorte de pruebas de enero no tiene red.** Sin aviso propio antes del primer cobro, sin recorrido de
   activación de Pro durante la prueba, y al vencer lo de más se **borra a los 3 días** (`pro_locked`). Riesgos:
   contracargos y reclamos (público joven, cobro sorpresa), Pro que nunca se usó (= cancelación) y pérdida del trabajo
   (mata la recuperación posterior).
3. **v4 agregó un paso** entre el paywall y el pago (ver tabla).
4. **Pro no se puede comprar solo** y no tiene una superficie que lo demuestre: el valor de Pro (música, mascotas,
   alcance) casi no se ve antes de pagar; el anuncio `general` lo vende con texto.
5. **El paywall habla del plan, no de su card.** Con el bloqueo duro (decisión del usuario), la persona nunca ve su
   propia card con holo o stickers antes de pagar: se pierde el efecto de propiedad, el más fuerte en un producto de
   identidad.
6. **No se mide**: fallo/abandono dentro de Creem, uso de funciones Pro durante la prueba, conversión prueba → pago,
   MRR, churn. `/admin › Pagos` tiene el embudo diario pero no cohortes de prueba ni MRR.
7. CLAUDE.md desactualizado en pagos (3,99/Paddle como si fuera lo vigente). Solo documentación.

## 4. Lo que está bien y no hay que tocar
- Memoria de fatiga (auto 72 h → 7 días → nunca tras 3 cierres; contextual siempre) y recordatorio liviano.
- /pro v4: precio, renovación y cancelación juntos; preguntas frecuentes honestas; sellos de garantía.
- Lo social gratis. Premium como compra única de identidad (insignia + efectos) es un buen producto de entrada.
- Cancelar Pro desde /pro › Administrar, y Premium queda.
