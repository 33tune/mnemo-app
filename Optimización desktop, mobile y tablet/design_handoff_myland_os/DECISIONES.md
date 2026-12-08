# MyLand OS — decisiones cerradas (7 dic 2026)

Fuente: repo 33tune/mnemo-app@main (4b33cf6). Estética base: v6 (vidrio Aero, barras, Geist). Sin lima. Controles MONOCROMO 2027: principal blanco #F5F5F7 con texto #121015 (se invierte en tema claro), secundario de vidrio con borde de 1px, todo control en píldora (radio 22, alto 44 / 52 en mobile). Rojo solo como texto de borrar e insignia de avisos.

## Arquitectura (Etapa 1, cerrada)
- Reglas: 1) se edita desde el objeto o desde la lista del editor manual; 2) un lugar completo por función + atajos que llevan ahí; 3) Pro es una marca PRO inline, no un lugar; 4) Vos = cuenta y app.
- Diseño de posts (caja, globo, blinkies, mascota de post, presets, anillo/insignia) → Escritor de post › Estilo. Presets en fila arriba del escritor.
- Widgets (reproductor, mascotas de sala) → tocar el widget en la sala abre su ventana; catálogo en Editor › Agregar › Widgets.
- Sala: fondo, versiones (Mis salas), capas, agregar → Editor › Sala. Stickers de la comunidad → Editor › Deco › Biblioteca.
- Tema claro/oscuro e idioma: un solo lugar, Vos › Ajustes (desktop también Ver › Apariencia). Se borran los GfThemeButton.
- Reportar error / novedades / guía → Ayuda (desktop) y Vos › Ayuda.

## Social unificado (cerrado)
- Un solo espacio SOCIAL con Feed (predeterminado) · Explorar · Salas. Selector segmentado en la barra superior, mismo ancho para las tres. Sin swipe lateral entre vistas.
- Feed: tira Descubrir grande al comienzo, se desplaza con el contenido (NO sticky). Al volver arriba se ve de nuevo.
- Explorar: lo primero es una GRILLA de cards/perfiles (mecanismo principal). DiscoverSwipe queda secundario/experimental.
- Desktop ≥1280: ventana Social con columna Descubrir; pestañas en la barra de título ⌘1-3.
- Puentes en hojas superpuestas (vista previa de perfil/sala), chip «‹ Feed» al cambiar de vista, vistas montadas, rutas /social, /social/explorar, /social/salas/:id.
- Accesos contextuales a Explorar = deep links a /social/explorar?tab=…
- Avisos: campana en la barra de Social + número en el ícono Social del Dock + lista completa en Vos. Sin ítem propio en el Dock.
- Métricas (consultas events/presence_sessions, evento bridge_open): mejora futura.

## Motor de la card (no tocar)
- Ya implementado y en producción: al arrastrar cualquier elemento, los demás se reordenan solos para no quedar pisados ni encimados.
- El rediseño solo cambia la UI alrededor (selección, controles, lista/capas, panel). Los prototipos usan posición libre como simulación; NO es lo que se implementa.

## Fuera de alcance
- Landing, login, registro, reset de contraseña y setup ya funcionan: NO se rediseñan. Solo Admin en la Etapa 8.

## Navegación
- Mobile Dock (4): Inicio · Social · Editar · Vos. EDITAR se queda: editor manual con buscador, categorías, lista de elementos, capas — complementa la edición directa.
- Desktop: barra de menú (myLand · Archivo · Editar · Ver · Ventana · Ayuda; derecha: En vivo, campana, foto) + Dock (Social · Editar · Favoritos · Mi muro).
- Breakpoints: <360, 360–599, 600–899, 900–1279, 1280–1679, ≥1680.
