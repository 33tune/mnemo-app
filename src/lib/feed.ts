/**
 * Feed (2026-11-28; its own panel next to Explorar) — what one item is, and the
 * PURE rules for showing them:
 *   - groupFeed: someone who reposts many pictures in a short time shows as ONE
 *     block ("@luna reposteó 7 cosas"), so the feed is not flooded;
 *   - withSuggested: now and then (1 every 6) a post from someone you don't
 *     keep in favorites, picked by the database for its interactions.
 */
import type { PostAuthor, WallPost } from "@/lib/wall";

export interface FeedResource { ownerId: string; ownerHandle: string; key: string; src: string; owner?: PostAuthor;
  /** The owner deleted it: "Imagen borrada". */
  gone?: boolean }
export interface FeedItem {
  /** new_resource (2026-11-28): a favorite added a sticker / image to their card. */
  kind: "post" | "repost_post" | "repost_resource" | "new_resource";
  at: string;
  actor: PostAuthor;
  post?: WallPost;
  resource?: FeedResource;
  /** Feed más inteligente (2026-11-30): an already-seen post back because its conversation kept going. */
  back?: boolean;
}
export interface SuggestedPost {
  post: WallPost; likedByFavs: number;
  /** Feed v3: "fresh" = its first round (any new post), "rising" = doing well for the people who saw it. "older" = from before, when there is little new. */
  kind?: "fresh" | "rising" | "older";
  /** Feed más inteligente (2026-11-30): seen before, back because its conversation kept going. */
  back?: boolean;
}

export type FeedEntry =
  /** reposters (collapseFeed): everyone who reposted this post, newest first — one entry instead of one per person. */
  | { type: "item"; key: string; item: FeedItem; reposters?: PostAuthor[] }
  /** also (collapseFeed): other people who reposted the same single picture. */
  | { type: "group"; key: string; actor: PostAuthor; at: string; resources: FeedResource[]; verb: "repost" | "added"; also?: PostAuthor[] }
  | { type: "suggested"; key: string; s: SuggestedPost; reposters?: PostAuthor[] };

/** Reposts of pictures by the same person less than this apart join one block. */
export const GROUP_WINDOW_MS = 30 * 60_000;
export const SUGGEST_EVERY = 6;

const itemKey = (it: FeedItem) => `${it.kind}:${it.actor.id}:${it.post?.id ?? it.resource?.key ?? ""}:${it.at}`;

export function groupFeed(items: FeedItem[], windowMs = GROUP_WINDOW_MS): FeedEntry[] {
  const out: FeedEntry[] = [];
  // Open block per person: where it is in `out` and the time of its oldest picture.
  const open = new Map<string, { idx: number; oldest: number }>();
  for (const it of items) {
    if ((it.kind === "repost_resource" || it.kind === "new_resource") && it.resource) {
      const t = Date.parse(it.at);
      const verb = it.kind === "new_resource" ? "added" : "repost";
      const gk = `${verb}:${it.actor.id}`;
      const g = open.get(gk);
      if (g && g.oldest - t <= windowMs) {
        const e = out[g.idx];
        if (e.type === "group") { e.resources.push(it.resource); g.oldest = t; continue; }
      }
      open.set(gk, { idx: out.length, oldest: t });
      out.push({ type: "group", key: `g:${itemKey(it)}`, actor: it.actor, at: it.at, resources: [it.resource], verb });
      continue;
    }
    out.push({ type: "item", key: itemKey(it), item: it });
  }
  return out;
}

/**
 * One post = one place in the Feed (2026-11-28, pedido del usuario: "me sale que gente reposteó mi post muchas veces,
 * satura el feed"). The newest appearance of a post keeps its place and gathers everyone who reposted it
 * ("@a y 4 más repostearon"); the post itself, other reposts of it and a suggestion of it are dropped. The same with a
 * picture: shown once, the other people who reposted it go to `also`; a block left empty disappears.
 */
export function collapseFeed(entries: FeedEntry[]): FeedEntry[] {
  const out: FeedEntry[] = [];
  const byPost = new Map<string, number>();
  const byRes = new Map<string, number>();
  const postOf = (e: FeedEntry) => (e.type === "suggested" ? e.s.post.id : e.type === "item" ? e.item.post?.id : undefined);
  const addReposter = (list: PostAuthor[] | undefined, a: PostAuthor) => (list?.some(x => x.id === a.id) ? list : [...(list ?? []), a]);
  for (const e of entries) {
    const pid = postOf(e);
    if (pid) {
      const at = byPost.get(pid);
      const reposter = e.type === "item" && e.item.kind === "repost_post" ? e.item.actor : null;
      if (at === undefined) {
        byPost.set(pid, out.length);
        out.push(reposter && e.type === "item" ? { ...e, reposters: [reposter] } : e);
      } else if (reposter) {
        const first = out[at];
        if (first.type === "item" || first.type === "suggested") out[at] = { ...first, reposters: addReposter(first.reposters, reposter) };
      }
      continue;
    }
    if (e.type === "group") {
      const keep: FeedResource[] = [];
      for (const r of e.resources) {
        const rk = `${r.ownerId}:${r.key}`;
        const at = byRes.get(rk);
        if (at === undefined) { keep.push(r); continue; }
        const first = out[at];
        if (first.type === "group" && e.verb === "repost" && first.actor.id !== e.actor.id) out[at] = { ...first, also: addReposter(first.also, e.actor) };
      }
      if (!keep.length) continue;
      const idx = out.length;
      keep.forEach(r => byRes.set(`${r.ownerId}:${r.key}`, idx));
      out.push(keep.length === e.resources.length ? e : { ...e, resources: keep });
      continue;
    }
    out.push(e);
  }
  return out;
}

/** "@a reposteó" · "@a y @b repostearon" · "@a, @b y 3 más repostearon". */
export function repostersLine(list: PostAuthor[]): string {
  const h = (a: PostAuthor) => (a.handle ? `@${a.handle}` : "alguien");
  if (list.length === 1) return `${h(list[0])} reposteó`;
  if (list.length === 2) return `${h(list[0])} y ${h(list[1])} repostearon`;
  return `${h(list[0])}, ${h(list[1])} y ${list.length - 2} más repostearon`;
}

/**
 * Feed view cap (2026-11-28): the keys one entry counts a view for (feed_mark_views). The database stops showing
 * a thing to a person after 3 views (4 for their favorites). Must match my_feed_v5 / feed_discover*.
 */
export function viewKeys(e: FeedEntry): string[] {
  const reps = (pid: string, list?: PostAuthor[]) => (list ?? []).map(a => `rp:${a.id}:${pid}`);
  if (e.type === "suggested") return [`p:${e.s.post.id}`, ...reps(e.s.post.id, e.reposters)];
  if (e.type === "group") {
    const own = e.resources.map(r => (e.verb === "added" ? `nr:${r.ownerId}:${r.key}` : `rr:${e.actor.id}:${r.ownerId}:${r.key}`));
    const also = e.resources.length === 1 ? (e.also ?? []).map(a => `rr:${a.id}:${e.resources[0].ownerId}:${e.resources[0].key}`) : [];
    return [...own, ...also];
  }
  const it = e.item;
  if (!it.post) return [];
  if (e.reposters?.length) return [`p:${it.post.id}`, ...reps(it.post.id, e.reposters)];
  if (it.kind === "post") return [`p:${it.post.id}`];
  if (it.kind === "repost_post") return [`rp:${it.actor.id}:${it.post.id}`];
  return [];
}

/**
 * Feed v3: how often discovery shows up between my favorites' things — with many
 * favorites ~1 every 3 (6 of mine : 1 rising + 1 fresh), with few or none, half.
 */
export function discoveryEvery(_favorites: number): number {
  // 2026-11-30 (pedido del usuario: "satura ver siempre a tus favoritos"): one favorite, one from the community.
  return 1;
}

/**
 * At most `max` places per person in a page (2026-11-30: a few heavy posters filled the whole first page). The rest
 * waits: it was not seen, so it comes in a later visit.
 */
export function capPerActor<T extends { actor: string }>(rows: T[], max = 2, block?: (r: T) => string | null): T[] {
  const n = new Map<string, number>();
  const blocks = new Set<string>();
  return rows.filter(r => {
    // Rows that end up as one block on screen (a person's picture reposts) take one place together.
    const b = block?.(r) ?? null;
    if (b && blocks.has(b)) return true;
    const c = (n.get(r.actor) ?? 0) + 1;
    if (c > max) return false;
    n.set(r.actor, c);
    if (b) blocks.add(b);
    return true;
  });
}

/** Rising and fresh take turns (each list keeps its own order). */
export function alternateKinds(sugg: SuggestedPost[]): SuggestedPost[] {
  const up = sugg.filter(s => s.kind === "rising"), other = sugg.filter(s => s.kind !== "rising");
  const out: SuggestedPost[] = [];
  for (let i = 0; i < Math.max(up.length, other.length); i++) { if (up[i]) out.push(up[i]); if (other[i]) out.push(other[i]); }
  return out;
}

/** Sprinkles suggested posts (not already in the feed) after every `every` entries. */
export function withSuggested(entries: FeedEntry[], sugg: SuggestedPost[], every = SUGGEST_EVERY): FeedEntry[] {
  const shown = new Set(entries.flatMap(e => (e.type === "item" && e.item.post ? [e.item.post.id] : [])));
  const pool = sugg.filter(s => !shown.has(s.post.id));
  if (!pool.length) return entries;
  const out: FeedEntry[] = [];
  let n = 0, k = 0;
  for (const e of entries) {
    out.push(e);
    if (++n % every === 0 && k < pool.length) { out.push({ type: "suggested", key: `s:${pool[k].post.id}`, s: pool[k] }); k++; }
  }
  // A short (or empty) feed still shows some: one after the 2nd entry, the rest at the end.
  if (k === 0) {
    out.splice(Math.min(2, out.length), 0, { type: "suggested", key: `s:${pool[0].post.id}`, s: pool[0] });
    for (const s of pool.slice(1, 4)) out.push({ type: "suggested", key: `s:${s.post.id}`, s });
  }
  return out;
}

const entryTime = (e: FeedEntry): number =>
  Date.parse(e.type === "item" ? e.item.at : e.type === "group" ? e.at : e.s.post.createdAt) || 0;

/**
 * Feed v4 (2026-11-28, pedido del usuario: "lo más nuevo se pushea"): the whole
 * Feed in date order — my favorites, my own things and the discovery posts mixed
 * by when they were posted (not in fixed slots). How many discovery posts come
 * in still depends on the favorites (discoveryEvery).
 */
export function mergeByDate(entries: FeedEntry[], sugg: SuggestedPost[], every: number): FeedEntry[] {
  const shown = new Set(entries.flatMap(e => (e.type === "item" && e.item.post ? [e.item.post.id] : [])));
  const pool = alternateKinds(sugg.filter(s => !shown.has(s.post.id)));
  const n = entries.length ? Math.min(pool.length, Math.max(1, Math.ceil(entries.length / every))) : pool.length;
  const extra: FeedEntry[] = pool.slice(0, n).map(s => ({ type: "suggested", key: `s:${s.post.id}`, s }));
  const oldest = entries.length ? entryTime(entries[entries.length - 1]) : -Infinity;
  // Only what falls inside the page already loaded (older ones would jump ahead of later pages).
  const fit = extra.filter(e => entryTime(e) >= oldest || entries.length < 8);
  return [...entries, ...fit].map((e, i) => ({ e, i, t: entryTime(e) })).sort((a, b) => b.t - a.t || a.i - b.i).map(x => x.e);
}

/**
 * Feed como Twitter (2026-11-29): a page after the first one — its discovery posts spread evenly through it (not
 * by date: they are newer than my older favorites and would pile up on top). With my favorites over, the page is
 * the discovery posts alone.
 */
export function spreadSuggested(entries: FeedEntry[], sugg: SuggestedPost[], every: number): FeedEntry[] {
  const shown = new Set(entries.flatMap(e => (e.type === "item" && e.item.post ? [e.item.post.id] : [])));
  const pool = alternateKinds(sugg.filter(s => !shown.has(s.post.id))).map(s => ({ type: "suggested" as const, key: `s:${s.post.id}`, s }));
  if (!entries.length) return pool;
  const step = Math.max(1, Math.min(every, Math.floor(entries.length / Math.max(1, pool.length)) || 1));
  const out: FeedEntry[] = [];
  let k = 0;
  entries.forEach((e, i) => { out.push(e); if ((i + 1) % step === 0 && k < pool.length) out.push(pool[k++]); });
  return [...out, ...pool.slice(k)];
}

/** A page with fewer entries than this goes on with older posts: the Feed never says «ya viste todo» while there is something to read. */
export const PAGE_MIN = 18;
export const OLDER_PAGE = 24;
export type OlderRow = { id: string; author_user_id: string; profile_user_id: string; created_at: string };
/**
 * El Feed no se termina (2026-12-27): which posts from before fill a page. Drawn by chance, the recent ones and the ones
 * people answered more often, and shown newest first; two per person at most, never mine nor one I already saw.
 */
export function pickOlder(rows: OlderRow[], heat: Map<string, number>, o: { me: string; not: { has(id: string): boolean }; n?: number; now?: number; rnd?: () => number }): string[] {
  const rnd = o.rnd ?? Math.random, now = o.now ?? Date.now();
  const w = (r: OlderRow) => (1 + (heat.get(r.id) ?? 0)) * Math.pow(0.5, Math.max(0, now - Date.parse(r.created_at)) / 864e5);
  const pool = rows.filter(r => r.author_user_id === r.profile_user_id && r.author_user_id !== o.me && !o.not.has(r.id))
    .map(r => ({ actor: r.author_user_id, id: r.id, at: Date.parse(r.created_at), rk: -Math.log(Math.max(1e-9, rnd())) / w(r) })).sort((a, b) => a.rk - b.rk);
  return capPerActor(pool, 2).slice(0, o.n ?? OLDER_PAGE).sort((a, b) => b.at - a.at).map(r => r.id);
}
/** The discussions go among the posts, never on top of them: the 4th place, the 10th, the 16th. */
export function amongPosts(ids: string[], talks: string[]): string[] {
  const out = [...ids];
  talks.forEach((t, i) => out.splice(Math.min(out.length, 3 + i * 6), 0, t));
  return out;
}

/** A discussion comes back while people keep writing in it: this long after the last answer it stops. */
export const TALK_HOURS = 3;
export const TALKS = 3;
export type TalkRow = { parent_id: string; author_user_id: string; created_at: string };
/**
 * Las charlas vivas (2026-12-27): posts where two or more people (not counting me) answered lately. One I saw is
 * in `not` unless somebody wrote since; the busiest and most recent more often. Only answers count: hearts do not keep a post coming back.
 */
export function pickTalks(rows: OlderRow[], answers: TalkRow[], o: { me: string; not: { has(id: string): boolean }; n?: number; now?: number; rnd?: () => number }): string[] {
  const rnd = o.rnd ?? Math.random, now = o.now ?? Date.now();
  const by = new Map<string, { who: Set<string>; w: number }>();
  for (const a of answers) {
    const h = (now - Date.parse(a.created_at)) / 3.6e6;
    if (a.author_user_id === o.me || !(h < TALK_HOURS)) continue;
    const t = by.get(a.parent_id) ?? { who: new Set(), w: 0 };
    // Somebody new in the talk weighs more than the same two going back and forth.
    t.w += (t.who.has(a.author_user_id) ? 1 : 3) * Math.pow(0.5, Math.max(0, h) / 1.5);
    t.who.add(a.author_user_id);
    by.set(a.parent_id, t);
  }
  const pool = rows.flatMap(r => {
    const t = by.get(r.id);
    return t && t.who.size >= 2 && r.author_user_id === r.profile_user_id && r.author_user_id !== o.me && !o.not.has(r.id)
      ? [{ actor: r.author_user_id, id: r.id, rk: -Math.log(Math.max(1e-9, rnd())) / (t.w * t.w) }] : [];
  }).sort((a, b) => a.rk - b.rk);
  return capPerActor(pool, 1).slice(0, o.n ?? TALKS).map(r => r.id);
}
