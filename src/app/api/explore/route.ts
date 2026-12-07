import { NextResponse } from "next/server";
import { sessionUser } from "@/lib/supabase/sessionUser";
import { unstable_cache } from "next/cache";
import { createClient as createPublicClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { isExploreTab, rankExplore, type ExploreCandidate } from "@/lib/explore";

const SB = process.env.NEXT_PUBLIC_SUPABASE_URL || "";

// Explorar v2 (2026-11-27): the list comes from public.explore_list() — one
// small row per card (its picture and the numbers computed when its owner
// saved, explore_cards) — never from every room. Pictures only: the grid
// shows <img>, not live cards. Kept 2 min in Next's shared data cache.

type Row = {
  user_id: string; handle: string; created_at: string; updated_at: string; thumb: string; content: number;
  finished: boolean; collection: boolean; name: string | null; views14: number; favs: number; favs14: number;
  posts14: number; edit_minutes: number; edits: number;
};
type Candidate = ExploreCandidate & { thumb: string; name: string };

async function readCandidates(): Promise<Candidate[]> {
  const sb = createPublicClient(SB, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await sb.rpc("explore_list");
  // Throwing keeps an empty answer out of the cache (a failed read is not "no cards").
  if (error) throw new Error(error.message);
  return ((data as Row[]) ?? []).map(r => ({
    userId: r.user_id, handle: r.handle, createdAt: r.created_at, updatedAt: r.updated_at, thumb: r.thumb, name: (r.name || r.handle).slice(0, 60),
    content: Number(r.content), finished: !!r.finished, collection: !!r.collection,
    signals: { views14: Number(r.views14), favs: Number(r.favs), favs14: Number(r.favs14), posts14: Number(r.posts14), editMinutes: Number(r.edit_minutes), edits: Number(r.edits) },
  }));
}
const loadShared = unstable_cache(readCandidates, ["explore-list-v1"], { revalidate: 120 });

export async function GET(req: Request) {
  const url = new URL(req.url);
  const tabRaw = url.searchParams.get("tab");
  const tab = isExploreTab(tabRaw) ? tabRaw : "para";
  const offset = Math.max(0, Math.min(2000, Number(url.searchParams.get("offset")) || 0));
  const limit = Math.max(1, Math.min(30, Number(url.searchParams.get("limit")) || 18));

  const supabase = await createClient();
  const user = await sessionUser(supabase);
  let list: Candidate[];
  try { list = await loadShared(); }
  catch {
    try { list = await readCandidates(); }
    catch { return NextResponse.json({ items: [], more: false, error: "explore_failed" }, { status: 503 }); }
  }

  // Para ti: a new mix each time Explorar opens (one seed per visit, kept
  // while paging); without one, a new mix every hour.
  const seedRaw = url.searchParams.get("seed") ?? "";
  const seed = /^[a-z0-9]{1,24}$/i.test(seedRaw) ? seedRaw : new Date().toISOString().slice(0, 13);
  let mine = new Set<string>();
  if (user) {
    const { data: favs } = await supabase.from("favorites").select("target_user_id").eq("user_id", user.id).limit(2000);
    mine = new Set((favs ?? []).map(f => f.target_user_id as string));
  }
  // En vivo (2026-11-28): who is here now — for the tab and the green badge on every card.
  const live = new Map<string, number>();
  {
    const { data: rows } = await supabase.rpc("live_now", { p_limit: 300 });
    for (const r of (rows ?? []) as { user_id: string; last_seen: string }[]) live.set(r.user_id, Date.parse(r.last_seen));
  }
  // The viewer's favorites are not suggested again in Para ti (they are in Tus favoritos).
  const ranked = rankExplore(list, { tab, now: Date.now(), seed: `${seed}:${user?.id ?? "anon"}`, excludeUserId: user?.id ?? null, excludeIds: mine, live }) as Candidate[];
  const newCut = Date.now() - 7 * 86400000;
  type Item = { userId: string; handle: string; name: string; thumb: string; isNew: boolean; favorite: boolean; live: boolean; unverified?: boolean; favs?: number; createdAt?: string };
  const all: Item[] = ranked.map(c => ({
    userId: c.userId, handle: c.handle, name: c.name, thumb: c.thumb,
    isNew: Date.parse(c.createdAt) > newCut, favorite: mine.has(c.userId), live: live.has(c.userId),
    // v6 Descubrir (2026-12-07): the heart's count and «hace 2 h».
    favs: c.signals.favs, createdAt: c.createdAt,
  }));
  // En vivo = EVERYONE connected (2026-11-28, pedido del usuario): after the cards
  // of Explorar, the rest — verified first, then the unverified (marked) — most
  // recent first. Without an Explorar picture, the card's share preview.
  if (tab === "vivo") {
    const shown = new Set(all.map(i => i.userId));
    const rest = [...live.entries()].filter(([id]) => !shown.has(id) && id !== user?.id).sort((a, b) => b[1] - a[1]).map(([id]) => id);
    if (rest.length) {
      const [{ data: profs }, { data: ver }] = await Promise.all([
        supabase.from("profiles").select("user_id, handle, created_at").in("user_id", rest),
        supabase.from("verified_users").select("user_id").in("user_id", rest),
      ]);
      const pm = new Map(((profs ?? []) as { user_id: string; handle: string; created_at: string }[]).map(p => [p.user_id, p]));
      const vs = new Set(((ver ?? []) as { user_id: string }[]).map(v => v.user_id));
      const extra = rest.filter(id => pm.has(id)).map(id => {
        const p = pm.get(id)!;
        return { userId: id, handle: p.handle, name: p.handle, thumb: `/${p.handle}/opengraph-image`, isNew: Date.parse(p.created_at) > newCut,
          favorite: mine.has(id), live: true, createdAt: p.created_at, ...(vs.has(id) ? {} : { unverified: true }) } as Item;
      });
      all.push(...extra.filter(i => !i.unverified), ...extra.filter(i => i.unverified));
    }
  }
  const page = all.slice(offset, offset + limit);
  return NextResponse.json({
    items: page,
    more: offset + limit < all.length,
  }, { headers: { "Cache-Control": tab === "vivo" ? "private, no-store" : "private, max-age=30" } });
}
