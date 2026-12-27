/**
 * Con qué publiqué (2026-12-27): the last designs, whole (theme, box, letter and colors), so nobody starts from zero.
 * Kept on this device: the database already has the last styles (profiles.post_style), and Pro prefs travel with every
 * author the Feed asks for, so adding more there would cost egress on every visit.
 */
import { cleanLook, lookIsEmpty, type PostLook } from "@/lib/proCore";
import { FREE_BGS, FREE_COLORS, cleanPostStyle, styleNeedsPremium, type PostStyle } from "@/lib/wall";
import { artBox, artLook, type ArtId } from "@/lib/artBoxes";

export type Worn = { look: PostLook; style: PostStyle };
export type QuickStyle = Worn & { id: string; name: string; /** A Pro design of mine: its id. */ saved?: string };
const KEY = "ml_post_worn2", PLAIN = "ml_post_plain";
export const MAX_WORN = 5;

const clean = (w: { look?: unknown; style?: unknown } | null): Worn => {
  const { style: _s, ...look } = cleanLook(w?.look);
  return { look: lookIsEmpty(look) ? {} : look, style: cleanPostStyle(w?.style as PostStyle) };
};
/** The same clothes, whatever order they were written in. */
export const wornKey = (w: Worn): string => { const c = clean(w), s = c.style; return JSON.stringify([c.look, s.font === "DM Sans" ? "" : s.font ?? "", s.color ?? "", s.bg ?? "", s.size === 15 ? 0 : s.size ?? 0, s.fx ?? ""]); };
const NOTHING = wornKey({ look: {}, style: {} });

export function parseWorn(raw: string | null): Worn[] {
  try {
    const l = JSON.parse(raw ?? "") as unknown;
    return Array.isArray(l) ? l.slice(0, MAX_WORN).map(clean).filter(w => wornKey(w) !== NOTHING) : [];
  } catch { return []; }
}
export const addWorn = (list: Worn[], w: Worn): Worn[] => {
  const k = wornKey(w);
  return k === NOTHING ? list : [clean(w), ...list.filter(x => wornKey(x) !== k)].slice(0, MAX_WORN);
};
export function readWorn(): Worn[] { try { return parseWorn(localStorage.getItem(KEY)); } catch { return []; } }
export function keepWorn(w: Worn): Worn[] {
  const next = addWorn(readWorn(), w);
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
    if (wornKey(w) === NOTHING) localStorage.setItem(PLAIN, "1"); else localStorage.removeItem(PLAIN);
  } catch { /* sin almacenamiento */ }
  return next;
}
/** My last post had no design: the next one starts without it too (the database only remembers styles). */
export function lastWasPlain(): boolean { try { return localStorage.getItem(PLAIN) === "1"; } catch { return false; } }

/** Somewhere to start for who has not dressed a post yet: colors that are everybody's, and themes. */
const STARTERS: [number, number][] = [[2, 1], [8, 6], [6, 5]];
const THEMES: ArtId[] = ["moon", "coquette", "gate"];
const theme = (id: ArtId): Worn => ({ look: artLook(id), style: { font: artBox(id)!.font } });
/** What fits in a row without dragging it (the fifth is «Más estilos»). */
export const ROW = 4;

/** The row over the icons: no style, what I saved, what I wore last and, while there is room, some to start with. */
export function quickStyles({ worn, saved, isPro, styleLocked, fxLocked }: { worn: Worn[]; saved: (Worn & { id: string })[]; isPro: boolean; styleLocked: boolean; fxLocked: boolean }): QuickStyle[] {
  const out: QuickStyle[] = [{ id: "plain", name: "Sin estilo", look: {}, style: {} }], seen = new Set([NOTHING]);
  const add = (id: string, name: string, w: Worn, extra?: { saved?: string; tryOn?: boolean }) => {
    const c = clean(w), k = wornKey(c);
    // What this account cannot publish is not one of its shortcuts (a theme to try is offered as such).
    if (out.length >= ROW || seen.has(k) || (!extra?.tryOn && ((!isPro && !lookIsEmpty(c.look)) || (styleLocked && styleNeedsPremium(c.style)) || (fxLocked && c.style.fx)))) return;
    seen.add(k); out.push({ ...c, id, name, ...(extra?.saved ? { saved: extra.saved } : null) });
  };
  saved.forEach((s, i) => add(s.id, `Guardado ${i + 1}`, s, { saved: s.id }));
  worn.forEach((w, i) => add(`w${i}`, `Usado ${i + 1}`, w));
  const flat = STARTERS.map(([b, t]): Worn => ({ look: {}, style: { bg: FREE_BGS[b], color: FREE_COLORS[t] } }));
  (isPro ? [...THEMES.map(theme), ...flat] : [flat[0], theme(THEMES[0]), flat[1], flat[2]]).forEach((w, i) => add(`s${i}`, `Estilo ${i + 1}`, w, { tryOn: true }));
  return out;
}
