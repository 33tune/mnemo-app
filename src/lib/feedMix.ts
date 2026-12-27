/**
 * El orden del Feed (2026-12-27, pedido del usuario: «un algoritmo inteligente»). The database picks what each person can
 * see (my_feed, feed_discover); here each page is put in order, with what is going on at this moment:
 *   - the pulse: every answer of the last hours, read once per page (about 2 ms in the database). Where people are writing
 *     now goes up, and it fades by half every two hours;
 *   - a new post goes up too, more if nobody answered it yet, and the one of somebody who is answering others a bit more;
 *   - it alternates (a live talk, something new, anything), nobody twice in a row, pictures apart;
 *   - some chance: another reload, another order. What I already saw never opens the page.
 * Pure: the numbers come from outside (tests in feedMix.test.ts).
 */
import { collapseFeed, groupFeed, type FeedEntry, type FeedItem, type SuggestedPost } from "@/lib/feed";
import type { WallPost } from "@/lib/wall";

export const PULSE_HOURS = 6;
/** «Comentando ahora»: this long after the last answer it stops saying it. */
export const LIVE_MIN = 45;
/** A post nobody answered asks for it («Sé la primera respuesta») while it is this new, one of every so many pieces. */
export const ASK_HOURS = 12, ASK_EVERY = 8;

export type Answer = { parent_id: string; author_user_id: string; created_at: string };
export interface Talk {
  /** How alive it is: somebody new weighs three times the same person again; half every two hours. */
  heat: number;
  /** People writing in it. */
  who: Set<string>;
  /** When each answer that is not mine came, newest first. */
  at: number[];
}
export type Pulse = Map<string, Talk>;

export function pulseOf(answers: Answer[], me: string, now = Date.now()): Pulse {
  const out: Pulse = new Map();
  for (const a of answers) {
    const t = Date.parse(a.created_at), h = Math.max(0, (now - t) / 3.6e6);
    if (a.author_user_id === me || !(h < PULSE_HOURS)) continue;
    const x = out.get(a.parent_id) ?? { heat: 0, who: new Set<string>(), at: [] };
    x.heat += (x.who.has(a.author_user_id) ? 1 : 3) * Math.pow(0.5, h / 2);
    x.who.add(a.author_user_id); x.at.push(t);
    out.set(a.parent_id, x);
  }
  out.forEach(x => x.at.sort((a, b) => b - a));
  return out;
}
/** The talks of this moment, the most alive first: two people or more. */
export const liveTalks = (pulse: Pulse): string[] => [...pulse].filter(([, t]) => t.who.size >= 2).sort((a, b) => b[1].heat - a[1].heat).map(([id]) => id);

const postOf = (e: FeedEntry): WallPost | undefined => (e.type === "suggested" ? e.s.post : e.type === "item" ? e.item.post : undefined);
const actorOf = (e: FeedEntry): string => (e.type === "group" ? e.actor.id : e.type === "suggested" ? e.s.post.author.id : e.item.actor.id);
const isBack = (e: FeedEntry): boolean => !!(e.type === "suggested" ? e.s.back : e.type === "item" && e.item.back);
const hours = (iso: string, now: number) => Math.max(0, (now - Date.parse(iso)) / 3.6e6) || 0;

export interface MixCtx { me: string; pulse: Pulse; now?: number; rnd?: () => number; /** People answering others lately. */ givers?: Set<string> }

/** How much a piece deserves to be seen now (before chance). */
export function worth(e: FeedEntry, o: MixCtx): number {
  const now = o.now ?? Date.now(), p = postOf(e);
  if (!p) return 1 + 1.5 * Math.pow(0.5, hours(e.type === "group" ? e.at : e.type === "item" ? e.item.at : "", now) / 6);
  const age = hours(p.createdAt, now), heat = o.pulse.get(p.id)?.heat ?? 0;
  const likes = Math.log1p(p.likes + 3 * p.replies + 2 * (p.reposts ?? 0));
  return (1 + 2.2 * Math.log1p(heat)
    + 3 * Math.pow(0.5, age / 3)
    + 0.5 * likes * Math.pow(0.5, age / 24)
    + (p.replies === 0 && age < ASK_HOURS ? 0.8 : 0)
    + (e.type === "item" ? 0.6 : 0))
    * (o.givers?.has(p.author.id) ? 1.25 : 1) * (isBack(e) ? 0.6 : 1);
}

type Kind = "talk" | "new" | "pic" | "rest";
export function kindOf(e: FeedEntry, o: MixCtx): Kind {
  const p = postOf(e);
  if (!p) return "pic";
  if ((o.pulse.get(p.id)?.who.size ?? 0) >= 2) return "talk";
  return !isBack(e) && hours(p.createdAt, o.now ?? Date.now()) < 6 ? "new" : "rest";
}
const RHYTHM: (Kind | null)[] = ["new", "talk", null, "new", null, "pic"];
const AUTHOR_GAP = 6, PIC_GAP = 4, BACK_FROM = 5, BACK_GAP = 4;

/** One page in order. `top` goes first, as it comes; `third` in the third place after it. */
export function mixPage(entries: FeedEntry[], o: MixCtx & { top?: Set<string>; third?: Set<string> }): FeedEntry[] {
  const now = o.now ?? Date.now(), rnd = o.rnd ?? Math.random;
  const id = (e: FeedEntry) => postOf(e)?.id ?? "";
  const head = entries.filter(e => o.top?.has(id(e))), third = entries.filter(e => o.third?.has(id(e)));
  const pool = entries.filter(e => !head.includes(e) && !third.includes(e))
    .map(e => ({ e, a: actorOf(e), k: kindOf(e, o), back: isBack(e), v: Math.log(worth(e, { ...o, now })) - 0.4 * Math.log(-Math.log(Math.min(1 - 1e-9, Math.max(1e-9, rnd())))) }))
    .sort((a, b) => b.v - a.v);
  const out: typeof pool = [];
  const turn = Math.floor(rnd() * 2);
  const near = (n: number, f: (x: (typeof pool)[number]) => boolean) => out.slice(-n).some(f);
  while (pool.length) {
    const want = RHYTHM[(out.length + turn) % RHYTHM.length];
    // Each rule gives way before leaving a hole: first the turn, then the distances.
    const fits = (x: (typeof pool)[number]) => !near(AUTHOR_GAP, y => y.a === x.a) && !(x.k === "pic" && near(PIC_GAP, y => y.k === "pic"))
      && !(x.back && (out.length < BACK_FROM || near(BACK_GAP, y => y.back))) && !(x.k === "talk" && near(1, y => y.k === "talk"));
    let i = want ? pool.findIndex(x => x.k === want && fits(x)) : -1;
    if (i < 0) i = pool.findIndex(fits);
    if (i < 0) i = pool.findIndex(x => !near(1, y => y.a === x.a) && !(x.back && !out.length));
    out.push(...pool.splice(Math.max(0, i), 1));
  }
  const rest = out.map(x => x.e);
  rest.splice(Math.min(2, rest.length), 0, ...third);
  return [...head, ...rest];
}

/** What a piece says above it: who is writing now, or that nobody answered yet. */
export type Why = Record<string, { live?: number; ask?: true }>;
export function whyOf(order: FeedEntry[], o: MixCtx): Why {
  const now = o.now ?? Date.now(), out: Why = {};
  let since = ASK_EVERY - 3;
  for (const e of order) {
    since++;
    const p = postOf(e), t = p && o.pulse.get(p.id);
    if (!p) continue;
    if (t && t.who.size >= 2 && now - t.at[0] < LIVE_MIN * 6e4) out[p.id] = { live: t.who.size };
    else if (since >= ASK_EVERY && p.replies === 0 && p.author.id !== o.me && hours(p.createdAt, now) < ASK_HOURS && !(e.type === "item" && e.item.kind !== "post")) { out[p.id] = { ask: true }; since = 0; }
  }
  return out;
}

const asEntries = (items: FeedItem[], sugg: SuggestedPost[]): FeedEntry[] => [...groupFeed(items), ...sugg.map(s => ({ type: "suggested" as const, key: `s:${s.post.id}`, s }))];
/** A page that just came: its order (the keys) is decided once, so a heart given later moves nothing. */
export function orderPage(items: FeedItem[], sugg: SuggestedPost[], o: Parameters<typeof mixPage>[1]): { order: string[]; why: Why } {
  const now = o.now ?? Date.now();
  // What I just published opens the page: it is the proof that it went out.
  const top = new Set([...(o.top ?? []), ...items.filter(i => i.kind === "post" && i.actor.id === o.me && !i.back && hours(i.at, now) < 1).map(i => i.post?.id ?? "")]);
  const l = mixPage(collapseFeed(asEntries(items, sugg)), { ...o, now, top });
  return { order: l.map(e => e.key), why: whyOf(l, { ...o, now }) };
}
export function inOrder(items: FeedItem[], sugg: SuggestedPost[], order: string[]): FeedEntry[] {
  const at = new Map(order.map((k, i) => [k, i]));
  return asEntries(items, sugg).map((e, i) => ({ e, n: at.get(e.key) ?? order.length + i })).sort((a, b) => a.n - b.n).map(x => x.e);
}
