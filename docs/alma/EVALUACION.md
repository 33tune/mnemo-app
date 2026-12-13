# Alma — evaluación técnica antes de activarlo (2026-12-13)

Nada de esto se aplicó en producción. Los números de producción salen de los logs (sin consultar tablas grandes) y de
una consulta de estado de una sola vez. Los tiempos por acción se midieron en la base local con Alma v6 instalado.

## 1. Estado real hoy

| Pieza | Dónde | Estado en producción |
|---|---|---|
| Tablas `alma_day`, `alma_pairs`, `alma_state` | base | creadas; `alma_day` tiene 169 filas (los 22 min que estuvo prendido el 12/12) |
| Tabla `alma_last` (para «Wifi Phantom») | base | **falta** |
| 6 triggers `alma6_*` (comments, comment_likes, favorites, reposts, profile_views, note_its) | base | instalados pero **vacíos**: no hacen nada desde el 13/12 00:10 |
| Lectura `alma_public`, `alma_me`, `alma_titles`, `alma_set_title`, `alma_set_pins`, `alma_seen` | base | instaladas y funcionando |
| Cron `alma-gc` (borra parejas viejas y días de más de 35) | base | activo, 07:17 UTC, **a la misma hora que `storage-gc-daily`** |
| Interruptor `alma_visible_all` | base | apagado (solo admins) |
| Pantallas (Dock, ventana, dorso de la card, título al lado del @) | código | **solo en la rama `claude/upbeat-euler-gervfz`**, no está en `main` |
| Funciones pesadas viejas (`_alma4_tick`, `_alma4_refresh`…) | base | ya borradas; no queda ningún cron que recorra el historial |

**Para que la gente lo vea faltan 3 cosas:** (1) volver a poner el cuerpo real de los triggers y crear `alma_last`;
(2) subir el código de la rama a `main`; (3) prender `alma_visible_all`.

## 2. Cómo funciona, de principio a fin

**Escritura (la «libretita»).** Cada vez que alguien postea, responde, da like, favorito, repost, visita una card o deja
una notita, un trigger AFTER INSERT suma +1 en la fila de HOY de esa persona (`alma_day`, una fila por persona y día,
hora de Buenos Aires) y, si corresponde, en la de la otra persona (likes recibidos, visitas, mensajes en tu muro…).
Para contar **personas distintas** por día, guarda la pareja de hoy en `alma_pairs` (si ya estaba, no suma).
Nunca lee el pasado: solo toca 1–2 filas por su clave. Si algo de Alma falla, el like/post se guarda igual.

**Lectura.** Al abrir un muro, `alma_public(usuario)` suma las ≤ 30 filas de esa persona y calcula las 7 barras
(Blogger, Replier, Friendly, Explorer, Resonance, Buzz, Reach; Vibe se calcula pero no se muestra) con peso que decae
(lo de hace 10 días pesa ~37%). La app la guarda 5 min en memoria. `alma_me()` hace lo mismo para ti, más las
flechitas contra hace 7 días y los títulos. El título al lado del @ en los posts sale en tandas de hasta 100 autores
(`alma_titles`, una lectura por clave) y queda en memoria toda la visita.

**Títulos.** 46 logros con 4 dificultades. Dos formas de ganarlos:
- *De un momento* (postear a las 03:33, 04:04, 23:59, en luna llena, volver tras 30 días sin postear): los da el trigger
  en el instante.
- *De progreso* (ej. 50 posts, 200 likes dados, 30 personas distintas a las que les escribiste): `alma_me()` compara lo
  sumado en 30 días contra la meta (`_alma5_needs()`), y lo que se alcanza queda **para siempre** en `alma_state.titles`.
  Se revisa cuando la persona abre su Alma o carga el editor en la compu (el Dock pide `alma_me`). Con 30 títulos se gana
  «Afterglow». Uno se muestra al lado del @; 3 pines en el dorso (6 con Pro).
- Los títulos de «un post con muchos likes/respuestas/reposts» leen `feed_post_stats` (posts de las últimas 72 h).

**Limpieza.** Un cron diario borra las parejas de días anteriores y los días de más de 35. No hay ningún otro proceso
en segundo plano: no hace falta, porque todo se suma al momento.

## 3. Impacto en Supabase

### Volumen real (logs, 24 h hasta el 13/12 01:30 UTC)

| Acción | Por día | Hora pico |
|---|---|---|
| Like / quitar like (`toggle_post_like`) | 8.587 | 733 |
| Post o respuesta (`post_wall_v2`) | 4.791 | 449 |
| Visita a una card | 3.730 | 282 |
| Repost | 2.418 | 190 |
| Favorito | 1.259 | 115 |
| Note it | 163 | 24 |
| **Total** | **≈ 21.000** | **≈ 1.800 (0,5 por segundo)** |

### Cuánto agrega cada acción (medido en local, por fila insertada)

| Acción | Trabajo extra | Tiempo extra |
|---|---|---|
| Post propio | 1 fila de hoy +1, `alma_last` | ~0,04 ms |
| Respuesta / mensaje en muro ajeno | 1 lectura (autor del post) + hasta 4 parejas + 3–4 filas de hoy | ~0,15 ms |
| Like | 1 lectura (autor del post) + 2 filas de hoy + hasta 4 parejas | ~0,15 ms |
| Visita | 1–3 filas de hoy + 2 parejas | ~0,10 ms |
| Favorito / repost / Note it | 2 filas de hoy (+ parejas) | ~0,1 ms |

Los triggers corren **en cada** inserción, dentro de la misma transacción del like/post (sincrónicos).

### Totales estimados

- **Escrituras:** ~4 filas por acción ⇒ **~80.000–120.000 filas por día**, ~3 por segundo en el pico. Son
  actualizaciones de filas chicas por clave (no recorren tablas).
- **Tiempo de base:** ~21.000 × 0,15 ms ≈ **3 segundos de base por día**. En producción, con disco real, puede ser
  1 ms por acción ⇒ ~20 s por día. Como referencia, una sola corrida vieja de `feed_post_stats_refresh` tardaba 70 s.
- **Lecturas:** `alma_public` ≈ 0,8 ms; `alma_me` ≈ 1,4 ms (medido con 30 días de datos); `alma_titles` = búsquedas por
  clave. Ninguna lee tablas grandes.
- **Disco:** `alma_day` ≈ 3.000 filas por día × 35 días ≈ 25 MB; `alma_pairs` ≤ ~10 MB, se vacía cada día. WAL
  (lo que pesa para Disk IO) ≈ 30–60 MB por día. El incidente de ayer fue por leer GB (tablas enteras de Storage y
  `feed_seen` cada 30 s); Alma v6 no lee nada grande.

### Con más gente al mismo tiempo (hoy: 60–130 en vivo)

| En vivo | Acciones por segundo (pico) | Filas escritas por segundo | Base ocupada por Alma |
|---|---|---|---|
| 100 | ~0,5 | ~2 | < 0,1% de un núcleo |
| 500 | ~3 | ~12 | ~0,3% |
| 1.000 | ~6 | ~25 | ~0,5–1% |

Con 1.000 en vivo el límite lo pondrían el Feed, los muros y Storage, no Alma.

### ¿Toca otras partes?

- **Muros, Feed, likes, posts:** sí, un poco: cada like/post tarda ~0,15 ms más (los triggers van en su transacción).
- **Explorar, login, Storage, Realtime:** no. Alma no lee ni escribe nada de eso.

## 4. Riesgos

| Riesgo | Qué tan probable | Detalle |
|---|---|---|
| Saturar Disk IO | Bajo | No recorre tablas; escribe pocas filas chicas. Lo que tumbó la base fueron lecturas enteras de tablas grandes. |
| Más escrituras | Bajo–medio | ~100k filas por día más. Muchas veces se reescribe la misma fila del día (se acumulan versiones viejas que limpia el autovacuum). |
| Consultas pesadas | Bajo | Única lectura no indexada: `alma_me` recorre `feed_post_stats` (~4.300 filas, ~1 ms). |
| Lentitud en likes/posts | Bajo, **pero real si el disco vuelve a estar al límite** | El trigger va dentro del like. Si una cuenta muy popular recibe muchos likes a la vez, todos actualizan su misma fila de hoy y esperan en fila (milisegundos con disco normal, segundos con disco ahogado). |
| Apagarlo en una emergencia | **Medio hoy** | Hoy apagarlo es reemplazar funciones (un cambio de estructura). Durante el incidente no se podía ni conectar. |
| Duplicar estadísticas | **Seguro que pasa hoy** | Like → quitar → like otra vez cuenta 2 likes (los triggers suman al insertar y nunca restan al borrar). Lo mismo con reposts, favoritos y posts borrados. |
| Perder datos | Bajo, a propósito | Si algo del trigger falla, se pierde ese +1 (para no romper el like). Solo cuenta de menos. |
| Cron superpuesto | Seguro hoy | `alma-gc` corre a las 07:17 junto con `storage-gc-daily`. |

## 5. Lo que cambiaría (migración «Alma v7», una sola ejecución)

La base de v6 ya cumple lo que pides (incremental, sin historial, sin recalcular a nadie, sin procesos constantes). Los
cambios son para **apagarlo al instante** y **no frenar nunca un like**:

1. **Interruptor de recolección sin cambios de estructura:** fila `alma_collect` en `app_flags`. Cada trigger la lee
   (una búsqueda por clave). Apagarlo = `update app_flags set enabled = false where key = 'alma_collect'`, inmediato.
2. **Nunca esperar:** cada función de trigger con `lock_timeout = 50ms` y `statement_timeout = 200ms`. Si la fila de
   hoy está ocupada o el disco va lento, ese +1 se descarta y el like se guarda sin esperar.
3. **Restar al borrar:** triggers AFTER DELETE en `comment_likes`, `reposts`, `favorites` y `comments` que restan 1 en
   el día en que se había creado (si es de los últimos 35 días). Like/quitar/like = 1. Las «personas distintas» no se
   restan (ya interactuaste).
4. **Menos versiones muertas:** `alma_day` con `fillfactor = 70`, para que las sumas del día se actualicen en la misma
   página (actualizaciones HOT) y el autovacuum tenga menos trabajo.
5. **Índice chico** `feed_post_stats (a)` para que `alma_me` no recorra esa tabla. Son 4.300 filas, se crea en
   milisegundos; `feed_post_stats_refresh` solo reescribe filas cambiadas.
6. **Mover `alma-gc`** a las 07:47 UTC (04:47 en Argentina), fuera de `storage-gc-daily`.
7. Crear `alma_last` y poner los cuerpos reales de los triggers (lo que falta de v6).
8. **Empezar de 0 el día que se active:** vaciar las 169 filas de prueba de `alma_day` y las 451 de `alma_pairs`
   (borrado de datos: necesita tu OK).

Nada de esto recalcula usuarios ni lee historial: arranca vacío y se llena con lo que pase desde ese momento.

## 6. Pruebas antes de activarlo

**En local (antes de tocar producción):**
- Que los contadores coincidan exacto con lo insertado: posts, respuestas, likes, visitas, favoritos y reposts.
- Like → quitar → like = 1; borrar un post resta 1.
- Con `alma_collect` apagado: ninguna escritura de Alma.
- Fila bloqueada por otra transacción: el like se guarda en < 60 ms y Alma salta ese +1.
- Tiempos por acción (como arriba) y `alma_me` / `alma_public` < 2 ms con 30 días de datos.

**En producción, por etapas:**
1. **Etapa A, solo recolectar (invisible):** aplicar v7 con `alma_collect` prendido y `alma_visible_all` apagado.
   Mirar 24 h en los logs: tiempo de `toggle_post_like` y `post_wall_v2` antes/después, errores, consultas cortadas
   por tiempo. Tú miras Disk IO en el panel. Volver atrás = 1 `update`.
2. **Etapa B, código a `main`** (con tu OK). Sin el interruptor, solo lo ven los admins: lo pruebas con tu cuenta.
3. **Etapa C, visible para todos:** prender `alma_visible_all` en una hora tranquila y mirar 1 h. Volver atrás = 1 `update`.

**Para comparar contadores sin cargar la base:** 3 cuentas admin, contando sus likes y posts de hoy con consultas por
clave de esa persona (no por tabla entera).

## 7. Riesgo estimado

**Bajo** para la estabilidad, siempre que se agreguen el interruptor y los tiempos máximos del punto 5. Sin ellos,
**bajo con disco normal y medio con disco ahogado**: los likes y posts quedarían atados a Alma justo cuando la base anda
peor, y apagarlo requeriría un cambio de estructura que en el incidente no se pudo ni ejecutar.
