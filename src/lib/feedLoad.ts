import type { SupabaseClient } from "@supabase/supabase-js";
import { hydratePosts, POST_COLS, type PostRow } from "@/lib/wallPosts";
import { wallAuthors, unknownAuthor } from "@/lib/wallAuthors";
import { OLDER_PAGE, PAGE_MIN, capPerActor, amongPosts, pickOlder, pickTalks, TALK_HOURS, type OlderRow, type TalkRow, type FeedItem, type SuggestedPost } from "@/lib/feed";
import type { WallPost } from "@/lib/wall";
import { nothingNew, type SeenPosts } from "@/lib/feedSeen";
import { isOfficial } from "@/lib/official";

const PAGE = 30;

// Feed fase 1 (2026-12-16): new versions of the three Feed functions (no repeats of a post seen through someone else,
// one picture shown once whoever reposts it, cheaper queries). The old ones stay in the database: if the new one
// fails (missing, error), the same call goes to the old one, so a rollback never breaks the Feed.
async function rpcOr(supabase: SupabaseClient, name: string, old: string, args: Record<string, unknown>) {
  const r = await supabase.rpc(name, args);
  return r.error ? await supabase.rpc(old, args) : r;
}

export type FeedPage = { items: FeedItem[]; suggested: SuggestedPost[]; favs: number; pinned: WallPost[]; more: boolean; cursor: string | null;
  /** Where the older posts go on (null = not needed yet). */
  old: string | null };

// The first time it reads about a day of posts, to find the discussions that are still going; then a piece at a time.
const FIRST_READ = 360, NEXT_READ = 120;
/** The posts from before, only asked when there is little new (measured: about 50 ms in the database the first time, 20 the next). */
async function olderPosts(supabase: SupabaseClient, me: string, from: string | null, not: Set<string>, seen: SeenPosts): Promise<{ ids: string[]; talks: Set<string>; old: string | null }> {
  let at = from, talks: string[] = [];
  const ids: string[] = [];
  // Somebody who saw nearly all of it goes further back, a few reads at most.
  for (let turn = 0; turn < (ids.length ? 4 : 12); turn++) {
    const limit = at ? NEXT_READ : FIRST_READ;
    const { data } = await supabase.from("comments").select("id, author_user_id, profile_user_id, created_at")
      .is("parent_id", null).lt("created_at", at ?? new Date().toISOString())
      // Both columns of the index comments_parent: without the first one the database sorts every post there is.
      .order("parent_id", { ascending: false, nullsFirst: true }).order("created_at", { ascending: false }).limit(limit);
    const rows = (data ?? []) as OlderRow[];
    if (!rows.length) { at = null; break; }
    const { data: sd } = await supabase.rpc("post_stats", { ids: rows.map(r => r.id) });
    const stats = (sd ?? []) as { id: string; likes: number; replies: number }[];
    // Seen and nobody wrote since: it gives its place to another one.
    const busy = turn ? [] : stats.filter(s => Number(s.replies) >= 2 && !nothingNew(seen, s.id, Number(s.replies))).sort((a, b) => Number(b.replies) - Number(a.replies)).slice(0, 60).map(s => s.id);
    if (busy.length) {
      const { data: said } = await supabase.from("comments").select("parent_id, author_user_id, created_at").in("parent_id", busy)
        .gt("created_at", new Date(Date.now() - TALK_HOURS * 3.6e6).toISOString()).order("created_at", { ascending: false }).limit(400);
      talks = pickTalks(rows, (said ?? []) as TalkRow[], { me, not });
    }
    // Answers count much more than hearts.
    const heat = new Map(stats.map(s => [s.id, Number(s.likes) * 0.5 + 4 * Number(s.replies)]));
    ids.push(...pickOlder(rows, heat, { me, not: { has: id => not.has(id) || seen.has(id) || talks.includes(id) }, n: OLDER_PAGE - ids.length }));
    at = rows.length < limit ? null : rows[rows.length - 1].created_at;
    if (!at || ids.length >= OLDER_PAGE / 2) break;
  }
  return { ids: amongPosts(ids, talks), talks: new Set(talks), old: at };
}

// Feed (2026-11-25 … 2026-11-30): my favorites + the community, everything at once. 2026-11-30: runs in the BROWSER,
// straight against Supabase (FeedPanel) — no hop through Vercel; /api/feed still answers with the same function.
export async function loadFeed(supabase: SupabaseClient, userId: string, before: string | null, seedIn: number | null, favs0: boolean, exclude: string[], excludeActors: string[], oldFrom: string | null = null, seen: SeenPosts = new Map()): Promise<FeedPage> {
  const seedN = Number(seedIn);
  const seed = Number.isFinite(seedN) && seedN >= 0 && seedN < 1 ? seedN : null;
  const first = !before && favs0 && !exclude.length;
  // Every part asked AT ONCE; every query is checked by the database with the user's token (RLS / auth.uid()).
  const user = { id: userId };
  type Row = { kind: FeedItem["kind"]; actor: string; at: string; post_id: string | null; owner_id: string | null; rkey: string | null; src: string | null; ok?: boolean | null; back?: boolean | null };
  type SgRow = { id: string; liked_by_favs: number; kind: "fresh" | "rising"; back?: boolean };
  const top = !before && !exclude.length;
  const [{ data }, { data: dr }, { data: sg }, { count }, { data: pins }, { data: boosted }] = await Promise.all([
    favs0 ? rpcOr(supabase, "my_feed_v8", "my_feed_v7", { p_before: before && !Number.isNaN(Date.parse(before)) ? before : null, p_limit: PAGE + 1 }) : Promise.resolve({ data: [] }),
    rpcOr(supabase, "feed_discover_reposts_v4", "feed_discover_reposts_v3", { p_seed: seed, p_limit: first ? 8 : 6, p_exclude: excludeActors }),
    // Feed v3 (2026-11-28): posts from people I don't keep in favorites — "fresh" (their first round) and "rising".
    rpcOr(supabase, "feed_discover_v6b", "feed_discover_v6", { p_seed: seed, p_limit: first ? 10 : 12, p_exclude: exclude }),
    first ? supabase.from("favorites").select("target_user_id", { count: "exact", head: true }).eq("user_id", user.id) : Promise.resolve({ count: 0 }),
    // Fijados (2026-11-29): on top of everyone's Feed for a few days, first page only.
    first ? supabase.from("feed_pins").select("post_id").gt("until", new Date().toISOString()) : Promise.resolve({ data: [] }),
    // Anuncios (2026-11-30): @nico's recent posts at the top until this person has seen each one once.
    top ? supabase.rpc("boost_unseen") : Promise.resolve({ data: [] }),
  ]);
  const rows = (data ?? []) as Row[];
  // Just seen here and the database does not know yet (`back` = it knows, and says it moved since).
  const again = (id: string | null | undefined, back?: boolean | null) => !!id && !back && seen.has(id);
  // 2026-11-30: two places per person per page (picture reposts count once: they become one block).
  const own = rows.slice(0, PAGE);
  const ownRows = capPerActor(own.filter(r => !again(r.post_id, r.back) || r.actor === user.id), 2, r => (r.kind === "repost_resource" || r.kind === "new_resource" ? `${r.kind}:${r.actor}` : null));
  const seenKey = new Set(ownRows.map(r => `${r.kind}:${r.actor}:${r.post_id ?? r.rkey}`));
  const extra = ((dr ?? []) as Row[]).filter(r => !again(r.post_id) && !seenKey.has(`${r.kind}:${r.actor}:${r.post_id ?? r.rkey}`));
  // 2026-11-30: the community's reposts spread through every page.
  let page: Row[];
  {
    const groups = new Map<string, Row[]>();
    for (const r of extra) groups.set(r.actor, [...(groups.get(r.actor) ?? []), r]);
    const g = [...groups.values()];
    const every = Math.max(1, Math.floor(ownRows.length / Math.max(1, g.length)));
    page = [];
    ownRows.forEach((r, i) => { page.push(r); if ((i + 1) % every === 0 && g.length) page.push(...g.shift()!); });
    for (const rest of g) page.push(...rest);
  }
  const sgRows = ((sg ?? []) as SgRow[]).filter(r => !again(r.id, r.back));
  const pinIds = ((pins ?? []) as { post_id: string }[]).map(r => r.post_id);
  const boostIds = ((boosted ?? []) as { post_id: string }[]).map(r => r.post_id).filter(id => !pinIds.includes(id) && !again(id));
  // Little new to see: the page goes on with posts from before.
  const older = page.length + sgRows.length + boostIds.length < PAGE_MIN
    ? await olderPosts(supabase, user.id, oldFrom && !Number.isNaN(Date.parse(oldFrom)) ? oldFrom : null, new Set([...exclude, ...pinIds, ...boostIds, ...sgRows.map(r => r.id), ...page.flatMap(r => r.post_id ?? [])]), seen)
    : { ids: [], talks: new Set<string>(), old: oldFrom };
  // Every post of the answer (mine, discovery, pinned, from before) read and completed in ONE pass.
  const postIds = [...new Set([...page.map(r => r.post_id), ...sgRows.map(r => r.id), ...pinIds, ...boostIds, ...older.ids].filter((x): x is string => !!x))];
  const [{ data: postRows }, who] = await Promise.all([
    postIds.length
      ? supabase.from("comments").select(POST_COLS).in("id", postIds)
      : Promise.resolve({ data: [] }),
    wallAuthors(supabase, page.flatMap(r => [r.actor, r.owner_id ?? ""])),
  ]);
  const posts = new Map((await hydratePosts(supabase, (postRows ?? []) as unknown as PostRow[], true)).map(p => [p.id, p]));
  // Back because of its hearts: only new answers bring back what I saw.
  const back = new Set([...page, ...sgRows.map(r => ({ post_id: r.id, back: r.back }))].flatMap(r => (r.back && r.post_id ? [r.post_id] : [])));
  for (const id of back) if (!pinIds.includes(id) && posts.get(id)?.author.id !== user.id && nothingNew(seen, id, posts.get(id)?.replies ?? 0)) posts.delete(id);
  const author = (id: string | null) => (id ? who.get(id) ?? unknownAuthor(id) : undefined);
  const items: FeedItem[] = [];
  // 2026-12-01: @nico's announcements on top; a boosted Pro post goes 3rd, among the rest (not forced on top).
  const proBoost: FeedItem[] = [];
  for (const id of boostIds) {
    const post = posts.get(id);
    if (!post) continue;
    const it: FeedItem = { kind: "post", at: post.createdAt, actor: post.author, post };
    if (isOfficial(post.author.handle)) items.push(it); else proBoost.push(it);
  }
  const nTop = items.length;
  for (const r of page) {
    if ((r.kind === "post") && r.post_id && boostIds.includes(r.post_id)) continue;
    const base = { kind: r.kind, at: r.at, actor: author(r.actor)!, ...(r.back ? { back: true } : {}) };
    if (r.kind === "post" || r.kind === "repost_post") {
      const post = r.post_id ? posts.get(r.post_id) : undefined;
      if (post) items.push({ ...base, post });
    } else if ((r.kind === "repost_resource" || r.kind === "new_resource") && r.owner_id && r.rkey && r.src) {
      items.push({ ...base, resource: { ownerId: r.owner_id, ownerHandle: who.get(r.owner_id)?.handle ?? "", key: r.rkey, src: r.src, owner: who.get(r.owner_id), ...(r.ok === false ? { gone: true } : {}) } });
    }
  }
  if (proBoost.length) items.splice(Math.min(items.length, nTop + 2), 0, ...proBoost);
  const favs = count ?? 0;
  const suggested: SuggestedPost[] = sgRows.flatMap(r => { const post = posts.get(r.id); return post ? [{ post, likedByFavs: Number(r.liked_by_favs), kind: r.kind, ...(r.back ? { back: true } : {}) }] : []; });
  for (const id of older.ids) { const post = posts.get(id); if (post) suggested.push({ post, likedByFavs: 0, kind: "older", ...(older.talks.has(id) ? { back: true } : {}) }); }
  const pinned: WallPost[] = pinIds.flatMap(id => { const p = posts.get(id); return p ? [p] : []; });
  return { items, suggested, favs, pinned, more: rows.length > PAGE || sgRows.length > 0 || extra.length > 0 || !!older.old,
    // null = my favorites ran out: the next pages are the community only.
    cursor: rows.length > PAGE ? own[own.length - 1]?.at ?? null : null, old: older.old };
}
