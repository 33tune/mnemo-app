import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { wallAuthors } from "@/server/wallAuthors";
import { STICKER_TABS, type StickerItem, type StickerTab } from "@/lib/stickerWall";

const PAGE = 24;

// Explorar › Stickers (2026-11-28): the stickers people put on their cards
// (sticker_list: verified, real profiles; still on the card; not hidden).
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const tab = (STICKER_TABS.some(t => t.id === sp.get("tab")) ? sp.get("tab") : "para") as StickerTab;
  const offset = Math.max(0, Math.min(2000, Number(sp.get("offset")) || 0));
  const seedN = Number(sp.get("seed"));
  const seed = Number.isFinite(seedN) && seedN >= 0 && seedN < 1 ? seedN : null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("sticker_list", { p_tab: tab, p_seed: seed, p_offset: offset, p_limit: PAGE + 1 });
  if (error) return NextResponse.json({ items: [], more: false }, { status: 500 });
  const rows = (data ?? []) as { owner_id: string; rkey: string; src: string; reposts: number; likes: number; views: number; created_at: string; fresh: boolean }[];
  const page = rows.slice(0, PAGE);
  const who = await wallAuthors(supabase, page.map(r => r.owner_id));
  const items: StickerItem[] = page.map(r => ({
    ownerId: r.owner_id, ownerHandle: who.get(r.owner_id)?.handle ?? "", owner: who.get(r.owner_id), key: r.rkey, src: r.src,
    reposts: Number(r.reposts), likes: Number(r.likes), views: Number(r.views), fresh: !!r.fresh,
  }));
  return NextResponse.json({ items, more: rows.length > PAGE }, { headers: { "Cache-Control": "private, no-store" } });
}
