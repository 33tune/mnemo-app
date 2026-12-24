import { NextResponse } from "next/server";
import { unstable_cache } from "next/cache";
import { createClient as createPublicClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { wallAuthors } from "@/server/wallAuthors";
import { STICKERS_ON, STICKER_TABS, type StickerItem, type StickerTab } from "@/lib/stickerWall";

const PAGE = 24;

type Row = { owner_id: string; rkey: string; src: string; reposts: number; likes: number; views: number; created_at: string; fresh: boolean };

// 2026-11-30: sticker_list is the same for everyone and took ~1,4 s; kept 2 min in Next's shared data cache (the
// visit's draw is rounded to 1/20, so there are still 20 different "Para ti" orders).
const loadPage = unstable_cache(async (tab: string, seed: number | null, offset: number): Promise<Row[]> => {
  const sb = createPublicClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await sb.rpc("sticker_list", { p_tab: tab, p_seed: seed, p_offset: offset, p_limit: PAGE + 1 });
  if (error) throw new Error(error.message);
  return (data ?? []) as Row[];
}, ["sticker-list-v1"], { revalidate: 120 });

// Explorar › Stickers (2026-11-28): the stickers people put on their cards
// (sticker_list: verified, real profiles; still on the card; not hidden).
export async function GET(req: Request) {
  // Apagada: una pestaña vieja que la pida no llega a la base.
  if (!STICKERS_ON) return NextResponse.json({ items: [], more: false }, { headers: { "Cache-Control": "private, no-store" } });
  const sp = new URL(req.url).searchParams;
  const tab = (STICKER_TABS.some(t => t.id === sp.get("tab")) ? sp.get("tab") : "para") as StickerTab;
  const offset = Math.max(0, Math.min(2000, Number(sp.get("offset")) || 0));
  const seedN = Number(sp.get("seed"));
  const seed = Number.isFinite(seedN) && seedN >= 0 && seedN < 1 ? Math.floor(seedN * 20) / 20 : null;
  const supabase = await createClient();
  let rows: Row[];
  try { rows = await loadPage(tab, seed, offset); } catch { return NextResponse.json({ items: [], more: false }, { status: 500 }); }
  const page = rows.slice(0, PAGE);
  const who = await wallAuthors(supabase, page.map(r => r.owner_id));
  const items: StickerItem[] = page.map(r => ({
    ownerId: r.owner_id, ownerHandle: who.get(r.owner_id)?.handle ?? "", owner: who.get(r.owner_id), key: r.rkey, src: r.src,
    reposts: Number(r.reposts), likes: Number(r.likes), views: Number(r.views), fresh: !!r.fresh,
  }));
  return NextResponse.json({ items, more: rows.length > PAGE }, { headers: { "Cache-Control": "private, no-store" } });
}
