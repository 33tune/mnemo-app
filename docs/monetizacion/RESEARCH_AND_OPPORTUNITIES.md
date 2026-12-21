# Investigación y oportunidades (2026-12-21)

> **Decisiones del 2026-12-21 (mandan sobre lo de abajo):** se descartaron el checklist «Tu mes Pro», los avisos
> del primer cobro (D-7 / D-3, mails, notificaciones), las ofertas después del primer like o favorito, la encuesta
> al volver del checkout, la vista previa de la card en el paywall y la pantalla antes de cancelar. /pro es la
> referencia; la compra directa sigue solo como experimento medido por compras e ingresos. Lo vigente está en
> `IMPLEMENTATION_ROADMAP.md`.

No repite `investigacion.md` (17/12, ~60 fuentes con links): la usa como base y suma lo que faltaba (propiedad
psicológica, señales de identidad, bienes virtuales, hábito, prueba inversa). Etiquetas: **[Exp]** experimento o
estudio revisado · **[Caso]** dato de una empresa · **[Bench]** benchmark de proveedor (correlación, no causa) ·
**[Hip]** hipótesis propia, hay que probarla.

## 1. Veredicto por principio, aplicado a myLand

| Principio | Evidencia | ¿Aplica en myLand? | Cómo |
|---|---|---|---|
| **Señales de identidad / autoexpresión** | Berger y Heath 2007 [Exp]: la gente diverge en los dominios que comunican identidad. Lehdonvirta 2009: en bienes virtuales pesan los atributos hedónicos y sociales (estatus, rareza, visibilidad) además de los funcionales. Snapchat+, Discord [Caso]. Datos propios: pagan los 12–28x más sociales. | **Sí, es el eje.** | Vender "cómo te ven" (insignia al lado del @, card que brilla en Explorar, posts arriba en el Feed). Cada beneficio con el lugar donde otros lo ven. |
| **Propiedad psicológica / efecto IKEA** | Norton, Mochon y Ariely 2012 [Exp]: más valor a lo que uno armó (si lo terminó). Peck y Shu 2009 [Exp]: tocar/manipular aumenta la sensación de propiedad. Morewedge et al. 2021 (*J. of Marketing*) [revisión]: en lo digital la propiedad se traslada a lo que uno controla y personaliza. | **Sí, la palanca más subutilizada.** | El paywall muestra **su propia card** con el efecto (vista previa dentro del paywall, sin aplicarlo: respeta la decisión de no aplicar nada sin pagar). |
| **Dotación / aversión a la pérdida** | Kahneman, Knetsch y Thaler 1990 [Exp]; magnitud discutida (Gal y Rucker 2018). | **Sí, solo para retener.** | Al vencer Pro: "tu sala Pro queda guardada" (no borrar a los 3 días). Nunca amenazas falsas. |
| **Paywall contextual vs. automático** | Datos propios [Caso]: anuncio ~0,2% vs. contextuales 1–6%. Industria coincide [Bench]. | **Sí.** | Menos `ad`/`general`; momentos de logro y candados. |
| **Prueba gratis con renovación automática** | Miller, Sahni y Strulov-Shlain 2026 [Exp, campo, 2,1 M]: la renovación automática baja la aceptación y deja −10% de suscriptores a 2 años. RevenueCat [Bench]: muchas cancelaciones el día 0 de la prueba. | **Sí, con transparencia.** No se puede cambiar Creem ahora. | Aviso propio D-7 y D-3 con lo que usó, cancelar fácil; experimento sin renovación automática en fase 3. |
| **Activación durante la prueba / gradiente de meta** | Kivetz, Urminsky y Zheng 2006 [Exp]: se acelera al acercarse a la meta; progreso dado de regalo ayuda. Prueba inversa (Toggl, Amplitude, Userpilot) [Caso/Bench, cifras inconsistentes]: funciona si la persona **usa** lo premium y si la bajada no rompe su trabajo. | **Sí.** | Checklist "Tu mes Pro" (música, mascota, post con caja, guardar sala) con 1 de 4 ya marcado. |
| **Hábito** | Lally et al. 2010 [Exp]: el hábito se forma con repetición en contexto estable, mediana ~66 días (mucha variación). | **Parcial.** 30 días no alcanzan para un hábito; sí para que Pro quede "puesto" en el perfil. | Que Pro deje cosas visibles y persistentes (música, mascota) más que acciones diarias. |
| **Prueba social** | Goldstein, Cialdini y Griskevicius 2008 [Exp], réplica parcial (Bohner y Schlüter 2014). | **Con límites.** | Solo datos verdaderos y cercanos ("X cards con holo en Explorar"). Con ~40 pagos, nada de "miles eligieron Pro". |
| **Anclaje** | Tversky y Kahneman 1974; réplicas débiles con anclas irrelevantes (Maniadis, Tufano y List 2014). | **Con límites.** | Ancla relevante: Premium 4,99 una vez al lado de Pro 3,49/mes. Sin precios tachados inventados. |
| **Señuelo** | Huber et al. 1982; Frederick, Lee y Baskin 2014: el efecto casi desaparece con opciones reales. | **No.** | No agregar un tercer plan para empujar. Fundador sigue oculto. |
| **Status quo / defaults** | Samuelson y Zeckhauser 1988; Johnson y Goldstein 2003 [Exp]. | **Sí, del lado honesto.** | Default = conservar lo que armó; la renovación ya es default: compensar con aviso claro. |
| **Precio por día ("centavos por día")** | Gourville 1998 [Exp]. | **Débil acá.** | 3,49/mes ya es chico; "0,12 USD por día" puede sonar a truco. No priorizar. |
| **Preview premium / soft paywall** | [Caso/Bench] Superwall, Adapty: probar antes de pagar sube la conversión; sin estudios controlados públicos. | **Sí, en la forma "ver en tu card".** | Ver arriba (propiedad). |
| **Retención de suscripción** | RevenueCat [Bench]: mensual pierde más que anual; mejor retención en quienes pagaron después de usar. | **Sí, más adelante.** | Plan anual solo para quien ya pagó 1 mes de Pro (fase 3). |
| **Patrones oscuros** | Luguri y Strahilevitz 2021 [Exp]: funcionan a corto plazo; regulación 2026 (UE, ECA Digital Brasil, FTC). | **No.** | Ni urgencia falsa, ni cancelación escondida, ni "confirmshaming". |

## 2. Oportunidades priorizadas
Impacto sobre ingresos / esfuerzo / confianza (A, M, B). Todo es [Hip] hasta medirlo.

| # | Oportunidad | Base | Imp. | Esf. | Conf. |
|---|---|---|---|---|---|
| O1 | **Arreglar la medición** (aplicar la migración de `paywall_close`; eventos de prueba y uso de Pro). | Auditoría §3.1 | habilita todo | B | A |
| O2 | **Proteger la cohorte de enero**: checklist "Tu mes Pro", aviso D-7/D-3 con lo que usó, cancelar fácil, y **guardar** (no borrar) lo de Pro al vencer. | Activación, transparencia, dotación | A | M | M–A |
| O3 | **Botón de compra directa en el paywall Premium** (además de "Ver planes"), en A/B contra v4. | Auditoría §2 (4,7% → 2,5%) | A | B | M |
| O4 | **"Mírala en tu card"**: el paywall de efectos/stickers muestra su card con el efecto puesto. | Propiedad, identidad | A | M | M |
| O5 | **Menos anuncios automáticos**: no mostrar `general` (Pro) a quien no tiene Premium; reemplazar `ad` por momentos de logro (primer like/favorito recibido, card publicada). | Contextual > automático | M | B | M |
| O6 | **Vitrina de Pro**: mostrar música/mascotas/alcance funcionando (perfiles Pro reales con permiso, demo en Widgets) en vez de texto. | Identidad, preview | M | M | M |
| O7 | **Precio total aproximado con impuestos** antes del checkout + aviso de tarjeta internacional. | Baymard, LatAm | M | B | M |
| O8 | Prueba sin renovación automática / plan anual para ex-Pro / medios de pago locales. | Miller et al. 2026; RevenueCat | A–M | A | B–M (fase 3, necesita Creem) |

## 3. Ideas descartadas (y por qué)
- **Tercer plan señuelo o reactivar Fundador como ancla**: evidencia débil y suma confusión.
- **Contadores, "oferta por tiempo limitado", descuentos permanentes de "último día"**: patrón oscuro, público joven.
- **Bloquear lo social (likes, Feed) detrás de pago**: es lo que retiene (76% vs. 7%); cobrar ahí rompe el motor.
- **Más paywalls automáticos para subir exposición**: el anuncio ya es 2/3 de la exposición y el que peor convierte.
- **Aplicar lo Premium en el editor y recortar al publicar** (H5 del 17/12): lo descartó el usuario; O4 consigue
  el efecto de propiedad sin aplicarlo.
- **Bajar el precio de Premium** (por ahora): no hay datos de que el precio sea el freno; las pérdidas medibles están
  en los pasos antes del checkout y dentro de Creem. Se revisa cuando O1 dé motivos de abandono.

## 4. Referencias nuevas (las demás, en `investigacion.md` §10)
- Berger, J., y Heath, C. (2007). Where Consumers Diverge from Others: Identity Signaling and Product Domains.
  *Journal of Consumer Research*, 34(2), 121–134.
- Lehdonvirta, V. (2009). Virtual item sales as a revenue model: identifying attributes that drive purchase decisions.
  *Electronic Commerce Research*, 9(1–2), 97–113. https://link.springer.com/content/pdf/10.1007/s10660-009-9028-2.pdf
- Morewedge, C. K., Monga, A., Palmatier, R. W., Shu, S. B., y Small, D. A. (2021). Evolution of Consumption: A
  Psychological Ownership Framework. *Journal of Marketing*, 85(1), 196–218.
  https://faculty.wharton.upenn.edu/wp-content/uploads/2016/11/evolution-of-consumption.pdf
- Peck, J., y Shu, S. B. (2009). The Effect of Mere Touch on Perceived Ownership. *Journal of Consumer Research*,
  36(3), 434–447.
- Lally, P., van Jaarsveld, C., Potts, H., y Wardle, J. (2010). How are habits formed: Modelling habit formation in the
  real world. *European Journal of Social Psychology*, 40(6), 998–1009.
- Prueba inversa (fuentes comerciales, cifras inconsistentes): https://amplitude.com/en-us/blog/reverse-trial ·
  https://userpilot.com/blog/freemium-to-premium
