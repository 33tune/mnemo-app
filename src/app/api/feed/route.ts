import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { hydratePosts, type PostRow } from "@/server/wallPosts";
import { wallAuthors, unknownAuthor } from "@/server/wallAuthors";
import { capPerActor, type FeedItem, type SuggestedPost } from "@/lib/feed";
import type { WallPost } from "@/lib/wall";

const PAGE = 30;

// Feed (2026-11-25; v2 2026-11-28, now in Explorar): from the cards I keep in
// favorites — what they wrote on their own walls and what they reposted (posts
// and resources). Who favorites whom is not shown (2026-11-28).
const UUID = /^[0-9a-f-]{36}$/;
const ids = (v: unknown, max: number) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && UUID.test(x)).slice(-max) : []);

// Feed como Twitter (2026-11-29): the community on EVERY page (the app sends what it already showed in this visit,
// `x` posts / `xa` people, so each page brings others), and the Feed goes on with it once my favorites run out
// (`fav: false`). Everything shows once (my_feed_v6); a seen post only comes back while it is a live discussion.
export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as { before?: string | null; seed?: number; fav?: boolean; x?: unknown; xa?: unknown };
  return feed(b.before ?? null, b.seed ?? null, b.fav !== false, ids(b.x, 300), ids(b.xa, 200));
}
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  return feed(sp.get("before"), Number(sp.get("seed")), true, [], []);
}

async function feed(before: string | null, seedIn: number | null, favs0: boolean, exclude: string[], excludeActors: string[]) {
  const seedN = Number(seedIn);
  const seed = Number.isFinite(seedN) && seedN >= 0 && seedN < 1 ? seedN : null;
  const first = !before && favs0 && !exclude.length;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ items: [] }, { status: 401 });
  type Row = { kind: FeedItem["kind"]; actor: string; at: string; post_id: string | null; owner_id: string | null; rkey: string | null; src: string | null; ok?: boolean | null; back?: boolean | null };
  const [{ data }, { data: dr }] = await Promise.all([
    favs0 ? supabase.rpc("my_feed_v7", { p_before: before && !Number.isNaN(Date.parse(before)) ? before : null, p_limit: PAGE + 1 }) : Promise.resolve({ data: [] }),
    supabase.rpc("feed_discover_reposts_v3", { p_seed: seed, p_limit: first ? 8 : 6, p_exclude: excludeActors }),
  ]);
  const rows = (data ?? []) as Row[];
  // 2026-11-30: two places per person per page (picture reposts count once: they become one block).
  const own = rows.slice(0, PAGE);
  const ownRows = capPerActor(own, 2, r => (r.kind === "repost_resource" || r.kind === "new_resource" ? `${r.kind}:${r.actor}` : null));
  const seenKey = new Set(ownRows.map(r => `${r.kind}:${r.actor}:${r.post_id ?? r.rkey}`));
  const extra = ((dr ?? []) as Row[]).filter(r => !seenKey.has(`${r.kind}:${r.actor}:${r.post_id ?? r.rkey}`));
  // 2026-11-30: the community's reposts spread through every page (the first one too: by date they only got in when
  // newer than my favorites).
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
  const postIds = [...new Set(page.map(r => r.post_id).filter((x): x is string => !!x))];
  const [{ data: postRows }, who] = await Promise.all([
    postIds.length
      ? supabase.from("comments").select("id, profile_user_id, author_user_id, parent_id, body, style, created_at, pinned").in("id", postIds)
      : Promise.resolve({ data: [] }),
    wallAuthors(supabase, page.flatMap(r => [r.actor, r.owner_id ?? ""])),
  ]);
  const posts = new Map((await hydratePosts(supabase, (postRows ?? []) as PostRow[], true)).map(p => [p.id, p]));
  const author = (id: string | null) => (id ? who.get(id) ?? unknownAuthor(id) : undefined);
  const items: FeedItem[] = [];
  for (const r of page) {
    const base = { kind: r.kind, at: r.at, actor: author(r.actor)!, ...(r.back ? { back: true } : {}) };
    if (r.kind === "post" || r.kind === "repost_post") {
      const post = r.post_id ? posts.get(r.post_id) : undefined;
      if (post) items.push({ ...base, post });
    } else if ((r.kind === "repost_resource" || r.kind === "new_resource") && r.owner_id && r.rkey && r.src) {
      items.push({ ...base, resource: { ownerId: r.owner_id, ownerHandle: who.get(r.owner_id)?.handle ?? "", key: r.rkey, src: r.src, owner: who.get(r.owner_id), ...(r.ok === false ? { gone: true } : {}) } });
    }
  }
  // Feed v3 (2026-11-28): with the first page, posts from people I don't keep in
  // favorites — "fresh" (their first round) and "rising" — picked by
  // feed_discover with a new draw every visit (seed), sprinkled by lib/feed.ts.
  let suggested: SuggestedPost[] = [];
  let favs = 0;
  {
    const [{ data: sg }, { count }] = await Promise.all([
      supabase.rpc("feed_discover_v6", { p_seed: seed, p_limit: first ? 10 : 12, p_exclude: exclude }),
      first ? supabase.from("favorites").select("target_user_id", { count: "exact", head: true }).eq("user_id", user.id) : Promise.resolve({ count: 0 }),
    ]);
    favs = count ?? 0;
    const sgRows = (sg ?? []) as { id: string; liked_by_favs: number; kind: "fresh" | "rising"; back?: boolean }[];
    if (sgRows.length) {
      const { data: sp } = await supabase.from("comments").select("id, profile_user_id, author_user_id, parent_id, body, style, created_at, pinned").in("id", sgRows.map(r => r.id));
      const hyd = new Map((await hydratePosts(supabase, (sp ?? []) as PostRow[], true)).map(p => [p.id, p]));
      suggested = sgRows.flatMap(r => { const post = hyd.get(r.id); return post ? [{ post, likedByFavs: Number(r.liked_by_favs), kind: r.kind, ...(r.back ? { back: true } : {}) }] : []; });
    }
  }
  // Fijados (2026-11-29): posts on top of everyone's Feed for a few days (feed_pins), first page only.
  let pinned: WallPost[] = [];
  if (first) {
    const { data: pins } = await supabase.from("feed_pins").select("post_id").gt("until", new Date().toISOString());
    const ids = ((pins ?? []) as { post_id: string }[]).map(r => r.post_id);
    if (ids.length) {
      const { data: pr } = await supabase.from("comments").select("id, profile_user_id, author_user_id, parent_id, body, style, created_at, pinned").in("id", ids);
      pinned = await hydratePosts(supabase, (pr ?? []) as PostRow[], true);
    }
  }
  return NextResponse.json({ items, suggested, favs, pinned, more: rows.length > PAGE || suggested.length > 0 || extra.length > 0,
    // null = my favorites ran out: the next pages are the community only.
    cursor: rows.length > PAGE ? own[own.length - 1]?.at ?? null : null }, { headers: { "Cache-Control": "private, no-store" } });
}
