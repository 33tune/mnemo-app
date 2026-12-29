/**
 * Insignias (2026-12-28): qué insignias hay, cuáles tiene alguien y cómo las muestra en su card. Sin React ni base.
 * Las que evolucionan (Invitados, Vistas, Favoritos) cambian de dibujo en cada nivel. Dibujos: public/insignias/.
 */

/** Prendidas: igual no se ve nada hasta que la base tenga `20261229120000_badges_invites.sql` (`useMyBadges` queda en null). */
export const BADGES_ON = true;

export type BadgeId = "flame" | "eye" | "heart" | "gem" | "star" | "crown" | "gift" | "flake" | "card" | "pad" | "bug" | "trophy" | "potion" | "mic" | "swords";

/** Lo que se sabe de alguien. `hand` = las que se dan a mano (Staff, Ganador, Creador, Ayudante, Cazador de bugs). */
export interface BadgeStats {
  invites: number; /** Hasta dónde vale para el nivel: 20, 50 y 100 esperan el OK de un admin. Sin él, todos. */ invitesTop?: number; views: number; favorites: number; gifts: number;
  premium: boolean; pro: boolean; founder: number | null;
  christmas: boolean; og: boolean; discord: boolean; hand: BadgeId[];
}
export const NO_STATS: BadgeStats = { invites: 0, views: 0, favorites: 0, gifts: 0, premium: false, pro: false, founder: null, christmas: false, og: false, discord: false, hand: [] };

export type BadgeAct = "invite" | "premium" | "pro" | "founder" | "gift" | "discord" | "bug";
/**
 * Las que ya salieron (2026-12-29, pedido del usuario): primero solo Invitados y las de los planes; el resto dice «Muy pronto». La base las sigue
 * juntando: al abrirlas (`null` = todas) cada quien encuentra las que ya ganó.
 */
export const OPEN_BADGES: readonly BadgeId[] | null = ["flame", "gem", "star", "crown", "gift"];
const isOpen = (id: string, open: readonly BadgeId[] | null) => !open || (open as readonly string[]).includes(id);

interface BadgeDef { id: BadgeId; name: string; desc: string; tint: string; steps?: readonly number[]; act?: { id: BadgeAct; label: string } }

export const BADGES: readonly BadgeDef[] = [
  { id: "flame", name: "Invitados", desc: "Personas que se unieron con tu link", tint: "#FF5A3D", steps: [1, 5, 10, 20, 50, 100], act: { id: "invite", label: "Invitar" } },
  { id: "eye", name: "Vistas", desc: "Visitas a tu perfil", tint: "#5CC8FF", steps: [100, 300, 500, 1000] },
  { id: "heart", name: "Favoritos", desc: "Personas que te tienen en favoritos", tint: "#FF5C7A", steps: [10, 50, 100, 1000] },
  { id: "gem", name: "Premium", desc: "Tienes myLand Premium", tint: "#B57BFF", act: { id: "premium", label: "Ver Premium" } },
  { id: "star", name: "Pro", desc: "Tienes myLand Pro", tint: "#B8F230", act: { id: "pro", label: "Ver Pro" } },
  { id: "crown", name: "Fundador", desc: "Plan Fundador, con tu número", tint: "#FFC93D", act: { id: "founder", label: "Ver plan" } },
  { id: "gift", name: "Regalador", desc: "Regala Premium a alguien", tint: "#FFB02E", act: { id: "gift", label: "Regalar" } },
  { id: "flake", name: "Navidad 2026", desc: "Estuviste en Navidad", tint: "#9FE8FF" },
  { id: "card", name: "OG", desc: "Llegaste antes que casi todos", tint: "#9AA7C7" },
  { id: "pad", name: "Discord", desc: "Únete al Discord de myLand", tint: "#8C8CFF", act: { id: "discord", label: "Unirme" } },
  { id: "bug", name: "Cazador de bugs", desc: "Reporta un error nuevo", tint: "#3FD9A4", act: { id: "bug", label: "Reportar" } },
  { id: "trophy", name: "Ganador", desc: "Gana un evento de myLand", tint: "#FFD84D" },
  { id: "potion", name: "Ayudante", desc: "Ayuda a otros en la comunidad", tint: "#FF7AD1" },
  { id: "mic", name: "Creador", desc: "Haz contenido sobre myLand", tint: "#FF6B6B" },
  { id: "swords", name: "Staff", desc: "Eres parte del equipo", tint: "#7C9BFF" },
];
const DEF = new Map(BADGES.map(b => [b.id, b]));
export const badgeDef = (id: BadgeId) => DEF.get(id)!;

/** Nivel de `n` en una escalera: 0 = todavía ninguno. */
export const levelOf = (steps: readonly number[], n: number) => steps.filter(s => n >= s).length;

export interface BadgeState extends BadgeDef {
  got: boolean;
  /** El dibujo de ahora (de una que evoluciona sin ganar, el del primer nivel). */
  art: string;
  /** Solo las que evolucionan. `next` = null en el último nivel. */
  level?: number; value?: number; next?: number | null;
  /** Llegó al número y falta que un admin lo mire (Invitados). */
  review?: boolean;
  /** Todavía no salió: nadie la tiene. */
  soon?: boolean;
}

export function badgeStates(s: BadgeStats, open = OPEN_BADGES): BadgeState[] {
  const value: Partial<Record<BadgeId, number>> = { flame: s.invites, eye: s.views, heart: s.favorites };
  const got: Partial<Record<BadgeId, boolean>> = {
    gem: s.premium || s.pro || s.founder !== null, star: s.pro, crown: s.founder !== null, gift: s.gifts > 0,
    flake: s.christmas, card: s.og, pad: s.discord,
  };
  return BADGES.map(b => {
    if (!isOpen(b.id, open)) return { ...b, got: false, soon: true, art: b.steps ? `${b.id}-1` : b.id };
    if (b.steps) {
      const v = value[b.id] ?? 0, level = levelOf(b.steps, b.id === "flame" ? Math.min(v, s.invitesTop ?? v) : v);
      return { ...b, ...(level < levelOf(b.steps, v) ? { review: true } : null), got: level > 0, art: `${b.id}-${Math.max(1, level)}`, level, value: v, next: b.steps[level] ?? null };
    }
    const desc = b.id === "gift" && s.gifts > 0 ? (s.gifts === 1 ? "Regalaste Premium a 1 persona" : `Regalaste Premium a ${s.gifts} personas`)
      : b.id === "crown" && s.founder ? `Fundador #${String(s.founder).padStart(4, "0")}` : b.desc;
    return { ...b, desc, got: got[b.id] ?? s.hand.includes(b.id), art: b.id };
  });
}

/** Cómo se muestran en la card (`card.badges`). Sin el campo, la card queda como siempre. */
export interface BadgeLook {
  on: BadgeId[]; white?: boolean; noGlow?: boolean; noPill?: boolean; /** Alto de cada dibujo en px (`BADGE_SIZE`). */ size?: number;
  /** Los dibujos de `on` que de verdad tiene. En el editor se guardan; en un perfil público los pone la base (`realArts`). */
  arts?: string[];
}
/** La barra de tamaño. */
export const BADGE_SIZE = { min: 8, max: 20, auto: 13 } as const;
export const badgeSize = (look: { size?: unknown } | undefined) => (typeof look?.size === "number" && look.size > 0 ? Math.min(BADGE_SIZE.max, Math.max(BADGE_SIZE.min, look.size)) : BADGE_SIZE.auto);
/** Dos dibujos son más anchos que 16 celdas. */
const WIDE: Record<string, number> = { "flame-6": 18, "heart-3": 20 };
export const badgeW = (art: string, size: number) => (size * (WIDE[art] ?? 16)) / 16;
/** Separación y aire de la fila: acompañan al tamaño. `.bdgcard` usa estos mismos. */
export function badgeGaps(look: Pick<BadgeLook, "size" | "noPill"> | undefined) {
  const size = badgeSize(look);
  return { gap: Math.round(size * 0.48), px: look?.noPill ? 0 : Math.round(size * 0.7), py: look?.noPill ? 0 : Math.round(size * 0.38) };
}
/** El bloque del motor de la card: su ancho entero, el mínimo y cuánto mide de alto con cada ancho. */
export function badgeRow(look: BadgeLook | undefined): { natW: number; minW: number; heightAt: (w: number) => number } | null {
  const arts = look?.arts ?? [];
  if (!arts.length) return null;
  const size = badgeSize(look), { gap, px, py } = badgeGaps(look), ws = arts.map(a => badgeW(a, size));
  return {
    natW: ws.reduce((n, w) => n + w, 0) + gap * (ws.length - 1) + 2 * px,
    minW: Math.max(...ws) + 2 * px,
    heightAt: w => {
      let rows = 1, x = 0;
      for (const b of ws) { if (x && x + gap + b > w - 2 * px + 0.5) { rows++; x = b; } else x += (x ? gap : 0) + b; }
      return rows * size + (rows - 1) * gap + 2 * py;
    },
  };
}
/** Las primeras 3 salen al lado del @ en el Feed. */
export const FEED_BADGES = 3;

/** Solo las que tiene y sin repetir: lo guardado nunca decide qué se ganó. */
export const shownBadges = (look: Pick<BadgeLook, "on"> | undefined, s: BadgeStats, open = OPEN_BADGES): string[] => {
  const have = new Map(badgeStates(s, open).filter(b => b.got).map(b => [b.id, b.art]));
  return [...new Set(look?.on ?? [])].flatMap(id => have.get(id) ?? []);
};
/** Lo mismo con lo que dice la base de otra persona: `arts` = los dibujos ganados; los planes, aparte. */
export function realArts(on: unknown, arts: readonly string[] | null | undefined, plan: { premium?: boolean; pro?: boolean; founder?: boolean }, open = OPEN_BADGES): string[] {
  const have = new Map((arts ?? []).filter(a => isOpen(a.split("-")[0], open)).map(a => [a.split("-")[0], a]));
  if (plan.premium || plan.pro || plan.founder) have.set("gem", "gem");
  if (plan.pro || plan.founder) have.set("star", "star");
  if (plan.founder) have.set("crown", "crown");
  return [...new Set(Array.isArray(on) ? on : [])].flatMap(id => (typeof id === "string" && DEF.has(id as BadgeId) && have.get(id)) || []);
}
/** Al lado del @: las 3 primeras que eligió. Quien paga y todavía no eligió nada muestra la de su plan, como hasta ahora. */
export function feedArts(look: { on?: unknown } | undefined, arts: readonly string[] | null | undefined, plan: { premium?: boolean; pro?: boolean; founder?: boolean }, open = OPEN_BADGES): string[] {
  return realArts(look ? look.on : [plan.founder ? "crown" : plan.pro ? "star" : "gem"], arts, plan, open).slice(0, FEED_BADGES);
}
/** «Invitados · nivel 3»: lo que dice al pasar el mouse. */
export const badgeTip = (art: string): string => { const [id, lv] = art.split("-"), d = DEF.get(id as BadgeId); return d ? (lv ? `${d.name} · nivel ${lv}` : d.name) : ""; };
/** Los números que manda la base (`my_badges`). */
export function statsOf(raw: unknown, plan: Pick<BadgeStats, "premium" | "pro" | "founder">): BadgeStats {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>, n = (k: string) => Number(r[k] ?? 0) || 0;
  const got = (Array.isArray(r.got) ? r.got : []).filter(b => DEF.has(b)) as BadgeId[];
  return { ...plan, invites: n("invites"), invitesTop: n("invitesTop"), views: n("views"), favorites: n("favorites"), gifts: n("gifts"), og: r.og === true, christmas: got.includes("flake"), discord: got.includes("pad"), hand: got };
}
/** Mover una insignia dentro de la fila. */
export function moveBadge<T>(list: readonly T[], from: number, to: number): T[] {
  const out = [...list], [x] = out.splice(from, 1);
  if (x === undefined) return [...list];
  out.splice(Math.max(0, Math.min(out.length, to)), 0, x);
  return out;
}
