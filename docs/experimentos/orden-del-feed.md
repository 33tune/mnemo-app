# El orden del Feed, medido (2026-12-28)

Pedido del usuario: que el Feed retenga y haga interactuar, no que muestre cosas al azar. Los pesos de `src/lib/feedMix.ts` (`W`) salen de datos, no a ojo.

**Datos** (solo lectura): 19.730 posts vistos por 126 personas en 48 h, con lo que se sabía de cada post en el momento de verlo y si le dieron like o respondieron en las 3 h siguientes. Se aprendió con
un grupo (59 personas) y se comprobó con el otro (67), y al revés.

| Qué | Interactúan con |
|---|---|
| Autor al que nunca le dieron like | 5,4% |
| 1,5 a 4 puntos de gusto / 4 a 10 / más de 10 | 13% / 21% / 29% |
| Post sin likes / 4 a 8 / 16 o más | 3,5% / 7,5% / 14% |
| Con foto / solo texto | 11% / 6% |
| Hasta 8 letras / 40 a 100 | 1,8% / 6% |
| Título (sin foto) / sin título (sin foto) | 5,1% / 6,1% |
| El autor le da like a MIS posts (y yo no a los suyos) | no suma: 2,5 a 4% |

Responden 4 veces más en una charla viva (2,1% contra 0,5%).

**Prueba** (la función real, sobre esas visitas; interacciones en los primeros 10 posts):

| Orden | Grupo A | Grupo B |
|---|---|---|
| El que estaba en `main` (27/12) | 1,15 | 1,04 |
| Primera versión del 28/12, pesos a ojo, 3 de 4 conocidos | 1,24 | 1,17 |
| Pesos medidos, 1 de 2 conocidos, 1 de 6 para un post nuevo sin reacciones | **1,57** | **1,49** |

Esto reordena lo que la gente YA vio: dice que lo que le interesa queda más arriba. No prueba que vuelva más; eso se mide después de publicar.

## Posts nuevos: quién los ve primero (28/12, después de la tabla de arriba)

De 800 posts con 14 a 60 horas, las vistas ya estaban parejas (mediana 41, solo 2 con menos de 15). Lo que cambia es quién mira. Likes que recibe un post que todavía nadie tocó, según cuántos da esa persona cada 100 posts que ve:

| Da likes a | menos de 4 | 4 a 8 | 8 a 15 | 15 a 30 | más de 30 |
|---|---|---|---|---|---|
| Reacciona a un post sin nada | 0,9% | 3,1% | 5% | 13,4% | 27% |

Un tercio de la gente casi nunca da likes y se llevaba el 40% de las vistas. Por eso los lugares para posts nuevos van de 1 cada 3 (quien da mucho) a 1 cada 12 (quien casi no da).

| Primeros 10 lugares | Interacciones A / B | Likes a posts sin reacciones, por visita, A / B |
|---|---|---|
| `main` | 1,21 / 1,06 | 0,230 / 0,184 |
| Pesos medidos, 1 de 6 para todos | 1,55 / 1,50 | 0,163 / 0,173 |
| Lugares según cada persona (el que quedó) | 1,47 / 1,45 | 0,222 / 0,228 |

(Los números de `main` cambian un poco respecto de la otra tabla: es otra tanda de sorteos.) Se paga ~4% de interacciones para darle ~34% más de primeros likes a lo nuevo.

Probado y descartado: elegir el post nuevo totalmente al azar (1,42 / 1,40: peor); contar los likes de la gente que me gusta (sin diferencia en la función real); likes ÷ vistas (casi igual y pide tocar la base).
Sin medir: cuántos «fresh» de la base quedan en la página (`firstViews`) y que abrir un post sume a los gustos.

**Por qué guardar lugares para posts sin reacciones**: ordenar solo por likes daría un poco más hoy, pero lo nuevo no se vería nunca. Quien recibe 8 reacciones o más vuelve a publicar en los dos días siguientes el 66% de las
veces; con 0 a 2, el 40%. Y el día que alguien recibe likes y respuestas vuelve al día siguiente el 62 a 76%, contra 22% si no pasó nada (van juntos; no prueba causa).

## Antes de publicarlo (`orden-del-feed.sql`)

| Día | Gente | Posts vistos c/u | Interacciones cada 100 | Respuestas cada 100 | Tocó algo | Volvió al otro día | Posts sin nada a las 12 h |
|---|---|---|---|---|---|---|---|
| 21/12 | 585 | 43 | 9,59 | 1,16 | 56,8% | 39,5% | 26,3% |
| 22/12 | 535 | 41 | 9,16 | 1,36 | 51,2% | 41,3% | 28,2% |
| 23/12 | 529 | 41 | 10,28 | 1,48 | 55,8% | 41,2% | 22,2% |
| 24/12 | 514 | 39 | 11,25 | 1,14 | 56,8% | 39,5% | 23,0% |
| 25/12 | 459 | 26 | 11,75 | 0,89 | 51,4% | 40,1% | 33,3% |
| 26/12 | 485 | 35 | 10,56 | 0,93 | 50,1% | 38,8% | 22,2% |
| 27/12 (grilla nueva) | 525 | 98 | 6,94 | 0,59 | 60,2% | – | 15,2% |

Comparar contra una semana entera. Bien = suben «vuelve» e «interacciones cada 100» sin que suba «sin nada».

## Primera medición en vivo (28/12, 15 horas después de publicarlo)

Mismas horas de cada día (04:00 a 18:40 UTC). Las fotos para todos y la grilla nueva salieron casi juntas, y es la semana de Navidad: no se puede separar qué causó cada cosa.

| | Lunes 21 | Domingo 27 | Lunes 28 |
|---|---|---|---|
| Personas activas | 614 | 447 | 458 |
| Likes / respuestas / posts | 1.828 / 294 / 295 | 2.674 / 503 / 299 | 2.736 / 363 / 377 |
| Minutos por persona | 10,3 | 16,2 | 14,0 |

| Posts sin nada a las 6 h (publicados de 04:00 a 12:40 UTC) | 21 al 26 | 27 | 28 |
|---|---|---|---|
| Con foto / solo texto | 27% / 41% | 12% / 18% | 14% / 43% |

Vuelve al día siguiente (hasta la misma hora): 45,5% de promedio del 21 al 26, 42,9% del 27 al 28. Quien ve 40 posts o más interactúa con el 11,6% de los primeros 10 (27/12: 11,2%): la mejora de la prueba (+29%) no se vio en vivo.
Primeros 10 lugares: 84% con foto (27/12: 45%) y 2,1% de cuentas de menos de 3 días (24 al 27/12: 6 a 14%).

## Más texto y un lugar para quien recién llega (28/12): quitado el mismo día

La función real sobre visitas de hoy (77 y 57); interacciones en los primeros 10, grupos A / B.

| | Textos entre los 10 | Cuentas nuevas | Interacciones |
|---|---|---|---|
| Lo que estaba en `main` | 1 | 2% | 1,73 / 1,42 |
| 3 fotos cada 5 lugares + un lugar para alguien nuevo (en vivo unas horas) | 3,7 | 9% | 1,46 / 1,39 |
| 4 fotos cada 6 + un lugar | 2,6 | 8% | 1,58 / 1,43 |
| Nunca 5 fotos seguidas ni 2 textos en 3 lugares + un lugar (nunca llegó a `main`, commit `0d4bf02`) | 2 | 9% | 1,59 / 1,41 |

Con 3 cada 5, en vivo (19 personas, minutos): 33% de textos en los primeros 10, 53% del 21 al 40 y 57% del 41 al 80 (antes 18, 24 y 32%): las fotos de la página se acababan y los textos quedaban juntos al final. El usuario lo sintió enseguida y se volvió al orden de antes. La versión
corregida ponía el tope para los dos lados y pasaba lo que sobraba de texto a la página siguiente (`wordTail`). La prueba reordena lo que la gente ya vio: no dice si eso los hace volver. Mirar en unos días «vuelve» y los textos sin nada (43%).
