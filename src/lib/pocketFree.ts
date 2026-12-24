/**
 * Pocket OS libre (2026-12-24): the Inicio's widgets anywhere and any size, plus the owner's stickers and notes. Pure
 * logic (tested); src/components/pocket/PocketFree.tsx draws and edits it.
 *
 *  - card.pocket.lay: each widget's cell on a COLS × ROWS grid, [x, y, w, h]. ONE arrangement for every theme (each theme
 *    says where its grid goes and draws its own frames), so changing theme never undoes it. Absent = the theme's own
 *    slots, as always: a saved pocket never changes by itself.
 *  - Widgets never overlap: moving or growing one pushes the others to the nearest free place (swapping when the place it
 *    left fits them) and shrinks them only if nothing else fits; if even so there is no room, the move doesn't happen.
 *  - At the smallest size a widget is an app icon.
 *  - card.pocket.deco: stickers and notes, free (no grid), measured in fractions of the phone, over or under the widgets.
 * No migration: it is part of the card's JSON. Free for everyone (the stickers follow the account's sticker limit).
 */
import { isWidget, type PocketLayout, type PocketWidget } from "@/lib/pocketOs";
import type { Paper } from "@/lib/noteIt";

export const COLS = 12;
export const ROWS = 16;
/** The smallest a widget gets: an app icon. */
/** The Inicio scrolls: half a screen more of rows under the first ROWS (which are what fits at once). */
export const MAX_ROWS = 24;
/** How far down a sticker or note may be (thousandths of the phone's height). */
export const DECO_Y = 1360;
export const MIN_CELL = 3;
/** x, y, w, h in cells. */
export type Cell = [number, number, number, number];
export type PocketLay = Partial<Record<PocketWidget, Cell>>;

export const isIconCell = (c: Cell) => c[2] <= 3 && c[3] <= 3;
const hit = (a: Cell, b: Cell) => a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3];
const clampN = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
/** Inside the grid, never under the minimum. */
export function clampCell(c: Cell): Cell {
  const w = clampN(Math.round(c[2]), MIN_CELL, COLS), h = clampN(Math.round(c[3]), MIN_CELL, MAX_ROWS);
  return [clampN(Math.round(c[0]), 0, COLS - w), clampN(Math.round(c[1]), 0, MAX_ROWS - h), w, h];
}

/** The free place of this size nearest to (x, y), or null. */
export function nearestFree(taken: readonly Cell[], w: number, h: number, x: number, y: number): Cell | null {
  let best: Cell | null = null, d = Infinity;
  for (let j = 0; j + h <= MAX_ROWS; j++) for (let i = 0; i + w <= COLS; i++) {
    const k = (i - x) ** 2 + (j - y) ** 2;
    if (k >= d) continue;
    const c: Cell = [i, j, w, h];
    if (!taken.some(t => hit(t, c))) { best = c; d = k; }
  }
  return best;
}
/** Its own size if it fits somewhere; else the biggest smaller size that does (closest to its shape); null = full. */
export function fitFree(taken: readonly Cell[], c: Cell): Cell | null {
  const sizes: [number, number][] = [];
  for (let w = MIN_CELL; w <= c[2]; w++) for (let h = MIN_CELL; h <= c[3]; h++) sizes.push([w, h]);
  const skew = ([w, h]: [number, number]) => Math.abs(Math.log((w / h) / (c[2] / c[3])));
  sizes.sort((a, b) => b[0] * b[1] - a[0] * a[1] || skew(a) - skew(b));
  for (const [w, h] of sizes) { const f = nearestFree(taken, w, h, c[0], c[1]); if (f) return f; }
  return null;
}

/** Put `id` at `to`: the ones in its way move (see above). Null = there is no room: nothing changes. */
export function placeCell(lay: PocketLay, id: PocketWidget, to: Cell): PocketLay | null {
  const mine = clampCell(to), out: PocketLay = { [id]: mine };
  const others = (Object.keys(lay) as PocketWidget[]).filter(k => k !== id);
  const moved = others.filter(k => hit(lay[k]!, mine));
  for (const k of others) if (!moved.includes(k)) out[k] = lay[k];
  // The biggest first: it has the fewest places to go.
  moved.sort((a, b) => lay[b]![2] * lay[b]![3] - lay[a]![2] * lay[a]![3]);
  for (const k of moved) {
    const from = lay[k]!, was = lay[id];
    const taken = Object.values(out);
    // A straight swap when the place it left fits the other one exactly there; else the nearest place.
    const swap: Cell | null = was && was[2] >= from[2] && was[3] >= from[3] ? [was[0], was[1], from[2], from[3]] : null;
    const f = swap && !taken.some(t => hit(t, swap)) ? swap : fitFree(taken, from);
    if (!f) return null;
    out[k] = f;
  }
  return out;
}

/** The size a widget gets when it is added. */
const NEW_SIZE: Record<PocketWidget, [number, number]> = { wall: [12, 5], friends: [6, 5], mp3: [6, 3], board: [6, 6], notes: [6, 5], shelf: [12, 5] };
/** Add a widget where there is room (smaller if needed). Null = the Inicio is full. */
export function addCell(lay: PocketLay, id: PocketWidget): PocketLay | null {
  if (lay[id]) return lay;
  const f = fitFree(Object.values(lay), [0, 0, ...NEW_SIZE[id]]);
  return f ? { ...lay, [id]: f } : null;
}
/** Small (icon) · medium · large, for the size buttons. */
export const SIZES: Record<"s" | "m" | "l", [number, number]> = { s: [3, 3], m: [6, 5], l: [12, 6] };
export function sizeTo(lay: PocketLay, id: PocketWidget, k: keyof typeof SIZES): PocketLay | null {
  const c = lay[id];
  return c ? placeCell(lay, id, [c[0], c[1], ...SIZES[k]]) : null;
}

/** Where the widgets start the first time: each theme's own look on the grid, big slot first. */
const SEED5: Record<PocketLayout, Cell[]> = {
  dock: [[0, 0, 12, 9], [0, 9, 4, 7], [4, 9, 4, 7], [8, 9, 4, 7]],
  mosaico: [[0, 0, 12, 5], [0, 5, 6, 5], [6, 5, 6, 5], [0, 10, 6, 6], [6, 10, 6, 6]],
  kawaii: [[0, 0, 12, 4], [0, 4, 12, 3], [0, 7, 6, 9], [6, 7, 6, 5], [6, 12, 6, 4]],
  grilla: [[0, 0, 8, 8], [0, 8, 8, 8], [8, 0, 4, 6], [8, 6, 4, 5], [8, 11, 4, 5]],
  fotoblog: [[0, 0, 12, 5], [0, 5, 12, 5], [0, 10, 6, 3], [0, 13, 6, 3], [6, 10, 6, 6]],
  aero: [[0, 0, 12, 5], [0, 5, 8, 5], [8, 5, 4, 5], [0, 10, 12, 3], [0, 13, 12, 3]],
};
const SEED: Record<number, Cell[]> = {
  4: [[0, 0, 12, 6], [0, 6, 6, 5], [6, 6, 6, 5], [0, 11, 12, 5]],
  3: [[0, 0, 12, 6], [0, 6, 12, 5], [0, 11, 12, 5]],
  2: [[0, 0, 12, 8], [0, 8, 12, 8]],
  1: [[0, 0, 12, 16]],
};
export function seedLay(layout: PocketLayout, order: readonly PocketWidget[]): PocketLay {
  const s = order.length >= 5 || (layout === "dock" && order.length === 4) ? SEED5[layout] : SEED[order.length] ?? [];
  return Object.fromEntries(order.slice(0, s.length).map((id, k) => [id, s[k]]));
}

/** Saved cells: known widgets, whole numbers inside the grid. `{}` is a real choice (no widgets), so it is kept. */
export function cleanLay(raw: unknown): PocketLay | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const out: PocketLay = {};
  for (const [k, v] of Object.entries(raw)) {
    if (isWidget(k) && Array.isArray(v) && v.length === 4 && v.every(n => typeof n === "number" && isFinite(n))) out[k] = clampCell(v as Cell);
  }
  return out;
}
/** What is drawn: only the widgets available now, none over another (a broken save is put in order). */
export function visibleLay(lay: PocketLay, avail: readonly PocketWidget[]): PocketLay {
  const out: PocketLay = {};
  for (const id of avail) {
    const c = lay[id];
    if (!c) continue;
    const f = Object.values(out).some(t => hit(t, c)) ? fitFree(Object.values(out), c) : c;
    if (f) out[id] = f;
  }
  return out;
}

// ── Stickers and notes ─────────────────────────────────────────────────────────────────────────────────────────
interface DecoBase {
  id: string;
  /** Center and width, in thousandths of the phone's width / height / width. */
  x: number; y: number; w: number;
  /** Turn, degrees. */
  r?: number;
  /** Under the widgets. */
  b?: 1;
}
export interface DecoSticker extends DecoBase { k: "s"; src: string; /** height / width */ a: number }
export interface DecoNote extends DecoBase { k: "n"; t: string; c: Paper }
/** Note it's pile of notes: loose like a sticker (any place, size and turn, over the widgets). One at most. */
export interface DecoPile extends DecoBase { k: "p" }
export type Deco = DecoSticker | DecoNote | DecoPile;
export const PILE_ID = "noteit";
/** The pile's height / width, and its front paper's side / width (NotePile turns the other two around it). */
export const PILE_A = 0.87, PILE_S = 0.735;
/** Where each theme's grid goes on the 380 × 600 phone (x, y, w, h, gap): the Stage's area. */
const AREA: Record<PocketLayout, [number, number, number, number, number]> = {
  dock: [10, 8, 360, 546, 8], mosaico: [10, 8, 360, 546, 6], kawaii: [12, 48, 354, 540, 12], grilla: [12, 48, 356, 542, 2], fotoblog: [8, 46, 364, 546, 8], aero: [8, 8, 364, 546, 8],
};
/** Note it's cell of the theme's order (or of an older save) as a loose pile that fills it. */
export function pileFromCell(c: Cell, layout: PocketLayout): DecoPile {
  const [ax, ay, aw, ah, gap] = AREA[layout], cw = (aw + gap) / COLS, ch = (ah + gap) / ROWS;
  const w = c[2] * cw - gap, h = c[3] * ch - gap, pw = Math.min(w * 1.06, (h * 1.04) / PILE_A);
  return { k: "p", id: PILE_ID, x: Math.round(((ax + c[0] * cw + w / 2) / 380) * 1000), y: Math.round(((ay + c[1] * ch + h / 2) / 600) * 1000), w: Math.round((pw / 380) * 1000) };
}
/** The pile when it is added from the bar. */
export const NEW_PILE: DecoPile = { k: "p", id: PILE_ID, x: 500, y: 420, w: 460 };
/** Stickers and notes, without the pile (it is an app, not decoration: it does not count for the limit). */
export const ownDeco = (l: readonly Deco[]) => l.filter(d => d.k !== "p");
export const MAX_DECO = 20;
export const DECO_NOTE_MAX = 120;
export const DECO_W: [number, number] = [60, 1000];
const PAPER_IDS: readonly Paper[] = ["yellow", "pink", "blue", "green", "lilac", "black"];
export const turn = (r: number) => { const t = Math.round(((r % 360) + 540) % 360 - 180); return Math.abs(t) <= 4 ? 0 : t; };

export function cleanDeco(raw: unknown): Deco[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: Deco[] = [];
  for (const v of raw.slice(0, MAX_DECO + 1)) {
    if (!v || typeof v !== "object") continue;
    const o = v as Record<string, unknown>;
    if (typeof o.id !== "string" || !/^[\w-]{1,40}$/.test(o.id) || out.some(d => d.id === o.id)) continue;
    if (![o.x, o.y, o.w].every(n => typeof n === "number" && isFinite(n))) continue;
    const r = typeof o.r === "number" && isFinite(o.r) ? turn(o.r) : 0;
    const base: DecoBase = { id: o.id, x: clampN(Math.round(o.x as number), 0, 1000), y: clampN(Math.round(o.y as number), 0, DECO_Y), w: clampN(Math.round(o.w as number), ...DECO_W),
      ...(r ? { r } : {}), ...(o.b === 1 ? { b: 1 as const } : {}) };
    if (o.k === "p") { if (!out.some(d => d.k === "p")) out.push({ ...base, id: PILE_ID, k: "p" }); continue; }
    if (ownDeco(out).length >= MAX_DECO) continue;
    if (o.k === "s" && typeof o.src === "string" && o.src.length <= 600 && /^(https:\/\/|\/(?!\/))[^\s"'()<>\\]+$/.test(o.src)) {
      out.push({ ...base, k: "s", src: o.src, a: typeof o.a === "number" && isFinite(o.a) ? clampN(o.a, 0.1, 10) : 1 });
    } else if (o.k === "n") {
      out.push({ ...base, k: "n", t: typeof o.t === "string" ? o.t.slice(0, DECO_NOTE_MAX) : "", c: PAPER_IDS.includes(o.c as Paper) ? o.c as Paper : "yellow" });
    }
  }
  return out.length ? out : undefined;
}
/** Front (last of its side) or under the widgets. */
export const decoSide = (list: readonly Deco[], id: string, back: boolean): Deco[] => {
  const d = list.find(x => x.id === id);
  if (!d) return [...list];
  const { b, ...rest } = d; void b;
  return [...list.filter(x => x.id !== id), (back ? { ...rest, b: 1 } : rest) as Deco];
};
