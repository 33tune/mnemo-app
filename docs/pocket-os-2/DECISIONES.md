# Pocket OS 2 — decisiones (17 dic 2026)

Fuente: repo 33tune/mnemo-app, código actual de `src/components/pocket/`, `src/lib/pocket.ts`, `src/components/wall/`.
Estética: tokens MyLand OS (`--ml-*`, Geist). Controles monocromo (principal blanco, secundario vidrio, píldora).
Dorado solo para Premium/Pro. Rojo `#D9201F` solo para «n nuevos».

## Cerradas en el diseño
1. **El tema compone, la dueña elige.** Nadie arrastra íconos ni widgets. La dueña elige tema, variante (3 por tema),
   widget principal e íconos. «Ocultar una app» (ya existe) se mantiene: no es acomodar.
2. **6 temas de composición (ronda 4, 17/12)**: Dock (gratis, predeterminado), Mosaico, Kawaii, Grilla, Fotoblog y
   Aero (Premium). **Todos tienen las mismas funciones**: Muro (último post + «n nuevos»), Amigos, MP3, MyBoard,
   **Note it**, «Todas las apps», Favorito para la visita, lápiz de Personalizar (dueña) y girar. Ningún tema agrega
   cosas propias ni muestra su nombre. Borrados: Dark, Ejecutivo, Ritmo y Kawaii Noche (ahora es Kawaii en modo
   oscuro). Clásico descartado; Escritorio pasó a Aero; Carrusel en pausa. Grilla es negra de fábrica. Los 9 temas de
   hoy pasan a ser los estilos rápidos del Dock (ver §8): quien tenga uno queda en Dock con ese estilo, igual que hoy.
3. **Las apps no cambian por dentro.** Muro, Amigos y MP3 se renderizan una vez y cada tema solo pone el marco.
4. **Al girar se ve el Inicio** (como hoy). Botón «volver al frente» en el mismo lugar en todos los temas (arriba a la
   derecha, 44 px). **Personalizar = lápiz a su izquierda**, solo la dueña. **Las opciones son las mismas en todos los
   temas y amplias**: modo claro/oscuro; 12 colores + «Tu color» (cualquier tono, de él salen todos los tonos del
   tema); 3 fondos por tema + tu foto; íconos con 6 formas (cuadrado, redondeado, círculo, squircle, gota, hoja) ×
   6 rellenos (suave, lleno, contorno, gel, vidrio, pixel) × 3 maneras de pintarlos (cada app el suyo, del color,
   mono). Lo elegido se guarda por tema. El **reproductor MP3 es aparte** del tema y sirve en todos (Pro).
5. **Lugar para apps nuevas** = el acceso «Todas las apps» de cada tema: Dock → cajón «Apps»; Mosaico → mosaico
   punteado; Kawaii → ícono «apps» + barra; Grilla → celda «06 todas»; Fotoblog → link «Todas las apps»; Aero → orbe.
   Una app nueva = una entrada en `pocketApps.ts`.
6. **Visita**: ve el tema del plan de la dueña, con sus colores. No ve el lápiz; «Favorito» va donde cada tema lo pone. MP3 solo si la dueña es Pro.
   MyBoard se oculta si la dueña no tiene boards.
7. **Tamaños**: dorso y apps 380 × 600 siempre, salvo: imagen de MyBoard a pantalla completa en el celular (y visor
   sobre la sala en la compu); MyBoard como ventana de 760 × 600 en la compu; el selector del Feed vive en el Feed
   (hoja / ventana 720 × 560), no en el dorso.
8. **MyBoard**: suscripción por board (no por persona). Ver y tocar imágenes: cualquiera. Suscribirse: cuenta
   verificada. Composición siempre en CSS grid de 3 columnas con miniaturas s240; el collage solo agranda 2 de cada 12
   (s400). Visor con s960. Nada se pide hasta abrir la app o ver su widget.
9. **Post con imagen de un board**: guarda la referencia (`board_image_id` + ruta del original). Nunca se duplica el
   archivo. Si la dueña borra la imagen, el post muestra «Imagen no disponible».
10. **Planes sin cambios**: Premium = temas, estilos de íconos, widget principal, fondos y colores de cada tema. Pro = MP3
    (y su reproductor) + crear boards (Pro incluye Premium). Gratis = Dock, fondo, color, modo. Lo Premium se mira en la miniatura y no se aplica sin pagar.
11. **Movimiento**: solo transform y opacity; con «reducir movimiento», fundido de 120 ms y nada vivo.

## Necesitan tu OK antes de implementar
1. **Límites de MyBoard (propuesta nueva)**: Pro 12 boards × 60 imágenes; Fundador 24 × 60. ¿Van así o cambian?
2. **Ex-Pro con boards**: propuesta = los boards siguen visibles y se pueden usar en posts, pero no se crean ni se suben
   más. (Alternativa: mandarlos a `pro_locked` como los extras de hoy.)
3. **Sacar Fragmentos**: hoy es `Resources.tsx` (recursos de la card y la sala + reposts de otras cards, con likes,
   comentarios, descargas y avisos). Propuesta: se saca la app del dorso, «Ver Fragmentos» del menú de la visita pasa a
   «Ver MyBoard», y los avisos de fragmentos dejan de crearse. Las tablas y los datos NO se borran hasta que digas.
   ¿Se pierden los reposts de recursos o se convierten en algo?
4. **«+ Fragmento» del escritor del Feed** (Mi card / Mi sala / Reposteados): con Fragmentos fuera, propuesta = se
   reemplaza por el selector de imagen de MyBoard. Toca el Feed más allá del selector: confirmar.
5. **Base nueva** (migración, sin aplicar): `boards` (id, owner, name, color, pattern, font, layout, position,
   created_at), `board_images` (id, board_id, owner, path, w, h, created_at), `board_subs` (user_id, board_id,
   created_at) y `comments.board_image_id` (los posts del muro y del Feed viven en `public.comments`). Para no confundirla con `note_it_boards`, conviene llamar `my_boards` a la tabla de boards. Archivos en Storage con el mismo flujo de miniaturas y moderación (revisar
   que el trigger `moderation_enqueue` los tome); la limpieza de archivos tiene que respetar `board_images`.
6. **Ronda 4 (17/12)**: ¿Carrusel se borra o queda para más adelante? ¿Los 6 temas salen juntos o primero Mosaico +
   Kawaii + Aero? ¿Va la conversión de los 9 temas viejos de §2? Fuentes a cargar solo con el tema: Ubuntu (Aero),
   Silkscreen (Grilla), DotGothic16 (Kawaii).
8. **Ronda 5 (17/12)**: Dock pasa a ser **casi el pocket de hoy** con su personalización de hoy (widgets, redondez, barra, efecto, fondos) en la pestaña «Estilo»; los 9 temas de hoy quedan como **estilos rápidos del Dock** (con nombres que no chocan con los temas nuevos: Mosaico → «Bloques», Clásico → «Acero», Cyber Y2K → «Cromo», Mínimo retro → «Papel», Aero → «Nube»). Así la migración es directa: `pocket.t` viejo → Dock + ese estilo rápido. Cada tema suma su propio «Estilo» (§README). Kawaii: MyBoard derecho. Note it en un cuadrado en todos (como Grilla), con la pila de notitas llenándolo. ¿Los estilos rápidos siguen siendo Premium como los temas de hoy (`t` es Premium) o pasan a gratis?
7. **Note it dentro del Pocket**: el widget pasa al dorso y **deja de flotar sobre la sala** (se ignora `pos` y el
   arrastre). Mismas tablas y RPC `note_it_*`, mismas reglas (verificadas, 5 por persona, 80 por sala, Abiertas / Las
   reviso / Apagadas, prueba de 3 días y después Pro). El interruptor pasa de Widgets a Personalizar › Widgets. ¿Va
   así, o la pila flotante de la sala queda además (las dos a la vez)?
