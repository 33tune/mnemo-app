# Prototipos y recorridos de compra (2026-12-21)

> **Decisiones del 2026-12-21 (mandan sobre lo de abajo):** se descartaron el checklist «Tu mes Pro», los avisos
> del primer cobro (D-7 / D-3, mails, notificaciones), las ofertas después del primer like o favorito, la encuesta
> al volver del checkout, la vista previa de la card en el paywall y la pantalla antes de cancelar. /pro es la
> referencia; la compra directa sigue solo como experimento medido por compras e ingresos. Lo vigente está en
> `IMPLEMENTATION_ROADMAP.md`.

**Lienzo navegable (privado, solo para ti):** https://claude.ai/artifact/27uZZyffxBocSUBS8EJBe8
10 pantallas de celular (390×844) con el look de ventas v4 (`src/styles/sales.css`: papel, tinta, sombra dura,
resaltador, sellos, Grandstander + Caveat) y el zorrito real (`public/mascot/`). Cada pantalla tiene botón Play:
los botones navegan entre pantallas y los selectores funcionan (efectos, reproductores, checklist, resultado del pago).
Es una maqueta: no toca el código de la app. Los números entre corchetes ([N]) son lugares para datos reales.

## Recorridos
```
A. Nuevo sin Premium:  candado de efecto ─► 1 Paywall con tu card ─► 6 Antes de pagar ─► Compra lista ─► 7 Tu mes Pro
B. Momento de logro:   primer favorito ─► 2 Logro ─► 1 Paywall con tu card ─► …
C. Quiere Pro:         candado de música ─► 3 Paywall Pro (bundle) ─► 6 ─► 7
                       etiqueta PRO en otro perfil ─► 4 Vitrina ─► 3 ─► …
D. Compara:            cualquier paywall ─► «Ver todos los planes» ─► 5 /pro ─► 6
E. Fin de la prueba:   día 23 ─► 8 Aviso D-7 ─► «Seguir» (nada más) | «Cancelar» ─► 9 Cancelar ─► 10 Sala guardada
```

## Pantallas
| # | Pantalla | Qué cambia vs. hoy | Principio | Métrica |
|---|---|---|---|---|
| 1 | **Paywall Premium con tu card** | Muestra la card de la persona con el efecto que tocó (chips Holo/Glitter/Aura para probar). Botón principal **compra directa** «Obtener Premium · 4,99»; «Ver todos los planes» secundario. Aclara que es vista previa. | Propiedad, identidad | `checkout_open` por expuesto (E1, E2) |
| 2 | **Momento de logro** | Nuevo. Al recibir el primer favorito/like: su @ con la insignia. Reemplaza parte del anuncio `ad`. Sale 1 vez. | Contextual, identidad | apertura → paywall → checkout (E3) |
| 3 | **Paywall Pro (música)** | El reproductor sonando en su sala, con selector WMP/iPod/Cassette. Explica el bundle en una caja: «Hoy 4,99 … después 3,49/mes solo si sigues. Te avisamos 7 días antes». | Preview, transparencia | `checkout_open` desde `music` |
| 4 | **Vitrina de Pro** | Nuevo. Se abre desde la etiqueta PRO de otro perfil: 4 demos (canción, mascotas, alcance, más lugar). | Ver en otros | visitas → checkout |
| 5 | **/pro (tabla de planes)** | Sobre v4: total aproximado con impuestos bajo el botón; Pro con demo del reproductor; «Te avisamos 7 días antes»; preguntas «¿Qué pasa con mis cosas si dejo Pro?» y tarjeta internacional. | Precio total, confianza | /pro → checkout |
| 6 | **Antes de pagar → compra lista** | Nuevo paso de 1 pantalla: desglose (≈ total con impuestos), fecha del primer cobro de Pro, aviso de tarjeta. Si vuelve sin pagar: «¿Qué pasó?» de 1 toque. Al pagar: su card con insignia y holo + «Ver mi mes Pro». | Precio total, menos rechazos | checkout → compra, `checkout_feedback` |
| 7 | **Tu mes Pro** | Nuevo. Checklist de 5 (1 ya hecho) con progreso; fecha de renovación visible. | Gradiente de meta, activación | `trial_step`, prueba → pago |
| 8 | **Aviso D-7** | Nuevo. Fecha, precio, lo que usó este mes; [Seguir] [Cancelar] del mismo tamaño. | Transparencia, recibo de valor | `renewal_notice`, contracargos |
| 9 | **Cancelar Pro** | Nuevo paso antes del portal: qué conserva, qué queda guardado. Sin culpa. | Dotación honesta | `cancel_flow` |
| 10 | **Sala guardada** | Reemplaza «Guardamos tus cosas» de 3 días: lo de Pro guardado 90 días, con lo que hay adentro. | Dotación, recuperación | regreso a Pro a 30/90 días |

## Alternativas con diferencia estratégica real
- **Compra directa (1) vs. pasar por /pro (v4)**: es la decisión más importante y no se resuelve opinando: E1.
- **Vista previa en el paywall (1) vs. dejar armar y cobrar al publicar**: la segunda tiene más efecto IKEA pero
  rompe tu decisión de no aplicar nada sin pagar. La propuesta es la primera.
- No hay alternativas para 7–10: son mejores prácticas para una cohorte de ~30 personas, no se pueden testear.

## Qué no cambia
Precios, Creem, la tabla de 2 planes de v4, la memoria de fatiga, el zorrito y la estética de ventas. Fundador sigue oculto.
