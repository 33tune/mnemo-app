/**
 * El orden del Feed (2026-12-27, pedido del usuario: «un algoritmo inteligente»). The database picks what each person can
 * see (my_feed, feed_discover) and its order is where this starts (baseOrder: my favorites and the community in turns, the
 * community as the database ranked it). On top of that, what is going on at this moment:
 *   - the pulse: every answer of the last hours, read once per page (about 2 ms in the database). Where people are writing
 *     now goes up, and it fades by half every two hours. Recent hearts count too, much less than an answer;
 *   - a new post goes up too, more if nobody answered it yet, and the one of somebody who is answering others a bit more;
 *   - a post with a title (a conversation to enter, 2026-12-27) is the new format: it stays up longer than one of before while it is new,
 *     and what people answer in it counts more;
 *   - it alternates (a live talk, something new, anything), nobody twice in a row, pictures apart;
 *   - who interests me (feedTaste.ts, 2026-12-28): what my favorites and the people I like just published goes first, three of every four
 *     places while there is any; the fourth is always for somebody else, so new people are seen;
 *   - its trial: a post that some hours later nobody liked nor answered goes down, and so does a word or two with no picture;
 *   - some chance: another reload, another order. What I already saw never opens the page.
 * Pure: the numbers come from outside (tests in feedMix.test.ts).
 */
import { collapseFeed, groupFeed, type FeedEntry, type FeedItem, type SuggestedPost } from "@/lib/feed";
import type { WallPost } from "@/lib/wall";
import { isKnown, type Taste } from "@/lib/feedTaste";

export const PULSE_HOURS = 6;
/** A heart next to an answer of somebody new (3). */
const HEART = 1;
/** A post nobody answered gets a push while it is this new. */
const ALONE_HOURS = 12;
/** Its trial: by then a post was seen by about twenty people. */
const TRIAL = 3, LATE = 10, THIN = 15;
/** What somebody I follow published counts as theirs for three days. */
const KNOWN_HOURS = 72, OTHERS_EVERY = 4;
/** What is new fades by half in this many hours, and how much it weighs: a titled one goes in above the ones of before. */
const NEW_FOR = 3, NEW = 3, TITLED_FOR = 5, TITLED = 12;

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

export interface MixCtx { me: string; pulse: Pulse; hearts?: Map<string, number>; now?: number; rnd?: () => number; /** People answering others lately. */ givers?: Set<string>; taste?: Taste }

/** How much a piece deserves to be seen now (before chance). */
export function worth(e: FeedEntry, o: MixCtx): number {
  const now = o.now ?? Date.now(), p = postOf(e);
  if (!p) return 1 + 1.5 * Math.pow(0.5, hours(e.type === "group" ? e.at : e.type === "item" ? e.item.at : "", now) / 6);
  const age = hours(p.createdAt, now), heat = (o.pulse.get(p.id)?.heat ?? 0) + HEART * (o.hearts?.get(p.id) ?? 0);
  const total = Math.log1p(p.likes + 3 * p.replies + 2 * (p.reposts ?? 0));
  const t = p.title !== undefined, aff = o.taste?.score.get(p.author.id) ?? 0, known = isKnown(o.taste, p.author.id);
  const dead = !p.likes && !p.replies && !(p.reposts ?? 0) && !heat;
  const trial = known || !dead ? 1 : age > LATE ? 0.35 : age > TRIAL ? 0.55 : 1;
  const thin = !known && !p.attach && p.replies < 2 && Math.max(p.title?.trim().length ?? 0, p.body.trim().length) <= THIN ? 0.6 : 1;
  return (1 + (t ? 2.8 : 2.2) * Math.log1p(heat)
    + (t ? TITLED : NEW) * Math.pow(0.5, age / (t ? TITLED_FOR : NEW_FOR))
    + 0.5 * total * Math.pow(0.5, age / 24)
    + (p.replies === 0 && age < ALONE_HOURS ? (t ? 1.2 : 0.8) : 0))
    * (o.givers?.has(p.author.id) ? 1.25 : 1) * (isBack(e) ? 0.6 : 1) * (1 + 0.6 * Math.log1p(aff)) * (o.taste?.favs.has(p.author.id) ? 1.3 : 1) * trial * thin;
}

type Kind = "talk" | "new" | "pic" | "rest";
export function kindOf(e: FeedEntry, o: MixCtx): Kind {
  const p = postOf(e);
  if (!p) return "pic";
  if ((o.pulse.get(p.id)?.who.size ?? 0) >= 2) return "talk";
  return !isBack(e) && hours(p.createdAt, o.now ?? Date.now()) < 6 ? "new" : "rest";
}
const RHYTHM: (Kind | null)[] = ["new", "talk", null, "new", null, "pic"];
const AUTHOR_GAP = 4, PIC_GAP = 4, BACK_FROM = 5, BACK_GAP = 4;
/** How much the order it came in counts: the first ones start this far ahead (in log), half every eight places. */
const FIRST = 0.9;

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
    .map((e, i) => ({ e, a: actorOf(e), k: kindOf(e, o), known: follows(e, { ...o, now }), mine: e.type !== "suggested", back: isBack(e), v: Math.log(worth(e, { ...o, now })) + FIRST * Math.pow(0.5, (o.lift?.has(id(e)) ? Math.min(i, 3) : i) / 8) - 0.4 * Math.log(-Math.log(Math.min(1 - 1e-9, Math.max(1e-9, rnd())))) }))
    .sort((a, b) => b.v - a.v);
  const out: typeof pool = [];
  const turn = Math.floor(rnd() * 2);
  const near = (n: number, f: (x: (typeof pool)[number]) => boolean) => out.slice(-n).some(f);
  while (pool.length) {
    const want = RHYTHM[(out.length + turn) % RHYTHM.length];
    // My favorites and the community in turns, while there are both.
    const both = pool.some(x => x.mine) && pool.some(x => !x.mine);
    // Each rule gives way before leaving a hole: first the turn, then the distances.
    const fits = (x: (typeof pool)[number]) => !near(AUTHOR_GAP, y => y.a === x.a) && !(x.k === "pic" && near(PIC_GAP, y => y.k === "pic"))
      && !(x.back && (out.length < BACK_FROM || near(BACK_GAP, y => y.back))) && !(x.k === "talk" && near(1, y => y.k === "talk"));
    const turnOf = (x: (typeof pool)[number]) => !(both && near(1, y => y.mine === x.mine));
    // While there is something new of the people I follow: three of theirs, one of somebody else.
    const follow = pool.some(x => x.known), theirs = out.length % OTHERS_EVERY !== OTHERS_EVERY - 1;
    let i = follow ? pool.findIndex(x => x.known === theirs && fits(x)) : -1;
    if (i < 0 && want) i = pool.findIndex(x => x.k === want && fits(x) && turnOf(x));
    if (i < 0) i = pool.findIndex(x => fits(x) && turnOf(x));
    if (i < 0) i = pool.findIndex(fits);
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
export function inOrder(items: FeedItem[], sugg: SuggestedPost[], order: string[]): FeedEntry[] {
  const at = new Map(order.map((k, i) => [k, i]));
  return asEntries(items, sugg).map((e, i) => ({ e, n: at.get(e.key) ?? order.length + i })).sort((a, b) => a.n - b.n).map(x => x.e);
}
