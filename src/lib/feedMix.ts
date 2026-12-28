/**
 * El orden del Feed (2026-12-27, pedido del usuario: «un algoritmo inteligente»). The database picks what each person can see (my_feed,
 * feed_discover); here it gets its order. Since 2026-12-28 how much each thing counts is MEASURED, not guessed: 19,700 posts seen by 126
 * people, what they liked and answered (docs/experimentos/orden-del-feed.md). Learned with half of the people and checked with the others:
 *   - whose it is: what I like, answer and repost of that person (feedTaste.ts) is what counts the most;
 *   - what others already liked: from 3% with no heart to 14% with sixteen or more. A picture counts too, a word or two takes away;
 *   - what is going on now: a live talk (every answer of the last hours, read once per page) gets four times more answers;
 *   - what is new, a bit. A title counts for nothing by itself, and neither does who likes MY posts;
 *   - one of every two places is for the people I like or keep in favorites, while they have something new;
 *   - a new post that nobody reacted to yet has its own places: one of every three for who gives hearts often, one of twelve for who nearly never
 *     does (chanceEvery). Every post already got its twenty views; what it lacked was the right ones. Who gets hearts comes back to post (66% against 40%);
 *   - pictures and words mixed: at least one of every five is words, and one of every three at most, while there are both; and one place among the first ten for somebody who just joined (2026-12-28, asked by
 *     the user: with pictures for everybody, 84% of the first ten were pictures and new people went from 10% to 2% of them);
 *   - nobody twice in a row, reposted pictures apart, some chance: another reload, another order. What I already saw never opens the page.
 * Pure: the numbers come from outside (tests in feedMix.test.ts).
 */
import { PAGE_MIN, collapseFeed, groupFeed, type FeedEntry, type FeedItem, type SuggestedPost } from "@/lib/feed";
import type { WallPost } from "@/lib/wall";
import { isKnown, type Taste } from "@/lib/feedTaste";

export const PULSE_HOURS = 6;
/** What each thing adds (the exponent of a logistic model, rounded; see the file above). */
const W = { taste: 0.42, likes: 0.3, answers: 0.06, heat: 0.15, picture: 0.3, thin: -0.47, new6: 0.28, new24: 0.3, giver: 0.1, back: -0.5 };
/** This few letters with no picture: «hola». */
const THIN = 15;
/** What somebody I follow published counts as theirs for three days. */
const KNOWN_HOURS = 72, KNOWN_EVERY = 2;
/** A new post that nobody reacted to yet, and how often it gets a place. */
const CHANCE_HOURS = 12;
/** Every how many places, by how often I react to what I see (feedTaste.ts, givesOf): the first views go to who gives hearts. */
export const chanceEvery = (gives = 0.08): number => (gives >= 0.15 ? 3 : gives >= 0.08 ? 5 : gives >= 0.04 ? 7 : 12);
/** And how many of the new ones that the database offers stay in the page. */
export const firstViews = (gives = 0.08): number => (gives >= 0.08 ? 12 : gives >= 0.04 ? 8 : 5);

/** Never five pictures in a row (while there is something to read left), and one of every three places is words at most (while there are pictures left). */
const PICS_OF = 5, WORDS_OF = 3;
/** One place of the first page for somebody who joined less than NEWCOMER_DAYS ago: between the sixth and the ninth. One and no more: after that they compete like anybody. */
export const NEWCOMER_DAYS = 3;
const NEWCOMER_FROM = 5, NEWCOMER_SPAN = 4;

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

/** Posts being answered at this moment (the last 45 minutes), and by how many people: they are drawn bigger. */
export const liveNow = (pulse: Pulse, ids: string[], now = Date.now()): Record<string, number> =>
  Object.fromEntries(ids.flatMap(id => { const t = pulse.get(id); return t && t.who.size >= 2 && now - t.at[0] < 45 * 6e4 ? [[id, t.who.size]] : []; }));

const postOf = (e: FeedEntry): WallPost | undefined => (e.type === "suggested" ? e.s.post : e.type === "item" ? e.item.post : undefined);
const actorOf = (e: FeedEntry): string => (e.type === "group" ? e.actor.id : e.type === "suggested" ? e.s.post.author.id : e.item.actor.id);
const isBack = (e: FeedEntry): boolean => !!(e.type === "suggested" ? e.s.back : e.type === "item" && e.item.back);
const hours = (iso: string, now: number) => Math.max(0, (now - Date.parse(iso)) / 3.6e6) || 0;

/** Recent hearts of each post: one now counts 1, half every two hours. */
export function heartsOf(rows: { comment_id: string; created_at: string }[], now = Date.now()): Map<string, number> {
  const out = new Map<string, number>();
  for (const r of rows) out.set(r.comment_id, (out.get(r.comment_id) ?? 0) + Math.pow(0.5, Math.max(0, (now - Date.parse(r.created_at)) / 3.6e6) / 2));
  return out;
}

export interface MixCtx { me: string; pulse: Pulse; hearts?: Map<string, number>; now?: number; rnd?: () => number; /** People answering others lately. */ givers?: Set<string>; taste?: Taste;
  /** How often I react to what I see, 0–1. */ gives?: number;
  /** Who joined a few days ago (first page only): one of them gets a place. */ newcomers?: Set<string> }

const isThin = (p: WallPost): boolean => !p.attach && Math.max(p.title?.trim().length ?? 0, p.body.trim().length) <= THIN;

/** How likely it is that this person likes or answers it, compared with the others (before chance). */
export function feel(e: FeedEntry, o: MixCtx): number {
  const now = o.now ?? Date.now(), p = postOf(e), half = (age: number, h: number) => Math.pow(0.5, age / h);
  // Pictures from a card or a room that somebody reposted.
  if (!p) return 0.7 + W.new24 * half(hours(e.type === "group" ? e.at : e.type === "item" ? e.item.at : "", now), 24);
  const age = hours(p.createdAt, now), heat = (o.pulse.get(p.id)?.heat ?? 0) + (o.hearts?.get(p.id) ?? 0);
  return W.taste * Math.log1p(o.taste?.score.get(p.author.id) ?? 0) + W.likes * Math.log1p(p.likes + (p.reposts ?? 0)) + W.answers * Math.log1p(p.replies) + W.heat * Math.log1p(heat)
    + (p.attach ? W.picture : isThin(p) ? W.thin : 0)
    + W.new6 * half(age, 6) + W.new24 * half(age, 24) + (o.givers?.has(p.author.id) ? W.giver : 0) + (isBack(e) ? W.back : 0);
}
/** Always the same number for the same post and person: a push that is another one for everybody, so the first views don't all go to the same posts. */
const LUCK = 0.3;
const luck = (key: string): number => { let h = 2166136261; for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619); h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; };
/** Published a while ago, and nobody reacted yet. */
const waits = (e: FeedEntry, now: number): boolean => { const p = postOf(e); return !!p && !isBack(e) && hours(p.createdAt, now) < CHANCE_HOURS && p.likes < 3 && !p.replies; };

type Kind = "talk" | "new" | "pic" | "rest";
export function kindOf(e: FeedEntry, o: MixCtx): Kind {
  const p = postOf(e);
  if (!p) return "pic";
  if ((o.pulse.get(p.id)?.who.size ?? 0) >= 2) return "talk";
  return !isBack(e) && hours(p.createdAt, o.now ?? Date.now()) < 6 ? "new" : "rest";
}
const RHYTHM: (Kind | null)[] = ["new", "talk", null, "new", null, "pic"];
const AUTHOR_GAP = 4, PIC_GAP = 4, BACK_FROM = 5, BACK_GAP = 4;
/** How much the order it came in counts: the first ones start this far ahead, half every eight places. And how much chance there is. */
const FIRST = 0.2, CHANCE = 0.15;

/** Something new of my favorites or of somebody I like. */
function follows(e: FeedEntry, o: MixCtx): boolean {
  const p = postOf(e);
  return !!p && !isBack(e) && p.author.id !== o.me && isKnown(o.taste, p.author.id) && hours(p.createdAt, o.now ?? Date.now()) < KNOWN_HOURS;
}
/** One page in order; `entries` come in the order of the database. `lift` = not ranked by it (just published, a live talk): they start among the first. `top` goes first, as it comes; `third` in the third place after it. */
export function mixPage(entries: FeedEntry[], o: MixCtx & { top?: Set<string>; third?: Set<string>; lift?: Set<string> }): FeedEntry[] {
  const now = o.now ?? Date.now(), rnd = o.rnd ?? Math.random;
  const id = (e: FeedEntry) => postOf(e)?.id ?? "";
  const head = entries.filter(e => o.top?.has(id(e))), third = entries.filter(e => o.third?.has(id(e)));
  const pool = entries.filter(e => !head.includes(e) && !third.includes(e))
    .map((e, i) => ({ e, a: actorOf(e), k: kindOf(e, o), known: follows(e, { ...o, now }), mine: e.type !== "suggested", waits: waits(e, now) && e.type === "suggested", back: isBack(e), pic: !postOf(e) || !!postOf(e)!.attach, thin: !!postOf(e) && isThin(postOf(e)!), luck: luck(`${o.me}${id(e)}`), v: feel(e, { ...o, now }) + FIRST * Math.pow(0.5, (o.lift?.has(id(e)) ? Math.min(i, 3) : i) / 8) - CHANCE * Math.log(-Math.log(Math.min(1 - 1e-9, Math.max(1e-9, rnd())))) }))
    .sort((a, b) => b.v - a.v);
  const out: typeof pool = [];
  const turn = Math.floor(rnd() * 2), every = chanceEvery(o.gives);
  const newcomer = o.newcomers?.size ? NEWCOMER_FROM + Math.floor(rnd() * NEWCOMER_SPAN) : -1, joined = (x: (typeof pool)[number]) => !!o.newcomers?.has(x.a) && !x.back && !x.thin && x.a !== o.me;
  const near = (n: number, f: (x: (typeof pool)[number]) => boolean) => out.slice(-n).some(f);
  while (pool.length) {
    const want = RHYTHM[(out.length + turn) % RHYTHM.length];
    // My favorites and the community in turns, while there are both.
    const both = pool.some(x => x.mine) && pool.some(x => !x.mine);
    // Each rule gives way before leaving a hole: first the turn, then the distances.
    const spaced = (x: (typeof pool)[number]) => !near(AUTHOR_GAP, y => y.a === x.a) && !(x.k === "pic" && near(PIC_GAP, y => y.k === "pic"))
      && !(x.back && (out.length < BACK_FROM || near(BACK_GAP, y => y.back))) && !(x.k === "talk" && near(1, y => y.k === "talk"));
    const words = out.length >= PICS_OF - 1 && out.slice(1 - PICS_OF).every(x => x.pic) && pool.some(x => !x.pic && !x.thin);
    const picture = near(WORDS_OF - 1, x => !x.pic) && pool.some(x => x.pic);
    const fits = (x: (typeof pool)[number]) => spaced(x) && !(x.pic ? words : picture);
    const turnOf = (x: (typeof pool)[number]) => !(both && near(1, y => y.mine === x.mine));
    // While there is something new of the people I follow: one of theirs, one of somebody else. And its chance for a new post.
    const follow = pool.some(x => x.known), theirs = out.length % KNOWN_EVERY === 0;
    let i = -1;
    if (newcomer >= 0 && out.length >= newcomer && out.length < 10 && !out.some(joined)) i = pool.findIndex(x => joined(x) && fits(x));
    if (i < 0 && out.length % every === every - 1) pool.forEach((x, j) => { if (x.waits && !x.known && fits(x) && (i < 0 || x.v + LUCK * x.luck > pool[i].v + LUCK * pool[i].luck)) i = j; });
    if (i < 0 && follow) i = pool.findIndex(x => x.known === theirs && fits(x));
    if (i < 0 && want) i = pool.findIndex(x => x.k === want && fits(x) && turnOf(x));
    if (i < 0) i = pool.findIndex(x => fits(x) && turnOf(x));
    if (i < 0) i = pool.findIndex(fits);
    if (i < 0) i = pool.findIndex(spaced);
    if (i < 0) i = pool.findIndex(x => !near(1, y => y.a === x.a) && !(x.back && !out.length));
    out.push(...pool.splice(Math.max(0, i), 1));
  }
  const rest = out.map(x => x.e);
  rest.splice(Math.min(2, rest.length), 0, ...third);
  return [...head, ...rest];
}

const asEntries = (items: FeedItem[], sugg: SuggestedPost[]): FeedEntry[] => [...groupFeed(items), ...sugg.map(s => ({ type: "suggested" as const, key: `s:${s.post.id}`, s }))];
/** My favorites and the community in turns; of the community, what is doing well and what is new in turns too. */
export function baseOrder(items: FeedItem[], sugg: SuggestedPost[]): FeedEntry[] {
  const turns = <T,>(a: T[], b: T[]) => Array.from({ length: Math.max(a.length, b.length) }, (_, i) => [...a.slice(i, i + 1), ...b.slice(i, i + 1)]).flat();
  const now = sugg.filter(s => s.kind !== "older");
  return turns(groupFeed(items), asEntries([], [...turns(now.filter(s => s.kind === "rising"), now.filter(s => s.kind !== "rising")), ...sugg.filter(s => s.kind === "older")]));
}
/** A page that just came: its order (the keys) is decided once, so a heart given later moves nothing. */
export function orderPage(items: FeedItem[], sugg: SuggestedPost[], o: Parameters<typeof mixPage>[1]): string[] {
  const now = o.now ?? Date.now();
  // What I just published opens the page: it is the proof that it went out.
  const top = new Set([...(o.top ?? []), ...items.filter(i => i.kind === "post" && i.actor.id === o.me && !i.back && hours(i.at, now) < 1).map(i => i.post?.id ?? "")]);
  return mixPage(collapseFeed(baseOrder(items, sugg)), { ...o, now, top }).map(e => e.key);
}
/** What is left for another page: when the pictures of this one run out, the words of people I don't follow that would come all together at the end. */
export function wordTail(order: string[], items: FeedItem[], sugg: SuggestedPost[]): Set<string> {
  const plain = new Set(sugg.filter(s => !s.post.attach).map(s => `s:${s.post.id}`)), words = new Set([...plain, ...asEntries(items, []).filter(e => { const p = postOf(e); return p && !p.attach; }).map(e => e.key)]);
  let last = order.length - 1;
  while (last >= 0 && words.has(order[last])) last--;
  return last < 0 ? new Set() : new Set(order.slice(Math.max(PAGE_MIN, last + 2)).filter(k => plain.has(k)));
}
export function inOrder(items: FeedItem[], sugg: SuggestedPost[], order: string[]): FeedEntry[] {
  const at = new Map(order.map((k, i) => [k, i]));
  return asEntries(items, sugg).map((e, i) => ({ e, n: at.get(e.key) ?? order.length + i })).sort((a, b) => a.n - b.n).map(x => x.e);
}
