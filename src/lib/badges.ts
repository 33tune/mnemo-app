/**
 * Insignias (2026-12-28): qué insignias hay, cuáles tiene alguien y cómo las muestra en su card. Sin React ni base.
 * Las que evolucionan (Invitados, Vistas, Favoritos) cambian de dibujo en cada nivel. Dibujos: public/insignias/.
 */

/** Apagadas hasta que el usuario apruebe las capturas y estén los datos en la base. */
export const BADGES_ON = false;

export type BadgeId = "flame" | "eye" | "heart" | "gem" | "star" | "crown" | "gift" | "flake" | "card" | "pad" | "bug" | "trophy" | "potion" | "mic" | "swords";

/** Lo que se sabe de alguien. `hand` = las que se dan a mano (Staff, Ganador, Creador, Ayudante, Cazador de bugs). */
export interface BadgeStats {
  invites: number; views: number; favorites: number; gifts: number;
  premium: boolean; pro: boolean; founder: number | null;
  christmas: boolean; og: boolean; discord: boolean; hand: BadgeId[];
}
export const NO_STATS: BadgeStats = { invites: 0, views: 0, favorites: 0, gifts: 0, premium: false, pro: false, founder: null, christmas: false, og: false, discord: false, hand: [] };

export type BadgeAct = "invite" | "premium" | "pro" | "founder" | "gift" | "discord" | "bug";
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
}

export function badgeStates(s: BadgeStats): BadgeState[] {
  const value: Partial<Record<BadgeId, number>> = { flame: s.invites, eye: s.views, heart: s.favorites };
  const got: Partial<Record<BadgeId, boolean>> = {
    gem: s.premium || s.pro || s.founder !== null, star: s.pro, crown: s.founder !== null, gift: s.gifts > 0,
    flake: s.christmas, card: s.og, pad: s.discord,
  };
  return BADGES.map(b => {
    if (b.steps) {
      const v = value[b.id] ?? 0, level = levelOf(b.steps, v);
      return { ...b, got: level > 0, art: `${b.id}-${Math.max(1, level)}`, level, value: v, next: b.steps[level] ?? null };
    }
    const desc = b.id === "gift" && s.gifts > 0 ? (s.gifts === 1 ? "Regalaste Premium a 1 persona" : `Regalaste Premium a ${s.gifts} personas`)
      : b.id === "crown" && s.founder ? `Fundador #${String(s.founder).padStart(4, "0")}` : b.desc;
    return { ...b, desc, got: got[b.id] ?? s.hand.includes(b.id), art: b.id };
  });
}

/** Cómo se muestran en la card (`card.badges`). Sin el campo, la card queda como siempre. */
export interface BadgeLook { on: BadgeId[]; white?: boolean; noGlow?: boolean; noPill?: boolean; size?: "s" | "m" | "l" }
export const BADGE_PX = { s: 16, m: 24, l: 32 } as const;
/** Las primeras 3 salen al lado del @ en el Feed. */
export const FEED_BADGES = 3;

/** Solo las que tiene y sin repetir: lo guardado nunca decide qué se ganó. */
export const shownBadges = (look: Pick<BadgeLook, "on"> | undefined, s: BadgeStats): string[] => {
  const have = new Map(badgeStates(s).filter(b => b.got).map(b => [b.id, b.art]));
  return [...new Set(look?.on ?? [])].flatMap(id => have.get(id) ?? []);
};
/** Mover una insignia dentro de la fila. */
export function moveBadge<T>(list: readonly T[], from: number, to: number): T[] {
  const out = [...list], [x] = out.splice(from, 1);
  if (x === undefined) return [...list];
  out.splice(Math.max(0, Math.min(out.length, to)), 0, x);
  return out;
}
