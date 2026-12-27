/**
 * Lo que ya me mostró el Feed (2026-12-27), on this device: each post with how many answers it had when I saw it. It comes
 * back only if there are more. The database keeps the views too, but it does not say which ones, and a page reloaded
 * right away loses the last of them.
 */
const KEY = "ml_feed_posts", MAX = 1500;
/** Post → answers when it was seen. The last ones seen go at the end. */
export type SeenPosts = Map<string, number>;

export function parseSeen(raw: string | null): SeenPosts {
  try {
    const l = JSON.parse(raw ?? "") as unknown;
    return new Map(Array.isArray(l) ? l.filter((x): x is [string, number] => Array.isArray(x) && typeof x[0] === "string" && typeof x[1] === "number") : []);
  } catch { return new Map(); }
}
export function addSeen(seen: SeenPosts, posts: { id: string; replies: number }[]): SeenPosts {
  const out = new Map(seen);
  for (const p of posts) { const had = out.get(p.id) ?? 0; out.delete(p.id); out.set(p.id, Math.max(had, p.replies)); }
  return new Map([...out].slice(-MAX));
}
/** Seen, and nobody wrote in it since. */
export const nothingNew = (seen: SeenPosts, id: string, replies: number): boolean => { const n = seen.get(id); return n !== undefined && replies <= n; };

const keyOf = (me: string) => `${KEY}:${me}`;
export function readSeen(me: string): SeenPosts { try { return parseSeen(localStorage.getItem(keyOf(me))); } catch { return new Map(); } }
export function keepSeen(me: string, posts: { id: string; replies: number }[]) {
  if (!posts.length) return;
  try { localStorage.setItem(keyOf(me), JSON.stringify([...addSeen(readSeen(me), posts)])); } catch { /* sin almacenamiento */ }
}
