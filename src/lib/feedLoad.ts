import type { SupabaseClient } from "@supabase/supabase-js";
import { hydratePosts, POST_COLS, type PostRow } from "@/lib/wallPosts";
import { wallAuthors, unknownAuthor } from "@/lib/wallAuthors";
import { OLDER_PAGE, PAGE_MIN, capPerActor, pickOlder, type OlderRow, type FeedItem, type SuggestedPost } from "@/lib/feed";
import { NEWCOMER_DAYS, PULSE_HOURS, firstViews, heartsOf, liveNow, liveTalks, orderPage, pulseOf, wordTail, type Answer } from "@/lib/feedMix";
import { TITLES_ON, type WallPost } from "@/lib/wall";
import { mayShow, type SeenPosts } from "@/lib/feedSeen";
import { givesOf, loadTaste, topOf } from "@/lib/feedTaste";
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
  old: string | null;
  /** The keys of the page in order, and who is being answered right now by how many people (feedMix.ts). */
  order: string[]; live: Record<string, number> };

const FIRST_READ = 200, NEXT_READ = 120, TALKS = 4, JUST_MIN = 15, JUST = 8, TITLED_HOURS = 24, TITLED = 14, LIKED = 12, LIKED_HOURS = 72;
/** The posts from before, only asked when there is little new (measured: about 20 ms in the database each read). */
async function olderPosts(supabase: SupabaseClient, me: string, from: string | null, skip: (id: string) => boolean): Promise<{ ids: string[]; old: string | null }> {
  let at = from;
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
    const left = rows.filter(r => !skip(r.id));
    const { data: sd } = left.length ? await supabase.rpc("post_stats", { ids: left.map(r => r.id) }) : { data: [] };
    // Answers count much more than hearts.
    const heat = new Map(((sd ?? []) as { id: string; likes: number; replies: number }[]).map(s => [s.id, Number(s.likes) * 0.5 + 4 * Number(s.replies)]));
    ids.push(...pickOlder(left, heat, { me, not: { has: () => false }, n: OLDER_PAGE - ids.length }));
    at = rows.length < limit ? null : rows[rows.length - 1].created_at;
    if (!at || ids.length >= OLDER_PAGE / 2) break;
  }
  return { ids, old: at };
}

// Feed (2026-11-25 … 2026-11-30): my favorites + the community, everything at once. 2026-11-30: runs in the BROWSER,
// straight against Supabase (FeedPanel) — no hop through Vercel; /api/feed still answers with the same function.
export async function loadFeed(supabase: SupabaseClient, userId: string, before: string | null, seedIn: number | null, favs0: boolean, exclude: string[], excludeActors: string[], oldFrom: string | null = null, seen: SeenPosts = new Map(), blocked: ReadonlySet<string> = new Set()): Promise<FeedPage> {
  const seedN = Number(seedIn);
  const seed = Number.isFinite(seedN) && seedN >= 0 && seedN < 1 ? seedN : null;
  const first = !before && favs0 && !exclude.length;
  // Every part asked AT ONCE; every query is checked by the database with the user's token (RLS / auth.uid()).
  const user = { id: userId };
  type Row = { kind: FeedItem["kind"]; actor: string; at: string; post_id: string | null; owner_id: string | null; rkey: string | null; src: string | null; ok?: boolean | null; back?: boolean | null };
  type SgRow = { id: string; liked_by_favs: number; kind: "fresh" | "rising"; back?: boolean };
  const top = !before && !exclude.length;
  const now = Date.now();
  const [{ data }, { data: dr }, { data: sg }, { count }, { data: pins }, { data: boosted }, { data: said }, { data: just }, { taste, liked }] = await Promise.all([
    favs0 ? rpcOr(supabase, "my_feed_v8", "my_feed_v7", { p_before: before && !Number.isNaN(Date.parse(before)) ? before : null, p_limit: PAGE + 1 }) : Promise.resolve({ data: [] }),
    rpcOr(supabase, "feed_discover_reposts_v4", "feed_discover_reposts_v3", { p_seed: seed, p_limit: first ? 8 : 6, p_exclude: excludeActors }),
    // Feed v3 (2026-11-28): posts from people I don't keep in favorites — "fresh" (their first round) and "rising".
    rpcOr(supabase, "feed_discover_v6b", "feed_discover_v6", { p_seed: seed, p_limit: first ? 10 : 12, p_exclude: exclude }),
    first ? supabase.from("favorites").select("target_user_id", { count: "exact", head: true }).eq("user_id", user.id) : Promise.resolve({ count: 0 }),
    // Fijados (2026-11-29): on top of everyone's Feed for a few days, first page only.
    first ? supabase.from("feed_pins").select("post_id").gt("until", new Date().toISOString()) : Promise.resolve({ data: [] }),
    // Anuncios (2026-11-30): @nico's recent posts at the top until this person has seen each one once.
    top ? supabase.rpc("boost_unseen") : Promise.resolve({ data: [] }),
    // The pulse (2026-12-27): who is answering what, right now (index comments_parent, about 2 ms).
    supabase.from("comments").select("parent_id, author_user_id, created_at").not("parent_id", "is", null)
      .gt("created_at", new Date(now - PULSE_HOURS * 3.6e6).toISOString()).order("created_at", { ascending: false }).limit(200),
    // What was just published: the database takes up to ten minutes to count a post among the ones to discover.
    // And the ones with a title of the last day, on every page: the new format renews the Feed little by little (about 3 ms).
    top || TITLES_ON ? supabase.from("comments").select(TITLES_ON ? "id, author_user_id, profile_user_id, created_at, title" : "id, author_user_id, profile_user_id, created_at").is("parent_id", null)
      .gt("created_at", new Date(now - (TITLES_ON ? TITLED_HOURS * 60 : JUST_MIN) * 6e4).toISOString())
      .or(`created_at.gt.${new Date(now - JUST_MIN * 6e4).toISOString()}${TITLES_ON ? ",title.not.is.null" : ""}`)
      .order("parent_id", { ascending: false, nullsFirst: true }).order("created_at", { ascending: false }).limit(TITLES_ON ? 200 : 30) : Promise.resolve({ data: [] }),
    // Who interests me, and what the people I like (and don't have in favorites) published lately (index comments_author).
    loadTaste(supabase, user.id).then(async taste => {
      const ids = topOf(taste, 40).filter(id => !taste.favs.has(id));
      const { data } = ids.length ? await supabase.from("comments").select("id, author_user_id, profile_user_id, created_at").in("author_user_id", ids).is("parent_id", null)
        .gt("created_at", new Date(now - LIKED_HOURS * 3.6e6).toISOString()).order("created_at", { ascending: false }).limit(80) : { data: [] };
      return { taste, liked: (data ?? []) as OlderRow[] };
    }),
  ]);
  const answers = ((said ?? []) as Answer[]).filter(a => !blocked.has(a.author_user_id)), pulse = pulseOf(answers, user.id, now);
  const out = new Set(exclude);
  const rows = (data ?? []) as Row[];
  /** Not from (or of) someone I blocked. */
  const mayBe = (r: Row) => !blocked.has(r.actor) && !(r.owner_id && blocked.has(r.owner_id));
  /** Seen, and nothing new in it since. */
  const again = (id: string | null | undefined) => !!id && !mayShow(seen, id, pulse.get(id), now);
  // 2026-11-30: two places per person per page (picture reposts count once: they become one block).
  const own = rows.slice(0, PAGE);
  const ownRows = capPerActor(own.filter(r => mayBe(r) && (!again(r.post_id) || r.actor === user.id)), 2, r => (r.kind === "repost_resource" || r.kind === "new_resource" ? `${r.kind}:${r.actor}` : null));
  const seenKey = new Set(ownRows.map(r => `${r.kind}:${r.actor}:${r.post_id ?? r.rkey}`));
  const extra = ((dr ?? []) as Row[]).filter(r => mayBe(r) && !again(r.post_id) && !seenKey.has(`${r.kind}:${r.actor}:${r.post_id ?? r.rkey}`));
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
  const gives = givesOf(taste, [...seen.values()].filter(s => now - s.at < 7 * 864e5).length);
  // The database offers a new post until twenty people saw it: who nearly never gives a heart takes fewer of those views.
  const quota = firstViews(gives);
  let taken = 0;
  const sgRows = ((sg ?? []) as SgRow[]).filter(r => !again(r.id) && (r.kind !== "fresh" || taken++ < quota));
  const pinIds = ((pins ?? []) as { post_id: string }[]).map(r => r.post_id);
  const boostIds = ((boosted ?? []) as { post_id: string }[]).map(r => r.post_id).filter(id => !pinIds.includes(id) && !again(id));
  const has = new Set([...exclude, ...pinIds, ...boostIds, ...sgRows.map(r => r.id), ...page.flatMap(r => r.post_id ?? [])]);
  const take = (ids: string[], n: number) => { const l = [...new Set(ids)].filter(id => !has.has(id) && !out.has(id) && !again(id)).slice(0, n); l.forEach(id => has.add(id)); return l; };
  const recent = ((just ?? []) as unknown as (OlderRow & { title?: string | null })[]).filter(r => r.author_user_id === r.profile_user_id && r.author_user_id !== user.id && !blocked.has(r.author_user_id));
  const fresh = (l: typeof recent, each: number, n: number) => take(capPerActor(l.filter(r => !has.has(r.id) && !again(r.id)).map(r => ({ actor: r.author_user_id, id: r.id })), each).map(r => r.id), n);
  const theirs = fresh(liked.filter(r => r.author_user_id === r.profile_user_id && !blocked.has(r.author_user_id)), 2, LIKED);
  const newest = [...fresh(recent.filter(r => typeof r.title === "string"), 2, TITLED), ...(top ? fresh(recent.filter(r => typeof r.title !== "string"), 1, JUST) : [])];
  const talks = take(liveTalks(pulse), TALKS);
  // Little new to see: the page goes on with posts from before.
  const older = page.length + sgRows.length + boostIds.length + theirs.length + newest.length < PAGE_MIN
    ? await olderPosts(supabase, user.id, oldFrom && !Number.isNaN(Date.parse(oldFrom)) ? oldFrom : null, id => has.has(id) || seen.has(id))
    : { ids: [], old: oldFrom };
  // Every post of the answer (mine, discovery, pinned, talks, from before) read and completed in ONE pass.
  const postIds = [...new Set([...page.map(r => r.post_id), ...sgRows.map(r => r.id), ...pinIds, ...boostIds, ...theirs, ...newest, ...talks, ...older.ids].filter((x): x is string => !!x))];
  const [{ data: postRows }, { data: loved }, who] = await Promise.all([
    postIds.length
      ? supabase.from("comments").select(POST_COLS).in("id", postIds)
      : Promise.resolve({ data: [] }),
    // Their hearts of the last hours (index comment_likes_comment_at).
    postIds.length ? supabase.from("comment_likes").select("comment_id, created_at").in("comment_id", postIds)
      .gt("created_at", new Date(now - PULSE_HOURS * 3.6e6).toISOString()).order("created_at", { ascending: false }).limit(300) : Promise.resolve({ data: [] }),
    wallAuthors(supabase, page.flatMap(r => [r.actor, r.owner_id ?? ""])),
  ]);
  // Who joined a few days ago: one place of the first page is for one of them (index profiles_user_id_key; asked with the rest, so nobody waits for it).
  const authors = [...new Set(((postRows ?? []) as unknown as PostRow[]).map(r => r.author_user_id))];
  const [full, { data: joined }] = await Promise.all([
    hydratePosts(supabase, (postRows ?? []) as unknown as PostRow[], true),
    top && authors.length ? supabase.from("profiles").select("user_id").in("user_id", authors).gt("created_at", new Date(now - NEWCOMER_DAYS * 864e5).toISOString()) : Promise.resolve({ data: [] }),
  ]);
  const posts = new Map(full.filter(p => !blocked.has(p.author.id)).map(p => [p.id, p]));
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
  for (const r of page) {
    if ((r.kind === "post") && r.post_id && boostIds.includes(r.post_id)) continue;
    const base = { kind: r.kind, at: r.at, actor: author(r.actor)!, ...(r.back || (r.post_id && seen.has(r.post_id)) ? { back: true } : {}) };
    if (r.kind === "post" || r.kind === "repost_post") {
      const post = r.post_id ? posts.get(r.post_id) : undefined;
      if (post) items.push({ ...base, post });
    } else if ((r.kind === "repost_resource" || r.kind === "new_resource") && r.owner_id && r.rkey && r.src) {
      items.push({ ...base, resource: { ownerId: r.owner_id, ownerHandle: who.get(r.owner_id)?.handle ?? "", key: r.rkey, src: r.src, owner: who.get(r.owner_id), ...(r.ok === false ? { gone: true } : {}) } });
    }
  }
  const official = new Set(items.filter(i => boostIds.includes(i.post?.id ?? "")).map(i => i.post!.id));
  items.push(...proBoost);
  const favs = count ?? 0;
  const suggested: SuggestedPost[] = sgRows.flatMap(r => { const post = posts.get(r.id); return post ? [{ post, likedByFavs: Number(r.liked_by_favs), kind: r.kind, ...(r.back || seen.has(r.id) ? { back: true } : {}) }] : []; });
  const more = (ids: string[], kind: SuggestedPost["kind"]) => { for (const id of ids) { const post = posts.get(id); if (post && !post.parentId && post.author.id === post.wallOwner && post.author.id !== user.id) suggested.push({ post, likedByFavs: 0, kind, ...(seen.has(id) ? { back: true } : {}) }); } };
  more(theirs, "fresh"); more(newest, "fresh"); more(talks, "rising"); more(older.ids, "older");
  const pinned: WallPost[] = pinIds.flatMap(id => { const p = posts.get(id); return p ? [p] : []; });
  const whole = orderPage(items, suggested, { me: user.id, pulse, now, gives, newcomers: new Set(((joined ?? []) as { user_id: string }[]).map(r => r.user_id)), hearts: heartsOf((loved ?? []) as { comment_id: string; created_at: string }[], now), taste, lift: new Set([...theirs, ...newest, ...talks]), givers: new Set(answers.map(a => a.author_user_id)), top: official, third: new Set(proBoost.map(i => i.post!.id)) });
  // They are not counted as loaded, so the next pages can bring them.
  const later = wordTail(whole, items, suggested), order = whole.filter(k => !later.has(k));
  return { items, suggested: suggested.filter(s => !later.has(`s:${s.post.id}`)), favs, pinned, order, live: liveNow(pulse, postIds, now), more: later.size > 0 || rows.length > PAGE || sgRows.length > 0 || extra.length > 0 || !!older.old,
    // null = my favorites ran out: the next pages are the community only.
    cursor: rows.length > PAGE ? own[own.length - 1]?.at ?? null : null, old: older.old };
}
