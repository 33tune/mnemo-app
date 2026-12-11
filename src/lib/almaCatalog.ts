/**
 * Alma (MVP, 2026-12-11) — catálogo de roles (= títulos) y logros.
 *
 * Fuente única: la migración `20261211120000_alma.sql` copia `metric` y `need` de acá (almaCatalog.test.ts lo
 * comprueba). La base decide qué tiene cada cuenta; el navegador solo pone nombre, imagen y pista.
 * Los nombres de roles van en inglés en los dos idiomas (son nombres propios). Nunca se muestran números.
 *
 * Métricas (las calcula `_alma_metrics` desde las tablas que ya existen):
 *  posts · wall_out (posts en muros ajenos) · replies · crafted (posts con diseño) · images · night (de 0 a 5 h) ·
 *  n3am (noches distintas a las 3) · n333 / n404 / n2359 (días con un post a esa hora exacta) · days (días con algo
 *  escrito) · comeback (volvió tras 30 días) · likes_got · best_post · replies_got · wall_got · likes_given ·
 *  favs_got · favs_given · views · reposts_got · notes_got · notes_given · rooms · verified · age (días de cuenta) ·
 *  lurk (likes dados de más sobre lo escrito) · hype · charm · bond · craft · void · layer
 */

export type AlmaRarity = "common" | "rare" | "epic" | "mythic" | "secret";
export type AlmaFamily = "Void" | "Ruin" | "Chaos" | "Sugar" | "Halo" | "Pixel" | "Ink" | "Spark" | "Quill" | "Secret";
export interface AlmaRole { id: string; name: string; family: AlmaFamily; rarity: AlmaRarity; metric: string; need: number; hint: string }
export interface AlmaLogro { id: string; name: string; rarity: AlmaRarity; metric: string; need: number; hint: string }

const r = (id: string, name: string, family: AlmaFamily, rarity: AlmaRarity, metric: string, need: number, hint: string): AlmaRole =>
  ({ id, name, family, rarity, metric, need, hint });

export const ALMA_ROLES: AlmaRole[] = [
  // Void — nocturnos, misteriosos
  r("lurker", "Lurker", "Void", "common", "lurk", 20, "miras mucho más de lo que dices"),
  r("night-owl", "Night Owl", "Void", "common", "night", 3, "la señal es más clara de madrugada"),
  r("wifi-phantom", "Wifi Phantom", "Void", "rare", "void", 60, "estás sin estar"),
  r("ghost-powerlines", "3AM Ghost", "Void", "epic", "n3am", 5, "algo despierta a las 3 a. m."),
  r("static-saint", "Static Saint", "Void", "epic", "void", 150, "la estática te reconoce"),
  r("nobody-knows", "Nobody Knows", "Void", "mythic", "void", 400, "nadie sabe que sigues aquí"),
  // Ruin — emo, dark
  r("crybaby", "Crybaby", "Ruin", "common", "posts", 3, "dilo en voz alta, aunque duela"),
  r("black-lace", "Black Lace", "Ruin", "common", "crafted", 3, "vístelo de negro"),
  r("girl-screen", "Screen Girl", "Ruin", "rare", "images", 5, "muéstrale a la pantalla quién eres"),
  r("airplane-mode-heart", "Airplane Mode Heart", "Ruin", "rare", "night", 15, "sin señal, pero despierta"),
  r("velvet-ruin", "Velvet Ruin", "Ruin", "epic", "craft", 150, "lo bonito también se rompe"),
  r("fallen-halo", "Fallen Halo", "Ruin", "mythic", "comeback", 1, "vuelve de donde te fuiste"),
  r("requiem", "Requiem", "Ruin", "mythic", "posts", 150, "escribe hasta que suene a despedida"),
  // Chaos — edgy, polémicos
  r("red-flag", "Red Flag", "Chaos", "common", "replies_got", 10, "que te respondan"),
  r("hot-take", "Hot Take", "Chaos", "common", "best_post", 10, "un post que arda"),
  r("chaos-gremlin", "Chaos Gremlin", "Chaos", "rare", "replies", 50, "métete en todas las conversaciones"),
  r("unfiltered", "Unfiltered", "Chaos", "rare", "posts", 50, "no te calles nada"),
  r("red-eye", "Red Eye", "Chaos", "epic", "best_post", 50, "un post que todos vean"),
  r("agent-of-chaos", "Agent of Chaos", "Chaos", "epic", "reposts_got", 20, "que lo tuyo se repita en otros muros"),
  r("main-villain", "Main Villain", "Chaos", "mythic", "replies_got", 300, "que hablen de ti, mucho"),
  // Sugar — kawaii
  r("sugar-rush", "Sugar Rush", "Sugar", "common", "likes_given", 50, "reparte corazones"),
  r("bunny-byte", "Bunny Byte", "Sugar", "common", "notes_given", 1, "deja una notita en una sala ajena"),
  r("mochi-heart", "Mochi Heart", "Sugar", "common", "favs_given", 5, "guarda a quien te guste"),
  r("strawberry-milk", "Strawberry Milk", "Sugar", "rare", "notes_given", 10, "las notitas dulces se acumulan"),
  r("bear-monitor", "Teddy.exe", "Sugar", "rare", "notes_got", 10, "que te dejen notitas"),
  r("glitter-gremlin", "Glitter Gremlin", "Sugar", "rare", "crafted", 15, "más brillo, más"),
  r("pastel-menace", "Pastel Menace", "Sugar", "epic", "charm", 150, "tierno y peligroso"),
  // Halo — angelicales, soft
  r("soft-glow", "Soft Glow", "Halo", "common", "verified", 1, "deja que la luz te confirme"),
  r("cloud-walker", "Cloud Walker", "Halo", "common", "days", 7, "vuelve, aunque sea un ratito"),
  r("feather-light", "Feather Light", "Halo", "rare", "likes_given", 300, "da sin pedir nada"),
  r("heaven-sent", "Heaven Sent", "Halo", "rare", "favs_given", 20, "guarda a muchas almas"),
  r("cable-angel", "Cable Angel", "Halo", "epic", "days", 60, "no te desconectes"),
  r("digital-saint", "Digital Saint", "Halo", "epic", "bond", 150, "cuida a los demás"),
  r("halo-chair", "Seraph.exe", "Halo", "mythic", "bond", 400, "un ángel hecho de vínculos"),
  // Pixel — gamers
  r("respawn", "Respawn", "Pixel", "common", "days", 3, "vuelve al juego"),
  r("side-quest", "Side Quest", "Pixel", "common", "wall_out", 3, "escribe en muros ajenos"),
  r("player-2", "Player 2", "Pixel", "rare", "rooms", 1, "abre una sala y espera compañía"),
  r("save-point", "Save Point", "Pixel", "rare", "days", 30, "guarda tu progreso, día tras día"),
  r("light-door", "Open Door", "Pixel", "rare", "age", 60, "el tiempo abre puertas"),
  r("speedrunner", "Speedrunner", "Pixel", "epic", "layer", 7, "baja de capa en capa"),
  r("final-boss", "Final Boss", "Pixel", "mythic", "layer", 13, "llega al fondo"),
  // Ink — artistas
  r("sketchbook-ghost", "Sketchbook Ghost", "Ink", "common", "crafted", 1, "diseña un post"),
  r("doodle-demon", "Doodle Demon", "Ink", "common", "images", 1, "sube algo tuyo"),
  r("loose-line", "Loose Line", "Ink", "rare", "crafted", 10, "suelta la mano"),
  r("color-thief", "Color Thief", "Ink", "rare", "images", 10, "llena la pantalla de color"),
  r("hand-screen", "Hand on Glass", "Ink", "epic", "images", 30, "tócalo todo con tus manos"),
  r("ink-witch", "Ink Witch", "Ink", "epic", "craft", 200, "conjuros de tinta"),
  r("museum-ghost", "Museum Ghost", "Ink", "mythic", "craft", 500, "tu obra ya es un museo"),
  // Spark — sociales
  r("party-starter", "Party Starter", "Spark", "common", "favs_got", 5, "que te guarden"),
  r("fan-favorite", "Fan Favorite", "Spark", "common", "likes_got", 50, "corazones que llegan"),
  r("hype-machine", "Hype Machine", "Spark", "rare", "hype", 150, "haz ruido"),
  r("group-chat-queen", "Group Chat Queen", "Spark", "rare", "rooms", 5, "reúne gente en tus salas"),
  r("center-stage", "Center Stage", "Spark", "epic", "views", 1000, "que tu sala se llene de visitas"),
  r("moon-poles", "Moon Wire", "Spark", "epic", "charm", 300, "la luna también te mira"),
  r("it-girl", "It Girl", "Spark", "mythic", "favs_got", 100, "que todos te guarden"),
  // Quill — escritores
  r("diary-leaker", "Diary Leaker", "Quill", "common", "posts", 10, "abre tu diario"),
  r("smudged-ink", "Smudged Ink", "Quill", "common", "replies", 10, "responde, aunque se corra la tinta"),
  r("midnight-poet", "Midnight Poet", "Quill", "rare", "night", 7, "escribe después de medianoche"),
  r("lost-letter", "Lost Letter", "Quill", "rare", "wall_out", 20, "cartas en muros ajenos"),
  r("poison-pen", "Poison Pen", "Quill", "epic", "replies", 200, "tu pluma no descansa"),
  r("last-chapter", "Last Chapter", "Quill", "mythic", "posts", 300, "escribe hasta el último capítulo"),
  // Secretos — la condición no se dice: solo un rumor
  r("unknown-signal", "Unknown Signal", "Secret", "secret", "n333", 1, "algo pasa a las 3:33"),
  r("error-404", "Error 404", "Secret", "secret", "n404", 1, "a las 4:04 no hay nada… o sí"),
  r("last-train", "Last Train", "Secret", "secret", "n2359", 1, "el último tren sale a las 23:59"),
  r("insomnia", "Insomnia", "Secret", "secret", "n3am", 15, "muchas noches sin dormir"),
  r("last-online", "Last Online", "Secret", "secret", "night", 50, "tu última conexión siempre es tarde"),
  r("ghost-in-the-feed", "Ghost in the Feed", "Secret", "secret", "lurk", 300, "todos te sienten, nadie te ve"),
  r("static-bloom", "Static Bloom", "Secret", "secret", "notes_got", 50, "flores que crecen en la estática"),
  r("wired-child", "Wired Child", "Secret", "secret", "days", 100, "creciste entre cables"),
  r("signal-lost", "Signal Lost", "Secret", "secret", "favs_given", 100, "buscaste a tanta gente que perdiste la señal"),
  r("glitch-angel", "Glitch Angel", "Secret", "secret", "best_post", 100, "un post que rompa todo"),
  r("afterglow", "Afterglow", "Secret", "secret", "layer", 12, "lo que queda cuando se apaga"),
];

const l = (id: string, name: string, rarity: AlmaRarity, metric: string, need: number, hint: string): AlmaLogro =>
  ({ id, name, rarity, metric, need, hint });

/** Imagen: /alma/logros/<id>.png, salvo cursed-tape (/alma/sigils/cursed-tape.png). */
export const ALMA_LOGROS: AlmaLogro[] = [
  l("first-post", "Primer post", "common", "posts", 1, "Publica tu primer post."),
  l("first-image", "Primera imagen", "common", "images", 1, "Sube una imagen en un post."),
  l("first-fav", "Primer favorito", "common", "favs_got", 1, "Que alguien te guarde en favoritos."),
  l("verified", "Verificación", "common", "verified", 1, "Verifica tu cuenta."),
  l("first-note", "Primera notita", "common", "notes_given", 1, "Deja un note it en una sala ajena."),
  l("first-room", "Primera sala", "common", "rooms", 1, "Abre una sala de chat."),
  l("seven-days", "Siete días", "common", "days", 7, "Escribe algo en 7 días distintos."),
  l("hundred-views", "Cien miradas", "rare", "views", 100, "Que tu sala tenga 100 visitas."),
  l("ten-replies", "Diez respuestas", "rare", "replies_got", 10, "Que te respondan 10 veces."),
  l("moon", "Luna", "rare", "night", 5, "Escribe 5 veces de madrugada."),
  l("hundred-likes", "Cien corazones", "rare", "likes_got", 100, "Recibe 100 likes."),
  l("old-key", "Llave vieja", "rare", "age", 90, "Ten tu cuenta 90 días."),
  l("layer-3", "Layer 03", "common", "layer", 3, "Llega a la Layer 03."),
  l("layer-7", "Layer 07", "rare", "layer", 7, "Llega a la Layer 07."),
  l("layer-13", "Layer 13", "mythic", "layer", 13, "Llega al fondo: Layer 13."),
  l("crown", "Corona", "epic", "best_post", 50, "Un post con 50 likes."),
  l("comeback", "Cadena rota", "epic", "comeback", 1, "Vuelve después de 30 días sin escribir."),
  l("torii", "Torii", "secret", "n3am", 3, "Algo cruza la puerta a las 3 a. m."),
  l("cursed-tape", "Cursed Tape", "secret", "n333", 3, "Nadie sabe qué hay en la cinta."),
];

export const ALMA_STATS = ["HYPE", "CHARM", "BOND", "CRAFT", "VOID"] as const;
export const ALMA_STAT_COLORS = ["#FF5C9A", "#FFB43B", "#8DD66F", "#C9A6FF", "#9ED8FF"] as const;
export const ALMA_LAYERS = 13;
export const ALMA_FAMILIES: AlmaFamily[] = ["Void", "Ruin", "Chaos", "Sugar", "Halo", "Pixel", "Ink", "Spark", "Quill", "Secret"];
export const RARITY_LABEL: Record<AlmaRarity, string> = { common: "Común", rare: "Raro", epic: "Épico", mythic: "Mítico", secret: "Secreto" };
export const RARITY_RANK: Record<AlmaRarity, number> = { common: 1, rare: 2, epic: 3, mythic: 4, secret: 5 };

const ROLE_BY_ID = new Map(ALMA_ROLES.map(x => [x.id, x]));
const LOGRO_BY_ID = new Map(ALMA_LOGROS.map(x => [x.id, x]));
export const almaRole = (id: string | null | undefined) => (id ? ROLE_BY_ID.get(id) ?? null : null);
export const almaLogro = (id: string | null | undefined) => (id ? LOGRO_BY_ID.get(id) ?? null : null);
export const roleImg = (id: string) => `/alma/roles/${id}.webp`;
export const logroImg = (id: string) => (id === "cursed-tape" ? "/alma/sigils/cursed-tape.webp" : `/alma/logros/${id}.webp`);
/** "07" */
export const layerLabel = (n: number) => String(Math.max(1, Math.min(ALMA_LAYERS, Math.round(n) || 1))).padStart(2, "0");
/** Sin título elegido a propósito. */
export const NO_TITLE = "-";
