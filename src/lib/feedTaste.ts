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
}
export type TasteRow = { who: string | null | undefined; at: string; w: number };
const DAYS = 30, HALF_DAYS = 14;
/** From here on, somebody I like is treated like a favorite: about two likes lately. */
export const KNOWN_FROM = 1.5;

export function tasteOf(rows: TasteRow[], favs: Iterable<string>, me: string, now = Date.now()): Taste {
  const score = new Map<string, number>();
  for (const r of rows) {
    const days = (now - Date.parse(r.at)) / 864e5;
    if (!r.who || r.who === me || !(days < DAYS)) continue;
    score.set(r.who, (score.get(r.who) ?? 0) + r.w * Math.pow(0.5, Math.max(0, days) / HALF_DAYS));
  }
  return { score, favs: new Set(favs) };
}
export const isKnown = (t: Taste | undefined, id: string): boolean => !!t && (t.favs.has(id) || (t.score.get(id) ?? 0) >= KNOWN_FROM);
/** The ones I like the most, best first. */
export const topOf = (t: Taste, n: number, from = 0.5): string[] => [...t.score].filter(([, v]) => v >= from).sort((a, b) => b[1] - a[1]).slice(0, n).map(([id]) => id);

const KEEP = 5 * 6e4;
let kept: { me: string; at: number; got: Promise<Taste> } | null = null;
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
  return tasteOf([
    ...((likes.data ?? []) as unknown as { created_at: string; post?: Author }[]).map(r => ({ who: who(r.post), at: r.created_at, w: 1 })),
    ...((said.data ?? []) as unknown as { created_at: string; post?: Author }[]).map(r => ({ who: who(r.post), at: r.created_at, w: 1.5 })),
    ...((again.data ?? []) as { repost_at: string; author_user_id: string }[]).map(r => ({ who: r.author_user_id, at: r.repost_at, w: 2 })),
  ], ((favs.data ?? []) as { target_user_id: string }[]).map(f => f.target_user_id), me);
}
/** Mine, kept five minutes in the browser. Without it the Feed is the one of always. */
export function loadTaste(sb: SupabaseClient, me: string): Promise<Taste> {
  if (typeof window !== "undefined" && kept && kept.me === me && Date.now() - kept.at < KEEP) return kept.got;
  const got = read(sb, me).catch(() => { kept = null; return tasteOf([], [], me); });
  if (typeof window !== "undefined") kept = { me, at: Date.now(), got };
  return got;
}
/** I just gave (or took back) a like or a repost: the next reload already knows. */
export function bumpTaste(who: string, w: number): void {
  void kept?.got.then(t => { t.score.set(who, Math.max(0, (t.score.get(who) ?? 0) + w)); });
}
export function favTaste(who: string, on: boolean): void {
  void kept?.got.then(t => { if (on) t.favs.add(who); else t.favs.delete(who); });
}
