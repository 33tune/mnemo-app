/**
 * Lo que ya me mostró el Feed (2026-12-27), on this device: when I saw each post and how many times. The database keeps the
 * views too, but it does not say which ones, and a page reloaded right away loses the last of them.
 */
const KEY = "ml_feed_posts", MAX = 1500;
export type SeenPosts = Map<string, { at: number; n: number }>;

export function parseSeen(raw: string | null, now = Date.now()): SeenPosts {
  try {
    const l = JSON.parse(raw ?? "") as unknown;
    return new Map(Array.isArray(l) ? l.flatMap((x): [string, { at: number; n: number }][] => {
      if (!Array.isArray(x) || typeof x[0] !== "string" || typeof x[1] !== "number") return [];
      // Of the first hours it only had [post, answers].
      return [[x[0], typeof x[2] === "number" ? { at: x[1], n: x[2] } : { at: now, n: 1 }]];
    }) : []);
  } catch { return new Map(); }
}
/** The last ones seen go at the end. */
export function addSeen(seen: SeenPosts, ids: string[], now = Date.now()): SeenPosts {
  const out = new Map(seen);
  for (const id of ids) { const n = (out.get(id)?.n ?? 0) + 1; out.delete(id); out.set(id, { at: now, n }); }
  return new Map([...out].slice(-MAX));
}

const REST_MIN = 10, HOT_HOURS = 2, HOT_HEAT = 3, HOT_TIMES = 3;
/**
 * Can it be shown (again)? A post I saw comes back when people went on writing after I saw it, and each time it takes more
 * of them; or, some hours later, if the talk is still going. Never right after.
 */
export function mayShow(seen: SeenPosts, id: string, talk: { heat: number; at: number[] } | undefined, now = Date.now()): boolean {
  const s = seen.get(id);
  if (!s) return true;
  if (!talk || now - s.at < REST_MIN * 6e4) return false;
  if (talk.at.filter(t => t > s.at).length >= Math.min(4, s.n)) return true;
  return s.n < HOT_TIMES && now - s.at >= HOT_HOURS * 3.6e6 && talk.heat >= HOT_HEAT;
}

const keyOf = (me: string) => `${KEY}:${me}`;
export function readSeen(me: string): SeenPosts { try { return parseSeen(localStorage.getItem(keyOf(me))); } catch { return new Map(); } }
export function keepSeen(me: string, ids: string[]) {
  if (!ids.length) return;
  try { localStorage.setItem(keyOf(me), JSON.stringify([...addSeen(readSeen(me), ids)].map(([id, s]) => [id, s.at, s.n]))); } catch { /* sin almacenamiento */ }
}
