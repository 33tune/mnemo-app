import type { SupabaseClient } from "@supabase/supabase-js";
import { publicStateOf } from "@/lib/publishedState";
import { ogCardOf } from "@/lib/ogCard";
import type { CanvasState, ProfileCardData } from "@/types";
import type { PostAuthor } from "@/lib/wall";

/** @, name, card photo and colors of each user (from the PUBLISHED card). */
export async function wallAuthors(supabase: SupabaseClient, ids: string[]): Promise<Map<string, PostAuthor>> {
  const out = new Map<string, PostAuthor>();
  const uniq = [...new Set(ids.filter(Boolean))];
  if (!uniq.length) return out;
  // 2026-11-30: author_rooms = only the published card list + room color / wallpaper of each one (same RLS as reading
  // the tables), not the whole room: the browser can ask it directly.
  type Row = { user_id: string; handle: string | null; display_name: string | null; room: unknown };
  const rows: Row[] = [];
  for (let i = 0; i < uniq.length; i += 300) {
    const { data } = await supabase.rpc("author_rooms", { p_ids: uniq.slice(i, i + 300) });
    rows.push(...((data ?? []) as Row[]));
  }
  for (const p of rows) {
    const handle = (p.handle as string | null) ?? "";
    const data = p.room;
    const state = data ? publicStateOf(data as CanvasState) : null;
    const og = state ? ogCardOf(state, handle) : null;
    const card = state ? ((state.profiles ?? []).find(c => c.isPublic) ?? (state.profiles ?? [])[0]) as ProfileCardData | undefined : undefined;
    const photo = typeof card?.photo === "string" && /^https?:\/\//.test(card.photo) ? card.photo : null;
    out.set(p.user_id as string, {
      id: p.user_id as string,
      handle: handle.startsWith("temp_") ? "" : handle,
      name: (og?.name || (p.display_name as string | null) || handle).slice(0, 60),
      photo, pfpRadius: og?.pfpRadius ?? "50%", bg: og?.bg ?? "#17151c", nameColor: og?.nameColor ?? "#f6f3f8",
    });
  }
  return out;
}
export const unknownAuthor = (id: string): PostAuthor => ({ id, handle: "", name: "", photo: null, pfpRadius: "50%", bg: "#17151c", nameColor: "#f6f3f8" });
