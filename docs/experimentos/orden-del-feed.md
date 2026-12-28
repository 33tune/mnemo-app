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

**Por qué 1 de cada 6 para posts sin reacciones**: ordenar solo por likes daría un poco más hoy, pero lo nuevo no se vería nunca. Quien recibe 8 reacciones o más vuelve a publicar en los dos días siguientes el 66% de las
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
