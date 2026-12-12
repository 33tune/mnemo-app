/**
 * Alma v2 (2026-12-11) — el catálogo del juego. Lo mismo vive en la base como `_alma_cfg()` (migración
 * 20261211180000_alma_v2.sql): `almaGame.test.ts` verifica que `ALMA_CFG` y el JSON de la migración sean iguales.
 *
 * Cómo se juega (sin historia escrita: la historia la vive cada persona):
 *  - Tu alma tiene 5 STATS (0–100): HYPE, CHARM, BOND, CRAFT, VOID. Suben con lo que haces en myLand y bajan
 *    solas si no las cuidas (cuentan los últimos 7 días, lo de hoy pesa más). Migración 20261211200000_alma_stats.sql.
 *  - Día cuidado (de 6:00 a 6:00): `care.need` de tus 5 stats en `care.min` o más = 1 fragmento.
 *    Los fragmentos abren el próximo LUGAR (Layer 01–13).
 *  - Tu stat más alta decide qué títulos te llegan; en el Layer 6 y el 11 eliges uno de dos (el otro se pierde).
 *  - Cada día 3 cartas boca abajo: eliges una; su efecto dura hasta las 6:00 (Pro: volver a tirar 1 vez).
 *  - PODERES: se ganan al subir y con cartas; se equipan (2 espacios, 3 en el Layer 5, 4 en el 10, Pro +1).
 *    Se ven junto a tu título en el Feed y algunos ayudan a tus stats.
 *  - Tu alma es una máscara: cambia de cara según tus stats (nunca se pierde nada).
 */

export type StatId = "hype" | "charm" | "bond" | "craft" | "void";
export type Mood = "calm" | "happy" | "sad" | "surprised" | "glitch" | "worried" | "determined" | "fading" | "secret";

export interface AlmaStat { id: StatId; name: string; color: string; desc: string; tip: string }
export interface AlmaTitle { id: string; name: string }
export interface AlmaPower { id: string; name: string; desc: string; fx?: string; img: string }
export interface AlmaCard { id: string; name: string; rarity: "common" | "rare" | "epic"; desc: string; now?: boolean }
export interface AlmaSecret { id: string; name: string; hint: string }

/** Las 5 stats de tu alma (en este orden en todas partes). */
export const STATS: AlmaStat[] = [
  { id: "hype", name: "HYPE", color: "#FF5C9A", desc: "Sube cuando te dan likes, reposts y te responden.", tip: "HYPE está bajando… postea algo que valga un like." },
  { id: "charm", name: "CHARM", color: "#FFB43B", desc: "Sube con las visitas y los favoritos a tu card.", tip: "CHARM está bajando… comparte tu card." },
  { id: "bond", name: "BOND", color: "#8DD66F", desc: "Sube cuando respondes, escribes en muros ajenos y dejas note its.", tip: "BOND está bajando… respóndele a alguien." },
  { id: "craft", name: "CRAFT", color: "#C9A6FF", desc: "Sube cuando posteas, diseñas tus posts y tocas tu card.", tip: "CRAFT está bajando… crea algo." },
  { id: "void", name: "VOID", color: "#9ED8FF", desc: "Sube cuando das likes en silencio y te conectas de noche.", tip: "VOID está bajando… mira la Red y deja unos likes." },
];

/** Los 13 lugares (uno por Layer). */
export const PLACES: { id: string; name: string }[] = [
  { id: "lost-signal", name: "Señal perdida" },
  { id: "cable-room", name: "El cuarto de los cables" },
  { id: "rooftop", name: "La azotea" },
  { id: "empty-house", name: "La casa vacía" },
  { id: "last-train", name: "El último tren" },
  { id: "the-door", name: "La puerta" },
  { id: "the-server", name: "El servidor" },
  { id: "those-who-watch", name: "Los que miran" },
  { id: "static-garden", name: "El jardín de estática" },
  { id: "phone-booth", name: "La cabina" },
  { id: "data-lighthouse", name: "El faro de datos" },
  { id: "last-post", name: "El último post" },
  { id: "awakening", name: "Despertar" },
];

export const TITLES: AlmaTitle[] = [
  // Vacío
  { id: "lurker", name: "Lurker" }, { id: "night-owl", name: "Night Owl" }, { id: "wifi-phantom", name: "Wifi Phantom" },
  { id: "static-saint", name: "Static Saint" }, { id: "ghost-powerlines", name: "3AM Ghost" }, { id: "nobody-knows", name: "Nobody Knows" },
  { id: "airplane-mode-heart", name: "Airplane Mode Heart" }, { id: "last-online", name: "Last Online" },
  // Lazo
  { id: "mochi-heart", name: "Mochi Heart" }, { id: "bunny-byte", name: "Bunny Byte" }, { id: "heaven-sent", name: "Heaven Sent" },
  { id: "strawberry-milk", name: "Strawberry Milk" }, { id: "cable-angel", name: "Cable Angel" }, { id: "digital-saint", name: "Digital Saint" },
  { id: "feather-light", name: "Feather Light" }, { id: "halo-chair", name: "Seraph.exe" },
  // Señal
  { id: "party-starter", name: "Party Starter" }, { id: "hot-take", name: "Hot Take" }, { id: "fan-favorite", name: "Fan Favorite" },
  { id: "chaos-gremlin", name: "Chaos Gremlin" }, { id: "hype-machine", name: "Hype Machine" }, { id: "agent-of-chaos", name: "Agent of Chaos" },
  { id: "center-stage", name: "Center Stage" }, { id: "it-girl", name: "It Girl" },
  // Encanto
  { id: "soft-glow", name: "Soft Glow" }, { id: "bear-monitor", name: "Teddy.exe" }, { id: "pastel-menace", name: "Pastel Menace" },
  { id: "black-lace", name: "Black Lace" }, { id: "moon-poles", name: "Moon Wire" }, { id: "glitter-gremlin", name: "Glitter Gremlin" },
  { id: "velvet-ruin", name: "Velvet Ruin" }, { id: "fallen-halo", name: "Fallen Halo" },
  // Taller
  { id: "sketchbook-ghost", name: "Sketchbook Ghost" }, { id: "doodle-demon", name: "Doodle Demon" }, { id: "loose-line", name: "Loose Line" },
  { id: "color-thief", name: "Color Thief" }, { id: "ink-witch", name: "Ink Witch" }, { id: "hand-screen", name: "Hand on Glass" },
  { id: "diary-leaker", name: "Diary Leaker" }, { id: "museum-ghost", name: "Museum Ghost" },
  // Secretos
  { id: "unknown-signal", name: "Unknown Signal" }, { id: "error-404", name: "Error 404" }, { id: "last-train", name: "Last Train" },
  { id: "insomnia", name: "Insomnia" }, { id: "glitch-angel", name: "Glitch Angel" }, { id: "afterglow", name: "Afterglow" },
];

export const SECRETS: AlmaSecret[] = [
  { id: "unknown-signal", name: "Unknown Signal", hint: "Algo se escucha a las 3:33." },
  { id: "error-404", name: "Error 404", hint: "A las 4:04 Alma no encuentra algo." },
  { id: "last-train", name: "Last Train", hint: "El último tren pasa a las 23:59." },
  { id: "insomnia", name: "Insomnia", hint: "Tres noches despierta a las 3." },
  { id: "glitch-angel", name: "Glitch Angel", hint: "Un post que muchos quieran." },
  { id: "afterglow", name: "Afterglow", hint: "Lo que queda al llegar al final." },
];

export const POWERS: AlmaPower[] = [
  { id: "static-lantern", name: "Linterna", desc: "Tu título brilla en el Feed.", fx: "glow", img: "sigils/static-lantern" },
  { id: "red-string-cursor", name: "Hilo rojo", desc: "Tu título lleva un borde rojo.", fx: "red", img: "sigils/red-string-cursor" },
  { id: "glitch-mask", name: "Modo fantasma", desc: "Tu título parpadea como una señal rota.", fx: "ghost", img: "sigils/glitch-mask" },
  { id: "cracked-mirror", name: "Espejo roto", desc: "De noche tu título se vuelve violeta.", fx: "night", img: "sigils/cracked-mirror" },
  { id: "talisman-crt", name: "Talismán", desc: "Tu título se vuelve dorado.", fx: "gold", img: "sigils/talisman-crt" },
  { id: "crt-lantern", name: "Farol CRT", desc: "Tu título brilla celeste.", fx: "cyan", img: "powers/crt-lantern" },
  { id: "static-tape", name: "Cinta de estática", desc: "Tu título pasa como una tele vieja.", fx: "scan", img: "powers/static-tape" },
  { id: "usb-ribbon", name: "Moño USB", desc: "BOND sube más rápido.", img: "powers/usb-ribbon" },
  { id: "heart-glasses", name: "Lentes rotos", desc: "CHARM sube más rápido.", img: "powers/heart-glasses" },
  { id: "dish-flower", name: "Antena flor", desc: "CRAFT sube más rápido.", img: "powers/dish-flower" },
  { id: "cable-gate", name: "Portal", desc: "HYPE sube más rápido.", img: "sigils/cable-gate" },
  { id: "flip-phone", name: "Celular viejo", desc: "Los fines de semana VOID sube el doble.", img: "powers/flip-phone" },
  { id: "hair-plug", name: "Enchufe", desc: "Tus stats bajan más lento.", img: "sigils/hair-plug" },
  { id: "static-hourglass", name: "Reloj de estática", desc: "Tu día queda cuidado con una stat menos.", img: "powers/static-hourglass" },
  { id: "circuit-omamori", name: "Omamori", desc: "La estática tarda más en llegar a tu alma.", img: "powers/circuit-omamori" },
  { id: "shrine-rope-pole", name: "Cuerda sagrada", desc: "Tu alma nunca se apaga del todo.", img: "sigils/shrine-rope-pole" },
  { id: "tied-floppy", name: "Disquete atado", desc: "Tu vitrina muestra una cosa más.", img: "powers/tied-floppy" },
  { id: "cursed-tape", name: "Cinta maldita", desc: "Secreto. Tu título se llena de estática.", fx: "static", img: "sigils/cursed-tape" },
];

export const CARDS: AlmaCard[] = [
  { id: "hora-azul", name: "Hora azul", rarity: "common", desc: "Hoy BOND sube el doble." },
  { id: "corazon", name: "Corazón abierto", rarity: "common", desc: "Hoy VOID sube el doble." },
  { id: "nota", name: "Nota al aire", rarity: "common", desc: "Hoy CRAFT sube el doble." },
  { id: "brillo", name: "Brillo", rarity: "common", desc: "Hoy tu título brilla en el Feed." },
  { id: "calma", name: "Calma", rarity: "common", desc: "Hoy la estática no toca tu alma." },
  { id: "atajo", name: "Atajo", rarity: "rare", desc: "Hoy tu día queda cuidado con dos stats menos." },
  { id: "senal-fuerte", name: "Señal fuerte", rarity: "rare", desc: "Hoy HYPE y CHARM suben el doble." },
  { id: "pista", name: "Pista", rarity: "rare", desc: "Eco te cuenta un secreto.", now: true },
  { id: "eco", name: "Eco", rarity: "rare", desc: "Un fragmento, ahora.", now: true },
  { id: "hallazgo", name: "Hallazgo", rarity: "epic", desc: "Un poder nuevo, ahora.", now: true },
  { id: "doble", name: "Doble", rarity: "epic", desc: "Hoy tu día cuidado da dos fragmentos." },
  { id: "aurora", name: "Aurora", rarity: "epic", desc: "Hoy tu título es dorado y brilla." },
];

/** Lo que la base usa (mismo JSON que `_alma_cfg()`). */
export const ALMA_CFG = {
  /** Fragmentos para pasar del Layer n al n+1 (índice 0 = del 1 al 2). */
  need: [2, 3, 3, 4, 4, 5, 5, 5, 6, 6, 6, 7],
  /** Día cuidado: al menos `need` stats con `min` o más. */
  care: { min: 20, need: 4 },
  /** Títulos por stat (la más alta al subir): Layer → 1 título o 2 para elegir. */
  trees: {
    void: { 1: ["lurker"], 3: ["night-owl"], 6: ["wifi-phantom", "static-saint"], 9: ["ghost-powerlines"], 11: ["nobody-knows", "airplane-mode-heart"], 13: ["last-online"] },
    bond: { 1: ["mochi-heart"], 3: ["bunny-byte"], 6: ["heaven-sent", "strawberry-milk"], 9: ["cable-angel"], 11: ["digital-saint", "feather-light"], 13: ["halo-chair"] },
    hype: { 1: ["party-starter"], 3: ["hot-take"], 6: ["fan-favorite", "chaos-gremlin"], 9: ["hype-machine"], 11: ["agent-of-chaos", "center-stage"], 13: ["it-girl"] },
    charm: { 1: ["soft-glow"], 3: ["bear-monitor"], 6: ["pastel-menace", "black-lace"], 9: ["moon-poles"], 11: ["glitter-gremlin", "velvet-ruin"], 13: ["fallen-halo"] },
    craft: { 1: ["sketchbook-ghost"], 3: ["doodle-demon"], 6: ["loose-line", "color-thief"], 9: ["ink-witch"], 11: ["hand-screen", "diary-leaker"], 13: ["museum-ghost"] },
  } as Record<StatId, Record<number, string[]>>,
  /** Poderes que da cada stat (la más alta) al llegar a estos Layers (en orden). */
  powerAt: [1, 2, 4, 5, 7, 8, 10, 12],
  powers: {
    void: ["glitch-mask", "circuit-omamori", "cracked-mirror", "static-hourglass", "crt-lantern", "shrine-rope-pole", "static-tape", "tied-floppy"],
    bond: ["red-string-cursor", "usb-ribbon", "heart-glasses", "static-hourglass", "dish-flower", "circuit-omamori", "static-lantern", "shrine-rope-pole"],
    hype: ["static-lantern", "flip-phone", "cable-gate", "static-hourglass", "talisman-crt", "glitch-mask", "crt-lantern", "tied-floppy"],
    charm: ["crt-lantern", "heart-glasses", "red-string-cursor", "static-hourglass", "talisman-crt", "dish-flower", "cracked-mirror", "tied-floppy"],
    craft: ["static-tape", "hair-plug", "dish-flower", "static-hourglass", "talisman-crt", "cable-gate", "static-lantern", "tied-floppy"],
  } as Record<StatId, string[]>,
  /** Espacios para equipar: base, +1 en estos Layers; Pro +1. */
  slots: { base: 2, at: [5, 10], pro: 1 },
  /** Cartas: peso para el sorteo. */
  cards: { "hora-azul": 10, corazon: 10, nota: 10, brillo: 10, calma: 10, atajo: 7, "senal-fuerte": 7, pista: 7, eco: 7, hallazgo: 4, doble: 4, aurora: 4 } as Record<string, number>,
  /** Todos los poderes que existen (Hallazgo da uno de estos; la cinta maldita solo sale con secretos). */
  allPowers: ["static-lantern", "red-string-cursor", "glitch-mask", "cracked-mirror", "talisman-crt", "crt-lantern", "static-tape", "usb-ribbon", "heart-glasses",
    "dish-flower", "cable-gate", "flip-phone", "hair-plug", "static-hourglass", "circuit-omamori", "shrine-rope-pole", "tied-floppy"],
  secrets: ["unknown-signal", "error-404", "last-train", "insomnia", "glitch-angel", "afterglow"],
};

export const ALMA_LAYERS = 13;
export const MOODS: Mood[] = ["calm", "happy", "sad", "surprised", "glitch", "worried", "determined", "fading", "secret"];

/** Lo que dice Eco según cómo está tu alma (frases cortas, sin historia). */
export const ECO_LINES: Record<Mood, string[]> = {
  calm: ["La Red está tranquila hoy.", "Te escucho.", "Sigo acá, en la estática."],
  happy: ["Hoy cuidaste tu alma. Se siente bien.", "Hoy brillas en la Red.", "Gracias por hablar con otros."],
  sad: ["Hace días que nadie te habla… háblale tú a alguien.", "La Red está callada contigo. Dale un like a alguien."],
  surprised: ["Algo nuevo llegó a tu alma.", "Mira lo que encontraste."],
  glitch: ["Hace mucho que no das nada… mi señal se rompe.", "Estoy hecha pedazos de estática. Escríbele a alguien."],
  worried: ["No te escuché en un par de días.", "Tu señal se está enfriando. Responde algo."],
  determined: ["Falta poco para cuidar tu alma hoy.", "Sigue, falta poco."],
  fading: ["Casi no te veo… pero no perdiste nada. Vuelve cuando quieras.", "Me estoy apagando. Un saludo me prende de nuevo."],
  secret: ["Son las 3. La Red dice cosas raras a esta hora.", "Shh… a esta hora se escuchan secretos."],
};

export const almaTitle = (id: string | null | undefined) => (id ? TITLES.find(t => t.id === id) ?? null : null);
export const almaPower = (id: string | null | undefined) => (id ? POWERS.find(p => p.id === id) ?? null : null);
export const almaCard = (id: string | null | undefined) => (id ? CARDS.find(c => c.id === id) ?? null : null);
export const almaStat = (id: string | null | undefined) => (id ? STATS.find(s => s.id === id) ?? null : null);
export const almaSecret = (id: string | null | undefined) => (id ? SECRETS.find(s => s.id === id) ?? null : null);
export const titleImg = (id: string) => `/alma/roles/${id}.webp`;
export const powerImg = (id: string) => `/alma/${almaPower(id)?.img ?? "sigils/" + id}.webp`;
export const maskImg = (m: Mood) => `/alma/mask/${m}.webp`;
export const placeImg = (layer: number) => `/alma/places/${PLACES[Math.max(0, Math.min(ALMA_LAYERS, layer) - 1)].id}.webp`;
export const placeName = (layer: number) => PLACES[Math.max(0, Math.min(ALMA_LAYERS, layer) - 1)].name;
export const layerLabel = (n: number) => String(Math.max(1, Math.min(ALMA_LAYERS, n | 0))).padStart(2, "0");
export const CARD_BACK = "/alma/cards/card-common.webp";
export const cardFront = (c: AlmaCard) => `/alma/cards/card-${c.rarity === "epic" ? "epic" : c.rarity === "rare" ? "legendary" : "rare"}.webp`;
export const RARITY: Record<AlmaCard["rarity"], string> = { common: "Común", rare: "Rara", epic: "Épica" };

/** El título siguiente en el árbol de esa stat (o las dos opciones), para mostrar qué viene. */
export function nextInTree(senda: StatId, layer: number): { layer: number; ids: string[] } | null {
  const t = ALMA_CFG.trees[senda];
  const ks = Object.keys(t).map(Number).sort((a, b) => a - b).filter(k => k > layer);
  return ks.length ? { layer: ks[0], ids: t[ks[0]] } : null;
}

/** Una frase de Eco para este estado (estable durante el día). Si una stat se está cayendo, Eco te dice cuál. */
export function ecoLine(m: Mood, seed: number, low?: StatId | null): string {
  if (low && (m === "worried" || m === "sad" || m === "glitch")) return almaStat(low)!.tip;
  const l = ECO_LINES[m];
  return l[Math.abs(seed) % l.length];
}
