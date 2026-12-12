/**
 * Alma v4 (2026-12-12) — tu huella en myLand. PURO (sin React ni base).
 *
 * 7 stats de 0 a 100 con lo que hiciste en los últimos 30 días: 4 de «Expression» (lo que haces) y 3 de «Influence»
 * (lo que generas en otros). No hay buenas ni malas, no bajan como castigo: describen cómo usas myLand.
 * Los títulos son logros: cada uno tiene su condición; una vez ganado, queda para siempre.
 * La base (`alma_me` / `alma_public`) hace las cuentas; acá están los nombres, las reglas en texto y el dibujo.
 */

export type StatId = "blogger" | "replier" | "friendly" | "explorer" | "reach" | "resonance" | "buzz";
export type StatGroup = "expression" | "influence";

export interface AlmaStat { id: StatId; name: string; group: StatGroup; color: string; desc: string }

export const STATS: AlmaStat[] = [
  { id: "blogger", name: "Blogger", group: "expression", color: "#FFB43B", desc: "Los posts que escribes." },
  { id: "replier", name: "Replier", group: "expression", color: "#8DD66F", desc: "Tus respuestas y lo que escribes en muros ajenos." },
  { id: "friendly", name: "Friendly", group: "expression", color: "#FF5C9A", desc: "Los likes y favoritos que das." },
  { id: "explorer", name: "Explorer", group: "expression", color: "#5CE1E6", desc: "Con cuántas personas distintas interactúas." },
  { id: "reach", name: "Reach", group: "influence", color: "#9ED8FF", desc: "Las visitas que recibe tu card." },
  { id: "resonance", name: "Resonance", group: "influence", color: "#C9A6FF", desc: "Los likes y reposts que recibes." },
  { id: "buzz", name: "Buzz", group: "influence", color: "#FF8A65", desc: "Las respuestas y mensajes que te dejan." },
];
export const GROUPS: { id: StatGroup; name: string; desc: string }[] = [
  { id: "expression", name: "Expression", desc: "Cómo participas" },
  { id: "influence", name: "Influence", desc: "Lo que generas en otros" },
];

export type AlmaStats = Record<StatId, number>;
export const almaStat = (id: string | null | undefined) => (id ? STATS.find(s => s.id === id) ?? null : null);

// ── Títulos = logros ──────────────────────────────────────────────────────────────────────────────────────────
/** `need`: el número de la condición (la barra de progreso). `rare`: los de horario y los difíciles (dorados). */
export interface AlmaTitle { id: string; name: string; how: string; need?: number; rare?: boolean }

export const TITLES: AlmaTitle[] = [
  // Empezar
  { id: "feather-light", name: "Feather Light", how: "Publica tu primer post.", need: 1 },
  { id: "bunny-byte", name: "Bunny Byte", how: "Responde a 10 personas distintas en 30 días.", need: 10 },
  { id: "mochi-heart", name: "Mochi Heart", how: "Da 30 favoritos.", need: 30 },
  { id: "soft-glow", name: "Soft Glow", how: "Recibe 50 likes en 30 días.", need: 50 },
  { id: "halo-chair", name: "Seraph.exe", how: "Deja 10 note its.", need: 10 },
  { id: "heaven-sent", name: "Heaven Sent", how: "Escribe en 10 muros ajenos en 30 días.", need: 10 },
  // Blogger
  { id: "ink-witch", name: "Ink Witch", how: "Publica 30 posts en 30 días.", need: 30 },
  { id: "diary-leaker", name: "Diary Leaker", how: "Publica 10 posts largos (más de 400 letras) en 30 días.", need: 10 },
  { id: "hand-screen", name: "Hand on Glass", how: "Publica 7 días seguidos.", need: 7 },
  { id: "sketchbook-ghost", name: "Sketchbook Ghost", how: "Publica 10 posts con imagen en 30 días.", need: 10 },
  { id: "pastel-menace", name: "Pastel Menace", how: "Publica 25 posts con diseño en 30 días.", need: 25 },
  { id: "chaos-gremlin", name: "Chaos Gremlin", how: "Publica 10 posts en un solo día.", need: 10 },
  { id: "nobody-knows", name: "Nobody Knows", how: "Publica 20 posts en un mes con menos de 10 visitas.", need: 20 },
  // Replier
  { id: "cable-angel", name: "Cable Angel", how: "Responde 100 veces en 30 días.", need: 100 },
  { id: "doodle-demon", name: "Doodle Demon", how: "Deja 30 note its.", need: 30 },
  { id: "loose-line", name: "Loose Line", how: "Responde 20 veces en un solo día.", need: 20 },
  // Friendly
  { id: "static-saint", name: "Static Saint", how: "Da 500 likes en 30 días.", need: 500 },
  { id: "lurker", name: "Lurker", how: "Da 100 likes en un mes publicando menos de 3 posts.", need: 100 },
  { id: "airplane-mode-heart", name: "Airplane Mode Heart", how: "Da 50 likes en un mes sin escribir nada.", need: 50 },
  { id: "color-thief", name: "Color Thief", how: "Repostea 20 posts en 30 días.", need: 20 },
  { id: "agent-of-chaos", name: "Agent of Chaos", how: "Repostea 10 posts en un día.", need: 10 },
  // Explorer
  { id: "strawberry-milk", name: "Strawberry Milk", how: "Da likes a 30 personas distintas en 30 días.", need: 30 },
  { id: "museum-ghost", name: "Museum Ghost", how: "Visita 100 cards distintas en 30 días.", need: 100 },
  { id: "digital-saint", name: "Digital Saint", how: "Interactúa con 50 personas distintas en 30 días.", need: 50 },
  { id: "last-online", name: "Last Online", how: "Usa myLand 25 de los últimos 30 días.", need: 25 },
  // Reach
  { id: "center-stage", name: "Center Stage", how: "Recibe 500 visitas en 30 días.", need: 500 },
  { id: "it-girl", name: "It Girl", how: "Recibe 1000 visitas y 30 favoritos en 30 días.", need: 1000, rare: true },
  { id: "fan-favorite", name: "Fan Favorite", how: "Recibe 50 favoritos.", need: 50 },
  { id: "bear-monitor", name: "Teddy.exe", how: "Recibe 10 note its en tu sala.", need: 10 },
  // Resonance
  { id: "hype-machine", name: "Hype Machine", how: "Recibe 300 likes en 30 días.", need: 300 },
  { id: "hot-take", name: "Hot Take", how: "Un post tuyo con 10 reposts.", need: 10 },
  { id: "glitch-angel", name: "Glitch Angel", how: "Un post tuyo con 30 likes.", need: 30, rare: true },
  { id: "fallen-halo", name: "Fallen Halo", how: "Recibe likes de 50 personas distintas en 30 días.", need: 50 },
  // Buzz
  { id: "party-starter", name: "Party Starter", how: "Un post tuyo con 20 respuestas.", need: 20 },
  { id: "black-lace", name: "Black Lace", how: "Recibe 30 mensajes en tu muro en 30 días.", need: 30 },
  { id: "velvet-ruin", name: "Velvet Ruin", how: "Recibe 100 respuestas en 30 días.", need: 100 },
  { id: "glitter-gremlin", name: "Glitter Gremlin", how: "Te escriben 20 personas distintas en 30 días.", need: 20 },
  // Noche y horarios
  { id: "night-owl", name: "Night Owl", how: "Usa myLand de madrugada (0 a 5 h) en 10 días del último mes.", need: 10 },
  { id: "ghost-powerlines", name: "3AM Ghost", how: "Publica entre las 3 y las 4 de la mañana." },
  { id: "insomnia", name: "Insomnia", how: "Publica a las 3 en 3 noches distintas.", need: 3, rare: true },
  { id: "unknown-signal", name: "Unknown Signal", how: "Publica a las 3:33.", rare: true },
  { id: "error-404", name: "Error 404", how: "Publica a las 4:04.", rare: true },
  { id: "last-train", name: "Last Train", how: "Publica a las 23:59.", rare: true },
  { id: "moon-poles", name: "Moon Wire", how: "Publica una noche de luna llena.", rare: true },
  { id: "wifi-phantom", name: "Wifi Phantom", how: "Vuelve a publicar después de 30 días sin hacerlo.", rare: true },
  { id: "afterglow", name: "Afterglow", how: "Consigue 30 títulos.", need: 30, rare: true },
];

export const almaTitle = (id: string | null | undefined) => (id ? TITLES.find(t => t.id === id) ?? null : null);
export const titleImg = (id: string) => `/alma/roles/${id}.webp`;
/** Pines: cuántos títulos puedes exponer en el dorso de tu card. */
export const PIN_MAX = 3;
export const PIN_MAX_PRO = 6;

// ── La huella: 7 puntas (Expression arriba, Influence abajo) ─────────────────────────────────────────────────
const STEP = 360 / 7;
/** Ángulo (grados, 0 = derecha, sentido horario) de cada stat: las 4 de Expression en la mitad de arriba. */
export const soulAngle = (i: number) => -90 - 1.5 * STEP + i * STEP;
export const soulPoint = (i: number, r: number, cx = 0, cy = 0) => {
  const t = (soulAngle(i) * Math.PI) / 180;
  return [cx + r * Math.cos(t), cy + r * Math.sin(t)] as const;
};

/** Radio de cada punta (0–1): con 0 queda una puntita chica (nadie tiene una huella vacía). */
export const soulRadius = (v: number | undefined) => 0.14 + 0.86 * Math.max(0, Math.min(100, v ?? 0)) / 100;

/** Contorno de la huella: una estrella de 7 puntas. Entre cada par de puntas hay un valle hacia el centro, así
 *  que con todo alto sigue siendo una estrella (no un círculo) y cada punta se ve por separado. */
export function soulPath(stats: Partial<AlmaStats> | null, r: number, cx = 0, cy = 0): string {
  const R = STATS.map(s => soulRadius(stats?.[s.id]));
  const f = (x: number) => Math.round(x * 10) / 10;
  let d = "";
  STATS.forEach((_, i) => {
    const [x, y] = soulPoint(i, r * R[i], cx, cy);
    d += `${i ? "L" : "M"}${f(x)},${f(y)}`;
    const vr = r * Math.max(0.1, 0.42 * Math.min(R[i], R[(i + 1) % 7]));
    const [vx, vy] = soulPoint(i + 0.5, vr, cx, cy);
    d += `L${f(vx)},${f(vy)}`;
  });
  return d + "Z";
}

/** Las stats ordenadas de mayor a menor (para los colores y la descripción). */
export const topStats = (stats: Partial<AlmaStats> | null) =>
  STATS.map(s => ({ s, v: stats?.[s.id] ?? 0 })).sort((a, b) => b.v - a.v);

const DOES: Partial<Record<StatId, string>> = {
  blogger: "Escribe mucho", replier: "Responde a todo el mundo", friendly: "Reparte likes y favoritos", explorer: "Siempre conoce gente nueva",
};
const GETS: Partial<Record<StatId, string>> = {
  reach: "mucha gente pasa por su card", resonance: "lo que publica resuena", buzz: "le escriben un montón",
};

/** Una frase corta y neutra: qué hace más y qué genera más. Sin juicios. */
export function describeAlma(stats: Partial<AlmaStats> | null): { lead: string; text: string } {
  const top = topStats(stats);
  const ex = top.filter(x => x.s.group === "expression")[0];
  const inf = top.filter(x => x.s.group === "influence")[0];
  const lead = top.filter(x => x.v >= 15).slice(0, 2).map(x => x.s.name).join(" · ") || "Alma tranquila";
  const a = ex.v >= 20 ? DOES[ex.s.id]! : "Mira más de lo que escribe";
  const b = inf.v >= 20 ? GETS[inf.s.id]! : "su alma todavía es un secreto";
  return { lead, text: `${a} y ${b}.` };
}
