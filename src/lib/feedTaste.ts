/**
 * Quién le interesa a cada uno (2026-12-28, pedido del usuario: «que no sea tan random»). Whose posts I like, answer and repost, from the last
 * month: each one adds, and it fades by half every two weeks. With my favorites, it is what the Feed (feedMix.ts) puts first.
 * Measured before doing it: 79% of what people saw was from somebody they never liked; one in four has no favorites at all, but half of
 * them liked twenty people or more. Everything is read with the person's own token; nothing is saved.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

export interface Taste {
  /** How much each person interests me (a like today = 1). */
  score: Map<string, number>;
  favs: Set<string>;
  /** Likes I gave in the last week. */
  week?: number;
}
export type TasteRow = { who: string | null | undefined; at: string; w: number; like?: boolean };
const DAYS = 30, HALF_DAYS = 14;
/** From here on, somebody I like is treated like a favorite: about two likes lately. */
export const KNOWN_FROM = 1.5;

export function tasteOf(rows: TasteRow[], favs: Iterable<string>, me: string, now = Date.now()): Taste {
  const score = new Map<string, number>();
  let week = 0;
  for (const r of rows) {
    const days = (now - Date.parse(r.at)) / 864e5;
    if (!r.who || r.who === me || !(days < DAYS)) continue;
    if (r.like && days < 7) week++;
    score.set(r.who, (score.get(r.who) ?? 0) + r.w * Math.pow(0.5, Math.max(0, days) / HALF_DAYS));
  }
  return { score, favs: new Set(favs), week };
}
export const isKnown = (t: Taste | undefined, id: string): boolean => !!t && (t.favs.has(id) || (t.score.get(id) ?? 0) >= KNOWN_FROM);
/** The ones I like the most, best first. */
export const topOf = (t: Taste, n: number, from = 0.5): string[] => [...t.score].filter(([, v]) => v >= from).sort((a, b) => b[1] - a[1]).slice(0, n).map(([id]) => id);

/**
 * How often I react to what I see, 0–1 (2026-12-28). Measured: to a new post that nobody touched, one in five people gives a like 27 times of 100
 * and one in three nearly never does (1 of 100). So the first views of a new post go more to who gives (feedMix.ts). `seen` = posts of the last week.
 */
export const givesOf = (t: Taste | undefined, seen: number): number => Math.min(1, ((t?.week ?? 0) + 1.6) / (seen + 20));

/** What I opened to read (2026-12-28, like the big ones do): it says that somebody interests me before the first like. Only on this device, and little. */
const OPENS = (me: string) => `ml_feed_opens:${me}`, OPEN_W = 0.4, OPEN_MAX = 200;
export type Opened = [post: string, who: string, at: number];
export function parseOpens(raw: string | null, now = Date.now()): Opened[] {
  try { const l = JSON.parse(raw ?? "[]") as Opened[]; return Array.isArray(l) ? l.filter(x => Array.isArray(x) && typeof x[1] === "string" && now - x[2] < DAYS * 864e5) : []; } catch { return []; }
}
const readOpens = (me: string): Opened[] => { try { return parseOpens(localStorage.getItem(OPENS(me))); } catch { return []; } };
/** Once per post. */
export function openTaste(me: string, post: string, who: string): void {
  const l = readOpens(me);
  if (who === me || l.some(x => x[0] === post)) return;
  try { localStorage.setItem(OPENS(me), JSON.stringify([...l, [post, who, Date.now()]].slice(-OPEN_MAX))); } catch { /* sin almacenamiento */ }
  bumpTaste(who, OPEN_W);
}

/** Used at once while it is from today; older than this, it is read again meanwhile, for the next reload. */
const KEEP = 20 * 6e4, STALE = 24 * 3.6e6, KEY = (me: string) => `ml_feed_taste:${me}`;
let kept: { me: string; at: number; got: Promise<Taste> } | null = null;
/** What is kept in the browser. PURE. */
export const packTaste = (t: Taste, at: number): string => JSON.stringify({ at, k: t.week ?? 0, s: topOf(t, 300, 0.1).map(id => [id, Math.round(t.score.get(id)! * 100) / 100]), f: [...t.favs] });
export function unpackTaste(raw: string | null, now = Date.now()): { at: number; t: Taste } | null {
  try {
    const j = JSON.parse(raw ?? "null") as { at: number; k?: number; s: [string, number][]; f: string[] } | null;
    return j && now - j.at < STALE && Array.isArray(j.s) && Array.isArray(j.f) ? { at: j.at, t: { score: new Map(j.s), favs: new Set(j.f), week: j.k ?? 0 } } : null;
  } catch { return null; }
}
const store = (me: string, at: number, t: Taste) => { try { localStorage.setItem(KEY(me), packTaste(t, at)); } catch { /* sin almacenamiento */ } };
type Author = { author_user_id: string } | { author_user_id: string }[] | null;
const who = (a: Author | undefined) => (Array.isArray(a) ? a[0] : a)?.author_user_id;

async function read(sb: SupabaseClient, me: string): Promise<Taste> {
  const from = new Date(Date.now() - DAYS * 864e5).toISOString();
  // Indexes comment_likes_user, comments_author, reposts_user_idx and the favorites' own.
  const [likes, said, again, favs] = await Promise.all([
    sb.from("comment_likes").select("created_at, post:comments!inner(author_user_id)").eq("user_id", me).gt("created_at", from).order("created_at", { ascending: false }).limit(300),
    sb.from("comments").select("created_at, post:parent_id(author_user_id)").eq("author_user_id", me).not("parent_id", "is", null).gt("created_at", from).order("created_at", { ascending: false }).limit(100),
    sb.rpc("post_reposts_of", { p_user: me, p_before: null, p_limit: 40 }),
    sb.from("favorites").select("target_user_id").eq("user_id", me).limit(1000),
  ]);
  // A half answer is not kept: it would say that nobody interests me.
  if (likes.error || favs.error) throw likes.error ?? favs.error;
  return tasteOf([
    ...((likes.data ?? []) as unknown as { created_at: string; post?: Author }[]).map(r => ({ who: who(r.post), at: r.created_at, w: 1, like: true })),
    ...((said.data ?? []) as unknown as { created_at: string; post?: Author }[]).map(r => ({ who: who(r.post), at: r.created_at, w: 1.5 })),
    ...((again.data ?? []) as { repost_at: string; author_user_id: string }[]).map(r => ({ who: r.author_user_id, at: r.repost_at, w: 2 })),
    ...readOpens(me).map(([, who, at]) => ({ who, at: new Date(at).toISOString(), w: OPEN_W })),
  ], ((favs.data ?? []) as { target_user_id: string }[]).map(f => f.target_user_id), me);
}
/** Mine. The Feed never waits for it but the first time of the day; without it, it is the one of always. */
export function loadTaste(sb: SupabaseClient, me: string): Promise<Taste> {
  if (typeof window === "undefined") return read(sb, me).catch(() => tasteOf([], [], me));
  if (kept?.me !== me) {
    let was: ReturnType<typeof unpackTaste> = null;
    try { was = unpackTaste(localStorage.getItem(KEY(me))); } catch { /* sin almacenamiento */ }
    kept = was && { me, at: was.at, got: Promise.resolve(was.t) };
  }
  if (kept && Date.now() - kept.at < KEEP) return kept.got;
  const at = Date.now(), before = kept?.got;
  const got = read(sb, me).then(t => { store(me, at, t); return t; });
  if (before) {
    const mine = kept!;
    mine.at = at; // Asked once.
    void got.then(t => { if (kept === mine) kept = { me, at, got: Promise.resolve(t) }; }, () => { /* queda lo de antes */ });
    return before;
  }
  const first = got.catch(() => { kept = null; return tasteOf([], [], me); });
  kept = { me, at, got: first };
  return first;
}
function change(f: (t: Taste) => void): void {
  const k = kept;
  void k?.got.then(t => { f(t); store(k.me, k.at, t); });
}
/** I just gave (or took back) a like or a repost: the next reload already knows. */
export function bumpTaste(who: string, w: number): void { change(t => { t.score.set(who, Math.max(0, (t.score.get(who) ?? 0) + w)); if (Math.abs(w) === 1) t.week = Math.max(0, (t.week ?? 0) + w); }); }
export function favTaste(who: string, on: boolean): void { change(t => { if (on) t.favs.add(who); else t.favs.delete(who); }); }
