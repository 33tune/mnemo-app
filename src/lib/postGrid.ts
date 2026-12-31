/**
 * Feed en piezas (2026-12-26) — PURE: how the posts of a list (the Feed, a Muro) become an uneven grid. The order is the
 * algorithm's; this only decides sizes and places:
 *   - a new post comes in at a medium size, free or Pro, so it gets its chance (postRank); with interactions it grows, without
 *     them it goes small after NEW_HOURS, and there is never more than one big one every BIG_EVERY bands (the official account's
 *     new posts are always big);
 *   - a band = a few posts in columns of different widths that end at about the same height; every piece is only as tall as what
 *     it shows (2026-12-28: nothing is stretched) and what is left over goes in the air between them, so no two rows line up. A
 *     later page never moves what is already on screen;
 *   - the letters grow when the text is short (fitFont): nobody has to design anything.
 */

/** What the grid needs to know about one post. */
export interface GridItem {
  key: string;
  text?: string;
  /** Its letter is drawn this much bigger. */
  k?: number;
  /** The author's size (12 / 15 / 18). */
  size?: number;
  media?: "image" | "sticker" | "group";
  /** The picture's height / width, when known: it shows whole, in its own shape. */
  ratio?: number;
  /** Extra height: blinkies, a window's bar, the line above («@x reposteó»). */
  extra?: number;
  /** A box around the whole post takes some of its width. */
  framed?: boolean;
  /** Its words go over its picture (a post with a title). */
  over?: boolean;
  score?: number;
  /** Medium: it gets the wide places. */
  mid?: boolean;
  /** Big whenever its turn comes (the official account's new posts). */
  star?: boolean;
  /** A line or two, no picture and nobody talking: it never takes the big place, however many hearts it has. */
  thin?: boolean;
  /** People answered: big and with no picture, their number takes its own line. */
  talk?: boolean;
  /** Only a picture: `full` = all the piece is it, `in` = inside the box, with its edge around it. */
  photo?: "full" | "in";
  /** Never drawn wider than this, and one per band at most (the cards between the posts: small, like in Explorar). */
  cap?: number;
  /** Air around it, besides the gap (Pro). */
  room?: number;
  /** How far guessHeight was from its real height, once the page measured it. */
  off?: number;
  /** Takes the whole width whatever its size (Fijado). */
  full?: boolean;
  /** Pinned on its wall: always the first thing of all — across on a phone, the big place at the left on a computer. */
  pin?: boolean;
}
export type TileSize = "s" | "l";
/** One piece across the column, or two side by side (`split` = the first one's share). */
export interface GridRow { keys: string[]; split?: number }
export interface GridColumn { w: number; rows: GridRow[];
  /** It starts this much lower than the others. */
  y?: number;
  /** Too much is left in it to share out (the end of a list): its pieces stay together at the top. */
  top?: true }
export interface GridBand { key: string; cols: GridColumn[]; big?: string }

/** The air between columns and rows. What is SEEN is this plus what each piece goes off its column: about 20 on a computer, 17 on a phone
 * (2026-12-28: the user went 33 → 26 → 17, and then «un poquito más» than that). */
export const gapFor = (width: number): number => (width < 300 ? 7 : width < 600 ? 13 : 14);
/** At the sides of the whole grid: in line with the bar to write, whatever the gap is. */
export const sideFor = (width: number): number => (width < 300 ? 0 : width < 600 ? 5 : width < 820 ? 12 : 15);
/** How far pieces go off their column, 0–1. */
export const driftFor = (width: number): number => (width < 300 ? 0 : width < 600 ? 0.35 : 0.45);
const dice = (key: string, salt: number) => { let h = salt; for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619); h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; };
/** What a piece leaves at each side of its column: always the same for the same post, so it never moves. */
export function insetOf(key: string, w: number, width: number): { l: number; r: number } {
  const all = Math.round(driftFor(width) * Math.min(w * 0.22, gapFor(width) * 2) * dice(key, 7)), l = Math.round(all * dice(key, 91));
  return { l, r: all - l };
}
/** Is it too little to be big? */
export const isThin = (text: string, picture: boolean, replies: number): boolean => !picture && replies < 3 && Array.from(text.trim()).length <= 90;
/** What a Pro piece keeps between itself and the ones around it, besides the gap. */
export const PRO_ROOM = 4;
/** The box around a picture that goes inside it. */
export const PHOTO_EDGE = 10;
/** A column this wide can hold two short posts side by side. */
export const PAIR_FROM = 300;
/** Interactions from which a post grows (about 1 in 20 of the real posts gets there). */
export const HOT_AT = 18;
/** At least this many bands between two big ones: about one per screen. */
export const BIG_EVERY = 2;
/** On a computer a band is a whole screen of small ones around it: every other band. */
const everyFor = (n: number) => (n >= 4 ? 1 : BIG_EVERY);
/** Lines a post shows in the grid; the rest is one tap away. */
export const MAX_LINES = 9;
/** Nobody opens a post for three more lines: that little shows too. */
const TAIL = 3;
export const firstLines = (total: number): number => (total <= MAX_LINES + TAIL ? total : MAX_LINES);
/** The band made the piece taller than its text: the lines that fit in what is left (`more` = the height of «Leer más», which goes when all of it shows). */
export const fillLines = (total: number, shown: number, left: number, line: number, more: number): number =>
  (total - shown) * line <= left + more + 1 ? total : shown + Math.max(0, Math.floor(left / line));

/** People talking count more than hearts, and a day-old post needs more of them than a new one. */
export function hotScore(p: { likes: number; replies: number; reposts?: number; createdAt: string }, now = Date.now()): number {
  const hours = Math.max(0, (now - Date.parse(p.createdAt)) / 3.6e6) || 0;
  return (p.likes + p.replies * 3 + (p.reposts ?? 0) * 2) * Math.max(0.2, 1 - hours / 120);
}

/** How long a post is new: that long it is at least medium, and each interaction weighs more. */
export const NEW_HOURS = 12;
/** Interactions that keep a post medium when it is no longer new (two answers, or five hearts). */
export const MID_AT = 5;
const NEW_WEIGHT = 1.8, STAR_HOURS = 72;
/** A post's size: big (score ≥ HOT_AT), medium or small. What it shows of likes and answers is always the real thing. */
export function postRank(p: Parameters<typeof hotScore>[0], official = false, now = Date.now()): Pick<GridItem, "score" | "mid" | "star"> {
  const hours = Math.max(0, (now - Date.parse(p.createdAt)) / 3.6e6) || 0, fresh = hours < NEW_HOURS;
  const score = hotScore(p, now) * (fresh ? NEW_WEIGHT : 1);
  if (official && hours < STAR_HOURS) return { score: Math.max(score, HOT_AT * 3), mid: true, star: true };
  return { score, mid: fresh || score >= MID_AT };
}

/** A wall is one person's: being new or official says nothing there (every post would ask for the big place). All of them go in the
 * grid, and one grows only when it stands out among the wall's own. */
export function wallRanks(posts: (Parameters<typeof hotScore>[0] & { pinned?: boolean; repost?: unknown })[], now = Date.now()): (Required<Pick<GridItem, "score" | "mid" | "star">> & Pick<GridItem, "pin">)[] {
  const scores = posts.map(p => hotScore(p, now)), usual = [...scores].sort((a, b) => a - b)[Math.floor(scores.length / 2)] ?? 0;
  // A repost may be pinned too, but on its author's wall: here it is one more.
  return scores.map((s, i) => ({ score: s >= HOT_AT && s >= usual * 2 ? s : 0, mid: false, star: false, ...(posts[i].pinned && !posts[i].repost ? { pin: true } : {}) }));
}

export const columnsFor = (width: number): number => (width < 230 ? 1 : width < 600 ? 2 : width < 820 ? 3 : width < 1240 ? 4 : 5);

/** The letters' size: bigger the shorter the text, never so big that its longest word breaks. */
export function fitFont(text: string, width: number, o: { size?: number; big?: boolean; k?: number } = {}): number {
  const n = Array.from(text.trim()).length;
  const base = n <= 12 ? 29 : n <= 26 ? 25 : n <= 48 ? 21 : n <= 90 ? 18 : n <= 160 ? 16 : 15;
  const own = o.size === 12 ? 0.86 : o.size === 18 ? 1.14 : 1;
  const wide = Math.max(0.8, Math.min(1.3, width / 210));
  const word = Math.max(1, ...text.split(/\s+/).map(w => (/^https?:/.test(w) ? 1 : Array.from(w).length)));
  // A word nobody can fit (AAAAAAAA…) breaks instead of making the letters tiny.
  const room = word <= 18 ? (width - 26) / (word * 0.62) : Infinity;
  return Math.round(Math.max(13, Math.min(Math.min(base * own * wide * (o.big ? 1.3 : 1), o.big ? 50 : 36) * (o.k ?? 1), room)));
}

const linesOf = (text: string, width: number, font: number): number => {
  const per = Math.max(4, Math.floor(width / (font * 0.53)));
  return firstLines(text.trim().split("\n").reduce((s, l) => s + Math.max(1, Math.ceil(Array.from(l).length / per)), 0));
};
/** About how tall a post is at a width, to balance the columns (`off`: what the page corrected). */
export function guessHeight(it: GridItem, w: number, big = false): number {
  // The same few posts are tried at the same widths over and over (planBands): each one is worked out once.
  let m = known.get(it);
  if (!m) known.set(it, m = new Map());
  const k = Math.round(w) * (big ? -1 : 1);
  let h = m.get(k);
  if (h === undefined) m.set(k, h = Math.max(40, guess(it, Math.round(w), big) + (it.off ?? 0)));
  return h;
}
const known = new WeakMap<GridItem, Map<number, number>>();
function guess(it: GridItem, w: number, big: boolean): number {
  const air = (it.room ?? 0) * 2, width = Math.min(w - air, it.cap ?? Infinity);
  // A picture alone shows whole, big or not.
  if (it.photo) return Math.round((it.photo === "full" ? Math.max(90, width * mediaRatio(it.ratio, "image")) : (width - PHOTO_EDGE * 2) * mediaRatio(it.ratio, "image") + PHOTO_EDGE + 46) + (it.extra ?? 0) + air);
  const inner = width - (it.framed ? 46 : 24);
  const text = it.text?.trim() ?? "";
  const font = fitFont(text, inner + 24, { size: it.size, big, k: it.k });
  const t = text ? linesOf(text, inner, font / (it.k ?? 1)) * font * 1.28 + 20 : 0;
  const m = it.media === "group" ? width * 0.9 : it.media ? width * mediaRatio(it.ratio, it.media, big) : 0;
  if (it.over && m) return Math.round(Math.max(m, t + 100) + (it.extra ?? 0) + air);
  return Math.round(t + m + 46 + (big && it.talk && !it.media ? 58 : 0) + (it.framed ? 26 : 0) + (it.extra ?? 0) + air);
}
/** A picture's box in the grid (height / width): its own shape, short of a very long strip (the rest is cut). A big post's is shorter, so its text stays on screen. */
export const mediaRatio = (ratio: number | undefined, kind: "image" | "sticker", big = false): number =>
  kind === "sticker" ? Math.max(0.35, Math.min(big ? 0.7 : 1.1, ratio ?? 0.8)) : Math.max(0.45, Math.min(big ? 0.72 : 1.5, ratio ?? 1));
/** How far the letters may grow to fill their piece. */
export const fillFont = (width: number, big?: boolean): number => (big ? Math.min(64, width * 0.115) : Math.min(42, width * 0.135));

// Column widths of a band (they take turns): never the same two in a row, never even.
const SPLITS: Record<number, number[][]> = {
  1: [[1]],
  2: [[0.5, 0.5], [0.63, 0.37], [0.4, 0.6], [0.56, 0.44], [0.37, 0.63]],
  3: [[0.42, 0.26, 0.32], [0.27, 0.45, 0.28], [0.3, 0.28, 0.42]],
  4: [[0.33, 0.21, 0.18, 0.28], [0.2, 0.31, 0.21, 0.28], [0.23, 0.19, 0.35, 0.23], [0.3, 0.2, 0.3, 0.2]],
  5: [[0.27, 0.17, 0.16, 0.24, 0.16], [0.16, 0.26, 0.17, 0.15, 0.26], [0.18, 0.15, 0.27, 0.16, 0.24]],
};

const short = (it: GridItem) => !it.framed && !it.full && it.media !== "group" && (it.extra ?? 0) < 10 && (it.text?.trim().length ?? 0) <= 42;

/** Fills the columns in order, always the shortest one next; how uneven they end up (0 = even). `seed` = the big one and its column. */
function fill(items: GridItem[], widths: number[], width: number, turn: number, seed?: { col: number; it: GridItem }): { cols: GridRow[][]; off: number; top: boolean[]; y: number[] } {
  const gap = gapFor(width), px = (i: number) => widths[i] * (width - gap * (widths.length - 1));
  const tall = (it: GridItem, w: number, big = false) => { const o = insetOf(it.key, w, width); return guessHeight(it, w - o.l - o.r, big); };
  const y = widths.map((_, i) => Math.round(driftFor(width) * gap * [0, 1.7, 0.6, 2.2, 1][(i * 2 + turn) % 5]));
  const h = widths.map((_, i) => y[i] + (seed?.col === i ? tall(seed.it, px(i), true) + gap : 0));
  const cols: GridRow[][] = widths.map((_, i) => (seed?.col === i ? [{ keys: [seed.it.key] }] : []));
  const mixed = items.some(x => x.mid) && items.some(x => !x.mid), even = 1 / widths.length;
  let misfit = 0;
  for (let k = 0; k < items.length; k++) {
    let at = 0;
    h.forEach((v, i) => { if (v < h[at] - 1) at = i; });
    const it = items[k], next = items[k + 1];
    // Between places that are just as free, a medium one takes the widest and a small one the narrowest.
    if (mixed) { const low = h[at]; h.forEach((v, i) => { if (v < low + 40 && (it.mid ? widths[i] > widths[at] : widths[i] < widths[at])) at = i; }); }
    const w = px(at);
    if (mixed && !seed && (it.mid ? widths[at] < even * 0.95 : widths[at] > even * 1.05)) misfit += 0.04;
    // A wide column sometimes takes two short ones side by side: that is what makes the wall uneven.
    const empty = cols.filter((c, i) => i !== at && !c.length).length;
    if (w >= PAIR_FROM && next && items.length - k - 2 >= empty && short(it) && short(next) && (cols[at].length + at + turn) % 2 === 0) {
      const split = (it.text?.length ?? 0) + (it.media ? 14 : 0) >= (next.text?.length ?? 0) + (next.media ? 14 : 0) ? 0.58 : 0.42;
      const a = guessHeight(it, (w - gap) * split), b = guessHeight(next, (w - gap) * (1 - split));
      // Only two of about the same height: a tall one would leave a hole next to the other.
      if (Math.abs(a - b) <= Math.max(a, b) * 0.3) {
        cols[at].push({ keys: [it.key, next.key], split });
        h[at] += Math.max(a, b) + gap;
        k++;
        continue;
      }
    }
    cols[at].push({ keys: [it.key] });
    h[at] += tall(it, w) + gap;
  }
  level(items, cols, h, px, gap, tall);
  const max = Math.max(...h), min = Math.min(...h);
  // What is left in a column goes between its pieces: one piece alone would leave it all under it.
  const loose = h.reduce((s, v, i) => s + (cols[i].length < 2 ? (max - v) / max : 0), 0);
  return { cols, y, off: (max ? (max - min) / max : 1) + loose * 0.5 + misfit, top: h.map(v => max - v > max * 0.3) };
}
/** A column with a lot in it gets wider and one with little narrower, until all of them end at about the same height: no holes next to a long post. */
function even(items: GridItem[], f: { cols: GridRow[][]; y: number[] }, widths: number[], width: number, big?: string): { widths: number[]; top: boolean[]; bad: number } {
  const by = new Map(items.map(x => [x.key, x])), gap = gapFor(width), all = width - gap * (widths.length - 1), sure = Math.min(150, (all / widths.length) * 0.8);
  const heights = (ws: number[]) => ws.map((s, i) => f.cols[i].reduce((h, r) => {
    const w = s * all;
    if (r.keys.length > 1) return h + gap + Math.max(guessHeight(by.get(r.keys[0])!, (w - gap) * r.split!), guessHeight(by.get(r.keys[1])!, (w - gap) * (1 - r.split!)));
    const o = insetOf(r.keys[0], w, width);
    return h + gap + guessHeight(by.get(r.keys[0])!, w - o.l - o.r, r.keys[0] === big);
  }, f.y[i]));
  // What is left over, for each place it can go to: a piece alone in its column leaves it all under it.
  const holes = (h: number[]) => { const m = Math.max(...h); return Math.max(...h.map((v, i) => (m - v) / Math.max(1, f.cols[i].length - 1))); };
  const pairs = f.cols.map(c => c.some(r => r.keys.length > 1));
  let ws = widths, h = heights(ws), best = { ws, h, bad: holes(h) };
  for (let k = 0; k < 14 && best.bad > 14; k++) {
    const mean = h.reduce((a, b) => a + b, 0) / h.length;
    const next = ws.map((s, i) => Math.max((pairs[i] ? PAIR_FROM : sure) / all, Math.min(widths[i] * 1.5, s * (h[i] / mean) ** 0.35))), sum = next.reduce((a, b) => a + b, 0);
    ws = next.map(s => s / sum); h = heights(ws);
    const bad = holes(h);
    if (bad < best.bad) best = { ws, h, bad };
  }
  const max = Math.max(...best.h);
  return { widths: best.ws, top: best.h.map(v => max - v > max * 0.3), bad: best.bad / max };
}
/** The few best tries with their widths evened out: the one that leaves the smallest holes. */
function closest<T extends { cols: GridRow[][]; y: number[]; off: number; widths: number[]; top: boolean[] }>(items: GridItem[], tries: T[], width: number, big?: string): T {
  // A small one looks for a narrow column: in a wide one it would leave a hole at its sides.
  // Two of them (a wide screen) never go in the same column, nor side by side if there is another place.
  const small = items.filter(x => x.cap), all = (n: number) => width - gapFor(width) * (n - 1);
  const over = (cols: GridRow[][], ws: number[]) => {
    const at = small.map(s => cols.findIndex(c => c.some(r => r.keys.includes(s.key)))).filter(i => i >= 0);
    return at.reduce((n, i, j) => n + (at.indexOf(i) < j ? 2 : 0) + (at.slice(0, j).some(k => Math.abs(k - i) === 1) ? 1 : 0) + Math.max(0, (ws[i] * all(ws.length)) / small[0].cap! - 1), 0);
  };
  const out = [...tries].sort((a, b) => a.off - b.off).slice(0, 24).map(t => { const e = even(items, t, t.widths, width, big); return { ...t, widths: e.widths, top: e.top, off: e.bad * 1.6 + t.off * 0.25 + (small.length ? 0.4 * over(t.cols, e.widths) : 0) }; });
  return out.reduce((b, t) => (t.off < b.off ? t : b));
}
/** Two pieces trade places, or one goes to another column, when the columns end up more even: nobody goes far, it is the same band. */
function level(items: GridItem[], cols: GridRow[][], h: number[], px: (i: number) => number, gap: number, tall: (it: GridItem, w: number) => number) {
  const by = new Map(items.map(x => [x.key, x])), one = (r?: GridRow) => (r?.keys.length === 1 ? by.get(r.keys[0]) : undefined);
  const holes = (l: number[]) => { const m = Math.max(...l); return l.reduce((s, v) => s + m - v, 0); };
  for (let turn = 0; turn < 5; turn++) {
    let best = holes(h) - 12, run: (() => void) | null = null;
    const offer = (n: number[], go: () => void) => { const v = holes(n); if (v < best) { best = v; run = () => { go(); n.forEach((x, i) => { h[i] = x; }); }; } };
    cols.forEach((from, a) => from.forEach((x, i) => {
      const p = one(x);
      if (!p) return;
      cols.forEach((to, b) => {
        if (b === a) return;
        if (from.length > 1 && to.length) {
          const n = [...h];
          n[a] -= tall(p, px(a)) + gap; n[b] += tall(p, px(b)) + gap;
          offer(n, () => { from.splice(i, 1); to.push(x); });
        }
        if (b > a) to.forEach((y, j) => {
          const q = one(y);
          if (!q || (!p.mid !== !q.mid && Math.abs(px(a) - px(b)) > 40)) return;
          const n = [...h];
          n[a] += tall(q, px(a)) - tall(p, px(a)); n[b] += tall(p, px(b)) - tall(q, px(b));
          offer(n, () => { from[i] = y; to[j] = x; });
        });
      });
    }));
    if (!run) return;
    (run as () => void)();
  }
}
const column = (w: number, f: { cols: GridRow[][]; top: boolean[]; y: number[] }, i: number): GridColumn => ({ w, rows: f.cols[i], ...(f.y[i] ? { y: f.y[i] } : null), ...(f.top[i] ? { top: true as const } : null) });

/**
 * The bands of a list. Only what has company is placed: with `flush` off (more pages are coming) the last few posts wait,
 * so a band never changes once it is on screen.
 */
export function planBands(items: GridItem[], width: number, flush: boolean): { bands: GridBand[]; waiting: number } {
  // The bands already on screen come out the same: only the new ones are worked out.
  const need = needFor(columnsFor(width)), bands: GridBand[] = [];
  let left = items, since = BIG_EVERY, wide = 2;
  while (left.length) {
    const key = JSON.stringify([width, flush && Math.min(left.length, need + 2), left.length < need, bands.length, since, wide, left.slice(0, need)]);
    let one = done.get(key);
    if (!one) {
      one = planBand(left, width, flush, bands.length, since, wide);
      if (done.size > 400) done.clear();
      done.set(key, one);
    }
    if (!one.band) break;
    const took = new Set(one.band.cols.flatMap(c => c.rows.flatMap(r => r.keys)));
    bands.push(one.band); since = one.since; wide = one.wide;
    left = left.filter(x => !took.has(x.key));
  }
  return { bands, waiting: left.length };
}
const needFor = (n: number) => n * 2 + (n > 2 ? 5 : 2);
interface Step { band?: GridBand; since: number; wide: number }
const done = new Map<string, Step>();
/** The next band (none = the ones left wait for company). It only looks at the first few. */
function planBand(items: GridItem[], width: number, flush: boolean, turn: number, since: number, wide: number): Step {
  const n = columnsFor(width);
  const left = [...items];
  const need = needFor(n);
  const isHot = (x: GridItem) => !!x.star || (!x.thin && (x.score ?? 0) >= HOT_AT);
    // The pinned one goes first whatever the others have: a repost with more hearts used to take its place.
    const pin = left[0].pin ? left[0] : null;
    if (left[0].full || n === 1 || (pin && n === 2)) {
      const it = left.shift()!;
      return { band: solo(it.key), since: since + 1, wide };
    }
    if (!flush && left.length < need) return { since, wide };
    // One little card per band, two from three columns on: more would pile up at the end.
    let capped = 0;
    const near = left.slice(0, need).filter(x => !x.full && (!x.cap || capped++ < (n > 2 ? 2 : 1)));
    // The hottest of the next few grows — it keeps its place in the order, near enough.
    const hot = pin ?? near.slice(0, n + 1).find(x => x.star) ?? (since >= everyFor(n) ? near.slice(0, n + 1).reduce<GridItem | null>((b, x) => (isHot(x) && (x.score ?? 0) > (b?.score ?? 0) ? x : b), null) : null);
    if (hot && n === 2) {
      return { band: { ...solo(hot.key), big: hot.key }, since: 0, wide: 0 };
    }
    const calm = near.filter(x => !isHot(x));
    // Two that go big never share a band: the second one waits for the next.
    const alone = near.filter(x => x !== hot && !x.star), rest = alone.length ? alone : near.filter(x => x !== hot);
    // The last one never ends up by itself across a big screen.
    const orphan = (took: number) => (flush && n > 2 && left.length - took === 1 ? 0.5 : 0);
    if (hot && rest.length) {
      // Computer: the big one takes about half and the others go around it.
      const side = Math.min(n - 2 + (n === 4 ? 1 : 0), rest.length);
      const bw = n === 3 ? 0.58 : side === 1 ? 0.6 : side === 2 ? 0.44 : 0.36;
      const parts = side === 1 ? [1] : side === 2 ? (turn % 2 ? [0.6, 0.4] : [0.4, 0.6]) : (turn % 2 ? [0.27, 0.41, 0.32] : [0.4, 0.27, 0.33]);
      const small = parts.map(x => x * (1 - bw));
      const col = pin ? 0 : turn % (side + 1);
      const widths = [...small.slice(0, col), bw, ...small.slice(col)];
      const tries: (ReturnType<typeof fill> & { widths: number[] })[] = [];
      for (let g = Math.min(rest.length, side * 2 - 1); g <= Math.min(rest.length, side * 3); g++) {
        const f = fill(rest.slice(0, g), widths, width, turn, { col, it: hot });
        tries.push({ ...f, off: f.off + orphan(g + 1), widths });
      }
      const best = closest([hot, ...rest], tries, width, hot.key);
      // Now and then it has a small one over it: the big ones are not always at the top.
      const c = best.cols[col];
      if (!pin && turn % 3 === 1 && c.length > 1) [c[0], c[1]] = [c[1], c[0]];
      return { band: { key: hot.key, cols: best.widths.map((w, i) => column(w, best, i)), big: hot.key }, since: 0, wide };
    }
    // A long text on a phone goes alone, across: half a screen of narrow text is hard to read.
    // Neither does a new one now and then: on a phone that is what «medium» looks like.
    if (n === 2 && ((left[0].text?.length ?? 0) > 170 || (left[0].mid && !left[0].media && !left[0].thin && wide >= 2))) {
      const it = left.shift()!;
      return { band: solo(it.key), since: since + 1, wide: 0 };
    }
    wide++;
    const pool = n === 2 ? near.filter(x => (x.text?.length ?? 0) <= 170) : !hot && since < everyFor(n) && calm.length >= n ? calm : near; // its turn to grow is the next one
    // Few posts on a big screen: fewer columns, or they all come out as strips of the same height.
    const cols = Math.min(n, pool.length, n > 2 && pool.length < n * 1.6 ? Math.max(2, Math.ceil(pool.length / 1.6)) : n);
    if (!cols) return { band: solo(left[0].key), since: since + 1, wide };
    const tries: (ReturnType<typeof fill> & { widths: number[] })[] = [];
    const splits = SPLITS[cols];
    // Its turn's widths first; another one only if it fits clearly better.
    for (let s = 0; s < splits.length; s++) {
      const widths = splits[(turn + s) % splits.length];
      for (let g = cols; g <= Math.min(pool.length, cols * 2 + (n > 2 ? 4 : 2)); g++) {
        const f = fill(pool.slice(0, g), widths, width, turn);
        const off = f.off + orphan(g) + s * 0.06 + (g === cols ? (n > 2 ? 0.35 : 0.08) : 0);
        tries.push({ ...f, off, widths });
      }
    }
    const best = closest(pool, tries, width);
    return { band: { key: best.cols[0][0].keys[0], cols: best.widths.map((w, i) => column(w, best, i)) }, since: since + 1, wide };
}
const solo = (key: string): GridBand => ({ key, cols: [{ w: 1, rows: [{ keys: [key] }] }] });
