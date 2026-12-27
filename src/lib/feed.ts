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

/** Without the people I blocked: what they publish, what they repost and what others repost of theirs. */
export const itemShows = (i: FeedItem, blocked: ReadonlySet<string>): boolean =>
  !blocked.size || !(blocked.has(i.actor.id) || (i.post && blocked.has(i.post.author.id)) || (i.resource && blocked.has(i.resource.ownerId)));
