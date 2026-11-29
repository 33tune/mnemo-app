import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { hydratePosts, type PostRow } from "@/server/wallPosts";
import { wallAuthors, unknownAuthor } from "@/server/wallAuthors";
import type { FeedItem, SuggestedPost } from "@/lib/feed";
import type { WallPost } from "@/lib/wall";

const PAGE = 30;

// Feed (2026-11-25; v2 2026-11-28, now in Explorar): from the cards I keep in
// favorites — what they wrote on their own walls and what they reposted (posts
// and resources). Who favorites whom is not shown (2026-11-28).
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const before = sp.get("before");
  const seedN = Number(sp.get("seed"));
  const seed = Number.isFinite(seedN) && seedN >= 0 && seedN < 1 ? seedN : null;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ items: [] }, { status: 401 });
  const { data } = await supabase.rpc("my_feed_v5", { p_before: before && !Number.isNaN(Date.parse(before)) ? before : null, p_limit: PAGE + 1 });
  const rows = ((data ?? []) as { kind: FeedItem["kind"]; actor: string; at: string; post_id: string | null; owner_id: string | null; rkey: string | null; src: string | null; ok?: boolean | null }[]);
  const own = rows.slice(0, PAGE);
  // 2026-11-28 (pedido del usuario): reposts of the community (people I don't keep in favorites), first page
  // only, new draw every visit; they land by date among the rest.
  let extra: typeof rows = [];
  if (!before) {
    const { data: dr } = await supabase.rpc("feed_discover_reposts", { p_seed: seed, p_limit: 8 });
    const seen = new Set(own.map(r => `${r.kind}:${r.actor}:${r.post_id ?? r.rkey}`));
    // With more pages to come, only what falls inside this page's time span (the next pages stay in order).
    const floor = rows.length > PAGE && own.length ? Date.parse(own[own.length - 1].at) : -Infinity;
    extra = ((dr ?? []) as typeof rows).filter(r => !seen.has(`${r.kind}:${r.actor}:${r.post_id ?? r.rkey}`) && Date.parse(r.at) >= floor);
  }
  const page = [...own, ...extra].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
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
    const base = { kind: r.kind, at: r.at, actor: author(r.actor)! };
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
  if (!before) {
    const [{ data: sg }, { count }] = await Promise.all([
      supabase.rpc("feed_discover", { p_seed: seed, p_limit: 10 }),
      supabase.from("favorites").select("target_user_id", { count: "exact", head: true }).eq("user_id", user.id),
    ]);
    favs = count ?? 0;
    const sgRows = (sg ?? []) as { id: string; liked_by_favs: number; kind: "fresh" | "rising" }[];
    if (sgRows.length) {
      const { data: sp } = await supabase.from("comments").select("id, profile_user_id, author_user_id, parent_id, body, style, created_at, pinned").in("id", sgRows.map(r => r.id));
      const hyd = new Map((await hydratePosts(supabase, (sp ?? []) as PostRow[], true)).map(p => [p.id, p]));
      suggested = sgRows.flatMap(r => { const post = hyd.get(r.id); return post ? [{ post, likedByFavs: Number(r.liked_by_favs), kind: r.kind }] : []; });
    }
  }
  // Fijados (2026-11-29): posts on top of everyone's Feed for a few days (feed_pins), first page only.
  let pinned: WallPost[] = [];
  if (!before) {
    const { data: pins } = await supabase.from("feed_pins").select("post_id").gt("until", new Date().toISOString());
    const ids = ((pins ?? []) as { post_id: string }[]).map(r => r.post_id);
    if (ids.length) {
      const { data: pr } = await supabase.from("comments").select("id, profile_user_id, author_user_id, parent_id, body, style, created_at, pinned").in("id", ids);
      pinned = await hydratePosts(supabase, (pr ?? []) as PostRow[], true);
    }
  }
  return NextResponse.json({ items, suggested, favs, pinned, more: rows.length > PAGE, cursor: own[own.length - 1]?.at ?? null }, { headers: { "Cache-Control": "private, no-store" } });
}
