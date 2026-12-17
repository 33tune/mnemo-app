# Investigación: psicología de compra, paywalls y checkout para Premium y Pro

Fecha: 2026-12-17. Alcance: síntesis de evidencia publicada (papers, reportes de industria, normas) aplicada a una app
social de identidad personal (card + sala + muro/feed), ~10k cuentas, mayoría adolescentes y jóvenes, 85% en celular,
hispanohablante (LatAm), ~40 personas que pagan. Complementa `docs/monetizacion/auditoria-embudo.md` (datos propios).

**Cómo leer las etiquetas**

- **[Experimental]**: experimento controlado o estudio revisado por pares.
- **[Caso comercial]**: dato que publica una empresa sobre sí misma.
- **[Benchmark de industria]**: datos agregados de un proveedor (RevenueCat, Adapty, Baymard, etc.). Son observacionales:
  muestran correlaciones en su base de clientes, no causas.
- **[Hipótesis]**: razonamiento propio, sin evidencia directa. Hay que probarlo.

Regla aplicada: cada número lleva su link. Si algo no se pudo verificar, dice **"no verificado"**. Varias páginas
primarias (Baymard, RevenueCat, Stripe, BFI) no se pudieron abrir directamente desde este entorno; en esos casos el dato
viene del resumen del buscador sobre la página oficial y está señalado.

---

## 1. Resumen ejecutivo

1. **Lo que se vende es estatus y expresión, no utilidad.** Quienes pagan son los más sociales (12x posts, 20x likes).
   La evidencia de apps sociales de pago (Snapchat+, Telegram Premium, la tienda de Discord) muestra lo mismo: pagan
   unos pocos por destacarse o personalizar. El texto de venta tiene que hablar de "cómo te ven", no de listas de
   funciones. [Caso comercial + Hipótesis]
2. **El efecto IKEA y el efecto dotación juegan a tu favor *solo si la persona ya construyó algo*.** El valor sube con
   el trabajo propio *terminado* ([Norton, Mochon y Ariely 2012](https://dash.harvard.edu/handle/1/12136084)). Hoy las
   cuentas nuevas tienen 0 stickers y 0 imágenes: el paywall corta la inversión antes de que exista. Conviene dejar
   que construyan algo y cobrar por *mantenerlo o publicarlo*. [Experimental → Hipótesis]
3. **La prueba que se renueva sola (Premium → 30 días de Pro) tiene riesgo comercial y legal.** El mejor experimento de
   campo disponible (2,1 millones de lectores de un diario) encontró que la renovación automática bajó la aceptación de
   la oferta y dejó **10% menos suscriptores a dos años**
   ([Miller, Sahni y Strulov-Shlain, 2026](https://marketing.wharton.upenn.edu/wp-content/uploads/2026/02/Strulov-Shlain-Avner-PAPER-Subscriptions.pdf)).
   Con público adolescente, además, la renovación tiene que ser transparente y fácil de cancelar. [Experimental]
4. **El cuello de botella está en el checkout, no en el paywall.** Según la auditoría propia, 85% de quienes abren el
   checkout no pagan. En LatAm las causas documentadas son: costo que aparece tarde (impuestos), precio en dólares,
   tarjetas no habilitadas para compras internacionales o en línea y rechazos de bancos emisores. [Benchmark de industria]
5. **"+ impuestos" es la causa nº 1 de abandono que se puede arreglar.** Baymard pone el costo extra que aparece tarde
   como el principal motivo de abandono por diseño (~40%, [Baymard](https://baymard.com/lists/cart-abandonment-rate)).
   Muestra el precio final, o un aproximado, antes del checkout. [Benchmark de industria]
6. **Los paywalls contextuales (al tocar una función) convierten mucho mejor que el anuncio automático**: también lo
   dicen tus propios datos (anuncio 0,2% vs. paywalls por intención 1–6%). La industria coincide en que el contexto
   importa, aunque no hay un estudio controlado de "contextual vs. genérico" fuera de casos de empresas. [Caso comercial]
7. **No hay evidencia controlada sobre el intervalo ideal para volver a mostrar un paywall.** "72 h y después 7 días"
   es un punto de partida razonable para el paywall *no pedido*. Lo que sí está claro: el que la persona abre tocando un
   candado nunca se bloquea, y en checkout abandonado se recontacta rápido (1–24 h). Hay que medirlo con un grupo de control.
   [Hipótesis]
8. **Varios "clásicos" de la psicología de compra se replican mal**: el exceso de opciones (efecto ≈ 0 en un
   meta-análisis, significativo en otro con moderadores), el señuelo y el anclaje con números irrelevantes. Úsalos con
   cuidado y midiendo. [Experimental, con problemas de réplica]
9. **Los patrones oscuros funcionan a corto plazo y son un riesgo serio.** Duplican las altas en experimentos
   ([Luguri y Strahilevitz 2021](https://academic.oup.com/jla/article/13/1/43/6180579)), pero las versiones agresivas
   generan rechazo, y en 2026 la regulación se endureció: botón de desistimiento en la UE, ECA Digital en Brasil
   (menores), nueva norma de la FTC en preparación. [Experimental + normativa]
10. **Las tres palancas con mejor relación impacto/esfuerzo**: (a) precio final con impuestos y en moneda local
    aproximada antes de pagar; (b) cambiar el anuncio automático por momentos de intención; (c) aviso de renovación
    claro, con recordatorio antes del primer cobro de Pro. [Hipótesis]

---

## 2. Principios de psicología de compra

Contexto que filtra todo: **precio bajo** (3,99 / 3,49 USD), **compra emocional y de identidad**, **público joven**
(muchas veces sin tarjeta propia), **celular** y **moneda extranjera**. Con precios bajos, el "dolor de pagar" pesa más
por la fricción (tarjeta, dólares, impuestos) que por el monto.

| Principio | Qué dice la evidencia | Tipo | Fuente | ¿Aplica? | Cómo aplicarlo concretamente |
|---|---|---|---|---|---|
| **Valor percibido vs. costo percibido** | La compra ocurre cuando el beneficio percibido supera el costo total percibido (precio + esfuerzo + riesgo). En experimentos, la arquitectura de la decisión pesó más que el precio. | Experimental (indirecto) | [Luguri y Strahilevitz 2021](https://academic.oup.com/jla/article/13/1/43/6180579) | **Sí** | Bajar el costo no monetario: menos pasos, precio final claro, garantía visible. Subir el valor percibido: mostrar *su* card con el efecto puesto, no una genérica. |
| **Aversión a la pérdida** (Kahneman y Tversky) | Las pérdidas pesan más que las ganancias equivalentes. Gal y Rucker (2018) sostienen que la evidencia está sobrevendida y depende del contexto; Simonson y Kivetz aceptan que "es menos robusta y universal de lo que se suponía". | Experimental (debatido) | [Kahneman y Tversky 1979](https://doi.org/10.2307/1914185); [Gal y Rucker 2018](https://papers.ssrn.com/abstract=3049660); [comentario de Simonson y Kivetz](https://www.gsb.stanford.edu/faculty-research/publications/bringing-contingent-loss-aversion-down-earth-comment-gal-ruckers) | **Parcial** | Aplica cuando algo *ya es suyo* (Pro que termina, efectos que se apagan). No sirve para inventar pérdidas. El aviso «Tu Pro terminó» con lo concreto que se apaga es legítimo; los contadores falsos no. |
| **Efecto dotación** | Se pide más por algo propio que lo que se pagaría por obtenerlo. En el experimento de las tazas se intercambiaron muchas menos de las esperadas, y el efecto persistió con experiencia de mercado. | Experimental | [Kahneman, Knetsch y Thaler 1990](https://web.mit.edu/curhan/www/docs/Articles/15341_Readings/Behavioral_Decision_Theory/Kahneman_et_al_1990_Experimental_tests.pdf) | **Sí, fuerte** | Los 30 días de Pro generan dotación: al final, la persona "pierde" música y mascotas que ya usó. Por eso el fin de la prueba tiene que mostrar *lo que armó*, no un precio. |
| **Efecto IKEA** | Se valora más lo que uno construye, **siempre que lo termine**. Si se destruye o no se completa, el efecto desaparece. Vale para novatos y expertos. | Experimental | [Norton, Mochon y Ariely 2012](https://dash.harvard.edu/handle/1/12136084) | **Sí, central** | La sala y la card *son* trabajo propio. Cobrar *antes* de que construyan (0 stickers, 0 imágenes) desaprovecha el efecto. Hipótesis: dejar armar con lo Premium en borrador y cobrar al publicar. Ojo: choca con la decisión vigente de no hacer "se ve solo en tu editor" (ver §9). |
| **Anclaje** | Un número previo sesga estimaciones (Tversky y Kahneman 1974). La versión "anclas arbitrarias cambian la disposición a pagar" (Ariely, Loewenstein y Prelec 2003) se replicó con un efecto bastante menor. | Experimental (réplica parcial) | [Tversky y Kahneman 1974](https://doi.org/10.1126/science.185.4157.1124); [Maniadis, Tufano y List 2014](https://econpapers.repec.org/RePEc:feb:natura:00457) | **Parcial** | Anclas *relevantes* sí: Fundador al lado de Pro, o "Premium + 30 días de Pro (valor 3,49)". No confiar en anclas arbitrarias. |
| **Contabilidad mental / dolor de pagar** | Pagar duele, y ese dolor se "acopla" al consumo. Se prefiere pagar por adelantado y en tarifa plana: lo ya pagado se disfruta "como gratis". | Experimental (modelo + encuestas) | [Prelec y Loewenstein 1998](https://ideas.repec.org/a/inm/ormksc/v17y1998i1p4-28.html); [Thaler 1985](https://doi.org/10.1287/mksc.4.3.199) | **Sí** | El pago único de Premium encaja bien (se paga una vez y se disfruta "gratis"). En Pro, el dolor se repite cada mes: el cobro tiene que venir acompañado de un recordatorio de valor ("este mes tus posts se vieron X veces"). |
| **"Centavos por día"** | Reencuadrar un costo como un monto diario chico lo hace más aceptable, porque se compara con gastos triviales. **Se invierte con montos grandes.** El precio periódico también aumenta la percepción de beneficios. | Experimental | [Gourville 1998](https://ideas.repec.org/a/oup/jconrs/v24y1998i4p395-408.html); [Atlas y Bartels 2018](https://home.uchicago.edu/~bartels/papers/Atlas-Bartels-2018-JCR.pdf) | **Parcial** | 3,49 USD/mes ≈ 0,12 USD/día ≈ 0,81 USD/semana (cálculo propio). En dólares, "12 centavos de dólar por día" puede sonar raro en LatAm. Mejor comparar con algo local ("menos que un alfajor por semana") y probarlo. |
| **Exceso de opciones** | El estudio de las mermeladas (30% vs. 3% de compra con 6 vs. 24 sabores) no se replicó bien. Scheibehenne et al. (2010), con 50 experimentos: efecto promedio ≈ 0 y mucha variación. Chernev et al. (2015), con 99 observaciones y moderadores: efecto significativo cuando la elección es compleja, la tarea difícil, la preferencia incierta o el objetivo es minimizar esfuerzo. | Experimental (controvertido) | [Iyengar y Lepper 2000](https://faculty.washington.edu/jdb/345/345%20Articles/Iyengar%20&%20Lepper%20(2000).pdf); [Scheibehenne et al. 2010](https://ideas.repec.org/a/oup/jconrs/v37y2010i3p409-425.html); [Chernev et al. 2015](https://www.kellogg.northwestern.edu/faculty/research/detail/2015/when-product-assortment-leads-to-choice-overload-a-conceptual) | **Parcial** | Las condiciones de Chernev se cumplen acá: celular, adolescente, preferencia incierta, objetivo de mínimo esfuerzo. Mostrar **una** oferta por paywall (la que corresponde al contexto) y dejar la comparación completa para /pro. |
| **Fatiga de decisión / agotamiento del ego** | La réplica multilaboratorio preregistrada del agotamiento del ego dio d = 0,04 (IC 95% −0,07 a 0,15), prácticamente cero. | Experimental (no replicado) | [Hagger et al. 2016](https://research-portal.uu.nl/en/publications/a-multilab-preregistered-replication-of-the-ego-depletion-effect/) | **No como mecanismo** | No justificar "mostrar el paywall cuando están cansados". Sí vale el argumento práctico: menos pasos y menos lectura. |
| **Sesgo del presente** | Se sobrevalora lo inmediato y se subestima la propia inercia futura. En gimnasios, quienes eligieron cuota mensual pagaron ~70% más que con pago por visita. | Experimental / de campo | [O'Donoghue y Rabin 1999](https://doi.org/10.1257/aer.89.1.103); [DellaVigna y Malmendier 2006](https://ideas.repec.org/a/aea/aecrev/v96y2006i3p694-719.html) | **Sí (con cuidado ético)** | Explica por qué las pruebas con renovación automática "funcionan" al principio. Con menores, aprovechar la inercia es justo lo que regulan las normas nuevas (§3, §8). Usar la gratificación inmediata a favor: que lo Premium se vea en el acto. |
| **Statu quo / opción por defecto** | Las opciones por defecto cambian mucho las decisiones (donación de órganos). Se tiende a quedarse en lo que ya está. | Experimental / de campo | [Samuelson y Zeckhauser 1988](https://doi.org/10.1007/BF00055564); [Johnson y Goldstein 2003](https://doi.org/10.1126/science.1091721) | **Sí** | El defecto actual es "gratis". Defectos legítimos: plan preseleccionado en /pro, o que al terminar la prueba quede Premium (ya pagado) y Pro se apague *salvo que confirme* (ver §9, H3). |
| **Gradiente de meta** | Se acelera al acercarse a la meta. Una tarjeta de 12 sellos con 2 de regalo se completó más rápido que una de 10 vacía (mediana de 10 vs. 15 días). | Experimental / de campo | [Kivetz, Urminsky y Zheng 2006](https://business.columbia.edu/faculty/research/goal-gradient-hypothesis-resurrected-purchase-acceleration-illusionary-goal) | **Sí (para activación)** | Barra de "card completa" que arranque con progreso hecho, y Premium como el último 20% ("tu card está al 80%: efectos e insignia la terminan"). |
| **Compromiso y coherencia** | Aceptar un pedido chico aumenta la probabilidad de aceptar uno mayor ("pie en la puerta"). Los meta-análisis muestran efectos modestos y variables. | Experimental | [Freedman y Fraser 1966](https://doi.org/10.1037/h0023552); [Burger 1999](https://doi.org/10.1207/s15327957pspr0304_2) | **Parcial** | Escalera natural: card → primer post → favoritos → Premium (pago único, chico) → Pro. No pedir Pro a quien nunca pagó nada. |
| **Ansiedad de compra / riesgo** | Comprar en un sitio desconocido con tarjeta, en dólares, genera desconfianza. En las encuestas de Baymard, la desconfianza es uno de los motivos de abandono. | Benchmark de industria | [Baymard](https://baymard.com/lists/cart-abandonment-rate) (porcentaje exacto no verificado) | **Sí, fuerte** | Garantía de 14 días junto al botón, "cancelas cuando quieras desde tu perfil", el nombre del procesador visible y qué va a decir el resumen de la tarjeta. |
| **Señales de confianza / prueba social** | La prueba social funciona en algunos contextos. El estudio clásico de las toallas de hotel (norma descriptiva) se replicó solo en parte: la norma no fue mejor que el mensaje estándar. | Experimental (réplica parcial) | [Goldstein, Cialdini y Griskevicius 2008](https://doi.org/10.1086/586910); [Bohner y Schlüter 2014](https://pmc.ncbi.nlm.nih.gov/articles/PMC4118982) | **Parcial** | Prueba social *real y concreta*: cards Premium de gente que conocen, insignia visible en el Feed. Nunca contadores inventados. |
| **Señuelo / dominancia asimétrica** | Agregar una opción claramente peor que la objetivo aumenta la elección de la objetivo. Frederick, Lee y Baskin (2014) no encontraron el efecto en varias réplicas, y a veces apareció el efecto inverso ("repulsión"). Parece funcionar sobre todo con atributos numéricos y dominancia evidente. | Experimental (frágil) | [Huber, Payne y Puto 1982](https://doi.org/10.1086/208899); [Frederick, Lee y Baskin 2014](https://marketing.wharton.upenn.edu/wp-content/uploads/2016/10/The-Limits-of-Attraction.pdf); [Huber et al. 2014](https://people.duke.edu/~jch8/bio/Papers/HuberPaynePutoJMR%202014.pdf) | **Débil** | No diseñar planes "señuelo". Fundador puede funcionar como ancla de precio, pero es un plan real. |
| **Efecto precio cero** | "Gratis" cambia la elección de forma desproporcionada frente a un precio bajo positivo, por el afecto positivo. | Experimental | [Shampanier, Mazar y Ariely 2007](https://ideas.repec.org/a/inm/ormksc/v26y2007i6p742-757.html) | **Sí, de dos lados** | (a) "30 días de Pro gratis" es muy atractivo. (b) Por lo mismo, pasar de 0 a cualquier precio es el salto más difícil: hacer que el primer pago sea lo más chico y simple posible (Premium). |
| **Prueba opt-in vs. opt-out** | Diario europeo (2×2×2, 1,4–2,1 M de lectores según la versión): la renovación automática redujo ~23–24% la aceptación de la promo. Cerca de la mitad de quienes aceptaron siguieron pagando. A dos años, **10% menos suscriptores**. Los suscriptores retenidos por inercia casi no leían. | Experimental / de campo | [Miller, Sahni y Strulov-Shlain 2026](https://marketing.wharton.upenn.edu/wp-content/uploads/2026/02/Strulov-Shlain-Avner-PAPER-Subscriptions.pdf); [Stanford GSB](https://gsb.stanford.edu/insights/auto-renew-snags-new-subscribers-its-not-good-way-keep-them) | **Sí** | Es la evidencia más directa sobre el bundle actual. Ver H3 en §9: probar "Pro 30 días que no se renueva solo + recordatorio para seguir" contra la renovación automática. |
| **Precios terminados en 9** | Los finales en 9 aumentaron la demanda en tres experimentos de campo, más en productos nuevos y menos combinados con carteles de "oferta". | Experimental / de campo | [Anderson y Simester 2003](https://ideas.repec.org/a/kap/qmktec/v1y2003i1p93-110.html) | **Parcial** | 3,99 ya lo usa. Con impuestos agregados, el número final (p. ej., 4,83) pierde el efecto: otro argumento para mostrar el total. |

---

## 3. Pricing y presentación de suscripciones

### 3.1 "Mensual" vs. "cada 30 días"
- **Evidencia:** no encontré ningún experimento publicado que compare "al mes" con "cada 30 días". **[Hipótesis]**
  "al mes" es más fácil de entender; "cada 30 días" es más exacto si el cobro es realmente cada 30 días (12,17 cobros
  por año, no 12). Recomendación: "**3,49 USD al mes** · se renueva cada 30 días · cancelas cuando quieras". Así es
  claro y no engaña.
- Apple y Google piden que la duración y el precio de renovación sean claros y al menos tan visibles como la prueba
  (§3.5). Aunque el producto es web, ese estándar es una buena vara.

### 3.2 Equivalentes por día o por semana
- **[Experimental]** Gourville (1998): el encuadre "centavos por día" mejora la evaluación con montos chicos y se
  invierte con montos grandes ([link](https://ideas.repec.org/a/oup/jconrs/v24y1998i4p395-408.html)). Atlas y Bartels
  (2018): el precio periódico también hace percibir más beneficios
  ([link](https://home.uchicago.edu/~bartels/papers/Atlas-Bartels-2018-JCR.pdf)).
- **[Hipótesis]** Con 3,49 USD/mes, el equivalente semanal (~0,81 USD) puede ayudar como línea secundaria. Nunca debe
  reemplazar el precio real del cobro: Google Play considera engañoso destacar un precio que no es el que se cobra
  ([política](https://support.google.com/googleplay/android-developer/answer/9900533)).

### 3.3 Renovación y cancelación: lo legal (resumen, no es asesoramiento jurídico)
| Jurisdicción | Estado a 2026-12 | Qué implica |
|---|---|---|
| **EE. UU. – FTC** | La regla "click-to-cancel" (2024) fue **anulada** por la Corte del 8.º Circuito el 8/7/2025, por motivos de procedimiento ([DLA Piper](https://dlapiper.com/en-us/insights/publications/2025/07/ftcs-click-to-cancel-rule-voided)). La FTC **reabrió el proceso** con un ANPRM publicado en marzo de 2026 ([FTC](https://www.ftc.gov/news-events/news/press-releases/2026/03/ftc-seeks-public-comment-response-advance-notice-proposed-rulemaking-regarding-negative-option); [Covington](https://www.cov.com/en/news-and-insights/insights/2026/03/ftc-launches-new-rulemaking-on-the-negative-option-rule)). Sigue vigente ROSCA (consentimiento informado y cancelación simple). Hay estados con leyes propias de renovación automática, algunas tan estrictas como la regla anulada ([GT Law](https://www.gtlaw.com/en/insights/2025/7/eighth-circuit-vacates-ftcs-click-to-cancel-rule)). | Si hay usuarios en EE. UU.: mostrar los términos antes del cobro, consentimiento expreso y cancelar tan fácil como suscribirse. |
| **UE** | Desde el **19/6/2026** rige el "botón de desistimiento" (art. 11a de la Directiva 2011/83, agregado por la 2023/2673) para contratos online con derecho de desistimiento ([Hogan Lovells](https://www.hoganlovells.com/en/publications/eu-consumer-protection-law-update-new-mandatory-withdrawal-button-what-online-traders-need-to-know); [GT Law](https://www.gtlaw.com/en/insights/2026/5/eu-consumer-law-new-withdrawal-button-requirements-for-online-contracts)). En noviembre de 2026 la Comisión propuso la **Digital Fairness Act**, con botón de cancelación de suscripciones y reglas sobre pruebas gratis y patrones oscuros. **No es ley todavía** ([Euronews](https://www.euronews.com/2026/11/11/eu-targets-subscription-traps-addictive-design-and-hidden-fees-with-new-digital-rules); [Parlamento Europeo](https://www.europarl.europa.eu/legislative-train/theme-protecting-our-democracy-upholding-our-values/file-digital-fairness-act)). Alemania y Francia ya exigen botón de cancelación. | Si hay usuarios europeos: botón de baja visible y la garantía de 14 días alineada con el derecho de desistimiento. |
| **Argentina** | Res. 316/2018 (Secretaría de Comercio): "botón de baja" visible en la página de inicio, sin registración previa, con código de baja en 24 h ([texto](https://www.argentina.gob.ar/normativa/nacional/norma-310734/texto); [modif. 271/2020](https://www.argentina.gob.ar/normativa/nacional/norma-341935/texto)). | Si aplica o no a un servicio digital del exterior: **no verificado**. Como práctica, cumplirlo cuesta poco. |
| **Brasil** | **ECA Digital** (Ley 15.211/2025), vigente desde el 17/3/2026 para servicios dirigidos a menores o de acceso probable por ellos: **prohíbe interfaces manipulativas** y cajas de recompensa ([Migalhas](https://www.migalhas.com.br/depeso/451345/eca-digital-design-viciante-vira-dever-de-prova); [Guía del Ministerio de Justicia](https://www.gov.br/mj/pt-br/assuntos/sua-protecao/sedigi/publicacoes/guia-de-seguranca-por-design.pdf)). | **Muy relevante**: el público es mayoritariamente adolescente. Nada de urgencia falsa ni de renovaciones poco claras. |
| **Apple / Google** (si algún día hay app nativa o TWA) | Apple rechaza paywalls donde la prueba se destaca más que el precio cobrado, y rechazó paywalls con interruptor de prueba ([foro de Apple](https://developer.apple.com/forums/thread/841626); [RevenueCat](https://www.revenuecat.com/blog/growth/rip-toggle-paywall.md)). Google exige informar duración de la prueba, precio posterior, cuándo se convierte y cómo cancelar, y ofrecer cancelación online fácil ([Google Play](https://support.google.com/googleplay/android-developer/answer/9900533); [blog 2020](https://android-developers.googleblog.com/2020/04/building-user-trust-through-more.html?hl=en)). | El mismo estándar en la web: precio de renovación tan visible como "gratis". |

**Conclusión práctica [Hipótesis]:** en el bundle Premium + 30 días de Pro, el paywall tiene que decir sin letra chica:
"Hoy pagas X (con impuestos). En 30 días se cobra 3,49 USD al mes salvo que canceles. Te avisamos antes." El aviso
previo no lo exige ninguna norma latinoamericana verificada acá, pero reduce contracargos, reclamos y reembolsos.

### 3.4 Planes anuales
- **[Benchmark de industria]** RevenueCat: los planes anuales tienen tasa de "renovación activa" de 83,4% vs. 39,2%
  los mensuales (SOSA 2026). Retención a un año: mediana de 28% anual vs. 11% mensual en un análisis anterior
  ([RevenueCat](https://www.revenuecat.com/blog/growth/annual-vs-monthly-renewal-rates/);
  [one-year retention](https://www.revenuecat.com/blog/growth/one-year-retention-rates-insights)). Hay selección: elige
  el plan anual quien ya está convencido.
- **[Hipótesis]** Con ~40 personas pagando, un anual de Pro (p. ej., 10 meses al precio de 12) es fácil de agregar. Sirve
  para cobrar por adelantado (contabilidad mental: "ya está pagado") y evita 11 cobros en dólares que pueden ser
  rechazados. Riesgo: un cobro único más alto (~35 USD) choca con tarjetas de adolescentes. Ofrecerlo solo a quien ya
  pagó Pro al menos una vez.

### 3.5 Pago único, suscripción e híbridos; ofertas de por vida
- **[Benchmark de industria]** RevenueCat SOSA 2025: 35% de las apps mezclan suscripción con consumibles o compras de por
  vida, y **Social & Lifestyle es la segunda categoría con más híbridos (39,4%)**
  ([Paddle, resumen](https://www.paddle.com/news/industry/subscription-apps-revenue-struggle);
  [RevenueCat](https://www.revenuecat.com/blog/growth/hybrid-monetization-techniques)). Otra medición de RevenueCat da
  10% con otra definición: no son comparables.
- **[Experimental]** La preferencia por pagar por adelantado y en tarifa plana
  ([Prelec y Loewenstein 1998](https://ideas.repec.org/a/inm/ormksc/v17y1998i1p4-28.html)) apoya el pago único de
  Premium como primer escalón.
- **[Caso comercial]** Discord abrió a todos los usuarios su tienda de cosméticos (decoraciones de avatar a 8 USD, 30% de
  descuento para Nitro): vende identidad a la carta además de la suscripción
  ([NBC/CNBC](https://www.nbcsandiego.com/news/business/money-report/discord-expands-online-marketplace-as-it-tries-to-justify-15-billion-valuation/3332021/?amp=1)).
- **[Hipótesis]** El modelo actual (Premium de por vida = identidad; Pro = alcance y extras recurrentes) está bien
  separado. El riesgo de una oferta "de por vida" está en Pro, no en Premium: no vender Pro de por vida, porque el
  alcance en el Feed tiene costo continuo.

### 3.6 Precios psicológicos
- **[Experimental]** Los finales en 9 funcionan en campo ([Anderson y Simester 2003](https://ideas.repec.org/a/kap/qmktec/v1y2003i1p93-110.html)).
  Al sumar impuestos el número final se "rompe".
- **[Benchmark de industria]** Localizar precios: sobre el impacto de mostrar moneda local hay estudios de proveedores
  (Stripe Adaptive Pricing con un holdback aleatorio de 1% sobre 1,5 M de sesiones), pero no pude abrir las cifras
  ([Stripe](https://stripe.com/en-bg/blog/adaptive-pricing-for-subscriptions), **no verificado**). Las afirmaciones de
  "+40% de ARPU por localizar" que circulan no tienen fuente primaria localizable (**no verificado**).

---

## 4. Paywalls: timing, contexto, frecuencia, fatiga y pruebas

### 4.1 Qué dicen los datos de industria
| Dato | Tipo | Fuente | Lectura para este producto |
|---|---|---|---|
| 82% de las pruebas empiezan el mismo día de la instalación. | Benchmark | [RevenueCat SOSA 2025](https://revenuecat.com/state-of-subscription-apps-2025) | La intención se concentra al principio, pero son apps de *utilidad* que se instalan con un objetivo. Una app social se usa antes de saber por qué pagar. |
| Paywall duro: mediana de 10,7% de prueba → pago a 35 días, vs. 2,1% freemium. | Benchmark | [RevenueCat SOSA 2026](https://www.revenuecat.com/state-of-subscription-apps-2026/) | **Sesgo de selección enorme**: las apps con paywall duro filtran desde la tienda. Una red social necesita efecto de red y no puede cerrar la entrada. No aplica directo. |
| Precio alto: mediana de conversión de prueba de 9,8% vs. 4,3% con precio bajo. | Benchmark | [RevenueCat SOSA 2025](https://revenuecat.com/state-of-subscription-apps-2025) | Precio bajo ≠ más conversión. Es correlación (las apps caras tienen públicos más decididos). |
| Pruebas de 17–32 días: mediana de 42,5% de conversión. | Benchmark | [RevenueCat 2026](https://www.revenuecat.com/blog/growth/subscription-app-trends-benchmarks-2026) | Una prueba de 30 días está en el rango "largo". El número no prueba que alargar la prueba convierta más. |
| 55,4% de las cancelaciones de pruebas de 3 días ocurren el día 0; 31,1% en las de 30 días. | Benchmark | [RevenueCat](https://www.revenuecat.com/blog/growth/free-trials-dont-make-sense-anymore/) | Mucha gente acepta la prueba y cancela enseguida para no olvidarse. Si cancelar mata Pro al instante, se pierde la dotación: mejor que cancelar deje Pro activo hasta el día 30. |
| Paywall en el onboarding con prueba: 1,35% vs. 0,89% dentro de la app. | Benchmark | [Adapty 2026](https://adapty.io/blog/state-of-in-app-subscriptions-2025-in-10-minutes/) | Coincide con el "momento 0", pero en apps de utilidad. |
| Paywalls de varias páginas en el onboarding: 12,41% vs. 9,07% (40 M de aperturas). | Benchmark (de proveedor) | [Superwall](https://www.superwall.com/blog/new-postmulti-page-onboarding-paywalls-convert-37-better-than-single-page-heres-why) | Contar el valor en pasos puede ayudar, pero son datos de marketing del proveedor. |
| Paywall personalizado según el recorrido: +50% de conversión (JourneyStamp). | Caso comercial | [Superwall](https://superwall.com/case-studies/journeystamp) | Apoya el principio de contexto: el mensaje según lo que la persona estaba haciendo. |
| Tests de localización, prueba y duración del plan suben el LTV en 59–62% de los casos; los cambios solo visuales o de texto, en 35%. | Benchmark | [Adapty State of Paywalls](https://adapty.io/blog/paywall-optimization-tests/) | Probar *oferta* (precio, prueba, moneda) antes que colores y textos. |

### 4.2 Casos de referencia (principio detrás, no diseño)
- **Duolingo** [Caso comercial]: ~9% de los usuarios activos mensuales pagan (10,3 M sobre 130,2 M en el 1T 2025;
  11,5 M sobre 135,3 M en el 3T) ([1T](https://investors.duolingo.com/node/10926/html);
  [3T](https://www.sec.gov/Archives/edgar/data/1562088/000162828025049514/q3fy25duolingo9-30x25share.htm)).
  *Principio:* el producto gratis es generoso y crea hábito; se paga por quitar fricción y por estatus o extras. Hasta
  el mejor freemium de consumo convierte a menos de 1 de cada 10.
- **Spotify** [Caso comercial]: 281 M de suscriptores Premium sobre 713 M de usuarios activos mensuales en el 3T 2025
  (~39%, cálculo propio) ([Spotify](https://newsroom.spotify.com/2025-11-04/spotify-q3-2025-earnings/)). *Principio:* la
  versión gratis tiene fricción que se siente en cada uso (anuncios, saltos limitados). No se traslada fácil a una red
  social: la fricción ahuyenta el contenido.
- **Snapchat+** [Caso comercial]: ~17 M de suscriptores en el 3T 2025; la suscripción fue el motor principal de "otros
  ingresos" (+54% interanual) ([Snap 3T 2025](https://investor.snap.com/news/news-details/2025/Snap-Inc--Announces-Third-Quarter-2025-Financial-Results/);
  [Engadget, >30 M en todos los planes en 2026](https://engadget.com/2307356/snap-has-more-than-30-million-paid-subscribers-across-snapchat-and-other-plans/)).
  *Principio:* en una app social adolescente se paga por **personalización, estatus y acceso anticipado** sin romper lo
  gratis. Es el caso más parecido a este producto.
- **Telegram Premium** [Caso comercial, cifras secundarias]: >12 M de suscriptores en diciembre de 2024 según Durov y
  ~15 M en mayo de 2025 según fuentes secundarias; alrededor de 1–1,5% de los usuarios activos mensuales
  ([TechCrunch](https://techcrunch.com/2024/12/23/pavel-durov-says-telegram-is-now-profitable);
  [Backlinko](https://backlinko.com/telegram-users), **no verificado en fuente primaria**). *Principio:* en
  mensajería o redes masivas, una tasa de pago de ~1% es normal. Con ~10k cuentas, ~40 pagando (~0,4%) está por debajo
  pero en el mismo orden de magnitud.
- **Discord** [Caso comercial]: tienda de cosméticos abierta a todos, con descuento para suscriptores
  ([NBC/CNBC](https://www.nbcsandiego.com/news/business/money-report/discord-expands-online-marketplace-as-it-tries-to-justify-15-billion-valuation/3332021/?amp=1)).
  *Principio:* la suscripción se refuerza con beneficios sobre compras de identidad sueltas.
- **Canva, Notion, Tumblr, Neocities:** no encontré datos primarios sobre sus paywalls que valga la pena citar en esta
  ronda (**no verificado**, se omiten las cifras).

### 4.3 Principios para este producto
1. **El momento de intención le gana al momento del calendario.** Tus datos (auditoría): el anuncio automático llega a
   904 personas y convierte 0,2%; los paywalls de imágenes, efectos, música y mascotas convierten 1–6% (muestras chicas).
   La industria dice lo mismo en casos comerciales. **[Caso comercial + datos propios]**
2. **Primero la victoria, después el pedido.** Por el efecto IKEA, el mejor momento es justo *después* de un logro
   (card terminada, primer post con likes, primer favorito recibido), no al entrar. **[Experimental → Hipótesis]**
3. **Una oferta por pantalla.** Paywall contextual = una sola oferta con el beneficio que acaba de tocar (Chernev et al.
   2015). /pro = comparación completa. **[Experimental (moderado) → Hipótesis]**
4. **Mostrar el resultado, no la función.** Que el paywall de efectos muestre *su* card con el efecto aplicado, en vivo.
   **[Hipótesis]**
5. **Fatiga: no hay benchmark de intervalo.** No encontré pruebas controladas de "cada cuánto volver a mostrar"
   ([RevenueCat](https://www.revenuecat.com/blog/growth/how-top-apps-approach-paywalls/) describe ir quitando
   ubicaciones hasta que la conversión se estabiliza; [Nami](https://nami-website-5aq.pages.dev/blog/paywall-fatigue-is-the-next-growth-ceiling-for-subscription-apps-2026)
   habla de fatiga sin datos). En tus datos, 185 personas vieron 7 o más paywalls en 37 h: es una señal clara de exceso.
   **[Datos propios + Hipótesis]**
6. **El 74% ve un paywall en 48 h.** No es malo en sí (el momento 0 es el de más intención según la industria), pero si
   la mayoría lo ve por el anuncio automático, se gasta la atención sin intención. **[Hipótesis]**

---

## 5. Recuperación de intención

### 5.1 Qué hay de evidencia
- **[Benchmark de industria]** Abandono promedio de carrito ~70,2% (unweighted, 50 estudios 2006–2025)
  ([Baymard](https://baymard.com/lists/cart-abandonment-rate)). Una parte grande es "solo estaba mirando".
- **[Benchmark de industria]** Correos de carrito abandonado: Omnisend recomienda el 1.º a la hora, el 2.º a las 24 h y
  el 3.º a las 48 h ([Omnisend](https://www.omnisend.com/blog/abandoned-cart-emails-best-practices/)). La guía de
  Klaviyo citada por terceros sugiere 2–4 h para el primero ([Klaviyo](https://www.klaviyo.com/blog/abandoned-cart-benchmarks)).
  Conversión promedio de esos correos según Omnisend: 1,51% (2026). La cifra que circula de "5,2% si se envía antes de
  1 h" **no está verificada**.
- **[Benchmark de industria]** La intención de prueba se concentra en el día 0 (82%,
  [RevenueCat](https://revenuecat.com/state-of-subscription-apps-2025)): la intención decae rápido.
- **[Benchmark de industria]** 95% de quienes cancelan un plan anual no vuelven
  ([heise, sobre datos de RevenueCat](https://heise.de/-11310636), cifra secundaria): recuperar después de cancelar es
  difícil; prevenir la baja cuesta menos.
- **No encontré** estudios controlados sobre intervalos de reaparición de ofertas dentro de un producto (cooldown).

### 5.2 Recomendación por situación [Hipótesis basada en lo anterior]
| Situación | Qué hacer | Intervalo propuesto | Por qué |
|---|---|---|---|
| **Cerró un paywall automático (anuncio)** | No volver a mostrar ningún paywall *no pedido* | **72 h**, después **7 días**; tras 3 cierres, dejar solo los paywalls que se abren tocando algo | La intención decae rápido y el anuncio convierte 0,2%. Repetirlo gasta confianza. 72 h deja pasar un fin de semana o un ciclo de uso típico; no hay número óptimo publicado. |
| **Tocó un candado y cerró** | Siempre volver a mostrar al tocar (lo pidió). Desde la 2.ª vez, versión liviana: hoja chica de una línea + "Ver" | Sin cooldown para lo pedido; versión liviana después del 1.º cierre en 24 h | Bloquear lo que la persona pide se vive como un error. Repetir la pantalla completa genera fatiga (tus datos: stickers, 637 veces para 255 personas). |
| **Entró a /pro y se fue sin comprar** | Al volver al producto: 1 aviso discreto con lo que miró (p. ej., "Premium: tu card con holo") | Siguiente sesión, mínimo 12–24 h después; una sola vez | /pro tiene la intención más alta (2.ª fuente de checkouts con 50 visitantes). Un recordatorio vale; insistir no. |
| **Abrió el checkout y no pagó** | (1) En la misma sesión, al volver: "¿Tuviste un problema con el pago?" con opciones (tarjeta rechazada / precio en dólares / no tengo tarjeta / lo pienso). (2) Si hay correo y permiso: 1 correo a las ~1–4 h y otro a las 24–48 h. | 1–4 h y 24–48 h; nada más | Es el abandono con más intención y donde está el 85% de la pérdida. Preguntar el motivo da datos que hoy no tienes. |
| **Llegó al límite gratis y siguió usando** | No castigar. Mostrar el límite donde lo choca (contextual), no en otro lado | Contextual | Siguen enganchados: son candidatos futuros. El paywall contextual ya cubre esto. |
| **Ex-Pro** (terminó la prueba o canceló) | Aviso único al terminar con lo que se apagó; recordatorio a los ~7 días si vuelve a tocar algo Pro | Único; después contextual | Dotación (lo tuvo). La evidencia de inercia sugiere que recuperar es difícil: invertir más en el momento antes del fin que después. |
| **Fin de la prueba de 30 días** | Correo o aviso **3–7 días antes** del cobro: qué usó, cuánto alcance tuvo, cómo cancelar | 3–7 días antes | Transparencia (§3.3) y menos contracargos. Es la práctica que piden Google y la DFA propuesta. |

**Medición obligatoria:** hoy no existe un evento de cierre de paywall. Sin `paywall_close` y sin un grupo de control
(p. ej., 10% de cuentas sin paywall automático) no se puede saber si 72 h es mejor que 24 h o que 7 días.

---

## 6. Checkout y LatAm: causas de abandono

### 6.1 Causas generales (Baymard)
- **[Benchmark de industria]** Abandono promedio de ~70% ([Baymard](https://baymard.com/lists/cart-abandonment-rate)).
  Excluyendo "solo miraba": costos extra que aparecen tarde (~40% según el resumen de la página consultada), checkout
  largo o complicado (~1 de cada 5) y desconfianza para dar la tarjeta (porcentaje **no verificado**). Baymard no se pudo
  abrir directamente desde este entorno: las cifras salen del resumen del buscador sobre esa página.
- **[Experimental/UX]** NN/g: esconder precios frustra y erosiona la confianza; mostrarlos da un punto de partida
  ([NN/g, "Show Price"](https://www.nngroup.com/articles/show-price/)).

### 6.2 Específicas de LatAm
| Causa | Evidencia | Tipo | Qué hacer |
|---|---|---|---|
| **Precio en USD** | PayPal/Ipsos (2018, 31 mercados): 75% prefiere pagar en moneda local y 60% chequea el tipo de cambio antes de comprar. dLocal (2026, 7 mercados emergentes): 71% es poco probable que compre sin moneda local ni medio de pago local ([PayPal](https://www.paypal.com/in/brc/article/cross-border-online-payment); [The Paypers/dLocal](https://thepaypers.com/payments/news/dlocal-report-highlights-local-payment-needs-among-emerging-shoppers)) | Benchmark (encuestas de proveedores interesados) | Mostrar el aproximado en moneda local junto al USD ("≈ 4.800 ARS") si el procesador no cobra en moneda local. |
| **Tarjetas no habilitadas para compras internacionales** | PPRO: menos de un tercio de las tarjetas de crédito de LatAm están habilitadas para pagos al exterior ([The Paypers/PPRO](https://thepaypers.com/payments/expert-views/ppros-latam-payment-performance-guide-key-takeaways)) | Benchmark (proveedor) | Mensaje previo: "Tu tarjeta tiene que estar habilitada para compras en el exterior". Medios alternativos si el procesador los ofrece. |
| **Débito con más rechazos online** | Stripe: la mayoría de los emisores de débito en México son más estrictos con e-commerce y eso produce muchos rechazos ([Stripe soporte](https://support.stripe.com/questions/supported-payment-methods-in-mexico)) | Caso comercial (proveedor) | Muchos adolescentes usan débito o tarjetas prepagas. Si hay rechazo: explicarlo y sugerir habilitar compras online en el banco. |
| **Rechazos en transacciones transfronterizas** | Visa: en algunos países de LatAm se rechazan ~2 de cada 10 transacciones sin tarjeta presente, contra 3 de cada 100 presenciales ([Visa](https://caribbean.review.visa.com/partner-with-us/visa-performance-solutions/improving-the-credit-authorization-customer-experience.html)). Proveedores hablan de 10–30 puntos más de aprobación con adquirencia local ([Rapyd](https://www.rapyd.net/wp-content/uploads/2026/05/latam-payments-playbook.pdf); [Nuvei](https://www.nuvei.com/zh/posts/evaluating-payment-strategies-for-the-mexican-market-direct-acquiring-versus-cross-border-models)); las cifras no coinciden entre sí. | Benchmark (proveedores) | Medir rechazos por país y emisor (hoy no se mide). Si son altos, evaluar un procesador con adquirencia local o medios locales (Pix, OXXO, Mercado Pago). |
| **Fricción de 3D Secure** | No encontré estudios independientes. Fuentes de la industria hablan de ~10–15% de abandono cuando hay desafío. Stripe reporta que en EE. UU. los emisores rechazan más agresivamente las transacciones que piden 3DS ([Stripe](https://stripe.com/au/blog/surprising-findings-from-our-analysis-of-3ds-transactions-in-the-us)). | Benchmark (débil) | Avisar antes: "Tu banco puede pedirte un código". Que el desafío se vea dentro del checkout y no en otra pestaña. |
| **Impuestos agregados al final** | Es el costo que aparece tarde: la causa nº 1 de Baymard. | Benchmark | Mostrar "Total aprox. con impuestos" en el paywall y en /pro. Si el procesador lo permite, precio con impuestos incluidos. |
| **Impuestos o percepciones locales sobre compras en dólares con tarjeta** (p. ej., Argentina) | Cambian seguido. **No verificado** para diciembre de 2026. | — | Revisar por país. Si existen, la persona paga más que el "total" del checkout: avisarlo genera confianza. |
| **Confianza / sitio desconocido** | Baymard incluye la desconfianza entre los motivos de abandono (porcentaje no verificado). | Benchmark | Garantía de 14 días, "lo procesa [proveedor]", qué texto aparece en el resumen de la tarjeta y soporte visible. |
| **Adolescentes sin tarjeta propia** | Sin fuente verificada. | Hipótesis | Opción "pídele a alguien que te lo regale" (los regalos ya existen en el producto) como salida del checkout. |

**Datos propios relevantes:** el checkout → pago está en 15,6% y no se registra "tarjeta enviada" ni "rechazada"
(auditoría). Lo primero es instrumentar: sin el motivo del rechazo, cualquier cambio es a ciegas.

---

## 7. Copywriting: reglas útiles y mitos

### 7.1 Reglas con respaldo razonable
1. **Beneficio y resultado antes que la función** ("Que tu card brille cuando la abren" > "Efecto holo"). Hay
   evidencia indirecta (el encuadre periódico cambia la percepción de beneficios,
   [Atlas y Bartels 2018](https://home.uchicago.edu/~bartels/papers/Atlas-Bartels-2018-JCR.pdf)); la regla es más de
   oficio que experimental. **[Hipótesis/práctica de oficio]**
2. **Claridad total del precio y de lo que pasa después.** Mostrar el precio genera confianza
   ([NN/g](https://www.nngroup.com/articles/show-price/)); el costo sorpresa es la causa nº 1 de abandono
   ([Baymard](https://baymard.com/lists/cart-abandonment-rate)). **[Benchmark/UX]**
3. **Responder las objeciones donde aparecen:** "¿se renueva?", "¿cómo cancelo?", "¿qué pasa si no me gusta?",
   "¿funciona mi tarjeta?". Una línea cada una, bajo el botón. **[Hipótesis]**
4. **Hablar con las palabras del usuario** (sala, card, muro, insignia), en español con "tú", corto. **[Hipótesis]**
5. **Probar la oferta antes que el texto:** según Adapty, los tests de oferta mejoran el LTV más seguido que los de
   texto o visuales (59–62% vs. 35%) ([Adapty](https://adapty.io/blog/paywall-optimization-tests/)). **[Benchmark]**
6. **Prueba social real y local:** "@amigo tiene Premium" > "miles de personas". La evidencia de normas sociales es
   mixta ([Bohner y Schlüter 2014](https://pmc.ncbi.nlm.nih.gov/articles/PMC4118982)). **[Experimental (mixto) → Hipótesis]**

### 7.2 Mitos o evidencia anecdótica
- **"Cambiar el CTA a primera persona ('Quiero mi Premium') sube 90%"** y similares: son casos de blogs de herramientas
  de A/B testing, con muestras y métodos no publicados. **Anecdótico.** Con el tráfico de este producto (~50 visitas a /pro
  en 37 h) no hay potencia estadística para detectar diferencias de texto chicas: no vale la pena testear el texto del
  botón ahora.
- **"Menos opciones siempre convierte más"**: el meta-análisis de Scheibehenne et al. da un efecto promedio ≈ 0
  ([link](https://ideas.repec.org/a/oup/jconrs/v37y2010i3p409-425.html)); depende de los moderadores (Chernev et al.).
- **"El plan del medio siempre gana por el señuelo"**: la réplica falla a menudo
  ([Frederick, Lee y Baskin 2014](https://marketing.wharton.upenn.edu/wp-content/uploads/2016/10/The-Limits-of-Attraction.pdf)).
- **"La gente decide peor cuando está cansada" (agotamiento del ego)**: no replicó
  ([Hagger et al. 2016](https://research-portal.uu.nl/en/publications/a-multilab-preregistered-replication-of-the-ego-depletion-effect/)).
- **"El rojo convierte más que el verde"** y demás reglas de color: sin evidencia generalizable verificada.

---

## 8. Técnicas NO recomendadas

| Técnica | Evidencia de efecto y de daño | Riesgo legal / reputacional |
|---|---|---|
| **Urgencia o escasez falsa** (contadores que se reinician, "quedan 3") | Mathur et al. encontraron 1.818 patrones oscuros en ~11k tiendas (11,1%), 183 claramente engañosos, y 22 proveedores que los venden como plugin ([Mathur et al. 2019](https://arxiv.org/abs/1907.07032v2)). | UE: la Directiva de Prácticas Comerciales Desleales prohíbe afirmar falsamente que algo está disponible por muy poco tiempo (Anexo I, n.º 7). Brasil: el ECA Digital prohíbe interfaces manipulativas en servicios de acceso probable por menores ([Migalhas](https://www.migalhas.com.br/depeso/451345/eca-digital-design-viciante-vira-dever-de-prova)). |
| **Inscripción por defecto, cancelación difícil, "confirmshaming"** ("No, prefiero que mi card sea fea") | Patrones suaves **duplicaron** las altas y los agresivos las cuadruplicaron, pero los agresivos generaron rechazo y los menos educados fueron más vulnerables ([Luguri y Strahilevitz 2021](https://academic.oup.com/jla/article/13/1/43/6180579)). | FTC/ROSCA, botón de desistimiento en la UE, botón de baja en Argentina (§3.3). Con adolescentes, el daño reputacional se multiplica. |
| **Prueba que se renueva sin aviso claro** | Reduce la aceptación y los suscriptores a largo plazo; los retenidos por inercia casi no usan el producto ([Miller, Sahni y Strulov-Shlain 2026](https://marketing.wharton.upenn.edu/wp-content/uploads/2026/02/Strulov-Shlain-Avner-PAPER-Subscriptions.pdf)). | Contracargos (que pueden costar la cuenta del procesador), reembolsos, reclamos a defensa del consumidor. Google lo considera política violada ([Google Play](https://support.google.com/googleplay/android-developer/answer/9900533)). |
| **Destacar "gratis" más que el precio que se cobra** | Apple lo rechaza (3.1.2(c)) y rechazó paywalls con interruptor de prueba ([foro Apple](https://developer.apple.com/forums/thread/841626); [RevenueCat](https://www.revenuecat.com/blog/growth/rip-toggle-paywall.md)). | Bloquea un futuro paso a app nativa o TWA. |
| **Prueba social inventada** ("2.341 personas compraron hoy") | Mathur et al. documentan mensajes de actividad falsos como patrón frecuente ([proyecto](https://webtransparency.cs.princeton.edu/dark-patterns)). | Práctica engañosa en casi todas las jurisdicciones. |
| **Paywalls repetidos sin intención** (spam de anuncio) | Sin estudio controlado, pero tus datos muestran 0,2% de conversión del anuncio y 185 personas con 7 o más paywalls en 37 h. | Desgaste del núcleo social, que es lo que retiene (análisis de retención del 2026-12-05). |
| **Mecánicas aleatorias pagas** (cajas sorpresa de stickers) | — | Prohibidas para menores en Brasil desde marzo de 2026 (ECA Digital) y propuestas en la DFA de la UE ([TNW](https://thenextweb.com/news/eu-digital-fairness-act-loot-boxes-dark-patterns)). |
| **"Sacar" lo que la persona ya tenía para venderlo de vuelta** sin aviso ni período de gracia | Explota la dotación. Genera la sensación de robo. | Reputacional. Ya está mitigado con `pro_locked` (3 días). Mantenerlo. |

---

## 9. Hipótesis priorizadas para el producto

Escala: **Impacto** (A/M/B sobre ingresos), **Esfuerzo** (A/M/B de implementación), **Confianza** (A/M/B en que funcione,
según la evidencia citada). Todo es **[Hipótesis]** hasta medirlo. Con ~10k cuentas y ~50 visitas a /pro cada 37 h,
solo se pueden detectar efectos **grandes**: priorizar cambios de oferta y de fricción, no de texto.

| # | Hipótesis | Evidencia en la que se apoya | Impacto | Esfuerzo | Confianza | Cómo medir |
|---|---|---|---|---|---|---|
| **H0** | **Instrumentar antes de optimizar**: `paywall_close`, `checkout_submit`, `checkout_declined` (con motivo y país) y una encuesta de 1 toque al volver de un checkout sin pagar. | Sin esto no se puede evaluar ninguna otra hipótesis (auditoría). | (habilitante) | B | A | — |
| **H1** | Mostrar el **total con impuestos** (y el aproximado en moneda local) en el paywall y en /pro sube checkout → pago. | Costo tardío = causa nº 1 de Baymard; preferencia por moneda local (PayPal, dLocal). | A | B | A | Checkout → pago antes y después (o A/B si el tráfico alcanza). |
| **H2** | **Cambiar el anuncio automático por momentos de logro** (card terminada, primer post con 3 likes, primer favorito recibido) y limitar los paywalls no pedidos (72 h → 7 días → solo contextual tras 3 cierres) mantiene o sube las ventas con menos fatiga. | Datos propios (0,2% vs. 1–6%); efecto IKEA; caso JourneyStamp. | A | M | M | Grupo de control del 10–20% con la lógica actual; ventas por persona expuesta y retención D7. |
| **H3** | **Prueba de Pro sin renovación automática** ("30 días de Pro; al final te preguntamos si sigues") vs. la actual: más compras del bundle y menos reembolsos y contracargos; quizá menos Pro pago al mes 1, pero igual o más a los 6 meses. | Miller, Sahni y Strulov-Shlain (−23% de aceptación con renovación automática; −10% de suscriptores a 2 años); ECA Digital y DFA. | A | M | M | Asignación aleatoria por cuenta; compras del bundle, Pro activo a 30/90/180 días, reembolsos. |
| **H4** | **Aviso de renovación** 3–7 días antes del primer cobro de Pro, con lo que usó y su alcance, y cancelar que mantenga Pro hasta el día 30. Menos contracargos y reclamos. Puede bajar algo la conversión de la prueba. | Políticas de Google y la DFA; día 0 = pico de cancelaciones (RevenueCat); dotación. | M | B | A (en riesgo); M (en ingresos) | Contracargos y reembolsos; conversión de la prueba. |
| **H5** | **Dejar armar con lo Premium en borrador y cobrar al publicar** (1 sticker y 1 imagen de prueba en el editor; candado al publicar) sube Premium en cuentas nuevas. | Efecto IKEA (con trabajo terminado); dotación. **Choca con la decisión vigente** de que lo Premium no se aplique sin pagar (pedido explícito del usuario en `CLAUDE.md`): requiere tu OK para probarlo. | A | M | M | A/B en cuentas nuevas; compra de Premium a 7 días. |
| **H6** | **Mensaje previo sobre la tarjeta** antes de abrir el checkout ("habilitada para compras en el exterior; tu banco puede pedirte un código") y, si falla, salida "pídeselo a alguien de regalo". | PPRO (tarjetas no habilitadas); Stripe (débito en México); 3DS. | M | B | M | Rechazos y checkout → pago. |
| **H7** | **Una oferta por paywall** contextual (sin tabla) y la comparación completa solo en /pro. | Chernev et al. 2015 (moderadores presentes: celular, preferencia incierta). | M | B | M | Paywall → checkout. |
| **H8** | **Copy de estatus para Pro** ("Más gente ve tus posts: X vistas extra este mes") en vez de una lista de funciones; recordatorio mensual de valor antes del cobro. | Quienes pagan son los más sociales; caso Snapchat+; contabilidad mental (acoplar pago y valor). | M | B | M | Renovación del 2.º mes de Pro. |
| **H9** | **Plan anual de Pro** solo para quien ya pagó Pro una vez. | Renovación anual mucho más alta (RevenueCat), con selección; menos cobros mensuales que pueden rechazarse. | B–M | B | M | Adopción y renovación. |
| **H10** | **Barra de progreso de la card** que arranque con progreso hecho y con Premium como el último tramo. | Gradiente de meta (Kivetz et al. 2006). | B–M | M | M | Cards terminadas y compra de Premium. |
| **H11** | **Medios de pago locales** (Pix, OXXO, Mercado Pago) vía un procesador con adquirencia local. | Proveedores (PPRO, Rapyd, Nuvei, dLocal): mejora de aprobación grande pero cifras inconsistentes. | A (si los rechazos son la causa) | A | B–M (hasta medir H0) | Decidir solo después de H0. |

**Orden sugerido:** H0 → H1 + H6 (fricción del checkout, baratas) → H2 → H4 → H3 → H5 (necesita tu OK) → el resto.

---

## 10. Bibliografía

### Papers y libros (revisados por pares)
- Anderson, E. T., y Simester, D. (2003). Effects of $9 Price Endings on Retail Sales: Evidence from Field Experiments. *Quantitative Marketing and Economics*, 1, 93–110. https://ideas.repec.org/a/kap/qmktec/v1y2003i1p93-110.html
- Ariely, D., Loewenstein, G., y Prelec, D. (2003). "Coherent Arbitrariness". *QJE*, 118(1). https://doi.org/10.1162/00335530360535153
- Atlas, S. A., y Bartels, D. M. (2018). Periodic Pricing and Perceived Contract Benefits. *Journal of Consumer Research*. https://home.uchicago.edu/~bartels/papers/Atlas-Bartels-2018-JCR.pdf
- Bohner, G., y Schlüter, L. E. (2014). A Room with a Viewpoint Revisited. *PLoS ONE*, 9(8): e104086. https://pmc.ncbi.nlm.nih.gov/articles/PMC4118982
- Burger, J. M. (1999). The Foot-in-the-Door Compliance Procedure: A Multiple-Process Analysis and Review. *Personality and Social Psychology Review*, 3(4). https://doi.org/10.1207/s15327957pspr0304_2
- Chernev, A., Böckenholt, U., y Goodman, J. (2015). Choice Overload: A Conceptual Review and Meta-Analysis. *Journal of Consumer Psychology*, 25(2), 333–358. https://www.kellogg.northwestern.edu/faculty/research/detail/2015/when-product-assortment-leads-to-choice-overload-a-conceptual
- DellaVigna, S., y Malmendier, U. (2006). Paying Not to Go to the Gym. *American Economic Review*, 96(3), 694–719. https://ideas.repec.org/a/aea/aecrev/v96y2006i3p694-719.html
- Frederick, S., Lee, L., y Baskin, E. (2014). The Limits of Attraction. *Journal of Marketing Research*. https://marketing.wharton.upenn.edu/wp-content/uploads/2016/10/The-Limits-of-Attraction.pdf
- Freedman, J. L., y Fraser, S. C. (1966). Compliance Without Pressure: The Foot-in-the-Door Technique. *JPSP*, 4(2). https://doi.org/10.1037/h0023552
- Gal, D., y Rucker, D. D. (2018). The Loss of Loss Aversion: Will It Loom Larger Than Its Gain? *Journal of Consumer Psychology*, 28(3), 497–516. https://papers.ssrn.com/abstract=3049660
- Goldstein, N. J., Cialdini, R. B., y Griskevicius, V. (2008). A Room with a Viewpoint. *Journal of Consumer Research*, 35(3). https://doi.org/10.1086/586910
- Gourville, J. T. (1998). Pennies-a-Day: The Effect of Temporal Reframing on Transaction Evaluation. *Journal of Consumer Research*, 24(4), 395–408. https://ideas.repec.org/a/oup/jconrs/v24y1998i4p395-408.html
- Hagger, M. S., et al. (2016). A Multilab Preregistered Replication of the Ego-Depletion Effect. *Perspectives on Psychological Science*, 11(4), 546–573. https://research-portal.uu.nl/en/publications/a-multilab-preregistered-replication-of-the-ego-depletion-effect/
- Huber, J., Payne, J. W., y Puto, C. (1982). Adding Asymmetrically Dominated Alternatives. *Journal of Consumer Research*, 9(1). https://doi.org/10.1086/208899
- Huber, J., Payne, J. W., y Puto, C. (2014). Let's Be Honest About the Attraction Effect. *JMR*. https://people.duke.edu/~jch8/bio/Papers/HuberPaynePutoJMR%202014.pdf
- Iyengar, S. S., y Lepper, M. R. (2000). When Choice Is Demotivating. *JPSP*, 79(6), 995–1006. https://faculty.washington.edu/jdb/345/345%20Articles/Iyengar%20&%20Lepper%20(2000).pdf
- Johnson, E. J., y Goldstein, D. (2003). Do Defaults Save Lives? *Science*, 302. https://doi.org/10.1126/science.1091721
- Kahneman, D., Knetsch, J. L., y Thaler, R. H. (1990). Experimental Tests of the Endowment Effect and the Coase Theorem. *Journal of Political Economy*, 98(6), 1325–1348. https://web.mit.edu/curhan/www/docs/Articles/15341_Readings/Behavioral_Decision_Theory/Kahneman_et_al_1990_Experimental_tests.pdf
- Kahneman, D., y Tversky, A. (1979). Prospect Theory. *Econometrica*, 47(2). https://doi.org/10.2307/1914185
- Kivetz, R., Urminsky, O., y Zheng, Y. (2006). The Goal-Gradient Hypothesis Resurrected. *Journal of Marketing Research*, 43, 39–58. https://business.columbia.edu/faculty/research/goal-gradient-hypothesis-resurrected-purchase-acceleration-illusionary-goal
- Luguri, J., y Strahilevitz, L. J. (2021). Shining a Light on Dark Patterns. *Journal of Legal Analysis*, 13(1), 43–109. https://academic.oup.com/jla/article/13/1/43/6180579
- Maniadis, Z., Tufano, F., y List, J. A. (2014). One Swallow Doesn't Make a Summer: New Evidence on Anchoring Effects. *American Economic Review*, 104(1), 277–290. https://econpapers.repec.org/RePEc:feb:natura:00457
- Mathur, A., et al. (2019). Dark Patterns at Scale: Findings from a Crawl of 11K Shopping Websites. *CSCW*. https://arxiv.org/abs/1907.07032v2
- Miller, K. M., Sahni, N. S., y Strulov-Shlain, A. (2026, working paper). Sophisticated Consumers with Inertia: Long-Term Implications from a Large-Scale Field Experiment. https://marketing.wharton.upenn.edu/wp-content/uploads/2026/02/Strulov-Shlain-Avner-PAPER-Subscriptions.pdf · Resumen: https://gsb.stanford.edu/insights/auto-renew-snags-new-subscribers-its-not-good-way-keep-them · https://www.chicagobooth.edu/review/why-locking-subscribers-bad-business
- Norton, M. I., Mochon, D., y Ariely, D. (2012). The IKEA Effect: When Labor Leads to Love. *Journal of Consumer Psychology*, 22(3), 453–460. https://dash.harvard.edu/handle/1/12136084
- O'Donoghue, T., y Rabin, M. (1999). Doing It Now or Later. *American Economic Review*, 89(1). https://doi.org/10.1257/aer.89.1.103
- Prelec, D., y Loewenstein, G. (1998). The Red and the Black: Mental Accounting of Savings and Debt. *Marketing Science*, 17(1), 4–28. https://ideas.repec.org/a/inm/ormksc/v17y1998i1p4-28.html
- Samuelson, W., y Zeckhauser, R. (1988). Status Quo Bias in Decision Making. *Journal of Risk and Uncertainty*, 1. https://doi.org/10.1007/BF00055564
- Scheibehenne, B., Greifeneder, R., y Todd, P. M. (2010). Can There Ever Be Too Many Options? *Journal of Consumer Research*, 37(3), 409–425. https://ideas.repec.org/a/oup/jconrs/v37y2010i3p409-425.html
- Shampanier, K., Mazar, N., y Ariely, D. (2007). Zero as a Special Price. *Marketing Science*, 26(6), 742–757. https://ideas.repec.org/a/inm/ormksc/v26y2007i6p742-757.html
- Simonson, I., y Kivetz, R. (2018). Bringing (Contingent) Loss Aversion Down to Earth. *Journal of Consumer Psychology*. https://www.gsb.stanford.edu/faculty-research/publications/bringing-contingent-loss-aversion-down-earth-comment-gal-ruckers
- Thaler, R. (1985). Mental Accounting and Consumer Choice. *Marketing Science*, 4(3). https://doi.org/10.1287/mksc.4.3.199
- Tversky, A., y Kahneman, D. (1974). Judgment under Uncertainty: Heuristics and Biases. *Science*, 185. https://doi.org/10.1126/science.185.4157.1124

### Reportes de industria y empresas
- Adapty, State of In-App Subscriptions 2025/2026. https://adapty.io/blog/state-of-in-app-subscriptions-2025-in-10-minutes/ · State of Paywalls: https://adapty.io/blog/paywall-optimization-tests/
- Baymard Institute, Cart Abandonment Rate Statistics. https://baymard.com/lists/cart-abandonment-rate
- Duolingo, resultados 1T y 3T 2025. https://investors.duolingo.com/node/10926/html · https://www.sec.gov/Archives/edgar/data/1562088/000162828025049514/q3fy25duolingo9-30x25share.htm
- Klaviyo, Abandoned cart benchmarks. https://www.klaviyo.com/blog/abandoned-cart-benchmarks
- Nami, Paywall fatigue (blog, sin datos). https://nami-website-5aq.pages.dev/blog/paywall-fatigue-is-the-next-growth-ceiling-for-subscription-apps-2026
- NN/g, Show Price. https://www.nngroup.com/articles/show-price/
- Omnisend, Abandoned cart emails best practices. https://www.omnisend.com/blog/abandoned-cart-emails-best-practices/
- Paddle, resumen de SOSA 2025. https://www.paddle.com/news/industry/subscription-apps-revenue-struggle
- PayPal/Ipsos, cross-border. https://www.paypal.com/in/brc/article/cross-border-online-payment
- PPRO, LatAm Payment Performance Guide (resumen). https://thepaypers.com/payments/expert-views/ppros-latam-payment-performance-guide-key-takeaways
- dLocal, encuesta 2026 (resumen). https://thepaypers.com/payments/news/dlocal-report-highlights-local-payment-needs-among-emerging-shoppers
- Rapyd, LatAm Payments Playbook (2026). https://www.rapyd.net/wp-content/uploads/2026/05/latam-payments-playbook.pdf
- Nuvei, Mexico direct acquiring vs cross-border. https://www.nuvei.com/zh/posts/evaluating-payment-strategies-for-the-mexican-market-direct-acquiring-versus-cross-border-models
- RevenueCat, State of Subscription Apps 2025 y 2026. https://revenuecat.com/state-of-subscription-apps-2025 · https://www.revenuecat.com/state-of-subscription-apps-2026/ · https://www.revenuecat.com/blog/growth/subscription-app-trends-benchmarks-2026
- RevenueCat, annual vs monthly. https://www.revenuecat.com/blog/growth/annual-vs-monthly-renewal-rates/ · https://www.revenuecat.com/blog/growth/one-year-retention-rates-insights
- RevenueCat, free trials / cancelaciones día 0. https://www.revenuecat.com/blog/growth/free-trials-dont-make-sense-anymore/
- RevenueCat, hybrid monetization. https://www.revenuecat.com/blog/growth/hybrid-monetization-techniques
- RevenueCat, cómo enfocan los paywalls las apps top. https://www.revenuecat.com/blog/growth/how-top-apps-approach-paywalls/
- RevenueCat, RIP toggle paywall. https://www.revenuecat.com/blog/growth/rip-toggle-paywall.md
- heise, 95% de los que cancelan un plan anual no vuelven (sobre datos de RevenueCat). https://heise.de/-11310636
- Snap, resultados 3T 2025. https://investor.snap.com/news/news-details/2025/Snap-Inc--Announces-Third-Quarter-2025-Financial-Results/ · Engadget: https://engadget.com/2307356/snap-has-more-than-30-million-paid-subscribers-across-snapchat-and-other-plans/
- Spotify, resultados 3T 2025. https://newsroom.spotify.com/2025-11-04/spotify-q3-2025-earnings/
- Stripe, 3DS en EE. UU. https://stripe.com/au/blog/surprising-findings-from-our-analysis-of-3ds-transactions-in-the-us · Adaptive Pricing (no verificado): https://stripe.com/en-bg/blog/adaptive-pricing-for-subscriptions · Débito en México: https://support.stripe.com/questions/supported-payment-methods-in-mexico
- Superwall, onboarding multi-página. https://www.superwall.com/blog/new-postmulti-page-onboarding-paywalls-convert-37-better-than-single-page-heres-why · JourneyStamp: https://superwall.com/case-studies/journeystamp
- Telegram: TechCrunch (2024). https://techcrunch.com/2024/12/23/pavel-durov-says-telegram-is-now-profitable · Backlinko (secundaria): https://backlinko.com/telegram-users
- Discord, tienda (NBC/CNBC). https://www.nbcsandiego.com/news/business/money-report/discord-expands-online-marketplace-as-it-tries-to-justify-15-billion-valuation/3332021/?amp=1
- Visa, autorizaciones en LatAm/Caribe. https://caribbean.review.visa.com/partner-with-us/visa-performance-solutions/improving-the-credit-authorization-customer-experience.html

### Normativa y plataformas
- FTC, ANPRM Negative Option Rule (marzo de 2026). https://www.ftc.gov/news-events/news/press-releases/2026/03/ftc-seeks-public-comment-response-advance-notice-proposed-rulemaking-regarding-negative-option
- DLA Piper, anulación de click-to-cancel (2025). https://dlapiper.com/en-us/insights/publications/2025/07/ftcs-click-to-cancel-rule-voided
- Greenberg Traurig, 8.º Circuito y leyes estatales. https://www.gtlaw.com/en/insights/2025/7/eighth-circuit-vacates-ftcs-click-to-cancel-rule
- Covington, nueva regulación de la FTC (2026). https://www.cov.com/en/news-and-insights/insights/2026/03/ftc-launches-new-rulemaking-on-the-negative-option-rule
- Hogan Lovells, botón de desistimiento en la UE. https://www.hoganlovells.com/en/publications/eu-consumer-protection-law-update-new-mandatory-withdrawal-button-what-online-traders-need-to-know
- Greenberg Traurig, botón de desistimiento en la UE (2026). https://www.gtlaw.com/en/insights/2026/5/eu-consumer-law-new-withdrawal-button-requirements-for-online-contracts
- Parlamento Europeo, Digital Fairness Act. https://www.europarl.europa.eu/legislative-train/theme-protecting-our-democracy-upholding-our-values/file-digital-fairness-act · Euronews: https://www.euronews.com/2026/11/11/eu-targets-subscription-traps-addictive-design-and-hidden-fees-with-new-digital-rules · TNW: https://thenextweb.com/news/eu-digital-fairness-act-loot-boxes-dark-patterns
- Argentina, Resolución 316/2018. https://www.argentina.gob.ar/normativa/nacional/norma-310734/texto · Res. 271/2020: https://www.argentina.gob.ar/normativa/nacional/norma-341935/texto
- Brasil, ECA Digital (Ley 15.211/2025): Migalhas https://www.migalhas.com.br/depeso/451345/eca-digital-design-viciante-vira-dever-de-prova · Guía de Seguridad por Diseño (MJ) https://www.gov.br/mj/pt-br/assuntos/sua-protecao/sedigi/publicacoes/guia-de-seguranca-por-design.pdf
- Apple, foro sobre la guía 3.1.2(c). https://developer.apple.com/forums/thread/841626 · Suscripciones: https://developer.apple.com/app-store/subscriptions/
- Google Play, política de suscripciones. https://support.google.com/googleplay/android-developer/answer/9900533 · Android Developers Blog (2020): https://android-developers.googleblog.com/2020/04/building-user-trust-through-more.html?hl=en

### Limitaciones de esta investigación
- Desde este entorno no se pudieron abrir directamente baymard.com, revenuecat.com, stripe.com ni bfi.uchicago.edu.
  Las cifras de esas fuentes salen de los resúmenes del buscador sobre las páginas oficiales. Conviene volver a
  verificarlas antes de citarlas afuera.
- Los benchmarks de RevenueCat, Adapty y Superwall son de apps móviles nativas (mayormente de utilidad), no de webs
  sociales. Son orientativos.
- No es asesoramiento legal. La aplicabilidad de cada norma depende de dónde están los usuarios y de quién es el
  vendedor (el Merchant of Record).
