/**
 * Cards entre los posts (2026-12-28, pedido del usuario): the same little previews as Explorar, one every now and then. In turns: people I like
 * and don't have in favorites, favorites who changed their card, and well-made cards changed lately. The pictures are the ones Explorar already has
 * (explore_cards), read straight from the database; each card rests three days on this device after it was seen.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ExploreItem } from "@/components/explore/ExploreThumb";
import { proList } from "@/lib/pro";
import { topOf, type Taste } from "@/lib/feedTaste";

/** The first one goes after this many posts, and then one every EVERY. */
export const FIRST_AT = 4, EVERY = 8;
/** As wide as it gets, like a cell of Explorar. */
export const CARD_W = 260;
const HOW_MANY = 12, REST = 3 * 864e5, NICE = 9;
export type CardRow = { user_id: string; name: string | null; thumb: string; updated_at: string };

/** The three lists in turns, nobody twice. */
export function pickCards(lists: CardRow[][], skip: (id: string) => boolean, n = HOW_MANY): CardRow[] {
  const out: CardRow[] = [], has = new Set<string>(), left = lists.map(l => l.filter(r => r.thumb && !skip(r.user_id)));
  while (out.length < n && left.some(l => l.length)) for (const l of left) {
    let r = l.shift();
    while (r && has.has(r.user_id)) r = l.shift();
    if (r && out.length < n) { has.add(r.user_id); out.push(r); }
  }
  return out;
}
/** After which entries of a page its cards go; `before` = entries already on the pages above, so the distance goes on. */
export function cardPlaces(keys: string[], before: number): string[] {
  return keys.filter((_, i) => { const at = before + i + 1; return at >= FIRST_AT && (at - FIRST_AT) % EVERY === 0; });
}

const KEY = (me: string) => `ml_feed_cards:${me}`;
function readRest(me: string, now = Date.now()): Map<string, number> {
  try { return new Map((JSON.parse(localStorage.getItem(KEY(me)) ?? "[]") as [string, number][]).filter(([, at]) => now - at < REST)); } catch { return new Map(); }
}
export function cardSeen(me: string, id: string): void {
  try { const m = readRest(me); if (m.has(id)) return; m.set(id, Date.now()); localStorage.setItem(KEY(me), JSON.stringify([...m].slice(-300))); } catch { /* sin almacenamiento */ }
}

export async function loadFeedCards(sb: SupabaseClient, me: string, taste: Taste, blocked: ReadonlySet<string>, rnd: () => number = Math.random): Promise<ExploreItem[]> {
  const COLS = "user_id, name, thumb, updated_at", days = (n: number) => new Date(Date.now() - n * 864e5).toISOString();
  const base = () => sb.from("explore_cards").select(COLS).eq("finished", true).not("thumb", "is", null);
  const liked = topOf(taste, 60).filter(id => !taste.favs.has(id)), favs = [...taste.favs].slice(-120);
  const [a, b, c] = await Promise.all([
    liked.length ? base().in("user_id", liked).limit(60) : Promise.resolve({ data: [] }),
    favs.length ? base().in("user_id", favs).gt("updated_at", days(3)).limit(60) : Promise.resolve({ data: [] }),
    base().gte("content", NICE).gt("updated_at", days(5)).order("updated_at", { ascending: false }).limit(60),
  ]);
  const mix = (l: unknown) => ((l ?? []) as CardRow[]).map(r => ({ r, k: rnd() })).sort((x, y) => x.k - y.k).map(x => x.r);
  const rest = readRest(me), rows = pickCards([mix(a.data), mix(b.data), mix(c.data)], id => id === me || blocked.has(id) || rest.has(id));
  if (!rows.length) return [];
  const [{ data: who }, pros] = await Promise.all([
    // A banned account has no profile to read, so its card never comes out.
    sb.from("profiles").select("user_id, handle").in("user_id", rows.map(r => r.user_id)), proList().catch(() => new Map<string, { tier: "pro" | "founder" }>()),
  ]);
  const handle = new Map(((who ?? []) as { user_id: string; handle: string | null }[]).map(p => [p.user_id, p.handle ?? ""]));
  return rows.flatMap(r => {
    const h = handle.get(r.user_id), pro = pros.get(r.user_id)?.tier;
    return h && !h.startsWith("temp_") ? [{ userId: r.user_id, handle: h, name: r.name || h, thumb: r.thumb, isNew: false, favorite: taste.favs.has(r.user_id), ...(pro ? { pro } : {}) }] : [];
  });
}
