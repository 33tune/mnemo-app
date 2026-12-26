/**
 * Feed en piezas (2026-12-26) — PURE: how the posts of a list (the Feed, a Muro) become an uneven grid. The order is the
 * algorithm's; this only decides sizes and places:
 *   - everybody comes in at the same size, free or Pro; only a post with many interactions grows (hotScore), it shrinks
 *     again as it gets old, and there is never more than one big one every BIG_EVERY bands;
 *   - a band = a few posts in columns of different widths that end at the same height (the columns stretch), so there are
 *     no holes and a later page never moves what is already on screen;
 *   - the letters grow when the text is short (fitFont): nobody has to design anything.
 */

/** What the grid needs to know about one post. */
export interface GridItem {
  key: string;
  text?: string;
  /** The author's size (12 / 15 / 18). */
  size?: number;
  media?: "image" | "sticker" | "group";
  /** The picture's height / width, when known: it shows whole, in its own shape. */
  ratio?: number;
  /** Extra height: blinkies, a window's bar, the line above («@x reposteó»). */
  extra?: number;
  /** A box around the whole post takes some of its width. */
  framed?: boolean;
  score?: number;
  /** Takes the whole width whatever its size (Fijado). */
  full?: boolean;
}
export type TileSize = "s" | "l";
export interface GridColumn { w: number; keys: string[] }
export interface GridBand { key: string; cols: GridColumn[]; big?: string }

export const GAP = 4;
/** Interactions from which a post grows (about 1 in 20 of the real posts gets there). */
export const HOT_AT = 18;
/** At least this many bands between two big ones: about one per screen. */
export const BIG_EVERY = 2;
/** Lines a post shows in the grid; the rest is one tap away. */
export const MAX_LINES = 9;

/** People talking count more than hearts, and a day-old post needs more of them than a new one. */
export function hotScore(p: { likes: number; replies: number; reposts?: number; createdAt: string }, now = Date.now()): number {
  const hours = Math.max(0, (now - Date.parse(p.createdAt)) / 3.6e6) || 0;
  return (p.likes + p.replies * 3 + (p.reposts ?? 0) * 2) * Math.max(0.2, 1 - hours / 120);
}

export const columnsFor = (width: number): number => (width < 270 ? 1 : width < 600 ? 2 : width < 860 ? 3 : 4);

/** The letters' size: bigger the shorter the text, never so big that its longest word breaks. */
export function fitFont(text: string, width: number, o: { size?: number; big?: boolean } = {}): number {
  const n = Array.from(text.trim()).length;
  const base = n <= 12 ? 29 : n <= 26 ? 25 : n <= 48 ? 21 : n <= 90 ? 18 : n <= 160 ? 16 : 15;
  const own = o.size === 12 ? 0.86 : o.size === 18 ? 1.14 : 1;
  const wide = Math.max(0.86, Math.min(1.5, width / 210));
  const word = Math.max(1, ...text.split(/\s+/).map(w => (/^https?:/.test(w) ? 1 : Array.from(w).length)));
  // A word nobody can fit (AAAAAAAA…) breaks instead of making the letters tiny.
  const room = word <= 18 ? (width - 26) / (word * 0.62) : Infinity;
  return Math.round(Math.max(13, Math.min(base * own * wide * (o.big ? 1.25 : 1), room, o.big ? 46 : 34)));
}

const linesOf = (text: string, width: number, font: number): number => {
  const per = Math.max(4, Math.floor(width / (font * 0.53)));
  return Math.min(MAX_LINES, text.trim().split("\n").reduce((s, l) => s + Math.max(1, Math.ceil(Array.from(l).length / per)), 0));
};
/** About how tall a post is at a width (only to balance the columns: the page measures for real). */
export function guessHeight(it: GridItem, width: number, big = false): number {
  const inner = width - (it.framed ? 46 : 24);
  const text = it.text?.trim() ?? "";
  const font = fitFont(text, inner + 24, { size: it.size, big });
  const t = text ? linesOf(text, inner, font) * font * 1.28 + 20 : 0;
  const m = it.media === "group" ? width * 0.9 : it.media ? width * mediaRatio(it.ratio, it.media) : 0;
  return Math.round(t + m + 58 + (it.framed ? 26 : 0) + (it.extra ?? 0));
}
/** A picture's box in the grid (height / width): its own shape, short of a very long strip (the rest is cut). */
export const mediaRatio = (ratio: number | undefined, kind: "image" | "sticker"): number =>
  kind === "sticker" ? Math.max(0.35, Math.min(1.1, ratio ?? 0.8)) : Math.max(0.45, Math.min(1.6, ratio ?? 1));

// Column widths of a band (they take turns): never the same two in a row.
const SPLITS: Record<number, number[][]> = {
  1: [[1]],
  2: [[0.56, 0.44], [0.44, 0.56], [0.5, 0.5], [0.42, 0.58], [0.6, 0.4]],
  3: [[0.38, 0.3, 0.32], [0.3, 0.32, 0.38], [0.32, 0.38, 0.3]],
  4: [[0.29, 0.22, 0.27, 0.22], [0.22, 0.28, 0.22, 0.28], [0.25, 0.22, 0.31, 0.22], [0.22, 0.3, 0.24, 0.24]],
};

/** Fills the columns in order, always the shortest one next; how uneven they end up (0 = even). */
function fill(items: GridItem[], widths: number[], width: number, seed?: { col: number; h: number }): { cols: string[][]; off: number } {
  const h = widths.map((_, i) => (seed?.col === i ? seed.h : 0));
  const cols: string[][] = widths.map(() => []);
  for (const it of items) {
    let at = -1, best = Infinity;
    h.forEach((v, i) => { if (seed?.col !== i && v < best - 1) { best = v; at = i; } });
    cols[at].push(it.key);
    h[at] += guessHeight(it, widths[at] * width) + GAP;
  }
  const max = Math.max(...h), min = Math.min(...h);
  return { cols, off: max ? (max - min) / max : 1 };
}

/**
 * The bands of a list. Only what has company is placed: with `flush` off (more pages are coming) the last few posts wait,
 * so a band never changes once it is on screen.
 */
export function planBands(items: GridItem[], width: number, flush: boolean): { bands: GridBand[]; waiting: number } {
  const n = columnsFor(width);
  const bands: GridBand[] = [];
  const left = [...items];
  const need = n * 2 + 2;
  let since = BIG_EVERY;
  while (left.length) {
    if (left[0].full || n === 1) {
      const it = left.shift()!;
      bands.push({ key: it.key, cols: [{ w: 1, keys: [it.key] }] });
      since++;
      continue;
    }
    if (!flush && left.length < need) break;
    const turn = bands.length;
    const near = left.slice(0, need).filter(x => !x.full);
    // The hottest of the next few grows — it keeps its place in the order, near enough.
    const hot = since >= BIG_EVERY ? near.slice(0, n + 1).reduce<GridItem | null>((b, x) => ((x.score ?? 0) >= HOT_AT && (x.score ?? 0) > (b?.score ?? 0) ? x : b), null) : null;
    const take = (keys: string[]) => { for (const k of keys) left.splice(left.findIndex(x => x.key === k), 1); };
    if (hot && n === 2) {
      take([hot.key]);
      // Whoever came before it goes first.
      bands.push({ key: hot.key, cols: [{ w: 1, keys: [hot.key] }], big: hot.key });
      since = 0;
      continue;
    }
    const rest = near.filter(x => x !== hot);
    if (hot && rest.length) {
      // Computer: the big one takes about half and the others go around it.
      const side = Math.min(n - 2, rest.length);
      const bw = n === 3 ? 0.62 : 0.46;
      const small = side === 1 ? [1 - bw] : turn % 2 ? [(1 - bw) * 0.54, (1 - bw) * 0.46] : [(1 - bw) * 0.46, (1 - bw) * 0.54];
      const col = turn % (side + 1);
      const widths = [...small.slice(0, col), bw, ...small.slice(col)];
      const bh = Math.max(360, guessHeight(hot, bw * width, true));
      let best: { cols: string[][]; off: number } | null = null;
      for (let g = side; g <= Math.min(rest.length, side * 3); g++) {
        const f = fill(rest.slice(0, g), widths, width, { col, h: bh });
        if (!best || f.off < best.off) best = f;
      }
      best!.cols[col] = [hot.key];
      take(best!.cols.flat());
      bands.push({ key: hot.key, cols: widths.map((w, i) => ({ w, keys: best!.cols[i] })), big: hot.key });
      since = 0;
      continue;
    }
    // A long text on a phone goes alone, across: half a screen of narrow text is hard to read.
    if (n === 2 && (left[0].text?.length ?? 0) > 170) {
      const it = left.shift()!;
      bands.push({ key: it.key, cols: [{ w: 1, keys: [it.key] }] });
      since++;
      continue;
    }
    const pool = n === 2 ? near.filter(x => (x.text?.length ?? 0) <= 170) : near;
    const cols = Math.min(n, pool.length);
    if (!cols) { const it = left.shift()!; bands.push({ key: it.key, cols: [{ w: 1, keys: [it.key] }] }); since++; continue; }
    let best: { cols: string[][]; off: number; widths: number[] } | null = null;
    const splits = SPLITS[cols];
    // Its turn's widths first; another one only if it fits clearly better.
    for (let s = 0; s < splits.length; s++) {
      const widths = splits[(turn + s) % splits.length];
      for (let g = cols; g <= Math.min(pool.length, cols * 2 + 1); g++) {
        const f = fill(pool.slice(0, g), widths, width);
        const off = f.off + s * 0.06 + (g === cols ? 0.04 : 0);
        if (!best || off < best.off) best = { ...f, off, widths };
      }
    }
    take(best!.cols.flat());
    bands.push({ key: best!.cols[0][0], cols: best!.widths.map((w, i) => ({ w, keys: best!.cols[i] })) });
    since++;
  }
  return { bands, waiting: left.length };
}
