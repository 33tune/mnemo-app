/**
 * Alma v5 (2026-12-12) — la vibración de tu alma en myLand. PURO (sin React ni base).
 *
 * Las stats NO son contadores: se miden unas contra otras (la base hace las cuentas, `_alma4_refresh`):
 *  - Vibe: cuánta vida tiene tu Alma estos días (si dejas de usar myLand, baja).
 *  - Blogger / Replier / Friendly: qué parte de lo que haces es cada cosa (si una sube, otra baja).
 *  - Explorer: si repartes tu actividad entre mucha gente o la guardas para pocas personas.
 *  - Resonance / Buzz: lo que recibe cada post (publicar más sin que te respondan más las baja).
 *  - Reach: la gente que viene a ti contra la gente a la que vas tú.
 * Ninguna llega a 100 (tope 99). Se calculan al abrir, sumando la «libretita» del día (`alma_day`, v6): en vivo y livianas. Los títulos son logros con 4 dificultades; algunos dependen de tu forma de ser
 * (los «kawaii» piden escribirle a otros, los misteriosos piden casi no escribir). Una vez ganado, queda.
 */

export type StatId = "blogger" | "replier" | "friendly" | "explorer" | "reach" | "resonance" | "buzz";
export type StatGroup = "expression" | "influence";

export interface AlmaStat { id: StatId; name: string; group: StatGroup; color: string; desc: string }

export const STATS: AlmaStat[] = [
  { id: "blogger", name: "Blogger", group: "expression", color: "#FFB43B", desc: "Qué parte de lo que haces son posts." },
  { id: "replier", name: "Replier", group: "expression", color: "#8DD66F", desc: "Qué parte de lo que haces son respuestas y mensajes en muros ajenos." },
  { id: "friendly", name: "Friendly", group: "expression", color: "#FF5C9A", desc: "Qué parte de lo que haces son likes y favoritos." },
  { id: "explorer", name: "Explorer", group: "expression", color: "#5CE1E6", desc: "Si repartes lo que haces entre mucha gente o lo guardas para pocas personas." },
  { id: "reach", name: "Reach", group: "influence", color: "#9ED8FF", desc: "La gente que viene a ti contra la gente a la que vas tú." },
  { id: "resonance", name: "Resonance", group: "influence", color: "#C9A6FF", desc: "Los likes y reposts que recibe cada post." },
  { id: "buzz", name: "Buzz", group: "influence", color: "#FF8A65", desc: "Los mensajes que te dejan por cada post." },
];
/** Vibe: la vida de tu Alma (va arriba de las barras, aparte). */
export const VIBE = { id: "vibe" as const, name: "Vibe", color: "#D9FF4A", desc: "Qué tan viva está tu Alma estos días." };
export const GROUPS: { id: StatGroup; name: string; desc: string }[] = [
  { id: "expression", name: "Expression", desc: "Cómo participas" },
  { id: "influence", name: "Influence", desc: "Lo que generas en otros" },
];

export type AlmaStats = Record<StatId, number> & { vibe?: number };
export const almaStat = (id: string | null | undefined) => (id ? STATS.find(s => s.id === id) ?? null : null);

// ── Títulos = logros ──────────────────────────────────────────────────────────────────────────────────────────
/** `need`: la meta (la barra de progreso; tiene que coincidir con `_alma5_needs()` en la base).
 *  `tier`: 1 fácil · 2 media · 3 difícil · 4 legendaria. */
export type TitleTier = 1 | 2 | 3 | 4;
export interface AlmaTitle { id: string; name: string; how: string; need?: number; tier: TitleTier }
export const TIERS: Record<TitleTier, string> = { 1: "Fácil", 2: "Media", 3: "Difícil", 4: "Legendaria" };

export const TITLES: AlmaTitle[] = [
  // Fácil
  { id: "feather-light", name: "Feather Light", how: "Publica tu primer post.", need: 1, tier: 1 },
  { id: "mochi-heart", name: "Mochi Heart", how: "Da 10 favoritos en 30 días.", need: 10, tier: 1 },
  { id: "soft-glow", name: "Soft Glow", how: "Recibe 25 likes en 30 días.", need: 25, tier: 1 },
  { id: "heaven-sent", name: "Heaven Sent", how: "Escribe en 5 muros ajenos en 30 días.", need: 5, tier: 1 },
  { id: "halo-chair", name: "Seraph.exe", how: "Deja 3 note its en 30 días.", need: 3, tier: 1 },
  // Media
  { id: "bunny-byte", name: "Bunny Byte", how: "Responde a 15 personas distintas en 30 días.", need: 15, tier: 2 },
  { id: "ink-witch", name: "Ink Witch", how: "Publica 40 posts en 30 días.", need: 40, tier: 2 },
  { id: "hand-screen", name: "Hand on Glass", how: "Publica 7 días seguidos.", need: 7, tier: 2 },
  { id: "sketchbook-ghost", name: "Sketchbook Ghost", how: "Publica 10 posts con imagen en 30 días.", need: 10, tier: 2 },
  { id: "diary-leaker", name: "Diary Leaker", how: "Publica 8 posts largos (más de 400 letras) en 30 días.", need: 8, tier: 2 },
  { id: "doodle-demon", name: "Doodle Demon", how: "Deja 20 note its en 30 días.", need: 20, tier: 2 },
  { id: "color-thief", name: "Color Thief", how: "Repostea 60 posts en 30 días.", need: 60, tier: 2 },
  { id: "fan-favorite", name: "Fan Favorite", how: "Recibe 100 favoritos en 30 días.", need: 100, tier: 2 },
  { id: "bear-monitor", name: "Teddy.exe", how: "Recibe 10 note its en tu sala en 30 días.", need: 10, tier: 2 },
  { id: "night-owl", name: "Night Owl", how: "Usa myLand de madrugada (0 a 5 h) en 10 días del último mes.", need: 10, tier: 2 },
  { id: "ghost-powerlines", name: "3AM Ghost", how: "Publica entre las 3 y las 4 de la mañana.", tier: 2 },
  { id: "moon-poles", name: "Moon Wire", how: "Publica una noche de luna llena.", tier: 2 },
  { id: "wifi-phantom", name: "Wifi Phantom", how: "Vuelve a publicar después de 30 días sin hacerlo.", tier: 2 },
  // Difícil
  { id: "cable-angel", name: "Cable Angel", how: "Responde 400 veces en 30 días.", need: 400, tier: 3 },
  { id: "loose-line", name: "Loose Line", how: "Responde 60 veces en un solo día.", need: 60, tier: 3 },
  { id: "chaos-gremlin", name: "Chaos Gremlin", how: "Publica 20 posts en un solo día.", need: 20, tier: 3 },
  { id: "static-saint", name: "Static Saint", how: "Da 600 likes en 30 días.", need: 600, tier: 3 },
  { id: "agent-of-chaos", name: "Agent of Chaos", how: "Repostea 25 posts en un día.", need: 25, tier: 3 },
  { id: "last-online", name: "Last Online", how: "Usa myLand 25 de los últimos 30 días.", need: 25, tier: 3 },
  { id: "center-stage", name: "Center Stage", how: "Recibe 1500 visitas en 30 días.", need: 1500, tier: 3 },
  { id: "hype-machine", name: "Hype Machine", how: "Recibe 1500 likes en 30 días.", need: 1500, tier: 3 },
  { id: "fallen-halo", name: "Fallen Halo", how: "Recibe likes de 150 personas distintas en 30 días.", need: 150, tier: 3 },
  { id: "glitch-angel", name: "Glitch Angel", how: "Un post tuyo con 150 likes.", need: 150, tier: 3 },
  { id: "hot-take", name: "Hot Take", how: "Un post tuyo con 25 reposts.", need: 25, tier: 3 },
  { id: "party-starter", name: "Party Starter", how: "Un post tuyo con 40 respuestas.", need: 40, tier: 3 },
  { id: "black-lace", name: "Black Lace", how: "Recibe 80 mensajes en tu muro en 30 días.", need: 80, tier: 3 },
  { id: "velvet-ruin", name: "Velvet Ruin", how: "Recibe 400 respuestas y mensajes en tu muro en 30 días.", need: 400, tier: 3 },
  { id: "glitter-gremlin", name: "Glitter Gremlin", how: "Te escriben 40 personas distintas en 30 días.", need: 40, tier: 3 },
  { id: "insomnia", name: "Insomnia", how: "Publica a las 3 en 5 noches distintas.", need: 5, tier: 3 },
  { id: "unknown-signal", name: "Unknown Signal", how: "Publica a las 3:33.", tier: 3 },
  { id: "error-404", name: "Error 404", how: "Publica a las 4:04.", tier: 3 },
  { id: "last-train", name: "Last Train", how: "Publica a las 23:59.", tier: 3 },
  // Kawaii (piden escribirle a otros)
  { id: "strawberry-milk", name: "Strawberry Milk", how: "Da likes a 60 personas distintas y escribe en 15 muros ajenos en 30 días.", need: 60, tier: 3 },
  { id: "pastel-menace", name: "Pastel Menace", how: "Publica 25 posts con diseño en 30 días, con Friendly 50 o más.", need: 25, tier: 3 },
  // Misteriosos (piden casi no escribir)
  { id: "lurker", name: "Lurker", how: "Da 300 likes en 30 días publicando menos de 2 posts y casi sin responder.", need: 300, tier: 3 },
  { id: "airplane-mode-heart", name: "Airplane Mode Heart", how: "Da 150 likes en 30 días sin escribir nada.", need: 150, tier: 3 },
  { id: "museum-ghost", name: "Museum Ghost", how: "Visita 200 cards distintas en 30 días escribiendo 5 veces o menos.", need: 200, tier: 3 },
  { id: "nobody-knows", name: "Nobody Knows", how: "Publica 30 posts en 30 días con menos de 15 visitas.", need: 30, tier: 3 },
  // Legendaria
  { id: "it-girl", name: "It Girl", how: "Recibe 3000 visitas en 30 días con Reach 90 o más.", need: 3000, tier: 4 },
  { id: "digital-saint", name: "Digital Saint", how: "Llega a Vibe 95, Explorer 90 y Reach 50 a la vez.", need: 100, tier: 4 },
  { id: "afterglow", name: "Afterglow", how: "Consigue 30 títulos.", need: 30, tier: 4 },
];

export const almaTitle = (id: string | null | undefined) => (id ? TITLES.find(t => t.id === id) ?? null : null);
export const titleImg = (id: string) => `/alma/roles/${id}.webp`;
/** Pines: cuántos títulos puedes exponer en el dorso de tu card. */
export const PIN_MAX = 3;
export const PIN_MAX_PRO = 6;

/** Las stats ordenadas de mayor a menor (para los colores y la descripción). */
export const topStats = (stats: Partial<AlmaStats> | null) =>
  STATS.map(s => ({ s, v: stats?.[s.id] ?? 0 })).sort((a, b) => b.v - a.v);

const DOES: Partial<Record<StatId, string>> = {
  blogger: "Escribe mucho", replier: "Responde a todo el mundo", friendly: "Reparte likes y favoritos", explorer: "Se mueve entre mucha gente",
};
const GETS: Partial<Record<StatId, string>> = {
  reach: "la gente viene a buscarle", resonance: "lo que publica resuena", buzz: "le escriben un montón",
};

/** Una frase corta y neutra: qué hace más y qué genera más. Sin juicios. */
export function describeAlma(stats: Partial<AlmaStats> | null): { lead: string; text: string } {
  if (!stats || (stats.vibe != null && stats.vibe < 8)) return { lead: "Alma en silencio", text: "Casi no se mueve por myLand estos días." };
  const top = topStats(stats);
  const ex = top.filter(x => x.s.group === "expression")[0];
  const inf = top.filter(x => x.s.group === "influence")[0];
  const lead = [ex.v >= 45 ? ex : null, inf.v >= 55 ? inf : null].filter(x => x).map(x => x!.s.name).join(" · ") || "Alma tranquila";
  const a = ex.v >= 45 ? DOES[ex.s.id]! : "Mira más de lo que escribe";
  const b = inf.v >= 55 ? GETS[inf.s.id]! : "su alma todavía es un secreto";
  return { lead, text: `${a} y ${b}.` };
}
