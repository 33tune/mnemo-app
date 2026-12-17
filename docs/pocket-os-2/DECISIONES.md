# Pocket OS 2 — decisiones (17 dic 2026)

Fuente: repo 33tune/mnemo-app, código actual de `src/components/pocket/`, `src/lib/pocket.ts`, `src/components/wall/`.
Estética: tokens MyLand OS (`--ml-*`, Geist). Controles monocromo (principal blanco, secundario vidrio, píldora).
Dorado solo para Premium/Pro. Rojo `#D9201F` solo para «n nuevos».

## Cerradas en el diseño
1. **El tema compone, la dueña elige.** Nadie arrastra íconos ni widgets. La dueña elige tema, variante (3 por tema),
   widget principal e íconos. «Ocultar una app» (ya existe) se mantiene: no es acomodar.
2. **8 temas de composición (ronda 3, 17/12)**: Dock (gratis, predeterminado), Mosaico, Kawaii, Kawaii Noche,
   Ritmo, Grilla, Fotoblog y Aero (Premium). **Todos tienen las mismas funciones**: Muro (último post + «n nuevos»),
   Amigos, MP3, MyBoard, «Todas las apps», Favorito para la visita, lápiz de Personalizar (dueña) y girar. Ningún tema
   agrega cosas propias (nada de estadísticas, perfil, reloj, «.exe» ni líneas de estado) ni muestra su nombre.
   Dark y Ejecutivo se borraron; Clásico descartado; Escritorio pasó a Aero (ventanas tipo Vista, letra Ubuntu /
   Calibri / Droid Sans); Carrusel en pausa. Kawaii Noche es la piel «noche» de Kawaii; Ritmo es la variante de juego de
   ritmo (círculos con anillo); Grilla es Fotolog con celdas. Todo con estilo de época, sin personajes, logos ni nombres
   de terceros. Los 9 temas de hoy pasarían así: myLand → Dock · lumia → Mosaico · bb → Mosaico mono · Cyber Y2K →
   Aero Aurora · Pastel → Kawaii · Mínimo retro → Grilla · Aero → Aero · Pixel → Kawaii íconos Pixel · Noche → Kawaii
   Noche.
3. **Las apps no cambian por dentro.** Muro, Amigos y MP3 se renderizan una vez y cada tema solo pone el marco.
4. **Al girar se ve el Inicio** (como hoy). Botón «volver al frente» en el mismo lugar en todos los temas (arriba a la
   derecha, 44 px). **Personalizar = lápiz a su izquierda**, solo la dueña, en todos los temas; ya no es app ni casillero.
   Cada tema se personaliza con sus propios 3 fondos (+ tu foto), 3 paletas y 3 estilos de íconos; lo elegido se guarda
   por tema. El **reproductor MP3 es aparte** del tema y sirve en todos (Pro).
5. **Lugar para apps nuevas** = el acceso «Todas las apps» que tiene cada tema: Dock → cajón «Apps»; Mosaico →
   mosaico punteado; Kawaii / Kawaii Noche → ícono «apps» + barra «todas las apps»; Ritmo → círculo «todas las apps»;
   Grilla → celda «05 todas»; Fotoblog → link «Todas las apps»; Aero → orbe de la barra de tareas.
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
6. **Ronda 3 (17/12)**: ¿Carrusel se borra o queda para más adelante? ¿Los 8 temas salen juntos o primero Mosaico +
   Kawaii + Aero? ¿Va la conversión de los 9 temas viejos de §2 (sobre todo Mínimo retro → Grilla y Noche → Kawaii
   Noche)? Fuentes nuevas a cargar solo con el tema: Ubuntu (Aero), Nunito (Ritmo), Silkscreen (Grilla), DotGothic16
   (Kawaii).
