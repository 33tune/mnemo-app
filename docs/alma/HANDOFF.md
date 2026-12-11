# myLand Alma — handoff para implementar

Guía completa para implementar **Alma**, la capa de juego de rol de myLand, en `mnemo-app`.
Leer entera antes de empezar. Las capturas están en `screens/`, las maquetas de referencia en `mockups/`
y las imágenes listas para usar en `assets/public/alma/`.

---

## 0. Reglas del repo que mandan (de `CLAUDE.md`)

- Trabajar en una rama nueva (ej. `claude/alma`). **No mergear a `main` sin OK explícito de Cata.**
- Antes de cada commit: `npm test`, `npx tsc --noEmit --incremental false`, `npx next build`.
- Nunca commitear `.claude/settings.local.json` (`git add -A -- . ':!.claude/settings.local.json'`).
- Migraciones en `supabase/migrations/`, aplicadas con el conector de Supabase (si la confirmación no llega, Cata
  la pega en el SQL Editor). **Nada se borra ni se cambia en producción sin OK.**
- `supabase-js`: siempre `await` / `.then(...)` en `.rpc()`, nunca `void rpc(...)`.
- Textos de la app en español con **"tú"**, sin emojis (íconos SVG propios o los PNG de este paquete). Todo texto
  nuevo va también a `src/lib/i18n/en.ts`. **Los nombres de stats, rangos, roles, charms y boons van en inglés en
  los dos idiomas** (son nombres propios).
- `track()` solo acepta eventos de la lista de `public.track`: los eventos nuevos hay que agregarlos ahí.
- Imágenes con caché de 1 semana (`next.config.ts`): si una imagen cambia, **cambiarle el nombre**.
- Juntar los cambios en pocas subidas a `main` (cada subida es un build de Vercel).

## 1. Qué es Alma (en 1 minuto)

Cada persona juega su propio personaje de internet. Lo que hace en myLand (publicar, dar likes, dejar note its,
regalar stickers, entrar a salas) sube **5 stats**. Los stats dan **rangos con nombre** (lo que se presume),
**charms** (poderes que se eligen y equipan) y **roles** (títulos que se ganan según cómo juega cada uno).
Una vez por día se elige un **boon** entre 3 cartas. Una **batería social** limita cuánto rinde jugar en un día,
así el progreso dura meses. Todo se ve en la card: el dorso tiene una pestaña **Alma** pública.

Estética: myLand OS (ventanas de vidrio, gel, Geist) + pixel art de terror japonés y compu de los 90
(estilo PC-98: cables, CRT, talismanes, estática).

## 2. Qué NO se toca (obligatorio)

- **El HUD y la barra de menú actuales** quedan igual: Alma solo **suma**.
- **El Dock del celular** (`PhoneDock`, `PHONE_DOCK`) **no cambia**. En el celular, Alma es una burbuja flotante en
  la sala (ver 4.1).
- **La personalización existente**: card, sala, efectos, diseños de muro y de post. Nada cambia en una card o post
  guardado sin campo nuevo.
- **Los posts con diseño Pro** (`look`: caja, globo, letra, blinkies, mascotas): el juego **nunca dibuja dentro de la
  caja del post**. Ver 4.7.
- **Los límites pagos actuales** (stickers, imágenes, música, salas, Note it, Premium/Pro): ninguna habilidad los
  cambia.
- **Nadie pierde nada**: los roles y stats se calculan también con el historial (ver 7), así las cuentas viejas
  arrancan con lo que ya ganaron.
- No reintroducir nada de la lista prohibida de `CLAUDE.md` (crews, notas, Gallery, chats viejos, etc.).

## 3. Pantallas (capturas en `screens/`, maquetas en `mockups/`)

| # | Captura | Qué es | Dónde va |
|---|---|---|---|
| 1 | `01-Sala.png` | Sala con la **burbuja Alma** arriba a la derecha + aviso "Hora dorada en 2 min" | Celular, sobre la sala propia (no en el Dock) |
| 2 | `02-Main.png` | **Menú Alma** privado: nivel, 3 barras, boon del día, hora dorada, accesos a Charms/Roles, Overdrive | Ventana `ml-win` (compu) / hoja de pantalla completa (celular) |
| 3 | `03-Boons.png` | **Boon del día**: 3 cartas boca abajo, se dan vuelta, se elige 1 | Dentro del menú Alma |
| 4 | `04-Charms.png` | **Charms**: espacios, equipados, grilla, detalle | Dentro del menú Alma |
| 5 | `05-Roles.png` | **Roles**: filtros por familia, lista con progreso, secretos | Dentro del menú Alma |
| 6 | `06-RolNuevo.png` | **Rol desbloqueado**: pantalla completa con "Equipar junto a mi @" / "Presumir en el Feed" | Modal al ganar un rol |
| 7 | `07-Feed.png` | **Roles y vibras en el Feed**: rol junto al @, chip de vibra abajo, luz afuera; post Pro intacto | Feed, muros, respuestas |
| 8 | `08-CardDorso.png` | **Pestaña Alma del dorso** (pública) con el estilo del muro de cada persona | `WallPanel.tsx` |
| 9 | `09-DockPC.png` | **Dock de la compu** con Alma al final | `DeskDock` |

Las maquetas (`mockups/*.dc.html`) son **referencia visual**, no código para copiar: tienen los colores, tamaños y
textos exactos. Implementar con los componentes y tokens reales de `src/styles/myland-os.css` (`.ml-win`,
`.ml-chip`, `.ml-toast`, `--ml-*`). Las imágenes en las maquetas apuntan a los PNG de `assets/`.

## 4. Comportamiento de cada pieza

### 4.1 Burbuja Alma (entrada al menú)

- **Celular:** botón flotante sobre la sala propia (arriba a la derecha, debajo de la barra de 28 px), 60 px:
  anillo de progreso del nivel (`conic-gradient`) + orbe de gel con el **nivel de alma** en el centro + etiqueta
  "Alma". Montarlo junto a `HomeActions` (Inicio del celular), **sin tocar `PhoneDock`**.
- **Compu:** nuevo ítem al final de `deskDockItems()` en `src/components/os/shellLogic.ts`:
  `{ id: "alma", label: "Alma", icon: "alma", tip: "Alma · ⌥A / Alt+A", main: false }`. Agregar `"alma"` a
  `DeskDockId`, su ícono a `SHELL_ICON` y el atajo a `matchShellShortcut` (⌥A / Alt+A, por `code === "KeyA"`).
  El resto del Dock queda igual.
- **Punto rojo** (badge `--ml-red`) cuando hay algo: boon sin elegir, rol nuevo sin ver, hora dorada en < 10 min.
- **Estado visual:** late suave (pulso 2,4 s) si hay algo; con batería < 30% se ve apagada (menos brillo, sin pulso).
  Todo con `prefers-reduced-motion`.
- **Aviso** "Hora dorada en N min" como `ml-toast` junto a la burbuja, una vez por día.

### 4.2 Menú Alma (privado)

Contenido, de arriba a abajo (captura 02):

1. Orbe con nivel + rol equipado + "Void · faltan 340 XP para el nivel 24".
2. **3 barras** en tarjetas: Batería social (verde `#8DD66F`, ámbar `#FFB43B` si < 30%), Mood (`#FF5C9A`),
   Maná (`#9ED8FF`). Barras de gel (degradé + brillo arriba).
3. Tarjeta **"Tu boon del día"** → abre 4.3. Si ya eligió, muestra el boon activo y cuánto le queda.
4. **Hora dorada**: reloj de 24 h (SVG) con el arco de las 2 mejores horas, punto de "ahora" y el texto
   "Tu gente se conecta a las 22".
5. Botones "Charms 4/5" y "Roles 14".
6. **Overdrive** (botón dorado): "Overdrive · 50 maná". Activo: "Overdrive activo · 59:59" con brillo que se mueve.
   Sin maná o en recarga: deshabilitado con "Vuelve en 3 h".

### 4.3 Boon del día (captura 03)

- Una vez por día (se renueva a las 6:00 de Buenos Aires). Las 3 cartas **se sortean en la base**
  (`alma_boons`), no en el navegador.
- Boca abajo: dorso `cards/card-legendary.png` (provisorio; ver 9) flotando. Al tocar una, se dan vuelta las 3
  (giro en Y, una tras otra cada 120 ms) mostrando cada una el arte de su rareza de fondo
  (`card-common/rare/epic/legendary.png`) con un velo oscuro abajo, gema de color, nombre, efecto y rareza.
- Al elegir, las otras dos se apagan (opacidad .4), la elegida sube 8 px con brillo de su color, botón
  "Activar <nombre>" → "<nombre> activo · Dura hasta mañana a las 6".
- **Pro:** botón "Volver a tirar" (1 vez por día). Sin Pro abre `openPaywall("boon_reroll")`.

### 4.4 Charms (captura 04)

- Fila de espacios (círculos llenos = usados), "+1 con Pro".
- Zona "Equipados" con las imágenes de los charms equipados.
- Grilla 4×N: imagen pixel art (`image-rendering: pixelated`, 40 px, `drop-shadow` del color del stat), nombre,
  costo en puntos `●●`. Bloqueado: imagen en gris + "VOID 40".
- Tocar: equipa si entra, quita si está equipado, si no entra muestra "No entra: libera 1 espacio(s)" (y sin Pro,
  oferta del espacio extra). El detalle de abajo muestra el charm tocado.
- Se guarda en la base al tocar (optimista), validando espacios y niveles en el servidor.

### 4.5 Roles (captura 05)

- Chips por familia (Todas, Void, Ruin, Chaos, Sugar, Halo, Pixel, Ink, Spark, Quill).
- Fila por rol: insignia pixel art 44 px, nombre, "Familia · Rareza", estado a la derecha: píldora blanca
  "Equipado" / "Tuyo" / "Vitrina", o progreso "18/30". El equipado lleva borde celeste con brillo.
- Secretos: nombre "? ? ?", insignia en gris, rumor ("algo pasa a las 3:33"). Con Pro, la pista real.
- Tocar un rol propio: equipar junto al @ (1, Pro 2) o mandar a la vitrina (3, Pro 6).
- Pie: "1 rol junto a tu @ y 3 en tu vitrina. Con Pro: 2 y 6, y pistas de los secretos."

### 4.6 Rol desbloqueado (captura 06)

Modal `ml-win` centrado con: insignia grande (160 px, pixelada, brillo), nombre (28 px), "Void · Épico", por qué lo
ganó, recompensas (+40 fama, +1 nivel), progreso al nivel II con "Si dejas de venir no se pierde: solo se apaga su
brillo", botones **"Equipar junto a mi @"** (primario blanco) y **"Presumir en el Feed"** (vidrio, publica un post
automático con la insignia y el nombre del rol, editable antes de publicar).

### 4.7 Feed, muros y respuestas (captura 07)

Regla de oro: **el juego vive afuera de la caja del post.**

| Lugar | Qué va | Quién lo controla |
|---|---|---|
| Franja de arriba | Foto, @, chip del rol equipado (color de su familia), insignia Pro/Premium | Alma |
| Caja del post | Todo el diseño del autor (`look`) | El autor, sin cambios |
| Franja de abajo | Chip de vibra (Tibia, Encendida, En llamas, Viral), likes, respuestas, "racha ×1,2" | Alma |
| Alrededor de la caja | Luz suave (`box-shadow` externo) según la vibra | Alma; se apaga si el diseño ya tiene brillo propio |

- Vibras por reacciones (likes + respuestas + reposts): 5 Tibia, 15 Encendida, 40 En llamas (30 con el charm
  Spark), 100 Viral. Se calculan con lo que ya trae el Feed (`feed_post_stats`).
- Toast al cruzar un umbral: "Tu post está en llamas · +15 fama".
- Puntos a tocar: `src/components/feed/FeedPanel.tsx`, `src/components/wall/PostThread.tsx`,
  `src/components/wall/WallParts.tsx` (franja del autor y pie del post).

### 4.8 Pestaña Alma del dorso (captura 08, pública)

- En `src/components/wall/WallPanel.tsx`, la pestaña `{ id: "resources", label: "Fragmentos" }` pasa a
  **`label: "Alma"`** (el `id` interno puede quedar `resources` para no romper nada). El dorso queda
  Muro · Alma · Avisos.
- Arriba, un bloque nuevo; abajo, **`Resources.tsx` sin cambios** ("Fragmentos de su alma").
- **Usa el estilo del muro de cada persona**, con `resolveWallLook(card)`: `bg` de fondo, `color` para el texto,
  `accent` para pestaña activa, pips y chip del rol, `font` y `radius`. Nada de colores fijos.
- Contenido del bloque: foto + @ + chip del rol (degradé animado del acento) + nivel grande; 5 filas
  `HYPE · Trending · ●●●○○` (stat en mono, nombre del rango, 5 pips); charms equipados (imágenes 24 px).
- Lo público: nivel, rangos, rol, charms. **Privado** (nunca se expone): XP exacto, batería, mood, maná, boon.

### 4.9 Momentos de dopamina

| Momento | Efecto (assets en `fx/`) |
|---|---|
| Recibes un like | "+1 HYPE" flotando del post a la burbuja + `fx/sparkle` |
| Subes nivel de stat | Barra que se llena + tono corto (sonido apagado por defecto) |
| Subes de rango | Pantalla completa con el nombre del rango + `fx/glitch` + `fx/static` |
| Ganas un rol | Modal 4.6 + `fx/halo-ring` |
| Das vuelta las cartas | Giro + `fx/static` en la transición |
| Equipas un charm | Salto (`scale .6 → 1.15 → 1`) + `fx/pixel-burst` |
| Overdrive | Brillo dorado en movimiento + `fx/red-shadow` de fondo en la burbuja |
| Hora dorada | `fx/signal-bars` en el aviso |
| Abres la app | "Mientras no estabas: 31 likes, 3 favoritos y 2 note its · +12 fama" (toast) |

Todo respeta `prefers-reduced-motion` (quieto). Sonido: apagado por defecto, se prende en Ajustes.

## 5. Reglas del juego (números)

### 5.1 Stats, XP y rangos

| Stat | Color | Rangos (niveles 1 / 5 / 15 / 30 / 50) |
|---|---|---|
| HYPE (fama) | `#FFB43B` | Nobody · Rumor · Trending · Main Character · Legend |
| CHARM (encanto) | `#FF5C9A` | Cute · Crush · Heartthrob · Idol · Obsession |
| BOND (vínculo) | `#8DD66F` | Stranger · Friend · Bestie · Soulmate · Guardian Angel |
| CRAFT (creatividad) | `#F5F5F7` | Doodler · Maker · Artisan · Visionary · Mastermind |
| VOID (misterio) | `#9ED8FF` | Lurker · Ghost · Phantom · Enigma · The Void |

**Nivel de un stat** = `floor(sqrt(xp / 10))` (nivel 5 = 250 XP, 15 = 2.250, 30 = 9.000, 50 = 25.000).
**Tope diario por stat:** 150 XP. **Nivel de alma** = promedio de los 5 niveles, redondeado abajo. Los stats nunca bajan.

| Acción | XP |
|---|---|
| Recibir like en un post | HYPE +2, CHARM +1 |
| Recibir favorito | HYPE +6 |
| Recibir respuesta | CHARM +3 |
| Recibir repost | HYPE +4 |
| Visita única a tu perfil | HYPE +1 (tope 30/día) |
| Dar like | BOND +1 (tope 30/día) |
| Responder un post | BOND +3 |
| Escribir en un muro ajeno | BOND +4 |
| Dejar un note it | BOND +3, VOID +1 |
| Regalar un sticker en un tablero | BOND +2 |
| Agregar un favorito | BOND +2 |
| Publicar un post | CRAFT +5 (tope 5 posts/día); con imagen propia +3 |
| Guardar cambios publicados de card o sala | CRAFT +2 (tope 5/día) |
| Cualquier acción propia entre las 0 y las 5 | VOID +2 extra |
| Visitar un perfil con menos de 10 visitas | VOID +2 |
| Entrar a una sala con 3 o más personas | VOID +1, BOND +1 |

Solo cuentan las acciones con cuentas verificadas de más de 24 h; una misma cuenta da como máximo 10 XP por día a
otra (anti-granja). Quitar un like descuenta lo ganado; volver a darlo el mismo día no suma.

### 5.2 Las 3 barras

| Barra | Regla |
|---|---|
| Batería social | 100% a las 6:00 (Buenos Aires). Cada acción **propia** que da XP baja 1 (like) a 3 (post) puntos. ≥ 30%: XP ×1. < 30%: ×0,5. 0%: ×0,25. Lo recibido de otros no gasta batería. |
| Mood | 40 a 100. +2 por like/note it/sticker/respuesta recibida (tope +40/día). −10 por día sin recibir nada, nunca < 40. ≥ 80: XP propio ×1,2. |
| Maná | 0 a 100 (Pro 150). +5 por hora, +2 por acción social (tope +40/día). Se gasta en Overdrive. |

Batería y maná **se calculan al leer** (guardar valor + timestamp), sin cron.

### 5.3 Charms

Espacios: 3 al empezar; +1 con nivel de alma 10, 20, 30, 40 y 50 (máx. 8). **Pro +1.**
Combo: 2 charms del mismo stat equipados → la burbuja y el chip del rol toman el color de ese stat.

| Charm | Imagen | Requisito | Espacios | Efecto |
|---|---|---|---|---|
| Ghost Mode | `sigils/glitch-mask.png` | VOID 10 | 1 | Tus visitas a otros perfiles no se ven ni cuentan en sus avisos |
| Night Bloom | `sigils/cracked-mirror.png` | VOID 25 | 2 | Tus posts entre las 0 y las 5 salen primero en el Feed (dentro del tope) |
| Cursed Tape | `sigils/cursed-tape.png` | VOID 40 | 3 | Un post "sellado": se lee solo cuando junta 20 likes (1 por día) |
| Spark | `sigils/static-lantern.png` | CHARM 10 | 1 | Tus posts llegan a En llamas con 30 reacciones en vez de 40 |
| Spotlight | `sigils/talisman-crt.png` | HYPE 25 | 3 | Tu post más nuevo sale arriba en el Feed, 1 vez por día |
| Rising Star | `sigils/shrine-rope-pole.png` | HYPE 10 | 2 | Tu card sale en "Almas en ascenso" de Explorar |
| Red String | `sigils/red-string-cursor.png` | BOND 25 | 2 | Tus favoritos ven tus posts antes que los demás |
| Gatekeeper | `sigils/cable-gate.png` | BOND 10 | 1 | Tus note its dan +2 de mood a quien los recibe |
| Hair Line | `sigils/hair-plug.png` | CRAFT 10 | 1 | Tu chip de rol deja una estela de estática al pasar el mouse |

### 5.4 Boons

Sorteo diario en la base (3 cartas). Probabilidad por carta: común 60%, raro 28%, épico 10%, legendario 2%.

| Boon | Rareza | Efecto (hasta las 6:00) |
|---|---|---|
| Sugar Rush | Común | Note its y stickers dan doble BOND |
| Second Wind | Común | +30 de batería al elegirlo |
| Night Shift | Común | El extra de VOID de 0 a 5 h se duplica |
| Golden Hour+ | Raro | Tu hora dorada dura 2 h más y da ×1,5 |
| Lucky Pack | Raro | Tu próximo sobre trae una card rara (si existen sobres) |
| Halo | Épico | Tu card brilla dorada 24 h en Explorar |
| Echo | Épico | Los reposts que recibes dan el doble de HYPE |
| Main Character Day | Legendario | Tu post más nuevo sale primero en el Feed de tus favoritos todo el día |

Pro: 1 "Volver a tirar" por día. Sin Pro: `openPaywall("boon_reroll")`.

### 5.5 Hora dorada, Overdrive y tope de alcance

- **Hora dorada:** las 2 horas seguidas con más presencia de tus favoritos y de quienes te visitan, en los últimos
  14 días (`user_presence` / `presence_sessions`). Se calcula 1 vez por día. Un post publicado en ese rango tiene
  ×1,3 de alcance en Descubrir durante 6 h.
- **Overdrive:** gasta 50 de maná; 60 min con ×1,3 a todo lo que publiques y llama en el chip de vibra. Recarga
  12 h (Pro 8 h).
- **Tope:** hora dorada × boon × charms × Overdrive × racha **nunca pasa de ×1,6**. Se aplica en
  `feed_discover_v7` (= `v6` + multiplicador por autor). Mantener el `boost_unseen` actual del Pro como está.

## 6. Roles

Se ganan solos (nunca se eligen de una lista). 9 familias, 6 roles cada una: los 2 primeros comunes, el 3.º raro,
el 4.º épico, los 2 últimos míticos. Cada rol tiene niveles I / II / III (ej. 10 / 30 / 100 de su condición).

| Familia | Para quién | Insignia (provisoria, por familia) | Roles |
|---|---|---|---|
| Void | Misteriosos, nocturnos | `roles/ghost-powerlines.png` | Lurker · Night Owl · 3AM Ghost · Wifi Phantom · Static Saint · Nobody Knows |
| Ruin | Emo, dark, góticos | `roles/girl-screen.png` | Crybaby · Black Lace · Airplane Mode Heart · Velvet Ruin · Fallen Halo · Requiem |
| Chaos | Edgy, polémicos | `roles/red-eye.png` | Red Flag · Hot Take · Chaos Gremlin · Unfiltered · Agent of Chaos · Main Villain |
| Sugar | Kawaii | `roles/bear-monitor.png` | Sugar Rush · Bunny Byte · Mochi Heart · Strawberry Milk · Glitter Gremlin · Pastel Menace |
| Halo | Angelicales, soft | `roles/cable-angel.png` | Soft Glow · Cloud Walker · Feather Light · Heaven Sent · Seraph.exe · Digital Saint |
| Pixel | Gamers | `roles/light-door.png` | Respawn · Side Quest · Save Point · Player 2 · Speedrunner · Final Boss |
| Ink | Dibujantes, artistas | `roles/hand-screen.png` | Doodle Demon · Sketchbook Ghost · Loose Line · Color Thief · Ink Witch · Museum Ghost |
| Spark | Sociales | `roles/moon-poles.png` | Party Starter · Fan Favorite · Hype Machine · Center Stage · Group Chat Queen · It Girl |
| Quill | Escritores, poetas | `objects/floppy.png` | Diary Leaker · Smudged Ink · Lost Letter · Midnight Poet · Poison Pen · Last Chapter |

**Secretos** (condición oculta, insignia `roles/halo-chair.png` en gris hasta ganarlos):
Glitch Angel · Error 404 · Last Online · Ghost in the Feed · Unknown Signal.

Condiciones de ejemplo (definir el resto con Cata; viven en la base, no en el front):

- **3AM Ghost:** acciones entre las 3 y las 5 durante 10 noches distintas.
- **Mochi Heart:** 50 stickers regalados con la caja kawaii activa o stickers kawaii.
- **Red Flag:** 10 posts con más respuestas que likes.
- **Save Point:** 30 días jugados (no seguidos).
- **Doodle Demon:** 5 imágenes propias con 5 o más likes cada una.
- **Group Chat Queen:** 10 salas con 3 o más personas.
- **Airplane Mode Heart:** 30 posts de noche con caja emo o gótica.
- **Seraph.exe:** BOND nivel 30 con la caja ángel activa.
- **Error 404 (secreto):** abrir el menú Alma a las 4:04 tres días distintos.

Los nombres viven en el catálogo `alma_roles`: se cambian sin tocar código.

## 7. Base de datos (Supabase)

Una migración `supabase/migrations/2026121X000000_alma.sql`. Todo con RLS; escrituras solo por funciones
`security definer`. Bosquejo (ajustar a las convenciones del repo):

```sql
-- Estado de cada cuenta
create table public.alma_state (
  user_id uuid primary key references auth.users on delete cascade,
  xp jsonb not null default '{"hype":0,"charm":0,"bond":0,"craft":0,"void":0}',
  xp_today jsonb not null default '{}',          -- tope diario por stat
  day date not null default (now() at time zone 'America/Argentina/Buenos_Aires')::date,
  battery smallint not null default 100,          -- se recalcula al leer según day
  mood smallint not null default 70,
  mana smallint not null default 50, mana_at timestamptz not null default now(),
  overdrive_until timestamptz, overdrive_ready_at timestamptz,
  days_played int not null default 0,
  role_main text, role_second text, showcase text[] not null default '{}',
  golden_hour smallint,                            -- hora de inicio (0-23)
  updated_at timestamptz not null default now()
);

create table public.alma_ledger (                 -- cada suma, idempotente
  id bigserial primary key, user_id uuid not null, source text not null, ref_id text not null,
  stat text, amount int not null, created_at timestamptz not null default now(),
  unique (user_id, source, ref_id)
);

create table public.alma_charms (id text primary key, stat text, req_level int, cost smallint, img text, active boolean default true);
create table public.alma_loadout (user_id uuid, charm_id text references public.alma_charms, primary key (user_id, charm_id));

create table public.alma_boons_catalog (id text primary key, rarity text, effect jsonb, active boolean default true);
create table public.alma_boons (user_id uuid, day date, cards text[] not null, picked text, rerolled boolean default false,
  primary key (user_id, day));

create table public.alma_roles (id text primary key, family text, rarity text, secret boolean default false,
  name text not null, img text, rule jsonb not null, levels int[] not null);
create table public.alma_role_progress (user_id uuid, role_id text references public.alma_roles,
  progress int not null default 0, level smallint not null default 0, unlocked_at timestamptz, seen boolean default false,
  primary key (user_id, role_id));
```

Funciones (todas devuelven JSON; el front siempre hace `await`):

| Función | Qué hace |
|---|---|
| `alma_award(user, source, ref, stat, amount)` | Aplica tope diario, batería, mood, multiplicadores y anti-granja; escribe en `alma_ledger` (idempotente); recalcula niveles, rangos y roles; avisa por Realtime |
| `alma_me()` | Estado privado completo (barras calculadas al leer, niveles, rangos, loadout, boon del día, hora dorada, roles) |
| `alma_public(user_id)` | Lo público para el dorso: nivel, rangos, rol(es) equipado(s), charms equipados |
| `alma_pick_boon(card)` / `alma_reroll_boon()` | Elegir boon; volver a tirar (solo Pro, 1 por día) |
| `alma_equip_charm(id)` / `alma_unequip_charm(id)` | Valida nivel y espacios (Pro +1) |
| `alma_equip_role(id, slot)` | Slot `main`, `second` (Pro) o vitrina |
| `alma_overdrive()` | Gasta 50 maná si está listo |
| `alma_backfill()` | Una sola vez al lanzar: calcula XP y roles con el historial (posts en `comments`, `comment_likes`, `reposts`, `note_its`, presencia, favoritos, etc.) |

- **Triggers** que llaman a `alma_award`: likes de posts (`comment_likes`), posts y respuestas (`comments`), reposts
  (`reposts`), note its (`note_its`), favoritos (confirmar dónde se guardan), stickers regalados (cuando exista el
  tablero), visitas (`presence_sessions`/visitas de perfil).
- **Crons:** `alma-day` a las 6:00 de Buenos Aires (sorteo de boons, hora dorada del día, reseteo de topes).
- **Realtime:** canal privado `alma:<user_id>` con `realtime.send` desde `alma_award` (como las salas de chat:
  `chatroom:<id>`), para los "+1 HYPE", rango nuevo y rol nuevo.
- **Feed:** `feed_discover_v7` = `v6` + multiplicador del autor (tope ×1,6).
- **`public.track`:** agregar `alma_open`, `boon_pick`, `boon_reroll`, `charm_equip`, `overdrive_on`, `rank_up`,
  `role_unlock`, `role_equip`, `role_share`.
- **Flag:** `ui_flags()` › `alma_on` (y porcentaje de cuentas para salir de a poco).

## 8. Front: archivos nuevos y puntos de integración

```
src/lib/alma/          lógica pura con tests (vitest como el resto del repo)
  levels.ts            nivel, rango, nivel de alma, espacios de charms
  meters.ts            batería, mood y maná calculados al leer
  vibe.ts              umbrales de vibra
  catalog.ts           tipos de charms, boons y roles (los datos vienen de la base)
  alma.test.ts
src/components/alma/
  AlmaOrb.tsx          burbuja (celular) e ícono del Dock (compu)
  AlmaMenu.tsx         menú privado (ml-win / hoja)
  BoonDraw.tsx         3 cartas
  CharmLoadout.tsx     charms
  RoleList.tsx         roles
  RoleUnlock.tsx       modal de rol nuevo
  RankUp.tsx           pantalla de rango nuevo
  GoldenHour.tsx       reloj SVG
  AlmaBack.tsx         bloque público del dorso (usa resolveWallLook)
  PostGameStrip.tsx    franja de rol arriba y chip de vibra abajo del post
  XpFloat.tsx          "+1 HYPE" flotante
src/styles/alma.css    solo clases ml-alma-*; colores vía tokens --ml-* y --ml-alma-*
public/alma/           imágenes de este paquete (copiar tal cual)
```

Integración:

- `src/components/os/shellLogic.ts`: ítem `alma` en `deskDockItems()` + ícono + atajo ⌥A/Alt+A. **No tocar `PHONE_DOCK`.**
- `src/components/os/HomeActions.tsx` (o donde se monta Inicio del celular): montar `AlmaOrb` flotante.
- `src/components/wall/WallPanel.tsx`: label "Fragmentos" → "Alma"; renderizar `AlmaBack` arriba de `Resources`.
- `FeedPanel.tsx`, `PostThread.tsx`, `WallParts.tsx`: `PostGameStrip` arriba y abajo de la caja; nunca dentro.
- `Paywall` / `openPaywall`: razones nuevas `boon_reroll`, `charm_slot`, `role_second`, `secret_hint`, `alma_history`.
- i18n: textos nuevos en `src/lib/i18n/en.ts` (los nombres en inglés no se traducen).
- Imágenes pixel art: siempre `image-rendering: pixelated` y tamaños enteros (24, 40, 44, 160 px).

## 9. Pro y Premium

| Ventaja | Gratis | Premium | Pro |
|---|---|---|---|
| Espacios de charms | según nivel (3 a 8) | igual | +1 |
| Boon | 1 de 3 | igual | 1 de 3 + volver a tirar 1 vez |
| Overdrive | cada 12 h | igual | cada 8 h |
| Roles junto al @ | 1 | 1 | 2 |
| Vitrina | 3 | 3 | 6 |
| Pistas de secretos | no | no | sí |
| Aura animada del rol | no | sí | sí |
| Historial del alma | no | no | sí |
| Tope de maná | 100 | 100 | 150 |

**Nunca se vende:** XP, stats, rangos, batería, maná, roles ni rareza de boons. El tope de alcance ×1,6 es igual para todos.

Pendiente de decidir con Cata: el dorso de las cartas boca abajo (hoy `card-legendary.png`; quizás un dorso propio).

## 10. Fases y criterios de "listo"

Cada fase: rama propia, tests y build verdes, captura de cada pantalla, y OK de Cata antes de mergear.
Sale primero con `alma_on` para un 20% de las cuentas nuevas.

1. **Base** — `alma_state`, `alma_ledger`, `alma_award` + triggers, `alma_me`, `alma_public`; burbuja (celular) e
   ítem del Dock (compu); menú Alma con barras y nivel; pestaña Alma del dorso con el estilo del muro; "+1"
   flotantes; pantalla de rango nuevo.
   - [ ] Dar un like suma BOND al que lo da y HYPE/CHARM al que lo recibe, una sola vez.
   - [ ] Con batería < 30% se gana la mitad; a las 6:00 vuelve al 100%.
   - [ ] El Dock del celular y el HUD actual se ven idénticos a antes.
   - [ ] El dorso de una card con muro rosa se ve rosa; con muro negro, negro.
2. **Juego** — boons, charms con espacios, hora dorada, Overdrive, `feed_discover_v7` con tope ×1,6.
   - [ ] El sorteo de boons no se puede repetir recargando la página.
   - [ ] No se puede equipar un charm que no entra ni uno bloqueado (validado en la base).
   - [ ] Ningún autor pasa de ×1,6 de alcance.
3. **Identidad** — roles (catálogo, progreso, niveles, secretos), modal de rol nuevo, roles en el Feed, `alma_backfill`.
   - [ ] Una cuenta vieja activa de noche arranca con 3AM Ghost.
   - [ ] Un post con diseño Pro se ve igual con y sin Alma (comparar capturas).
4. **Largo plazo** (después) — temporadas, ligas, sobres y álbum.

Medir con `track`: D1, D3, % que abre Alma, % que elige boon, conversión a Pro desde los paywalls nuevos.

## 11. Contenido del paquete

```
HANDOFF.md                    esta guía
screens/00-todas.png          las 8 pantallas de celular juntas
screens/01..09-*.png          cada pantalla
mockups/*.dc.html             maquetas de referencia (HTML con estilos inline)
assets/public/alma/
  sigils/   9  charms (terror japonés + compu, pixel art)
  roles/    9  insignias
  cards/    4  cartas por rareza (común, rara, épica, legendaria)
  fx/       9  efectos (estática, scanlines, glitch, etc.)
  objects/  9  objetos de compu de los 90 (extra)
  manifest.json  qué es cada imagen y dónde se usa
assets/extra/sigils-v1/       primera tanda de sigils (no usar; estilo descartado)
```

Todas las imágenes son PNG con fondo transparente, recortadas de hojas generadas con IA. Copiar
`assets/public/alma/` a `public/alma/` en el repo.
