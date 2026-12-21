# Estrategia del motor de conversión (2026-12-21, propuesta para aprobar)

> **Decisiones del 2026-12-21 (mandan sobre lo de abajo):** se descartaron el checklist «Tu mes Pro», los avisos
> del primer cobro (D-7 / D-3, mails, notificaciones), las ofertas después del primer like o favorito, la encuesta
> al volver del checkout, la vista previa de la card en el paywall y la pantalla antes de cancelar. /pro es la
> referencia; la compra directa sigue solo como experimento medido por compras e ingresos. Lo vigente está en
> `IMPLEMENTATION_ROADMAP.md`.

Base: `MONETIZATION_AUDIT.md` (qué pasa) y `RESEARCH_AND_OPPORTUNITIES.md` (por qué). No cambia precios, Creem ni la
base: lo que necesite eso queda marcado y va al roadmap con OK aparte.

## 0. La idea en una línea
**Gratis es el escenario, Premium es tu identidad, Pro es tu presencia.** Lo social nunca se cobra; se cobra lo que
otros ven de ti. Cada venta se apoya en algo que la persona ya armó (su card) y cada baja conserva lo que armó.

| Plan | Promesa (lo que se comunica) | Tipo de compra |
|---|---|---|
| Gratis | Tu card, tu muro y la comunidad, sin pagar. | — |
| Premium · 4,99 una vez | "Que se note que eres tú": insignia al lado del @, card que brilla, stickers, posts con tu estilo. | Identidad, para siempre. Puerta de entrada. |
| Pro · 3,49/mes | "Que te vean más": tu canción, tu mascota, tus posts más arriba, más lugar. | Presencia, mientras estés. |

Métrica norte: **ingresos netos por persona activa semanal** (no solo conversión: un paywall que vende más y espanta
gente no gana). Secundarias: MRR, % de pruebas que pagan, churn mensual de Pro, retención D7 de expuestos.

## 1. El recorrido (el "motor")
```
Ver en otros ─► Querer ─► Probar en tu card ─► Comprar (≤2 toques) ─► Activar Pro (prueba)
   ▲                                                                        │
   └── Volver (sala guardada) ◄── Conservar (no se borra) ◄── Decidir (aviso honesto)
```
1. **Ver en otros**: insignia, holo, música y mascotas se ven en perfiles, Feed y Explorar, con una etiqueta discreta
   ("Premium", "Pro") que lleva a la vitrina. Es adquisición de deseo sin paywall.
2. **Querer**: el candado (contextual) o un momento de logro (card publicada, primer like o favorito recibido).
3. **Probar**: el paywall muestra **su card** con lo que tocó (vista previa, no se aplica).
4. **Comprar**: botón directo al checkout desde el paywall; /pro queda para comparar.
5. **Activar**: los 30 días de Pro arrancan con "Tu mes Pro" (checklist de 4).
6. **Decidir**: aviso a 7 y 3 días del cobro, con lo que usó, el precio, la fecha y cancelar en 2 toques.
7. **Conservar / Volver**: si no sigue, lo de Pro queda guardado y vuelve con un toque.

## A. Pricing (presentación, sin tocar precios)
- Se quedan **dos planes**. Sin tercer plan, sin Fundador visible, sin tachados.
- En /pro y en cada paywall con precio: **total aproximado con impuestos** (ej. real: una orden de 4,99 se cobró
  5,79 con el 16% de México; el cálculo exacto lo da Creem: mostrar "aprox.") y una línea "tu banco debe permitir compras
  internacionales". Necesita una tabla simple de IVA por país (dato público) o el precio que devuelva Creem.
- Ancla honesta: Premium "una vez, para siempre" al lado de Pro "por mes, cancelas cuando quieras". El bundle se
  explica en una frase fija: **"Hoy 4,99 · incluye 30 días de Pro · después 3,49/mes solo si sigues"**.
- Fase 3 (necesita Creem): plan anual de Pro solo para quien ya pagó un mes; medir antes de mostrarlo a todos.

## B. Paywalls: dónde, cuándo y cómo
| Disparador | Superficie | Plan | Frecuencia | Cambio vs. hoy |
|---|---|---|---|---|
| Toca un efecto / sticker / imagen (cuenta sin Premium) | Paywall contextual **con su card** | Premium | Siempre (lo pidió) | Vista previa + botón directo |
| Toca música / mascotas / Note it / más lugar | Paywall contextual Pro | Pro (o bundle si no es Premium) | Siempre | Demo animada de lo que pidió |
| Termina y publica su card | "¡Tu card ya está publicada!" (`plans`) | Premium | 1 vez | Se queda |
| Recibe su primer like o favorito | Tarjeta de logro con su card + insignia | Premium | 1 vez | **Nuevo**, reemplaza parte de `ad` |
| Anuncio automático `ad` | Paywall Premium | Premium | 72 h → 7 días → nunca | Solo si no hubo momento de logro en 7 días |
| Anuncio automático `general` (Pro) | — | — | — | **Apagar para no-Premium** (no pueden comprarlo directo); para Premium sin Pro, sí |
| Volvió de un checkout sin pagar | Recordatorio liviano + "¿qué pasó?" (1 toque: tarjeta rechazada / caro / lo pienso) | El mismo | 1 vez | Encuesta nueva |
| Usa Pro en la prueba | Checklist "Tu mes Pro" | Pro | Hasta completar o día 30 | **Nuevo** |
| Faltan 7 y 3 días para el cobro | Aviso de renovación | Pro | 2 veces | **Nuevo** |
| Pro venció | "Tu sala Pro está guardada" | Pro | Al entrar 1 vez + 1 recordatorio a los 7 días | Se cambia "3 días" por guardado largo |

Reglas: un plan por paywall; cerrar siempre visible; nunca al entrar a la app si hay un momento mejor; nunca encima
de una acción social (escribir, responder, dar like).

## C. Feature gating
- **Gatear lo que otros ven, nunca lo que conecta.** Social gratis (es lo que retiene: 76% vs. 7%).
- Cuentas nuevas sin Premium siguen en 0/0 y con bloqueo duro (decisión del usuario). Compensación: la vista previa
  en el paywall y ver lo Premium en otros perfiles.
- El límite Pro (15/15) se pide cuando llega al tope de Premium (3/3) con un paywall que muestra cuántos le faltan
  ("Usaste tus 3 stickers · con Pro te entran 15"): ya existe (`proStickers`), se mantiene.
- Etiquetas "Premium"/"Pro" en los paneles: chiquitas y en el lugar donde se usa, nunca un muro de candados.

## D. Premium: hacer atractiva la compra única
- Héroe = **la insignia verificada al lado de su @** (es lo único que todos ven en todos lados) + su card con holo.
- Paywall de efectos: su card con el efecto que tocó, girando (giroscopio en celular), y 3 chips para cambiar de
  efecto sin salir. Es la "prueba" que el bloqueo duro no deja hacer en el editor.
- Después de pagar: festejo corto con su card nueva y, en el mismo paso, "Tu mes Pro empezó" (no dejar que la prueba
  pase sin que la note).

## E. Pro: comunicar y demostrar el valor mensual
- Pro se vende por **presencia**: "tu canción suena cuando entran", "tu mascota pasea por tu sala", "tus posts salen
  más arriba". Cada beneficio con una demo (animación corta o perfil real con permiso), no con un tilde.
- **Recibo de valor mensual** (dentro de la app, cerca de la renovación): "Este mes: tu música sonó en N visitas,
  tus posts tuvieron N vistas extra arriba del Feed, tu mascota…". Datos: `feed_post_imp`, visitas de perfil.
  Si los números son chicos, no se muestran (mejor nada que "2 vistas extra").
- Estudio Pro ya convierte (7 checkouts con pocas visitas): darle una entrada visible en celular (pendiente del
  rediseño: botón PRO en la sala, decisión del usuario).

## F. La prueba de 30 días (Premium → Pro)
| Día | Qué pasa | Para qué |
|---|---|---|
| 0 | "Tu mes Pro empezó" + checklist: poner tu canción · elegir mascota · post con caja · guardar tu sala (1 ya marcado: "Pro activado") | Activación (gradiente de meta) |
| 3 | Si usó 0 de 4: recordatorio liviano con la que más rinde (música) | Rescatar a quien no lo descubrió |
| 23 (D-7) | Aviso: "Tu Pro sigue el {fecha} por 3,49 USD/mes. Este mes usaste: …" + [Seguir con Pro] [Cancelar] | Transparencia, menos contracargos |
| 27 (D-3) | Mismo aviso, más corto | Ídem (Paddle/Creem pueden mandar su mail: verificar en sus paneles) |
| 30 | Cobro. Si falla: aviso de tarjeta (ya existe `pastDue`) con la gracia vigente | Recuperar pagos fallidos |
| Cancela | Pantalla de 1 paso: qué conserva (Premium para siempre), qué queda guardado, "puedes volver cuando quieras". Sin culpa, sin laberinto | Confianza; volver después |

Fase 3 (necesita Creem y OK): A/B "30 días sin renovación automática; al final te preguntamos" vs. actual, en cuentas
nuevas, midiendo Pro pago a 90 días y contracargos.

## G. Vencimiento y cancelación: conservar el trabajo
- **Cambio de regla (necesita OK, toca la base):** lo de Pro que pasa del límite queda en `pro_locked` **90 días** (o
  sin vencimiento) en vez de 3. Costo: hasta 12 imágenes extra por persona, despreciable frente a los ~93 GB/día de
  egress. La limpieza de archivos ya respeta `pro_locked`.
- La card publicada no cambia sola: queda como queda el plan (como hoy), y lo guardado vuelve **igual** al volver a Pro.
- Mensaje: "Tu Pro terminó · Tu sala Pro está guardada: tu canción, tu mascota y 7 imágenes. Vuelve a Pro y aparece
  todo como estaba." Reaparece 1 vez a los 7 días, en un momento tranquilo (después de publicar), y nunca más.
- Mis salas ya se conservan con candado: mostrarlas en ese mensaje ("2 salas guardadas").

## H. Copy
Reglas: el resultado en su perfil antes que el nombre del plan; números exactos; "tú"; sin signos de exclamación en
serie; sin "increíble", "exclusivo", "desbloquea"; precio + frecuencia + renovación juntos.

| Lugar | Hoy | Propuesta |
|---|---|---|
| Paywall efectos | "Haz que tu card *brille*" + lista | "Así se ve *tu* card con holo" (con su card) |
| Botón paywall Premium | "Ver los planes" | Principal: "Obtener Premium · 4,99" · secundario: "Ver planes" |
| Línea del bundle | "Incluye 30 días de Pro gratis" | "Incluye 30 días de Pro · después 3,49/mes solo si sigues" |
| Anuncio Pro | "*Destaca* en myLand" | "Que te escuchen cuando entran" (con reproductor sonando) |
| Aviso D-7 | — | "Tu Pro sigue el 14/01 por 3,49 USD. Este mes pusiste tu canción y tu mascota. ¿Seguimos?" |
| Vencido | "Guardamos tus cosas" (3 días) | "Tu sala Pro está guardada. Vuelve y aparece todo como estaba." |
| Logro | — | "Le gustó tu card a @alguien. ¿Le ponemos tu insignia?" |

## Riesgos
- Más mensajes = fatiga: todo lo nuevo pasa por `paywallMemory` y tiene tope.
- Recibo de valor con números chicos puede jugar en contra: umbral mínimo.
- Guardar 90 días = algo más de almacenamiento: medir en `pro_locked`.
- Aviso de renovación puede bajar algo la conversión de la prueba a corto plazo; se acepta por contracargos, ley y
  confianza (evidencia: Miller et al. 2026).
